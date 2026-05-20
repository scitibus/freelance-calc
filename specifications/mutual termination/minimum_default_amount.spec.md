# Technical Specification: Legal Minimum Mutual Termination Indemnity Component

| Metadata | |
|---|---|
| **Date** | 20 May 2026 |
| **Version** | 1.1 (Corrected — No 8-month threshold) |
| **Context** | Calculation of statutory minimum indemnity under French Labor Law for Rupture Conventionnelle |
| **Scope** | Computes the legal minimum indemnity per Articles L1234-9, R1234-1, R1234-2, R1234-4 of the Code du Travail |

---

## 1. Overview

This component calculates the statutory minimum financial compensation for a **Rupture Conventionnelle** (mutual termination agreement) under French Labor Law.

> **Critical Correction:** Unlike *licenciement* (dismissal), there is **NO minimum seniority requirement** for rupture conventionnelle. The indemnity is calculated proportionally from the first day of employment.

### Legal Basis

| Reference | Description |
|---|---|
| Article L1237-13 | Indemnity cannot be less than the legal minimum |
| Article L1234-9 | Defines the calculation formula (1/4 then 1/3) |
| Ministry of Labour Circular DGT n° 2009-04, §5.3 | Confirms no seniority condition applies to rupture conventionnelle |

---

## 2. Input Data Requirements

| Parameter | Type | Description | Validation Rules |
|---|---|---|---|
| `gross_monthly_salary` | `Decimal` | Reference gross monthly salary | Must be > 0 |
| `seniority_years` | `Float` | Total continuous service in full years | Must be ≥ 0 |
| `seniority_months` | `Integer` | Additional months beyond full years (0–11) | Must be ≥ 0 and ≤ 11 |
| `salary_history` | `Array<Decimal>` | Optional: Last 12 months' gross salaries | Required for automatic reference salary computation |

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

Per **Article R1234-4**, the reference salary is the most favorable of:

| Option | Description |
|---|---|
| **12-month average** | Monthly average over twelve months preceding notification |
| **3-month average** | Monthly average over three months preceding notification |

If seniority < 12 months, compute over actual employment period.

```
reference_salary = MAX(average_12_months, average_3_months)
```

### 3.2. Legal Minimum Indemnity Formula

Per **Article L1234-9** and **Article R1234-2**:

```
Y_fraction = total_seniority_months / 12

Y_10   = MIN(Y_fraction, 10)
Y_gt10 = MAX(0, Y_fraction - 10)

I_legal = (S × 1/4 × Y_10) + (S × 1/3 × Y_gt10)
```

**Where:**

| Variable | Description |
|---|---|
| `S` | Reference Monthly Gross Salary |
| `Y_10` | Years up to 10 (fractional) |
| `Y_gt10` | Years beyond 10 (fractional) |

> **No minimum threshold:** Formula applies from **0 months** seniority.

### 3.3. Fractional Years Calculation

Per **Article R1234-1**, linear method with decimals preserved:

| Period | Fraction |
|---|---|
| 6 months | 0.5 years (not rounded) |
| 18 months | 1.5 years |
| 1 year 6 months | 1.5 years |

Final amount rounded to **2 decimal places** for currency.

---

## 4. Test Cases

### Test Case 1: Zero Seniority

**Input:**

```
gross_monthly_salary: 3000.00
seniority_years: 0
seniority_months: 0
```

**Expected Output:**

```
reference_salary: 3000.00
total_seniority_fraction: 0.0
legal_indemnity_gross: 0.00
calculation_breakdown:
  years_up_to_10: 0.0
  years_beyond_10: 0.0
  months_equivalent: 0.0
```

---

### Test Case 2: Less Than 8 Months (Previously Incorrect — Now Valid)

**Input:**

```
gross_monthly_salary: 3000.00
seniority_years: 0
seniority_months: 6
```

**Expected Output:**

```
reference_salary: 3000.00
total_seniority_fraction: 0.5
legal_indemnity_gross: 375.00
```

