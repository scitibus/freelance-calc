# Technical Specification: French Unemployment Benefits Calculator (France Travail)

**Date:** 16 May 2026
**Context:** Calculation of *Allocation d'Aide au Retour à l'Emploi* (ARE) for employees under the French unemployment insurance scheme managed by France Travail (formerly Pôle Emploi), governed by UNEDIC regulations.
**Scope:** Computes the daily ARE rate and estimated monthly benefit based on the employee's gross salary history and work duration. Receives `contract_end_date`, `gross_salary_history`, `work_days_last_24_months`, `age`, and `contract_type`; outputs `daily_rate`, `estimated_monthly_amount`, `max_duration_days`, and eligibility status.

---

## 1. Overview

This component calculates unemployment benefits (ARE) in France. The calculation logic depends on the user's employment history, salary base, and the specific legislative period applicable at the time of the claim. All variable thresholds, rates, and rules are externalized in a configuration file to ensure maintainability and adaptability to legislative changes.

### Scope Constraints

- **Target Profile:** Employees eligible for ARE under France Travail.
- **Country:** France.
- **Year:** Based on UNEDIC Agreement parameters (configurable).
- **Exclusions:** This component does **not** handle partial activity benefit adjustments, seasonal worker aggregation, or income tax on benefits — those are handled by downstream modules.

---

## 2. Regulatory Context & Sources

The calculation logic adheres to the following legal frameworks:

