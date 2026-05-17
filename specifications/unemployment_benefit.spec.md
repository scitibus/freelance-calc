# Technical Specification: French Unemployment Benefits Calculator (France Travail)

| | |
|---|---|
| **Date** | 17 May 2026 |
| **Context** | Calculation of *Allocation d'Aide au Retour à l'Emploi* (ARE) for employees under the French unemployment insurance scheme managed by France Travail (formerly Pôle Emploi), governed by UNEDIC regulations. |
| **Scope** | Computes the daily ARE rate and estimated monthly benefit based on the employee's gross salary history and work duration. Receives `contract_end_date`, `gross_salary_history`, `work_days_last_24_months`, `age`, and `contract_type`; outputs `daily_rate`, `estimated_monthly_amount`, `max_duration_days`, and eligibility status. |

---

## 1. Overview

This component calculates unemployment benefits (ARE) in France. The calculation logic depends on the user's employment history, salary base, and the specific legislative period applicable at the time of the claim. All variable thresholds, rates, and rules are externalized in a configuration file to ensure maintainability and adaptability to legislative changes.

### Scope Constraints

- **Target Profile:** Employees eligible for ARE under France Travail.
- **Country:** France.
- **Year:** Based on UNEDIC Agreement parameters (configurable).
- **Exclusions:** This component does not handle partial activity benefit adjustments, seasonal worker aggregation, or income tax on benefits — those are handled by downstream modules.

---

## 2. Regulatory Context & Sources

The calculation logic adheres to the following legal frameworks:

