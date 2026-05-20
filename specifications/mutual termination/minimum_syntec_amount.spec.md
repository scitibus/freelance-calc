# Technical Specification: SYNTEC Conventional Termination Indemnity Component

| Metadata | |
|---|---|
| **Date** | 20 May 2026 |
| **Version** | 1.0 |
| **Context** | Calculation of the Indemnité Conventionnelle de Rupture Conventionnelle specifically for Ingénieurs et Cadres under the SYNTEC Collective Bargaining Agreement (IDCC 1486) |
| **Scope** | Computes the indemnity based on Article 4.5 of the SYNTEC CCN, as modified by Avenant n°46 (July 2021) and Avenant n°2 (October 2022). Returns the calculated amount with full breakdown |

---

## 1. Overview

This component calculates the statutory minimum indemnity mandated by the SYNTEC collective agreement for executives (Ingénieurs-Cadres) upon a **Rupture Conventionnelle**.

### Key Legal Evolution

Prior to **Avenant n°46** (effective May 1, 2023), the SYNTEC indemnity for cadres was capped at 12 months of salary. This cap has been abolished. The current formula applies a flat rate to all years of seniority without an upper limit, ensuring it remains competitive with the legal minimum for long tenures.

### Scope Constraints

| Constraint | Details |
|---|---|
| **Target Profile** | Exclusively Ingénieurs et Cadres (Classification levels 1 to 5, typically). Note: Non-cadre employees fall under a different clause (ETAM) and require a separate component |
| **Collective Agreement** | SYNTEC (IDCC 1486) |
| **Jurisdiction** | France |
| **Exclusions** | Does not calculate legal minimum (handled by separate component), notice period indemnities, or paid leave |

---

## 2. Input Data Requirements

| Parameter | Type | Description | Validation Rules |
|---|---|---|---|
| `gross_monthly_salary` | `Decimal` | Reference gross monthly salary | Must be > 0. Determined per §3.1 |
| `seniority_years` | `Float` | Total continuous service in full years | Must be ≥ 0 |
| `seniority_months` | `Integer` | Additional months (0–11) | Must be ≥ 0 and ≤ 11 |
| `salary_history` | `Array<Decimal>` | (Optional) Last 12 months' salaries | Used to compute reference salary if not provided |
| `employee_classification` | `String` | Must be `"Cadre"` or `"Ingénieur"` | If `"Non-Cadre"`, return error or route to ETAM component |

**Derived value:**

```
total_seniority_months = seniority_years × 12 + seniority_months
```

**Fractional years:**

```
total_seniority_months / 12
```

---

## 3. Calculation Logic

### 3.1. Reference Salary Determination

Per **Article R1234-4** of the Code du Travail (referenced by SYNTEC):

The reference salary is the most favorable of:

| Option | Description |
|---|---|
| **12-month average** | Average gross remuneration over the 12 months preceding notification |
| **3-month average** | Average gross remuneration over the 3 months preceding notification |

If seniority < 12 months, the average is computed over the actual period of employment.

```
reference_salary = MAX(average_12_months, average_3_months)
```

**Includes:** Base salary, regular bonuses, commissions, habitual overtime.
**Excludes:** Expense reimbursements, one-off non-recurring bonuses.

### 3.2. SYNTEC Conventional Indemnity Formula

Based on **Article 4.5** of the SYNTEC CCN (post-Avenant 46).

#### The Two-Tier Logic

| Seniority Range | Rate Applied | Application Scope |
|---|---|---|
| < 2 Years | 1/4 month per year | Applied to each year of presence |
| ≥ 2 Years | 1/3 month per year | Applied to **ALL** years of presence (retroactive to year 1) |

**Formula:**

```
Y_fraction = total_seniority_months / 12

If Y_fraction < 8/12:
    I_syn = 0
    // Note: While SYNTEC generally follows the 8-month legal floor for eligibility,
    // strictly speaking, the formula yields 0 if < 8 months.
    // However, per Rupture Conventionnelle rules, the minimum is 0 if < 8 months.
Else if Y_fraction < 2:
    I_syn = S × 0.25 × Y_fraction
Else:
    I_syn = S × (1/3) × Y_fraction
```