- **Unemployment Insurance Code** (*Code de l'assurance chômage*): Provisions regarding ARE.
- **UNEDIC Agreements**: Collective agreements defining rules for unemployment insurance (e.g., Agreement No. 2023-10 regarding the reform effective 2024).
- **France Travail Guidelines**: Operational rules for eligibility and daily rate calculation.

**Key Sources for Verification:**
- [Service-Public.fr — "Calcul du montant de l'allocation d'aide au retour à l'emploi (ARE)"](https://www.service-public.fr)
- [UNEDIC — "Règlement d'assurance chômage"](https://www.unedic.org)
- [Legifrance — Code de l'assurance chômage, Articles L5422-1 et suivants](https://www.legifrance.gouv.fr)

---

## 3. Input Data Requirements

| Parameter | Type | Description | Validation Rules |
| :--- | :--- | :--- | :--- |
| `contract_end_date` | `Date` | End date of the last employment contract. | Must be a valid date. |
| `gross_salary_history` | `Array<Decimal>` | List of daily gross salaries (*Salaire Brut Journalier*) for the reference period (typically last 12 months). | Must contain > 0 entries. |
| `work_days_last_24_months` | `Integer` | Number of days worked in the last 24 months. | Must be ≥ 0. |
| `age` | `Integer` | User's age at the date of claim (derived from date of birth). | Must be ≥ 18. |
| `contract_type` | `Enum` (`FULL_TIME`, `PART_TIME`) | Type of employment contract. | Required. |

---

## 4. Configuration File

All legislative constants are stored externally in a configuration file updated without code changes.

| Key | Description | Example Value |
| :--- | :--- | :--- |
| `legislation_version` | Version identifier for the applicable rules | `"2024-01"` |
| `effective_date` | Date the legislation became effective | `"2024-01-01"` |
| `reference_period_months` | Number of months in the reference period | `12` |
| `eligibility.min_work_days_required` | Minimum days worked in last 24 months to be eligible | `130` |
| `eligibility.max_age_threshold` | Age threshold for standard calculation (null = none) | `null` |
| `calculation.daily_rate_percentage_fixed` | Fixed percentage of daily gross salary | `0.404` |
| `calculation.daily_rate_percentage_variable` | Variable percentage applied above the social security cap | `0.57` |
| `calculation.social_security_daily_cap` | Daily cap for social security contributions used in the variable part | `125.00` |
| `calculation.daily_rate_floor_euros` | Minimum daily benefit amount | `29.41` |
| `calculation.daily_rate_ceiling_euros` | Maximum daily benefit amount | `125.00` |
| `deduction.housing_allowance_offset` | Whether housing allowance reduces ARE | `true` |
| `deduction.partial_activity_reduction_factor` | Reduction factor for partial activity | `0.7` |
| `deduction.csg_crds_rate` | CSG/CRDS deduction rate on benefits | `0.097` |

---

## 5. Calculation Logic

### Step 1: Validate Eligibility

```
IF work_days_last_24_months < eligibility.min_work_days_required:
    RETURN status = "INELIGIBLE"
```

### Step 2: Determine Reference Period

The reference period is the last `reference_period_months` prior to `contract_end_date`.

### Step 3: Calculate Average Daily Gross Salary (SJ)

```
total_gross_salary = SUM(gross_salary_history in reference_period)
total_days_in_period = COUNT_DAYS(reference_period)
average_daily_gross_salary = total_gross_salary / total_days_in_period
```

> **Note:** UNEDIC typically uses a divisor of 30.41 for monthly-to-daily conversion, or exact days worked depending on the specific rule.

### Step 4: Apply Legislative Formula

The standard French formula:
```
ARE_daily = (fixed_rate × SJ) + (variable_rate × (SJ - social_security_daily_cap))
```

Implementation:

```
taxable_base_for_variable_part = MAX(0, average_daily_gross_salary - calculation.social_security_daily_cap)

fixed_component = average_daily_gross_salary × calculation.daily_rate_percentage_fixed
variable_component = taxable_base_for_variable_part × calculation.daily_rate_percentage_variable

raw_daily_benefit = fixed_component + variable_component
```

### Step 5: Apply Floor and Ceiling

```
final_daily_benefit = MAX(calculation.daily_rate_floor_euros, raw_daily_benefit)
final_daily_benefit = MIN(final_daily_benefit, calculation.daily_rate_ceiling_euros)
```

### Step 6: Calculate Monthly Benefit

```
estimated_monthly_benefit = final_daily_benefit × 30.41
```

> **Note:** France uses 30.41 days as the standard month for ARE payment calculations.

### Step 7: Calculate Maximum Duration

Duration depends on age and work history:

| Age Bracket | Duration Factor | Max Days |
| :--- | :--- | :--- |
| < 53 years | `work_days × 0.5` | 365 |
| 53 – 56 years | `work_days × 0.6` | 540 |
| ≥ 57 years | `work_days × 0.7` | 720 |

```
max_duration_days = MIN(work_days_last_24_months × duration_factor, max_days_for_age_bracket)
```

---

## 6. Output Specifications

The component shall return a structured JSON object containing:

```json
{
  "status": "ELIGIBLE",
  "daily_rate": 57.42,
  "estimated_monthly_amount": 1745.00,
  "max_duration_days": 365,
  "net_monthly_after_csg_crds": 1575.00,
  "currency": "EUR",
  "calculation_date": "2026-05-16"
}
```

### Output Fields

| Field | Description |
| :--- | :--- |
| `status` | Eligibility status: `"ELIGIBLE"` or `"INELIGIBLE"` |
| `daily_rate` | Daily ARE benefit amount |
| `estimated_monthly_amount` | Estimated monthly ARE (daily_rate × 30.41) |
| `max_duration_days` | Maximum number of days benefits can be received |
| `net_monthly_after_csg_crds` | Estimated monthly amount after CSG/CRDS deduction |
| `currency` | Currency code (EUR) |
| `calculation_date` | Date of the calculation |

---

## 7. Edge Cases

| Case | Behavior |
| :--- | :--- |
| **Insufficient Work Days** | Return `status = "INELIGIBLE"` with reason. |
| **Below Floor** | If raw daily benefit < `daily_rate_floor_euros`, use the floor. |
| **Above Ceiling** | If raw daily benefit > `daily_rate_ceiling_euros`, use the ceiling. |
| **Very High Salary** | Benefit capped at `daily_rate_ceiling_euros`. |
| **Age Bracket Transition** | Use the age bracket applicable on the claim date. |
| **Legislation Transition** | If the claim spans a law change date, use the rule in effect at the start of rights. |

---

## 8. Dependencies and Interfacing

- **Depends on:** External configuration file for legislative parameters.
- **Provides input to:**
  - Personal income tax (IR) component — ARE is subject to income tax.
  - Overall synthesis for total replacement income.

---

## 9. Implementation Notes

- **Decimal precision:** All monetary calculations must use fixed-point decimal types (not floating-point). Round to 2 decimal places using banker's rounding at the output stage only.
- **Date handling:** If a user's claim spans a legislative change date, split into two periods or apply the most favorable rule per legal provisions.
- **Validation:** Before calculation, validate that `work_days_last_24_months` counts only days with actual remuneration.
- **Configuration validation:** On load, validate that all required configuration keys are present and that rate values are within expected ranges.

---

> **Compliance Warning:** This specification is for technical planning purposes. Actual implementation must be validated against the latest official texts from UNEDIC and France Travail, as French unemployment legislation is subject to frequent negotiation and change.