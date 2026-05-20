# Detailed Output Specification Explanation

This document describes each field in the output JSON of the Tax and Social Contributions component, providing rationale for its existence and precise calculation logic.

---

## Top-Level Fields

### `gross_indemnity`

The total gross indemnity amount passed as input. This is the raw figure produced by the Legal or Conventional indemnity calculator.

It appears in the output for traceability: every downstream consumer (payroll, HR, employee) can verify which amount this fiscal treatment applies to, without needing to cross-reference another system.

---

### `legal_or_conventional_min`

The higher of the legal minimum and the conventional minimum indemnity. This is the pivotal threshold for nearly every calculation in this component. It determines:

- **Where the CSG/CRDS base starts** (everything above this line)
- **Where the forfait social base starts** (same line)
- **One of the three prongs** of the income tax exemption

Including it in the output lets consumers understand why certain portions are taxed or exempt without re-computing the minimum themselves.

---

### `fiscal_year`

The calendar year the configuration applies to. Since PASS values, rates, and multipliers change annually, this field guarantees that the consumer knows which fiscal regime was applied. A 2025 configuration would produce different thresholds than 2026. If someone archives the output and reviews it two years later, this field removes ambiguity.

---

## `income_tax` Object

### `exemption_base`

The raw result of the three-pronged MAX operation **before** the absolute cap is applied:

```
MAX(
  legal_or_conventional_min,
  0.5 × gross_indemnity,
  2 × pass_annual
)
```

This field is **diagnostic**. It shows which of the three prongs "won" and what the exemption would be if there were no absolute cap. Without it, debugging why a particular exemption amount was chosen would require manually re-running the three comparisons.

---

### `absolute_cap`

The value of `6 × pass_annual`. This is the hard ceiling imposed by Article 80 duodecies CGI. Even if the exemption base is enormous (say, a very high indemnity where 50% of it far exceeds 6× PASS), the exemption cannot go above this line. Including it in the output makes the cap visible and auditable.

---

### `exempt_amount`

The actual portion of the indemnity that will **not** be subject to income tax:

```
MIN(exemption_base, absolute_cap)
```

But also bounded by `gross_indemnity` itself — you cannot exempt more than the total amount. So the precise formula is:

```
exempt_amount = MIN(MIN(exemption_base, absolute_cap), gross_indemnity)
```

This is the number the payroll system uses to determine what to exclude from the employee's taxable income declaration.

---

### `taxable_amount`

What remains after the exemption:

```
MAX(0, gross_indemnity - exempt_amount)
```

This is the amount the employee must declare as income on their tax return. If this is positive, the employee may opt for the **système du quotient** (quartering system) to spread the tax impact over four years, mitigating the progressive bracket effect.

---

### `note`

A human-readable explanation of the result. This is not for machines — it's for HR administrators, employees, or anyone reviewing the output who needs a plain-language summary of why the numbers came out the way they did. It should reference which prong determined the exemption base and whether the absolute cap was hit.

---

## `social_contributions` Object

### `exempt_amount`

The portion of the indemnity that is **not** subject to *cotisations sociales* (employee-side social charges like health insurance, retirement, unemployment contributions).

The calculation is conditional:

**If** `gross_indemnity > 10 × pass_annual`:
- `exempt_amount = 0` (the nuclear option — everything becomes taxable)

**Otherwise:**
- `exempt_amount = MIN(legal_or_conventional_min, gross_indemnity) + MIN(gross_indemnity - legal_or_conventional_min, 2 × pass_annual)`

The first term covers the minimum indemnity (always exempt). The second term covers the supra-legal/supra-conventional surplus, but only up to `2 × pass_annual`.

---

### `taxable_amount`

The mirror: `MAX(0, gross_indemnity - exempt_amount)`.

This is the base on which standard social contribution rates (around 22% employee-side) would be applied by the payroll system. This component does **not** compute the actual contribution amounts for standard *cotisations* — that's the payroll engine's job — but it identifies the base.

---

### `csg_crds_base`

The base amount on which CSG and CRDS are calculated. This is specifically:

```
MAX(0, gross_indemnity - legal_or_conventional_min)
```

This is **subtly different** from `taxable_amount` for social contributions. The social contributions exemption has a `2 × pass_annual` cap on the supra-legal portion, which can make `taxable_amount` larger than `csg_crds_base`. But CSG/CRDS applies to the entire supra-minimum portion regardless of the 2× PASS social exemption cap. This distinction matters in practice: an indemnity could be partially exempt from *cotisations sociales* but still fully subject to CSG/CRDS on the supra-legal part.

---

### `csg_crds_amount`

The total CSG + CRDS deduction:

```
csg_crds_base × (csg_deductible_rate + csg_non_deductible_rate + crds_rate)
```

Using 2026 rates: `base × (0.068 + 0.024 + 0.005) = base × 0.097`

This amount is deducted from the employee's payment. The deductible portion of CSG (6.8%) reduces the employee's taxable income for income tax purposes, while the non-deductible CSG (2.4%) and CRDS (0.5%) do not. The output combines them into a single deduction for simplicity, but the breakdown is available in the configuration if needed.

---

### `note`

Human-readable explanation covering whether the 10× PASS threshold was triggered and how the CSG/CRDS base was determined.

---

## `employer_contribution` Object

### `base`

The portion of the indemnity that is **simultaneously**:

1. Exempt from employee social contributions (it falls within the `exempt_amount` for social contributions)
2. Above the `legal_or_conventional_min`

In formula terms:

```
MAX(0, exempt_amount - legal_or_conventional_min)
```

This is the "sweet spot" where the indemnity escapes employee-side *cotisations* but is still supra-legal. The legislature decided this zone should carry an employer-only levy to prevent excessive exemption stacking.

---

### `rate`

The *forfait social* rate, loaded from configuration (20% as of 2026). Displayed in the output so the consumer can verify which rate was applied without consulting the config file separately.

---

### `amount`

```
base × rate
```

This is an **employer-only** cost, paid on top of the gross indemnity. It does **not** reduce the employee's payment. It appears in the output because the employer needs to budget for it, and the HR system needs to record it as a separate charge.

---

### `note`

Explains what the *forfait social* is and why it applies (or why it doesn't, if the base is zero).

---

## `net_to_employee_estimate`

```
gross_indemnity - csg_crds_amount
```

This is an **estimate**, not a definitive net amount. It subtracts only CSG/CRDS because those are the only employee-side deductions this component can reliably compute. The actual net payment depends on:

- Whether standard *cotisations sociales* apply to the `taxable_amount` (computed by the payroll engine using the employee's specific contribution rates)
- The employee's personal income tax situation (withholding rate, family quotient, etc.)
- Any other deductions specific to the employee or company

The word "estimate" in the field name is deliberate and important. Presenting this as a definitive net amount would be misleading.

---

## `warnings`

An array of strings flagging anomalies or edge conditions encountered during calculation.

### Possible Values

| Warning | Meaning |
|---|---|
| `INDMNITY_BELOW_MIN` | `gross_indemnity < legal_or_conventional_min` — invalid input, calculations adjusted |
| `TEN_PASS_THRESHOLD_EXCEEDED` | Indemnity exceeds 10× PASS — full social contributions apply |
| `ABSOLUTE_CAP_APPLIED_IR` | The 6× PASS cap reduced the income tax exemption |
| `CONFIG_YEAR_MISMATCH` | The config year doesn't match the expected fiscal year |
| `MISSING_PREVIOUS_YEAR_SALARY` | Needed for the 50% prong comparison but not provided — that prong defaults to 0 |

> **Note:** Warnings are informational. They do not stop calculation but ensure auditability.
