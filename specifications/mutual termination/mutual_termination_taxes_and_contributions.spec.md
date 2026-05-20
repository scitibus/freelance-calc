# Technical Specification: Tax and Social Contributions Treatment for Mutual Termination Indemnity

| Metadata | |
|---|---|
| **Date** | 20 May 2026 |
| **Version** | 1.0 |
| **Context** | Calculation of tax exemptions, social contribution exemptions, and applicable levies for Rupture Conventionnelle indemnities under French Law |
| **Scope** | Determines the taxable portion, exempt portions, and specific levies (CSG/CRDS, forfait social) based on the gross indemnity amount and current fiscal thresholds |
| **Configuration** | All dynamic fiscal thresholds (PASS, PMSS, exemption caps) are loaded from an external JSON configuration file |

---

## 1. Overview

This component calculates the fiscal and social treatment of the indemnity resulting from a **Rupture Conventionnelle**. It determines:

1. The portion of the indemnity exempt from **Income Tax** (Impôt sur le Revenu).
2. The portion exempt from **Social Contributions** (Cotisations Sociales).
3. The portion subject to **CSG/CRDS**.
4. The **Employer Contribution** (Forfait Social).

> **Important:** This component assumes the `gross_indemnity` has already been calculated by the Legal or Conventional indemnity components. It does **not** calculate the indemnity itself, only its fiscal treatment.

### Legal Basis

| Reference | Description |
|---|---|
| Article 80 duodecies of the Code Général des Impôts (CGI) | Income Tax |
| Article L242-1 of the Code de la Sécurité Sociale (CSS) | Social Contributions |
| Article L137-11 of the CSS | Employer Contribution |

---

## 2. Configuration Requirements

All fiscal thresholds and rates are externalized in a JSON configuration file (`fiscal_config.json`). The component must load this file at initialization or per-request.

### Expected Configuration Structure (`fiscal_config.json`)

```json
{
  "year": 2026,
  "thresholds": {
    "pass_annual": 48060.00,
    "pass_monthly": 4005.00,
    "pmss_monthly": 4005.00
  },
  "multipliers": {
    "income_tax_exempt_base_multiplier": 2,
    "social_contributions_exempt_base_multiplier": 2,
    "social_contributions_full_tax_threshold_multiplier": 10,
    "employer_forfait_social_rate": 0.20
  },
  "rates": {
    "csg_deductible_rate": 0.068,
    "csg_non_deductible_rate": 0.024,
    "crds_rate": 0.005
  },
  "caps": {
    "income_tax_absolute_cap_multiplier": 6
  }
}
```

> **Note:** Values such as `pass_annual` (Plafond Annuel de la Sécurité Sociale) change annually via decree. The component must **never** hardcode these values.

---

## 3. Input Data Requirements

| Parameter | Type | Description | Source |
|---|---|---|---|
| `gross_indemnity` | `Decimal` | Total gross indemnity amount to be taxed | Output from Legal/Conventional component |
| `legal_or_conventional_min` | `Decimal` | The higher of the legal or conventional minimum indemnity | Output from Legal/Conventional component |
| `previous_year_gross_salary` | `Decimal` | Total gross salary of the previous calendar year | Employee data |
| `config` | `Object` | Fiscal configuration object (loaded from JSON) | External file |

---

## 4. Calculation Logic

### 4.1. Income Tax Exemption (Impôt sur le Revenu)

Per **Article 80 duodecies CGI**, the exemption applies to the **highest** of the following three amounts:

| Prong | Formula |
|---|---|
| Legal/Conventional Minimum | `legal_or_conventional_min` |
| 50% Rule | `0.5 × gross_indemnity` |
| Fixed Threshold | `2 × pass_annual` (from config) |

```
exemption_base_IR = MAX(legal_or_conventional_min, 0.5 × gross_indemnity, 2 × pass_annual)
```

**Absolute Cap:** The total exemption cannot exceed `6 × pass_annual`.

```
max_exempt_IR = MIN(exemption_base_IR, 6 × pass_annual)
taxable_IR    = MAX(0, gross_indemnity - max_exempt_IR)
```

### 4.2. Social Contributions Exemption (Cotisations Sociales)

Per **Article L242-1 CSS**:

| Component | Rule |
|---|---|
| **Base Exemption** | The portion corresponding to the `legal_or_conventional_min` is fully exempt |
| **Supra-Legal Exemption** | The portion exceeding the minimum is exempt up to `2 × pass_annual` |
| **Total Exemption Limit** | If `gross_indemnity > 10 × pass_annual`, **NO** social contributions are exempt |

**Logic Flow:**