**Calculation:**

```
Y_fraction = 6/12 = 0.5
Y_10 = 0.5
Y_gt10 = 0
I_legal = 3000 × 1/4 × 0.5 = 375.00
months_equivalent = 0.125
```

---

### Test Case 3: Exactly 8 Months (Boundary Test)

**Input:**

```
gross_monthly_salary: 3000.00
seniority_years: 0
seniority_months: 8
```

**Expected Output:**

```
reference_salary: 3000.00
total_seniority_fraction: 0.6667
legal_indemnity_gross: 500.00
```

**Calculation:**

```
Y_fraction = 8/12 = 0.6667
Y_10 = 0.6667
I_legal = 3000 × 1/4 × 0.6667 = 500.00
```

---

### Test Case 4: 1 Year Seniority

**Input:**

```
gross_monthly_salary: 3000.00
seniority_years: 1
seniority_months: 0
```

**Expected Output:**

```
reference_salary: 3000.00
total_seniority_fraction: 1.0
legal_indemnity_gross: 750.00
```

**Calculation:**

```
Y_fraction = 1.0
I_legal = 3000 × 1/4 × 1.0 = 750.00
months_equivalent = 0.25
```

---

### Test Case 5: 5 Years Seniority

**Input:**

```
gross_monthly_salary: 3000.00
seniority_years: 5
seniority_months: 0
```

**Expected Output:**

```
reference_salary: 3000.00
total_seniority_fraction: 5.0
legal_indemnity_gross: 3750.00
```

**Calculation:**

```
Y_fraction = 5.0
I_legal = 3000 × 1/4 × 5.0 = 3750.00
months_equivalent = 1.25
```

---

### Test Case 6: 10 Years Seniority (Rate Change Boundary)

**Input:**

```
gross_monthly_salary: 3000.00
seniority_years: 10
seniority_months: 0
```

**Expected Output:**

```
reference_salary: 3000.00
total_seniority_fraction: 10.0
legal_indemnity_gross: 7500.00
```

**Calculation:**

```
Y_fraction = 10.0
Y_10 = 10.0
Y_gt10 = 0
I_legal = 3000 × 1/4 × 10.0 = 7500.00
months_equivalent = 2.5
```

---

### Test Case 7: 12 Years 6 Months Seniority (Above 10-Year Threshold)

**Input:**

```
gross_monthly_salary: 3000.00
seniority_years: 12
seniority_months: 6
```

**Expected Output:**

```
reference_salary: 3000.00
total_seniority_fraction: 12.5
legal_indemnity_gross: 10000.00
```

**Calculation:**

```
Y_fraction = 12.5
Y_10 = 10.0
Y_gt10 = 2.5
I_legal = (3000 × 1/4 × 10.0) + (3000 × 1/3 × 2.5)
        = 7500.00 + 2500.00
        = 10000.00
months_equivalent = 3.333
```

---

### Test Case 8: 20 Years Seniority (Long Tenure)

**Input:**

```
gross_monthly_salary: 5000.00
seniority_years: 20
seniority_months: 0
```

**Expected Output:**

```
reference_salary: 5000.00
total_seniority_fraction: 20.0
legal_indemnity_gross: 20000.00
```

**Calculation:**

```
Y_fraction = 20.0
Y_10 = 10.0
Y_gt10 = 10.0
I_legal = (5000 × 1/4 × 10.0) + (5000 × 1/3 × 10.0)
        = 12500.00 + 16666.67
        = 29166.67
months_equivalent = 5.833
```

---

### Test Case 9: Variable Salary (3-Month Average More Favorable)

**Input:**

```
gross_monthly_salary: null (to be computed)
seniority_years: 3
seniority_months: 0
salary_history: [4000, 4200, 4500, 4500, 4500, 4500, 4500, 4500, 4500, 4500, 4500, 4500]
```

**Expected Output:**

