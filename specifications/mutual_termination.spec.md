# Technical Specification: Employment Benefits Estimation Component (SYNTEC Cadres)

**Date:** 16 May 2026
**Context:** Calculation of *Indemnité de Rupture Conventionnelle* (Conventional Termination Indemnity) for *Cadres* (Executives) under the French SYNTEC Collective Bargaining Agreement (*Convention Collective Nationale des Entreprises de Conseil et de Technologies de l'Information*).
**Scope:** Computes the legal minimum indemnity and the SYNTEC conventional indemnity, returning the higher of the two. Receives `gross_monthly_salary`, `seniority_years`, `seniority_months`, and `salary_history`; outputs `final_indemnity_gross` with full calculation breakdown.

---

## 1. Overview

This component is designed to estimate the financial compensation due to an employee upon a *Rupture Conventionnelle* (mutual termination agreement). The calculation must adhere to French Labor Law (*Code du Travail*) and the specific provisions of the SYNTEC Collective Agreement.

The system must calculate the **legal minimum indemnity** and the **conventional indemnity**, returning the **higher of the two** as the mandatory minimum payout. While parties may negotiate a higher amount, this component calculates the statutory floor.

### Scope Constraints

- **Target Profile:** *Cadres* (Executives).
- **Collective Agreement:** SYNTEC (IDCC 1486).
- **Jurisdiction:** France.
- **Exclusions:** This component does **not** calculate notice period indemnities (*indemnité compensatrice de préavis*), paid leave indemnities (*indemnité compensatrice de congés payés*), or specific company-level bonuses unless explicitly configured as part of the "Reference Salary."

---

## 2. Input Data Requirements

The component requires the following validated inputs:

| Parameter | Type | Description | Validation Rules |
| :--- | :--- | :--- | :--- |
| `gross_monthly_salary` | `Decimal` | The reference gross monthly salary. | Must be > 0. Must represent the average of the last 12 months (or 3 months if better for the employee). Includes base salary, regular bonuses, and overtime. |
| `seniority_years` | `Float` | Total continuous service duration in years. | Must be >= 0. Fractional years must be preserved for calculation (e.g., 3.5 years). |
| `seniority_months` | `Integer` | Additional months beyond full years. | Optional if `seniority_years` is precise. Used for rounding logic. |
| `salary_history` | `Array` | (Optional) List of monthly gross salaries for the last 12 months. | Required if the system needs to calculate the average automatically. |

---

## 3. Calculation Logic

The calculation follows a hierarchical logic: **Legal Minimum vs. Conventional Minimum**. The final result is the **maximum** of these two values.

### 3.1. Reference Salary Determination

Before applying formulas, the `reference_salary` must be normalized.

- **Standard Rule:** Average of the last 12 months of gross remuneration.
- **Alternative Rule:** If the average of the last 3 months is higher, use the 3-month average (favorable to the employee principle).
- **Components:** Base salary, regular bonuses, commissions, and overtime.
- **Exclusions:** One-off bonuses not tied to regular performance, expense reimbursements.

### 3.2. Legal Minimum Indemnity (*Indemnité Légale*)

Based on **Article L. 1234-9** of the French Labor Code.

**Formula:**

```
I_legal = (S × 1/4 × Y_10) + (S × 1/3 × Y_>10)
```

Where:

- `S` = Reference Monthly Gross Salary.
- `Y_10` = Number of years of service up to 10 years.
- `Y_>10` = Number of years of service exceeding 10 years.

#### Rounding Rule

Seniority is calculated in full years. Any fraction of a year is rounded up to the next full year for the purpose of this calculation (e.g., 3 years and 2 months counts as 4 years).

> **Note:** Some interpretations calculate fractions linearly, but the strict legal interpretation for the minimum often rounds up to the nearest month or year depending on specific judicial precedents. For this spec, we adopt the **linear calculation method** (fractional years are kept as decimals) as it is the standard for modern payroll engines, unless a specific "round up" flag is enabled.

> **Correction for Spec:** The standard legal practice is to calculate based on the exact duration in months, then convert to years.

```
TotalMonths = Years × 12 + Months
YearsFraction = TotalMonths / 12
```

Apply formula using `YearsFraction`.

### 3.3. Conventional Minimum Indemnity (*Indemnité Conventionnelle SYNTEC*)

Based on the SYNTEC Collective Agreement (**Article 12.2** or equivalent current provision for *Cadres*).

**Formula:**

```
I_syn = S × 1/3 × Y_total
```

Where:

- `S` = Reference Monthly Gross Salary.
- `Y_total` = Total years of seniority (including fractions).

#### Cap Rule

The SYNTEC agreement historically caps this indemnity at **12 months** of gross salary for *Cadres*.

> **Constraint:** If `(S × 1/3 × Y_total) > (S × 12)`, then `I_syn = S × 12`.

### 3.4. Final Determination

The component must output the higher value:

```
I_final = max(I_legal, I_syn)
```

**Logic Flow:**

1. Calculate `I_legal` using the tiered rate (1/4 for first 10 years, 1/3 thereafter).
2. Calculate `I_syn` using the flat rate (1/3) with a 12-month cap.
3. Compare and select the maximum.

---

## 4. Edge Cases and Special Scenarios

### 4.1. Seniority Less Than 1 Year

- **Legal:** No indemnity is due if seniority < 1 year (unless specific company policy applies, but the law sets the floor at 1 year).
- **SYNTEC:** The agreement generally requires at least 1 year of seniority to trigger the indemnity.
- **Action:** If `seniority_years < 1.0`, return **0**.

### 4.2. High Earners (*Plafond de la Sécurité Sociale*)

The calculation uses Gross Salary **without a ceiling** for the *Rupture Conventionnelle* indemnity itself (unlike some other severance types). However, the tax exemption limit (see [Section 5](#5-output-specifications)) is capped. The calculation component should output the gross amount; tax logic is a separate downstream module.

### 4.3. Fractional Years Precision

The system must handle floating-point precision carefully.

> **Example:** 10 years and 6 months = 10.5 years.

**Legal Formula Application:**

1. First 10 years: `10 × 0.25 = 2.5` months salary.
2. Remaining 0.5 years: `0.5 × 0.333... = 0.166...` months salary.
3. **Total:** ~2.66 months salary.

### 4.4. Dismissal vs. Mutual Termination

This component is strictly for *Rupture Conventionnelle*. If the scenario is a *Licenciement* (Dismissal), the calculation is identical for the *indemnité légale*, but the *indemnité conventionnelle* might differ slightly in application or negotiation context. The system must flag if the input context is not "Mutual Termination".

---

## 5. Output Specifications

The component shall return a structured JSON object containing:

```json
{
  "reference_salary": 5000.00,
  "seniority_years": 12.5,
  "calculation_breakdown": {
    "legal_minimum": {
      "formula_applied": "1/4 for first 10y, 1/3 for remainder",
      "amount": 4583.33,
      "months_equivalent": 0.916
    },
    "synthetic_minimum": {
      "formula_applied": "1/3 per year (capped at 12)",
      "raw_amount": 5000.00,
      "capped_amount": 5000.00,
      "months_equivalent": 1.0,
      "cap_applied": false
    }
  },
  "final_indemnity_gross": 5000.00,
  "currency": "EUR",
  "tax_status_note": "Amount up to legal minimum is generally tax-exempt. Amounts above may be subject to specific social contributions.",
  "warning_flags": []
}
```

---

## 6. Tax and Social Contribution Notes (Non-Functional)

While the core component calculates the Gross Indemnity, the system must attach metadata regarding fiscal treatment:

- **Tax Exemption:** The portion of the indemnity up to the legal minimum (or the conventional minimum if higher) is generally exempt from income tax.
- **Social Contributions:** The portion exceeding the legal minimum is subject to specific social security contributions (CSG/CRDS) and potentially a specific employer contribution (40% on the exempt portion if it exceeds certain thresholds, though this is complex and varies).

> **Disclaimer:** The component must output a disclaimer: *"This calculation estimates the gross indemnity. Actual net payment depends on individual tax situations and current fiscal laws."*

---

## 7. Sources and References

The following legal texts and official sources form the basis of this specification. Developers must verify against the latest versions of these documents as French labor law is subject to frequent updates.

### Code du Travail (French Labor Code)

- **Article L. 1234-9:** Defines the minimum legal indemnity for dismissal/conventional rupture (1/4 month per year for first 10 years, 1/3 thereafter).
- **Article L. 1237-13:** Governs the *Rupture Conventionnelle* procedure and the requirement for the indemnity to be at least equal to the legal minimum.

### Convention Collective Nationale des Entreprises de Conseil et de Technologies de l'Information (SYNTEC - IDCC 1486)

- **Article 12.2** (or current equivalent): Specifies the indemnity for *Cadres* as 1/3 of monthly salary per year of seniority.
- **Specific Clause:** The cap of 12 months' salary for executives under SYNTEC.
- **Source Verification:** Official text available via [Legifrance.gouv.fr](https://www.legifrance.gouv.fr) or the Unitee (Union nationale des entreprises de conseil et de technologies de l'information).

### Service-Public.fr (Official Government Portal)

- **Page:** "Rupture conventionnelle : indemnité" (Fiche pratique F31539)
- **Content:** Confirms the calculation method, the comparison between legal and conventional minima, and the tax exemption rules.
- **URL:** [https://www.service-public.fr/particuliers/vosdroits/F31539](https://www.service-public.fr/particuliers/vosdroits/F31539)

### URSSAF (Social Security Collection Agency)

- **Documentation:** Guidelines on the social contributions applicable to severance pay and rupture conventionnelle indemnities.
- **Relevance:** Critical for determining the "net" vs "gross" distinction and the 40% employer contribution rule on exempt portions.

### Recent Updates (2024-2025 Context)

> **Note:** As of 2024/2025, the formulas for the legal minimum have remained stable, but the social security ceiling (*Plafond de la Sécurité Sociale*) changes annually, affecting the tax exemption threshold (though not the gross calculation of the indemnity itself).
>
> **Reference:** Annual decrees setting the *Plafond Annuel de la Sécurité Sociale* (PASS).

---

## 8. Implementation Constraints & Security

- **Precision:** All monetary calculations must use `Decimal` types (not floating point) to avoid rounding errors. Rounding to the cent (2 decimal places) occurs only at the final step.
- **Audit Trail:** Every calculation must log the input parameters, the specific version of the law/agreement used (e.g., `"SYNTEC 2024"`), and the intermediate values for audit purposes.
- **Localization:** The component must support French locale formatting for currency and dates.
- **No Hardcoded Dates:** The logic must dynamically fetch or be configured with the current year's social security ceiling if tax calculations were included (currently out of scope for the gross calculation, but good practice).

> **Compliance Warning:** This component provides an estimate. The final agreement is a legal contract signed by both parties. The system must display: *"This calculation is an estimate based on current regulations. The final amount is subject to negotiation and legal validation."*