**Where:**

| Variable | Description |
|---|---|
| `S` | Reference Monthly Gross Salary |
| `Y_fraction` | Total seniority in years (decimal) |

> **Crucial Detail:** Once the employee reaches 2 years, the 1/3 rate applies to the **entire duration**, not just the years beyond 2. This makes the SYNTEC indemnity significantly more favorable than the legal minimum (which switches from 1/4 to 1/3 only after 10 years).

### 3.3. The "No Cap" Rule

Effective **May 1, 2023**: The previous cap of 12 months of salary for cadres has been removed.

| Rule | Formula |
|---|---|
| Old Rule (Pre-2023) | `MIN(Calculation, 12 × S)` |
| Current Rule (2026) | Calculation **(Uncapped)** |

This ensures that for employees with 15, 20, or 30 years of seniority, the indemnity continues to grow linearly at 1/3 per year.

---

## 4. Edge Cases and Special Scenarios

### 4.1. Seniority Less Than 8 Months

| Aspect | Details |
|---|---|
| **Rule** | Per general French labor law principles applied to Rupture Conventionnelle, if seniority is < 8 months, the statutory minimum indemnity is 0 |
| **Action** | Return `I_syn = 0` |

### 4.2. Seniority Between 8 Months and 2 Years

| Aspect | Details |
|---|---|
| **Rate** | 1/4 month per year |
| **Comparison** | Identical to the Legal Minimum rate in this range |
| **Result** | `I_syn` equals `I_legal` |

### 4.3. Seniority Exactly 2 Years

| Aspect | Details |
|---|---|
| **Trigger** | The rate jumps to 1/3 for all years |
| **Calculation** | `S × (1/3) × 2.0` |
| **Benefit** | At exactly 2 years, the SYNTEC indemnity (0.666 months) is higher than the Legal Minimum (0.5 months) |

### 4.4. Long Tenure (e.g., 15 Years)

| Aspect | Legal | SYNTEC |
|---|---|---|
| **Formula** | 1/4 for first 10y + 1/3 for next 5y | 1/3 for all 15y |
| **Result** | 2.5 + 1.66 = 4.16 months | 5.0 months |
| **Conclusion** | — | SYNTEC is strictly more favorable |

### 4.5. Non-Cadre Employees

**Action:** If `employee_classification` is not `"Cadre"` or `"Ingénieur"`, this component must reject the request or return an error code `ERR_INVALID_PROFILE`. ETAM (Technicians and Managers) have a different formula (often 1/4 or 1/3 depending on specific sub-clauses and seniority, but distinct from the Cadre formula).

---

## 5. Output Specifications

The component returns a structured JSON object:

```json
{
  "reference_salary": 5000.00,
  "seniority_years": 12,
  "seniority_months": 6,
  "total_seniority_fraction": 12.5,
  "calculation_breakdown": {
    "syntec_conventional": {
      "formula_applied": "1/3 per year (seniority >= 2y, no cap)",
      "rate_applied": 0.3333,
      "raw_amount": 20833.33,
      "capped_amount": null,
      "months_equivalent": 4.167,
      "cap_applied": false,
      "cap_removed_date": "2023-05-01"
    }
  },
  "syntec_indemnity_gross": 20833.33,
  "currency": "EUR",
  "warning_flags": []
}
```

### Output Fields

| Field | Description |
|---|---|
| `reference_salary` | The reference monthly gross salary used |
| `seniority_years` | Input full years |
| `seniority_months` | Input additional months |
| `total_seniority_fraction` | Computed fractional seniority |
| `calculation_breakdown.syntec_conventional` | Full breakdown of the SYNTEC calculation |
| `rate_applied` | The multiplier used (0.25 or 0.3333) |
| `raw_amount` | The calculated gross amount before any rounding |
| `capped_amount` | `null` (since the cap was abolished) |
| `months_equivalent` | The indemnity expressed in months of salary |
| `cap_removed_date` | Metadata indicating the abolition of the cap |
| `syntec_indemnity_gross` | The final calculated amount |
| `warning_flags` | Warnings (e.g., "Profile not Cadre", "Seniority < 8 months") |

---

## 6. Test Cases