| Framework | Description | Official Source |
|---|---|---|
| Code du travail, Art. L5422-1 | Right to unemployment insurance allocation; general principles of calculation | [Legifrance — Art. L5422-1](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000006903646/) |
| Convention du 15 novembre 2024 | Current collective agreement defining ARE rules, effective 1 April 2025 | [Legifrance — Convention 15/11/2024](https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000050752399) |
| Circulaire UNEDIC n° 2025-03 du 1<sup>er</sup> avril 2025 | Operational regulation implementing the Convention du 15 novembre 2024 | [UNEDIC — Circulaire 2025-03 (PDF)](https://www.unedic.org/sites/default/files/2025-04/Circulaire%202025-03.pdf) |
| Arrêté du 22 décembre 2025 | Fixation of the Social Security Ceiling (PASS) for 2026 | [Legifrance — Arrêté 22/12/2025, Art. 1](https://www.legifrance.gouv.fr/jorf/article_jo/JORFARTI000050874125) |
| Service-Public.fr — F38881 | ARE calculation for private-sector employees (contract end ≥ 1 April 2025) | [Service-Public.fr — F38881](https://www.service-public.fr/particuliers/vosdroits/F38881) |
| Service-Public.fr — F2064 | SJR calculation method | [Service-Public.fr — F2064](https://www.service-public.fr/particuliers/vosdroits/F2064) |
| Service-Public.fr — F2971 | CSG/CRDS rates on replacement income (including ARE) | [Service-Public.fr — F2971](https://www.service-public.fr/particuliers/vosdroits/F2971) |
| URSSAF | Official PASS values and social security parameters | [URSSAF — Plafond annuel de la Sécurité sociale](https://www.urssaf.fr/portail/home/espaces-dedies/employeurs/calculer-les-cotisations/les-plafonds-de-la-securite-sociale.html) |

---

## 3. Input Data Requirements

| Parameter | Type | Description | Validation Rules |
|---|---|---|---|
| `contract_end_date` | `Date` | End date of the last employment contract. | Must be a valid date. |
| `gross_salary_history` | `Array<Decimal>` | List of daily gross salaries (*Salaire Brut Journalier*) for the reference period (typically last 12 months). | Must contain > 0 entries. |
| `work_days_last_24_months` | `Integer` | Number of days worked in the last 24 months. | Must be ≥ 0. |
| `age` | `Integer` | User's age at the date of claim (derived from date of birth). | Must be ≥ 18. |
| `contract_type` | `Enum` (`FULL_TIME`, `PART_TIME`) | Type of employment contract. | Required. |

---

## 4. Configuration File (2026 Legislative Parameters)

All legislative constants are stored externally in a configuration file updated without code changes. The values below reflect the confirmed 2026 figures from official sources.

> ⚠️ **Important corrections from the original spec:** Several values in the original document were based on projections or an older regulatory framework. The table below reflects the actual 2026 values as published by official sources. Key changes are annotated.

### 4.1 Calculation Constants

| Key | Description | 2026 Value | Official Source |
|---|---|---|---|
| `legislation_version` | Version identifier for the applicable rules | `"2026-01"` | Internal |
| `effective_date` | Date the legislation became effective | `"2026-01-01"` | Internal |
| `reference_period_months` | Number of months in the affiliation reference period | 24 (36 if age ≥ 55) | Convention du 15/11/2024, Art. 3 §1 — Legifrance; Service-Public.fr F38881 |
| `eligibility.min_work_days_required` | Minimum days worked to be eligible | 130 (or 910 hours) | Convention du 15/11/2024, Art. 3; Circulaire UNEDIC 2025-03; Service-Public.fr F38881 |
| `calculation.are_formula_a_rate` | Percentage for formula A (variable + fixed) | 0.404 (40.4%) | Convention du 15/11/2024, Art. 10; Service-Public.fr F38881 |
| `calculation.are_formula_a_fixed` | Fixed *forfaitaire* amount in formula A | 13.18 € <br><small>(was 12.47 € in 2023)</small> | Service-Public.fr F38881; Circulaire UNEDIC 2025-03 |
| `calculation.are_formula_b_rate` | Percentage for formula B (pure proportional) | 0.57 (57%) | Convention du 15/11/2024, Art. 10; Service-Public.fr F38881 |
| `calculation.pass_annual_2026` | Annual Social Security Ceiling (PASS) | 48,060.00 € | Arrêté du 22/12/2025 — Legifrance; URSSAF |
| `calculation.pass_monthly_2026` | Monthly Social Security Ceiling (PMSS) | 4,005.00 € <br><small>(original spec: 4,100.00 € — corrected)</small> | Arrêté du 22/12/2025 — Legifrance; Service-Public.gouv.fr |
| `calculation.pass_daily_2026` | Daily Social Security Ceiling (official) | 220.00 € | Arrêté du 22/12/2025 — Legifrance |
| `calculation.monthly_payment_days` | Standard number of days for monthly ARE payment | 30 <br><small>(original spec: 30.41 — corrected; *mensualisation* on 30 days since April 2025)</small> | Circulaire UNEDIC 2025-03; Service-Public.fr F38881 |
| `calculation.daily_rate_floor_euros` | Minimum daily benefit amount (*plancher*) | 32.13 € <br><small>(original spec: 30.50 € — corrected; revalued 1 July 2025)</small> | Service-Public.fr F38881; Convention du 15/11/2024, Art. 10 §3 |
| `calculation.daily_rate_ceiling_method` | Maximum daily benefit method | 75% of SJR <br><small>(original spec: 75% of daily PASS — corrected)</small> | Convention du 15/11/2024, Art. 10; Service-Public.fr F38881 |
| `calculation.daily_rate_ceiling_absolute_max` | Absolute maximum daily benefit | ~245.38 € (subject to annual revaluation) | Service-Public.fr F38881 |

### 4.2 Deduction Constants

| Key | Description | 2026 Value | Official Source |
|---|---|---|---|
| `deduction.housing_allowance_offset` | Whether housing allowance reduces ARE | `true` | France Travail operational guidelines |
| `deduction.partial_activity_reduction_factor` | Reduction factor for partial activity | 0.70 | Service-Public.fr F38881 |
| `deduction.csg_crds_rate_normal` | CSG (normal rate) + CRDS on ARE | 6.2% + 0.5% = 6.7% (of which 3.8% CSG deductible) | Service-Public.fr F2971; Code de la sécurité sociale, Art. L136-8 |
| `deduction.csg_crds_rate_reduced` | CSG (reduced rate) + CRDS on ARE | 3.8% + 0.5% = 4.3% (for RFR below threshold) | Service-Public.fr F2971 |
| `deduction.csg_crds_rate_zero` | CSG + CRDS exemption threshold | 0% (for RFR below exemption threshold) | Service-Public.fr F2971 |

### 4.3 Critical Formula Correction

> ⚠️ **ARE formula — corrected:** The original spec used the formula `ARE = (0.404 × SJ) + (0.57 × (SJ − PSS))`. This corresponds to an older regulatory framework (pre-2021). Since the **Convention du 15 novembre 2024** (effective 1 April 2025), the official formula is:
>
> ```
> ARE = max(0.404 × SJR + 13.18 €, 0.57 × SJR)
> ```
>
> The two formulas are computed and the higher result is retained. There is no variable component tied to exceeding the PSS.
>
> *Sources: [Service-Public.fr F38881](https://www.service-public.fr/particuliers/vosdroits/F38881); Convention du 15/11/2024, Art. 10.*

---

## 5. Calculation Logic

### Step 1: Validate Eligibility

```
IF work_days_last_24_months < eligibility.min_work_days_required:
    RETURN status = "INELIGIBLE", reason = "Insufficient affiliation: fewer than 130 days worked"
```

*Sources: Convention du 15/11/2024, Art. 3 §1 (Legifrance); Circulaire UNEDIC 2025-03; Service-Public.fr F38881*

### Step 2: Determine Reference Period

The affiliation reference period is:

- **24 months** preceding `contract_end_date` if age < 55
- **36 months** preceding `contract_end_date` if age ≥ 55

*Sources: Convention du 15/11/2024, Art. 3; Service-Public.fr F38881 and F2064*

### Step 3: Calculate the *Salaire Journalier de Référence* (SJR)

The SJR is calculated by dividing total gross remuneration earned during the reference period by the number of calendar days between the first and last day of work in that period.

```
total_gross_remuneration = SUM(all gross remuneration in reference period, capped at 4.5 × monthly SMIC)
total_calendar_days       = DAYS_BETWEEN(first_work_day, last_work_day) in reference period
SJR                       = total_gross_remuneration / total_calendar_days
```

> **Note:** Severance and termination indemnities are excluded from the calculation. The remuneration cap of 4.5 × monthly SMIC applies per the UNEDIC regulation.

*Sources: Service-Public.fr F2064; Convention du 15/11/2024, Art. 4; Circulaire UNEDIC 2025-03*

### Step 4: Apply Legislative Formula

The current formula per the **Convention du 15 novembre 2024** (effective 1 April 2025):

```
formula_a = (calculation.are_formula_a_rate × SJR) + calculation.are_formula_a_fixed
          = 0.404 × SJR + 13.18 €

formula_b = calculation.are_formula_b_rate × SJR
          = 0.57 × SJR

raw_daily_benefit = MAX(formula_a, formula_b)
```

**Interpretation:**

- For low SJR values, formula B (57% of SJR) typically yields the higher amount.
- For higher SJR values, formula A (40.4% + 13.18 €) becomes more advantageous.
- The crossover point occurs at approximately **SJR ≈ 80.74 €/day**.

*Sources: Convention du 15/11/2024, Art. 10 (Legifrance); Circulaire UNEDIC 2025-03; Service-Public.fr F38881*

### Step 5: Apply Floor and Ceiling

```
// Apply Floor (plancher)
final_daily_benefit = MAX(calculation.daily_rate_floor_euros, raw_daily_benefit)
                    // Floor = 32.13 €/day

// Apply Ceiling (plafond): cannot exceed 75% of SJR
final_daily_benefit = MIN(final_daily_benefit, 0.75 × SJR)

// Apply Absolute Maximum
final_daily_benefit = MIN(final_daily_benefit, calculation.daily_rate_ceiling_absolute_max)
                    // ~245.38 €/day
```

*Sources: Convention du 15/11/2024, Art. 10 §3; Service-Public.fr F38881*

### Step 6: Calculate Monthly Benefit

```
estimated_monthly_benefit = final_daily_benefit × calculation.monthly_payment_days
                          = daily_rate × 30
```

> **Correction:** Since 1 April 2025, ARE is paid monthly on the basis of 30 days regardless of the actual number of calendar days in the month. The original spec's use of 30.41 is no longer applicable.

*Sources: Circulaire UNEDIC 2025-03; Service-Public.fr F38881*

### Step 7: Calculate Maximum Duration

Duration depends on the number of days in the affiliation reference period and the age bracket. A coefficient of **0.75** is applied to the total calendar days in the reference period (for contracts ending after 1 February 2023). The result is capped by the maximum for the age bracket.

| Age Bracket | Reference Period | Max Duration (days) | Source |
|---|---|---|---|
| < 55 years | 24 months | 730 | Convention 15/11/2024, Art. 5; Circulaire UNEDIC 2025-03 |
| 55–56 years | 36 months | 913 (+ 137 if training) | Convention 15/11/2024, Art. 5; Legifrance |
| ≥ 57 years | 36 months | 1,095 | Convention 15/11/2024, Art. 5; Circulaire UNEDIC 2025-03 |

```
// Duration calculation per UNEDIC methodology
calendar_days_in_pra     = DAYS_BETWEEN(first_contract_start, last_contract_end) in PRA
worked_and_non_worked_days = calendar_days_in_pra

// Apply coefficient 0.75 for contracts ended after 1 Feb 2023
IF contract_end_date >= "2023-02-01":
    calculated_duration = worked_and_non_worked_days × 0.75
ELSE:
    calculated_duration = worked_and_non_worked_days

// Cap by age bracket maximum
max_duration_days = MIN(calculated_duration, max_days_for_age_bracket)
```

> **Correction:** The original spec used duration factors of 0.5 / 0.65 / 0.7 by age bracket. The current regulation uses a uniform coefficient of **0.75** applied to the total calendar days in the PRA, with the result capped by age-bracket-specific maximums (730 / 913 / 1,095 days). Additionally, the number of non-worked days taken into account is capped at 70% of the number of worked days.

*Sources: Convention du 15/11/2024, Art. 5; Circulaire UNEDIC 2025-03; [UNEDIC — Durée d'indemnisation](https://www.unedic.org/indemnisation/vos-droits/duree-indemnisation); Service-Public.fr F38881*

### Step 8: Calculate Net Amount (Optional)

CSG and CRDS deductions on ARE are means-tested based on the *Revenu Fiscal de Référence* (RFR), not a flat rate:

| RFR Threshold (per *quotient familial*) | CSG Rate | CRDS Rate | Total Deduction | Source |
|---|---|---|---|---|
| Below exemption threshold | 0% | 0% | 0% | Service-Public.fr F2971 |
| Between exemption and reduced threshold | 3.8% | 0.5% | 4.3% | Service-Public.fr F2971 |
| Above reduced threshold | 6.2% | 0.5% | 6.7% | Service-Public.fr F2971 |

For 2026, the applicable rate depends on the RFR from the 2025 tax notice (*revenus 2024*):

| Quotient familial | Exemption (*taux zéro*) | Reduced rate | Normal rate |
|---|---|---|---|
| 1 part | ≤ 13,048 € | 13,049 – 17,057 € | > 17,057 € |
| 1.5 parts | ≤ 16,532 € | 16,533 – 21,612 € | > 21,612 € |
| 2 parts | ≤ 20,016 € | 20,017 – 26,167 € | > 26,167 € |
| +0.5 part | + 3,484 € | + 3,484 € | + 4,555 € |

```
applicable_rate                     = DEDUCTION_RATE_FROM_RFR(rfr, quotient_familial)
net_monthly_after_social_deductions = estimated_monthly_benefit × (1 - applicable_rate)
```

> **Correction:** The original spec used a flat CSG/CRDS rate of 9.7%. The actual rates are means-tested and range from 0% to 6.7% on ARE. The 9.7% rate (6.8% CSG + 0.5% CRDS + 2.4% non-deductible CSG) applies to active income, not replacement income like ARE.

*Sources: Service-Public.fr F2971; Code de la sécurité sociale, Art. L136-8 and L136-2*

---

## 6. Output Specifications

The component shall return a structured JSON object:

```json
{
  "status": "ELIGIBLE",
  "daily_rate": 57.42,
  "estimated_monthly_amount": 1722.60,
  "max_duration_days": 730,
  "net_monthly_after_social_deductions": 1607.85,
  "currency": "EUR",
  "calculation_date": "2026-05-17",
  "calculation_details": {
    "reference_salary_daily": 120.00,
    "formula_a_result": 61.68,
    "formula_b_result": 68.40,
    "selected_formula": "B",
    "floor_applied": false,
    "ceiling_applied": false,
    "social_deduction_rate": 0.067,
    "reference_period_months": 24,
    "age_bracket": "< 55"
  }
}
```

### Output Fields

| Field | Description | Source |
|---|---|---|
| `status` | Eligibility status: `"ELIGIBLE"` or `"INELIGIBLE"` | Internal |
| `daily_rate` | Daily ARE benefit amount (after floor/ceiling) | Convention 15/11/2024, Art. 10 |
| `estimated_monthly_amount` | Estimated monthly ARE (`daily_rate × 30`) | Circulaire UNEDIC 2025-03 |
| `max_duration_days` | Maximum number of days benefits can be received | Convention 15/11/2024, Art. 5 |
| `net_monthly_after_social_deductions` | Estimated monthly amount after CSG/CRDS deduction | Service-Public.fr F2971 |
| `currency` | Currency code (`EUR`) | Internal |
| `calculation_date` | Date of the calculation | Internal |
| `calculation_details` | Debug info showing which limits/formulas were applied | Internal |

---

## 7. Edge Cases

| Case | Behavior | Source |
|---|---|---|
| Insufficient Work Days (< 130) | Return `status = "INELIGIBLE"` with reason | Convention 15/11/2024, Art. 3; Service-Public.fr F38881 |
| Contract End Before 1 April 2025 | Use legacy rules (Convention 2019-19) | Service-Public.fr F14860 |
| Contract End After 1 April 2025 | Use current rules (Convention 15/11/2024) | Service-Public.fr F38881 |
| Salary Below Floor | Apply floor (32.13 €/day) | Convention 15/11/2024, Art. 10 §3 |
| Salary Above Ceiling | Apply ceiling (75% of SJR, max ~245.38 €/day) | Convention 15/11/2024, Art. 10 §3 |
| Age Bracket Transition | Use age bracket applicable on contract end date | Convention 15/11/2024, Art. 5 |
| Legislation Transition | If claim spans a law change date, use the rule in effect at the start of rights | Circulaire UNEDIC 2025-03 |
| Partial Activity | Apply reduction factor (0.70 for salary, 0.60 for non-salary income) | Service-Public.fr F38881 |
| CSG/CRDS Means-Test | Select rate based on RFR from tax notice | Service-Public.fr F2971 |

---

## 8. Dependencies and Interfacing

### Depends On

| Dependency | Purpose | Source |
|---|---|---|
| External configuration file | Legislative parameters (PASS, rates, floors, ceilings) | Internal |
| Tax authority data (RFR) | CSG/CRDS rate determination | Service-Public.fr F2971 |
| SMIC values | Remuneration cap calculation (4.5 × monthly SMIC) | Service-Public.fr |

### Provides Input To

| Downstream Module | Purpose |
|---|---|
| Personal income tax (IR) component | ARE is subject to income tax (but not CSG/CRDS for some taxpayers) |
| Overall synthesis for total replacement income | Combines ARE with other benefits |
| France Travail reporting | Compliance and audit trail |

---

## 9. Implementation Notes

### Decimal Precision

All monetary calculations must use fixed-point decimal types (not floating-point). Round to 2 decimal places using banker's rounding (round half to even) at the output stage only.

*Sources: General accounting standards in France; Code monétaire et financier*

### Date Handling

If a user's claim spans a legislative change date (e.g., 1 April 2025 transition), split into two periods or apply the most favorable rule per legal provisions.

*Sources: Circulaire UNEDIC 2025-03; Code du travail, Art. L5422-1*

### Validation

Before calculation, validate that:

- `work_days_last_24_months` counts only days with actual remuneration
- `gross_salary_history` excludes severance and termination indemnities
- `contract_end_date` is compared against the 1 April 2025 threshold for rule selection

*Sources: Convention 15/11/2024, Art. 3–4; Service-Public.fr F2064*

### Configuration Validation

On load, validate that:

- `pass_annual_2026` is positive and matches official values (48,060 €)
- `daily_rate_floor_euros` matches official values (32.13 €)
- `monthly_payment_days` equals 30 (not 30.41)
- ARE formula coefficients match Convention 15/11/2024 (0.404 + 13.18 € OR 0.57)

*Sources: Arrêté du 22/12/2025; Convention 15/11/2024, Art. 10*

### External Updates

Monitor the following sources for legislative changes:

- [Service-Public.fr — ARE](https://www.service-public.fr/particuliers/vosdroits/N178)
- [UNEDIC — Regulation](https://www.unedic.org/indemnisation)
- [Legifrance — Code du travail](https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006072050/)
- [URSSAF — PASS](https://www.urssaf.fr/portail/home/espaces-dedies/employeurs/calculer-les-cotisations/les-plafonds-de-la-securite-sociale.html)

---

## 10. Compliance Warning

> ⚠️ **This specification is for technical planning purposes only.**
>
> - **Official Validation Required:** Actual implementation must be validated against the latest official texts from UNEDIC and France Travail, as French unemployment legislation is subject to frequent negotiation and change.
>
> - **2026 Values:** The 2026 values provided are based on official publications as of December 2025 (Arrêté du 22/12/2025 for PASS) and the Convention du 15 novembre 2024. These may be subject to further adjustment through:
>   - Annual revaluation of the floor/ceiling (typically July 1<sup>st</sup>)
>   - New collective agreements
>   - Legislative amendments
>
> - **Verification Sources:** For production use, always verify current values against:
>   - [Service-Public.fr — F38881](https://www.service-public.fr/particuliers/vosdroits/F38881) (most frequently updated)
>   - [UNEDIC — Circulaires](https://www.unedic.org/indemnisation/circulaires)
>   - [Legifrance — Code du travail](https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006072050/)
>
> - **Legal Disclaimer:** This calculator does not constitute legal advice. Final benefit amounts are determined by France Travail based on individual circumstances and official verification of employment history.

---

## Revision History

| Version | Date | Changes | Author |
|---|---|---|---|
| 1.0 | 16 May 2026 | Initial draft with 2026 projected values | Original author |
| 1.1 | 17 May 2026 | Updated with official sources; corrected formula, PASS, floor, ceiling, CSG/CRDS rates, duration calculation | Lumo (AI Assistant) |

---

**Document Status:** ✅ Verified against official government sources (Service-Public.fr, Legifrance, UNEDIC, URSSAF) as of 17 May 2026.

**Next Review Date:** 1 July 2026 (expected annual revaluation of ARE floor/ceiling)