```
reference_salary: 4500.00  (3-month avg: 4500, 12-month avg: 4475)
total_seniority_fraction: 3.0
legal_indemnity_gross: 3375.00
```

**Calculation:**

```
3-month avg  = (4500+4500+4500)/3 = 4500
12-month avg = (4000+4200+4500×10)/12 = 4475
reference_salary = MAX(4500, 4475) = 4500
I_legal = 4500 × 1/4 × 3.0 = 3375.00
```

---

### Test Case 10: Fractional Months Precision

**Input:**

```
gross_monthly_salary: 4000.00
seniority_years: 0
seniority_months: 3
```

**Expected Output:**

```
reference_salary: 4000.00
total_seniority_fraction: 0.25
legal_indemnity_gross: 300.00
```

**Calculation:**

```
Y_fraction = 3/12 = 0.25
I_legal = 4000 × 1/4 × 0.25 = 300.00
```

---

## 5. Output Specifications

```json
{
  "reference_salary": 3000.00,
  "seniority_years": 12,
  "seniority_months": 6,
  "total_seniority_fraction": 12.5,
  "calculation_breakdown": {
    "legal_minimum": {
      "formula_applied": "1/4 for first 10y, 1/3 for remainder",
      "years_up_to_10": 10.0,
      "years_beyond_10": 2.5,
      "amount": 10000.00,
      "months_equivalent": 3.333
    }
  },
  "legal_indemnity_gross": 10000.00,
  "currency": "EUR",
  "warning_flags": []
}
```

### Output Fields

| Field | Description |
|---|---|
| `reference_salary` | Reference monthly gross salary used |
| `seniority_years` | Input full years |
| `seniority_months` | Input additional months |
| `total_seniority_fraction` | Computed fractional seniority |
| `calculation_breakdown.legal_minimum` | Full legal calculation details |
| `legal_indemnity_gross` | Calculated legal minimum indemnity |
| `currency` | EUR |
| `warning_flags` | Data quality warnings (if any) |

---

## 6. Sources and References

| Reference | Subject | URL |
|---|---|---|
| Article L1234-9 | Legal severance indemnity formula | [legifrance.gouv.fr](https://www.legifrance.gouv.fr) |
| Article R1234-1 | Proportional calculation for incomplete years | [legifrance.gouv.fr](https://www.legifrance.gouv.fr) |
| Article R1234-2 | Minimum amounts (1/4 then 1/3) | [legifrance.gouv.fr](https://www.legifrance.gouv.fr) |
| Article R1234-4 | Reference salary determination | [legifrance.gouv.fr](https://www.legifrance.gouv.fr) |
| Article L1237-13 | Rupture conventionnelle minimum | [legifrance.gouv.fr](https://www.legifrance.gouv.fr) |
| DGT Circular 2009-04 §5.3 | No seniority condition for rupture conventionnelle | [travail-emploi.gouv.fr](https://travail-emploi.gouv.fr) |
| Service-Public.fr F31539 | Official rupture conventionnelle guide | [service-public.fr](https://www.service-public.fr) |

---

## 7. Change Log

| Version | Date | Changes |
|---|---|---|
| 1.0 | 2026-05-16 | Initial draft (incorrect 8-month threshold) |
| 1.1 | 2026-05-20 | Removed 8-month threshold per official government guidance; added comprehensive test cases; removed tax/social contribution sections |

---

## 8. Important Notes

- **No 8-month threshold:** This component calculates indemnity from day 1 of employment. The 8-month rule applies only to *licenciement*, not *rupture conventionnelle*.
- **Proportional calculation:** Even with 1 month of seniority, the formula applies: `S × 1/4 × (1/12)`
- **Integration:** When combined with collective agreement calculators (e.g., SYNTEC), the final indemnity is `MAX(legal_indemnity_gross, conventional_indemnity_gross)`
- **Tax/Social contributions:** Excluded from this component per specification requirements. Handle downstream if needed.