### Test Case 1: Junior Cadre (< 2 Years)

**Input:**

```
gross_monthly_salary: 4000.00
seniority_years: 1
seniority_months: 6 (1.5 years)
```

**Expected Output:**

```
total_seniority_fraction: 1.5
rate_applied: 0.25
syntec_indemnity_gross: 1500.00
```

**Calculation:** `4000 × 0.25 × 1.5 = 1500.00`

---

### Test Case 2: Mid-Level Cadre (Exactly 2 Years)

**Input:**

```
gross_monthly_salary: 4000.00
seniority_years: 2
seniority_months: 0
```

**Expected Output:**

```
total_seniority_fraction: 2.0
rate_applied: 0.3333 (1/3)
syntec_indemnity_gross: 2666.67
```

**Calculation:** `4000 × (1/3) × 2.0 = 2666.67`

> **Note:** This is higher than the legal minimum (`4000 × 0.25 × 2 = 2000`).

---

### Test Case 3: Senior Cadre (10 Years)

**Input:**

```
gross_monthly_salary: 6000.00
seniority_years: 10
seniority_months: 0
```

**Expected Output:**

```
total_seniority_fraction: 10.0
rate_applied: 0.3333
syntec_indemnity_gross: 20000.00
```

**Calculation:** `6000 × (1/3) × 10.0 = 20000.00`

> **Comparison:** Legal would be `6000 × (0.25×10) = 15000`. SYNTEC is more favorable.

---

### Test Case 4: Very Senior Cadre (20 Years, No Cap)

**Input:**

```
gross_monthly_salary: 8000.00
seniority_years: 20
seniority_months: 0
```

**Expected Output:**

```
total_seniority_fraction: 20.0
rate_applied: 0.3333
syntec_indemnity_gross: 53333.33
```

**Calculation:** `8000 × (1/3) × 20.0 = 53333.33`

> **Verification:** No cap applied (old cap would have been `12 × 8000 = 96000`, so 53k is fine, but if seniority was 40 years, old cap would have cut it off).

---

### Test Case 5: Low Seniority (< 8 Months)

**Input:**

```
gross_monthly_salary: 3000.00
seniority_years: 0
seniority_months: 6
```

**Expected Output:**

```
syntec_indemnity_gross: 0.00
warning_flags: ["SENIORITY_BELOW_8_MONTHS"]
```

---

### Test Case 6: Non-Cadre Profile (Error Case)

**Input:**

```
employee_classification: "Non-Cadre"
gross_monthly_salary: 3000.00
seniority_years: 5
```

**Expected Output:**

```
error_code: "INVALID_PROFILE"
message: "This component is for Ingénieurs-Cadres only. Use ETAM component for Non-Cadres."
```

---

## 7. Sources and References

| Reference | Subject | URL |
|---|---|---|
| SYNTEC CCN Art. 4.5 | Indemnity formula for Ingénieurs-Cadres | [Legifrance - SYNTEC](https://www.legifrance.gouv.fr) |
| Avenant n°46 | Abolition of the 12-month cap (July 2021) | [Legifrance - Avenant 46](https://www.legifrance.gouv.fr) |
| Avenant n°2 | Confirmation of provisions (Oct 2022) | [Legifrance - Avenant 2](https://www.legifrance.gouv.fr) |
| Service-Public.fr | Rupture conventionnelle calculation guide | [service-public.fr](https://www.service-public.fr) |

---

## 8. Integration Notes

- **Comparison Logic:** This component is designed to be run in parallel with the Legal Minimum component. The final indemnity payable is `MAX(Legal_Result, SYNTEC_Result)`.
- **Profile Validation:** Ensure the upstream system correctly classifies the employee as "Cadre" before invoking this component. Misclassification leads to underpayment (if a Cadre is treated as Non-Cadre) or overpayment (rare, but possible if rules differ).
- **Retroactivity:** The "No Cap" rule applies to all ruptures occurring after May 1, 2023. For historical data analysis, the old cap logic might be needed, but for current operations (2026), the uncapped logic is mandatory.

---

## 9. Change Log

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.0 | 2026-05-20 | System | Initial specification for SYNTEC Cadre indemnity (Post-Avenant 46, No Cap) |