```
if gross_indemnity > (10 × pass_annual):
    exempt_social = 0
else:
    # Part 1: The minimum itself is always exempt (up to the total amount)
    part1_exempt = MIN(legal_or_conventional_min, gross_indemnity)

    # Part 2: The surplus up to 2x PASS
    surplus = gross_indemnity - legal_or_conventional_min
    part2_exempt = MIN(surplus, 2 × pass_annual)

    exempt_social = part1_exempt + part2_exempt

taxable_social = MAX(0, gross_indemnity - exempt_social)
```

### 4.3. CSG and CRDS Application

**CSG** (Contribution Sociale Généralisée) and **CRDS** (Contribution au Remboursement de la Dette Sociale) apply to the taxable portion of the indemnity (the part exceeding the legal/conventional minimum).

**Standard Rule:**

- CSG/CRDS applies to the portion of the indemnity exceeding the legal/conventional minimum.
- If the total indemnity exceeds `2 × pass_annual`, the excess is subject to CSG/CRDS without the standard 1.75% deduction (though specific rates apply).

For this specification, we simplify to the standard application:

```
Taxable Base for CSG/CRDS = MAX(0, gross_indemnity - legal_or_conventional_min)
```

**Rates** (from config):

| Rate | Value |
|---|---|
| `csg_total` | `csg_deductible_rate + csg_non_deductible_rate` (typically 9.2%) |
| `crds_total` | `crds_rate` (0.5%) |
| **Total CSG/CRDS** | `Taxable Base × (csg_total + crds_total)` |

> **Note:** The "deductible" portion of CSG reduces the taxable income for Income Tax purposes, but this component focuses on the amount deducted from the indemnity.

### 4.4. Employer Contribution (Forfait Social)

Per **Article L137-11 CSS**:

- Applies to the portion of the indemnity that is exempt from social contributions **but exceeds** the legal/conventional minimum.
- Rate: **20%** (fixed by law, but configurable in config for flexibility).

```
supra_legal_exempt_social = MAX(0, exempt_social - legal_or_conventional_min)
forfait_social            = supra_legal_exempt_social × employer_forfait_social_rate
```

---

## 5. Output Specifications

The component returns a structured JSON object:

```json
{
  "gross_indemnity": 20833.33,
  "legal_or_conventional_min": 16666.67,
  "fiscal_year": 2026,
  "income_tax": {
    "exemption_base": 96120.00,
    "absolute_cap": 288360.00,
    "exempt_amount": 20833.33,
    "taxable_amount": 0.00,
    "note": "Fully exempt as it is below the 2x PASS threshold (96,120€)."
  },
  "social_contributions": {
    "exempt_amount": 20833.33,
    "taxable_amount": 0.00,
    "csgr_crds_base": 4166.66,
    "csgr_crds_amount": 383.33,
    "note": "Exempt from cotisations sociales. CSG/CRDS applies to the supra-legal portion."
  },
  "employer_contribution": {
    "base": 4166.66,
    "rate": 0.20,
    "amount": 833.33,
    "note": "20% on the supra-legal portion exempt from social charges."
  },
  "net_to_employee_estimate": 20450.00,
  "warnings": []
}
```

### Output Fields

| Field | Description |
|---|---|
| `gross_indemnity` | Input gross amount |
| `legal_or_conventional_min` | Input minimum threshold |
| `income_tax.exempt_amount` | Amount not subject to income tax |
| `income_tax.taxable_amount` | Amount subject to income tax |
| `social_contributions.exempt_amount` | Amount not subject to social charges |
| `social_contributions.taxable_amount` | Amount subject to social charges |
| `social_contributions.csgr_crds_amount` | Total CSG/CRDS deducted |
| `employer_contribution.amount` | Total forfait social paid by employer |
| `net_to_employee_estimate` | `gross_indemnity - csgr_crds_amount` (approximate) |

---

## 6. Edge Cases and Scenarios

### 6.1. Indemnity Below Legal Minimum (Impossible but Validated)

If `gross_indemnity < legal_or_conventional_min` (should not happen in valid flow):

> **Action:** Set `legal_or_conventional_min` to `gross_indemnity` for calculation purposes to avoid negative bases, or flag a warning.

### 6.2. High Earner (> 10x PASS)

If `gross_indemnity > 10 × pass_annual`:

| Component | Treatment |
|---|---|
| **Social Contributions** | Entire amount is taxable |
| **Forfait Social** | 0 (since no part is exempt from social charges) |
| **Income Tax** | Standard 3-pronged rule applies, capped at 6x PASS |

### 6.3. Zero Supra-Legal Amount

If `gross_indemnity == legal_or_conventional_min`:

