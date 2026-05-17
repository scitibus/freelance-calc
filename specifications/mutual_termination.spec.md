# Technical Specification: Employment Benefits Estimation Component (SYNTEC Cadres)

**Date:** 16 May 2026
**Context:** Calculation of Indemnité de Rupture Conventionnelle (Conventional Termination Indemnity) for Cadres (Executives) under the French SYNTEC Collective Bargaining Agreement (Convention Collective Nationale des Entreprises de Conseil et de Technologies de l'Information, IDCC 1486).
**Scope:** Computes the legal minimum indemnity and the SYNTEC conventional indemnity, returning the higher of the two. Receives `gross_monthly_salary`, `seniority_years`, `seniority_months`, and `salary_history`; outputs `final_indemnity_gross` with full calculation breakdown.

---

## 1. Overview

This component estimates the financial compensation due to an employee upon a *Rupture Conventionnelle* (mutual termination agreement). The calculation adheres to French Labor Law (Code du Travail) and the specific provisions of the SYNTEC Collective Agreement as amended by **Avenant n°46 du 16 juillet 2021** and **Avenant n°2 du 27 octobre 2022**.

The system calculates the legal minimum indemnity and the conventional indemnity, returning the higher of the two as the mandatory minimum payout. While parties may negotiate a higher amount, this component calculates the statutory floor.

### Scope Constraints

- **Target Profile:** Cadres (Executives, Ingénieurs-Cadres).
- **Collective Agreement:** SYNTEC (IDCC 1486), post-Avenant 46.
- **Jurisdiction:** France.
- **Exclusions:** This component does not calculate notice period indemnities (*indemnité compensatrice de préavis*), paid leave indemnities (*indemnité compensatrice de congés payés*), or specific company-level bonuses unless explicitly configured as part of the "Reference Salary."

---

## 2. Input Data Requirements

The component requires the following validated inputs:

| Parameter | Type | Description | Validation Rules |
|---|---|---|---|
| `gross_monthly_salary` | Decimal | The reference gross monthly salary. | Must be > 0. Determined per §3.1 (12-month or 3-month average, whichever is more favorable). Includes base salary, regular bonuses, and overtime. |
| `seniority_years` | Float | Total continuous service duration in full years. | Must be ≥ 0. |
| `seniority_months` | Integer | Additional months beyond full years (0–11). | Must be ≥ 0 and ≤ 11. |
| `salary_history` | Array\<Decimal\> | (Optional) List of monthly gross salaries for the last 12 months. | Required if the system needs to compute the reference salary automatically. Each entry must be ≥ 0. |

> **Derived value:** `total_seniority_months = seniority_years × 12 + seniority_months`. Fractional years are expressed as `total_seniority_months / 12`.

---

## 3. Calculation Logic

The calculation follows a hierarchical logic: Legal Minimum vs. Conventional Minimum. The final result is the maximum of these two values.

### 3.1. Reference Salary Determination

Per Article R1234-4 of the Code du Travail, the reference salary is the most favorable of:

- **12-month average:** The monthly average of gross remuneration over the twelve months preceding the notification of the rupture.
- **3-month average:** The monthly average of gross remuneration over the three months preceding the notification.

If the employee's seniority is less than 12 months, the 12-month average is computed over the actual period of employment.

**Included:** Base salary, regular bonuses, commissions, and habitual overtime.
**Excluded:** One-off bonuses not tied to regular performance, expense reimbursements, severance or indemnity payments.

```
reference_salary = MAX(average_12_months, average_3_months)
```

### 3.2. Legal Minimum Indemnity (Indemnité Légale)

Based on **Article L1234-9** and **Article R1234-2** of the Code du Travail.

Minimum seniority: **8 months** (since the Macron ordinances of 2017; per Art. L1234-9). Below 8 months, the legal indemnity is 0.

**Formula:**

```
Y_fraction = total_seniority_months / 12

If Y_fraction < 8/12:
    I_legal = 0
Else:
    Y_10   = MIN(Y_fraction, 10)
    Y_gt10 = MAX(0, Y_fraction - 10)
    I_legal = (S × 1/4 × Y_10) + (S × 1/3 × Y_gt10)
```

Where:

- `S` = Reference Monthly Gross Salary.
- `Y_10` = Years of service up to 10 years (fractional).
- `Y_gt10` = Years of service exceeding 10 years (fractional).

**Fractional years:** Per Article R1234-1, incomplete years are calculated proportionally to the number of complete months. The linear method is used — fractional years are kept as decimals, not rounded up.

### 3.3. Conventional Minimum Indemnity (Indemnité Conventionnelle SYNTEC)

Based on the SYNTEC Collective Agreement (IDCC 1486), Article 4.5 as modified by **Avenant n°46 du 16 juillet 2021** and confirmed by **Avenant n°2 du 27 octobre 2022**.

**Two-tier formula for Ingénieurs-Cadres:**

| Seniority | Rate per Year | Applied To |
|---|---|---|
| < 2 years | 1/4 month of salary | Each year of presence |
| ≥ 2 years | 1/3 month of salary | All years of presence (retroactive to year 1) |

```
Y_fraction = total_seniority_months / 12

If Y_fraction < 8/12:
    I_syn = 0
Else if Y_fraction < 2:
    I_syn = S × 1/4 × Y_fraction
Else:
    I_syn = S × 1/3 × Y_fraction
```

**Cap rule:** The 12-month cap for cadres has been **abolished** by Avenant n°46 (effective 1 May 2023). There is **no cap** on the SYNTEC conventional indemnity for Ingénieurs-Cadres in 2026.

> ⚠️ **Historical note:** Prior to Avenant n°46, the SYNTEC indemnity for cadres was capped at 12 months of salary. This cap was removed to align with the legal indemnity, which has no cap. The legal indemnity (1/4 then 1/3) naturally grows without bound, so the conventional indemnity must also be uncapped to remain meaningful as a comparison baseline.

### 3.4. Final Determination

Per **Article L1237-13** of the Code du Travail, the rupture conventionnelle indemnity cannot be less than the legal minimum. The employer must pay the higher of the legal and conventional amounts:

```
I_final = MAX(I_legal, I_syn)
```

**Logic Flow:**

1. Compute `reference_salary` per §3.1.
2. Compute `I_legal` using the tiered rate (1/4 for first 10 years, 1/3 thereafter) per §3.2.
3. Compute `I_syn` using the two-tier SYNTEC rate per §3.3 (no cap).
4. Return `MAX(I_legal, I_syn)` with full breakdown.

---

## 4. Edge Cases and Special Scenarios

### 4.1. Seniority Less Than 8 Months

- **Legal:** Per Article L1234-9, the *indemnité légale de licenciement* requires a minimum of 8 months of continuous seniority. Below this threshold, the legal indemnity is 0.
- **SYNTEC:** The conventional indemnity similarly requires a minimum of 8 months to apply.
- **Rupture conventionnelle specific:** Per Service-Public.fr (F31539), there is no minimum seniority condition for the *rupture conventionnelle* indemnity itself — however, the negotiated amount cannot be less than the legal minimum, which is 0 below 8 months. Parties may still agree on a contractual amount, but this falls outside the scope of this component.
- **Action:** If `total_seniority_months < 8`, return `I_legal = 0`, `I_syn = 0`, `I_final = 0`.

### 4.2. Seniority Between 8 Months and 2 Years

This is the range where the legal and SYNTEC formulas diverge most significantly:

- **Legal:** 1/4 month per year → e.g., at 1.5 years: 1.5 × 0.25 = 0.375 months
- **SYNTEC:** 1/4 month per year (same rate, since < 2 years) → identical result

Both formulas yield the same amount in this range. The MAX operation returns either.

### 4.3. Seniority Between 2 and 10 Years

- **Legal:** 1/4 month per year → e.g., at 5 years: 5 × 0.25 = 1.25 months
- **SYNTEC:** 1/3 month per year (applied to all years) → e.g., at 5 years: 5 × 0.333 = 1.667 months

The SYNTEC conventional indemnity is **always more favorable** in this range.

### 4.4. Seniority Above 10 Years

- **Legal:** 1/4 for first 10 years + 1/3 for remaining years
- **SYNTEC:** 1/3 for all years

The SYNTEC conventional indemnity remains **more favorable** because the 1/3 rate applies retroactively to the first 10 years as well.

### 4.5. High Earners (Plafond de la Sécurité Sociale)

The calculation uses Gross Salary without a ceiling for the Rupture Conventionnelle indemnity itself. Tax and social contribution exemptions are handled downstream (see §6). This component outputs the gross amount only.

### 4.6. Dismissal vs. Mutual Termination

This component is strictly for **Rupture Conventionnelle**. If the scenario is a *Licenciement* (Dismissal), the calculation of the *indemnité légale* is identical, but the *indemnité conventionnelle* may differ slightly in application context. The system must flag if the input context is not "Mutual Termination."

---

## 5. Output Specifications

The component shall return a structured JSON object containing:

```json
{
  "reference_salary": 5000.00,
  "seniority_years": 12,
  "seniority_months": 6,
  "total_seniority_fraction": 12.5,
  "calculation_breakdown": {
    "legal_minimum": {
      "formula_applied": "1/4 for first 10y, 1/3 for remainder",
      "years_up_to_10": 10.0,
      "years_beyond_10": 2.5,
      "amount": 16666.67,
      "months_equivalent": 3.333
    },
    "syntec_conventional": {
      "formula_applied": "1/3 per year (seniority >= 2y, no cap)",
      "rate_applied": 0.3333,
      "raw_amount": 20833.33,
      "capped_amount": null,
      "months_equivalent": 4.167,
      "cap_applied": false
    }
  },
  "final_indemnity_gross": 20833.33,
  "applicable_source": "SYNTEC_CONVENTIONAL",
  "currency": "EUR",
  "tax_status_note": "Exempt from IR up to the highest of: legal/conventional minimum, 50% of total indemnity, or 2× annual PASS (96 120 € in 2026). Absolute cap: 6× PASS (288 360 €). See §6 for details.",
  "warning_flags": []
}
```

### Output Fields

| Field | Description |
|---|---|
| `reference_salary` | The reference monthly gross salary used for calculation |
| `seniority_years` | Input full years of seniority |
| `seniority_months` | Input additional months |
| `total_seniority_fraction` | Computed fractional seniority in years |
| `calculation_breakdown.legal_minimum` | Full breakdown of the legal calculation |
| `calculation_breakdown.syntec_conventional` | Full breakdown of the SYNTEC calculation |
| `final_indemnity_gross` | The higher of legal and conventional amounts |
| `applicable_source` | Which formula yielded the final amount (`"LEGAL_MINIMUM"` or `"SYNTEC_CONVENTIONAL"`) |
| `currency` | Currency code (`EUR`) |
| `tax_status_note` | Summary of tax treatment (informational only) |
| `warning_flags` | Any warnings (e.g., seniority below 8 months, data quality issues) |

---

## 6. Tax and Social Contribution Notes (Informational)

While this component calculates the Gross Indemnity only, the system must attach metadata regarding fiscal treatment for downstream consumption.

### 6.1. Income Tax Exemption (Article 80 duodecies, CGI)

Per **Article 80 duodecies du Code Général des Impôts**, the indemnity is exempt from income tax up to the **highest** of the following three amounts:

1. The legal or conventional minimum indemnity amount.
2. 50% of the total indemnity received.
3. 2× the annual PASS (*Plafond Annuel de la Sécurité Sociale*) = 2 × 48 060 = **96 120 €** in 2026.

**Absolute cap:** The total exemption cannot exceed **6× PASS = 288 360 €** in 2026.

Any amount exceeding the exemption threshold is taxable and must be declared as income. The taxpayer may opt for the *système du quotient* (quartering system) to mitigate progressive tax impact.

### 6.2. Social Contributions Exemption (Article L242-1, CSS)

Per **Article L242-1 du Code de la Sécurité Sociale**:

- The portion of the indemnity corresponding to the legal or conventional minimum is **fully exempt** from *cotisations sociales*.
- The supra-legal/supra-conventional portion is exempt from *cotisations sociales* up to **2× PASS = 96 120 €** in 2026.
- If the total indemnity exceeds **10× PASS = 480 600 €**, the entire indemnity is subject to *cotisations sociales* (no exemption).
- An employer contribution (*forfait social*) of **20%** applies to the portion exempt from *cotisations sociales* but exceeding the legal/conventional minimum.

### 6.3. CSG/CRDS

CSG and CRDS apply to the portion of the indemnity that exceeds the legal or conventional minimum, without *abattement d'assiette* for the fraction exceeding 2× PASS.

> **Disclaimer:** The component must output: *"This calculation estimates the gross indemnity. Actual net payment depends on individual tax situations and current fiscal laws."*

---

## 7. Sources and References

All legal texts and official sources below form the basis of this specification. Developers must verify against the latest versions, as French labor law is subject to frequent updates.

### Code du Travail (French Labor Code)

| Reference | Subject | Legifrance URL |
|---|---|---|
| Article L1234-9 | Right to legal severance indemnity; minimum 8 months seniority; tiered rate (1/4 then 1/3) | [legifrance.gouv.fr](https://legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644154) |
| Article R1234-1 | Proportional calculation for incomplete years | [legifrance.gouv.fr](https://legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644687) |
| Article R1234-2 | Minimum amounts: 1/4 month per year up to 10 years, 1/3 thereafter | [legifrance.gouv.fr](https://legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644692) |
| Article R1234-4 | Reference salary: most favorable of 12-month or 3-month average | [legifrance.gouv.fr](https://legifrance.gouv.fr/codes/article_lc/LEGIARTI000035644695) |
| Articles L1237-11 to L1237-16 | Rupture conventionnelle procedure and requirements | [legifrance.gouv.fr](https://legifrance.gouv.fr/codes/id/LEGISCTA000019071189) |
| Article L1237-13 | Indemnity cannot be less than the legal minimum | [legifrance.gouv.fr](https://legifrance.gouv.fr/codes/article_lc/LEGIARTI000019071182) |

### Code Général des Impôts (CGI)

| Reference | Subject | Legifrance URL |
|---|---|---|
| Article 80 duodecies | Income tax exemption for severance/rupture indemnities (three-pronged rule) | [legifrance.gouv.fr](https://legifrance.gouv.fr/codes/article_lc/LEGIARTI000006302836) |

### Code de la Sécurité Sociale (CSS)

| Reference | Subject | Legifrance URL |
|---|---|---|
| Article L242-1 | Cotisations sociales exemption for rupture indemnities (2× PASS limit) | [legifrance.gouv.fr](https://legifrance.gouv.fr/codes/article_lc/LEGIARTI000053282401) |

### Convention Collective SYNTEC (IDCC 1486)

| Reference | Subject | Legifrance URL |
|---|---|---|
| Avenant n°46 du 16 juillet 2021 | Abolition of indemnity caps for ETAM (10 months) and IC (12 months); new two-tier formula for cadres | [legifrance.gouv.fr](https://legifrance.gouv.fr/conv_coll/id/KALISCTA000047504922) |
| Avenant n°2 du 27 octobre 2022 | Confirmation and extension of Avenant n°46 provisions | [legifrance.gouv.fr](https://legifrance.gouv.fr/conv_coll/id/KALITEXT000047006904) |
| Article 4.5 (post-Avenant 46) | Indemnity formula for Ingénieurs-Cadres: 1/4 month/year (< 2y), 1/3 month/year (≥ 2y, applied to all years), no cap | See Avenant n°46 text above |

### Official Government Sources

| Source | Subject | URL |
|---|---|---|
| Service-Public.fr — F31539 | Rupture conventionnelle indemnity: calculation, minimum, tax & social exemption rules | [service-public.gouv.fr](https://service-public.gouv.fr/particuliers/vosdroits/F31539) |
| BOSS.gouv.fr | Régime social des indemnités de rupture (URSSAF operational guidelines) | [boss.gouv.fr](https://boss.gouv.fr/portail/accueil/autres-elements-de-remuneration/indemnites-de-rupture.html) |
| Code du travail numérique | Article R1234-1 with explanatory notes | [code.travail.gouv.fr](https://code.travail.gouv.fr/code-du-travail/r1234-1) |

### Annual Decrees

| Reference | Subject |
|---|---|
| Arrêté du 22 décembre 2025 | Fixation du plafond de la sécurité sociale pour 2026: PASS = 48 060 €, PMSS = 4 005 € |

---

## 8. Change Log

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.0 | 2026-05-16 | System | Initial specification draft. |