| Component | Treatment |
|---|---|
| **CSG/CRDS** | 0 (base is 0) |
| **Forfait Social** | 0 |
| **Result** | Fully exempt from all charges (except potentially CSG/CRDS if specific local rules apply, but generally 0) |

### 6.4. Configuration Missing

If `fiscal_config.json` is missing or invalid:

> **Action:** Return error `CONFIGURATION_ERROR`. Do **not** guess values.

---

## 7. Test Cases

### Test Case 1: Standard Case (Below 2x PASS)

**Inputs:**

```
gross_indemnity:             20,000.00
legal_or_conventional_min:   15,000.00
previous_year_gross_salary:  50,000.00
config.pass_annual:          48,060.00
```

**Expected Logic:**

| Component | Calculation |
|---|---|
| **IR Exemption Base** | `MAX(15k, 10k, 96.12k) = 96,120` |
| **IR Taxable** | `20k - 96.12k = 0` (Capped at 0) |
| **Social — Min part** | 15k (Exempt) |
| **Social — Surplus** | 5k |
| **Social — Surplus Cap** | 2x PASS = 96.12k |
| **Social — Total Exempt** | 15k + 5k = 20k |
| **Social — Taxable** | 0 |
| **CSG/CRDS Base** | 20k - 15k = 5k |
| **CSG/CRDS Rate** | ~9.7% (9.2 + 0.5) |
| **CSG/CRDS Amount** | 5k × 0.097 = 485.00 |
| **Forfait Social Base** | 5k (Supra-legal exempt part) |
| **Forfait Social Rate** | 20% |
| **Forfait Social Amount** | 1,000.00 |

**Expected Output:**

```json
{
  "income_tax": { "taxable_amount": 0.00 },
  "social_contributions": { "taxable_amount": 0.00, "csgr_crds_amount": 485.00 },
  "employer_contribution": { "amount": 1000.00 }
}
```

---

### Test Case 2: High Indemnity (Above 10x PASS)

**Inputs:**

```
gross_indemnity:             500,000.00
legal_or_conventional_min:   50,000.00
config.pass_annual:          48,060.00 (10x = 480,600)
```

**Expected Logic:**

| Component | Calculation |
|---|---|
| **Threshold** | 500k > 480.6k |
| **Social Exemption** | 0 (Full taxation) |
| **Forfait Social** | 0 (No exempt supra-legal part) |
| **IR Exemption** | `MAX(50k, 250k, 96.12k) = 250k` |
| **IR Cap** | 6x PASS = 288,360 |
| **IR Exempt** | 250k |
| **IR Taxable** | 250k |
| **CSG/CRDS** | Applies to (500k - 50k) = 450k |

**Expected Output:**

```json
{
  "income_tax": { "taxable_amount": 250000.00 },
  "social_contributions": { "taxable_amount": 500000.00, "csgr_crds_amount": 43650.00 },
  "employer_contribution": { "amount": 0.00 }
}
```

---

### Test Case 3: Exact Match (No Supra-Legal)

**Inputs:**

```
gross_indemnity:           10,000.00
legal_or_conventional_min: 10,000.00
```

**Expected Output:**

```
csgr_crds_amount:              0.00
employer_contribution.amount:  0.00
income_tax.taxable_amount:     0.00
```

(Assuming 10k < 96k threshold)

---

## 8. Sources and References

| Reference | Subject | URL |
|---|---|---|
| Article 80 duodecies CGI | Income tax exemption rules | [legifrance.gouv.fr](https://www.legifrance.gouv.fr) |
| Article L242-1 CSS | Social contributions exemption | [legifrance.gouv.fr](https://www.legifrance.gouv.fr) |
| Article L137-11 CSS | Forfait social (Employer contribution) | [legifrance.gouv.fr](https://www.legifrance.gouv.fr) |
| BOSS.gouv.fr | Operational guidelines for URSSAF | [boss.gouv.fr](https://boss.gouv.fr) |
| Arrêté du 22 décembre 2025 | PASS/PMSS values for 2026 | Official Journal |

---

## 9. Implementation Notes

- **Precision:** All monetary calculations must use high-precision decimals (e.g., BigDecimal in Java, `decimal` in Python/C#) to avoid floating-point errors. Round final outputs to 2 decimal places.
- **Configuration Loading:** The component must validate the JSON structure. If `pass_annual` is missing, throw a `MissingConfigError`.
- **Net Estimate:** The `net_to_employee_estimate` is an approximation. Actual net pay depends on individual tax brackets and other deductions not covered here.
- **Separation of Concerns:** This component must **not** call the indemnity calculation logic. It only consumes the result.

---

## 10. Change Log

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.0 | 2026-05-20 | System | Initial specification for Tax/Social component with external config dependency |
