# Technical Specification: Gérant Social Charges Calculation (TNS)

**Date:** 16 May 2026
**Context:** Calculation of **social security contributions (cotisations sociales)** for a *Gérant Majoritaire Unique* (sole majority managing director) of an EURL under the *Impôt sur les Sociétés* (IS) regime, with TNS (Travailleur Non Salarié) status.
**Scope:** Computes mandatory social contributions on the manager's gross remuneration using the 2026 single assessment base. Receives `gross_remuneration`, `pass_amount`, and `acre_applies`; outputs `total_social_contributions`, `net_remuneration_before_ir`, and full contribution breakdown.

---

## 1. Overview

This component computes the mandatory social security contributions based on the **manager's gross remuneration**. Since 2026, contributions are calculated on a **single assessment base** derived from a flat-rate allowance.

### Scope Constraints

- **Target Profile:** Gérant Majoritaire Unique (TNS status) of an EURL.
- **Tax Regime:** Impôt sur les Sociétés (IS) only.
- **Country:** France.
- **Year:** 2026 legislative parameters.
- **Exclusions:** This component does **not** handle CFE, TVA, income tax (IR), corporate tax (IS), or dividend-related calculations.

---

## 2. Input Data Requirements

The component requires the following validated inputs:

| Parameter | Type | Description | Validation Rules |
| :--- | :--- | :--- | :--- |
| `gross_remuneration` | `Decimal` | Annual gross remuneration the manager wishes to pay themselves. | Must be ≥ 0. |
| `pass_amount` | `Decimal` | Plafond Annuel de la Sécurité Sociale (PASS) for the current year. | Must be > 0. Default: 48 060 € (2026). |
| `acre_applies` | `Boolean` | Whether the ACRE (Aide aux Créateurs et Repreneurs d'Entreprise) reduction applies. | Default: `false`. |

---

## 3. Constants and Legislative Parameters (2026)

> **Note:** These values should be sourced from an external configuration file updated annually.

| Parameter | Value | Details |
| :-------- | :---- | :------ |
| **Flat-Rate TNS Allowance Rate** | 26 % | Applied to gross remuneration |
| **Allowance Cap Multiplier** | 1,3 | Maximum abatement amount (as a multiple of PASS) |
| **Sickness/Maternity Rate** | Progressive (1,5 % to 8,5 %) | Variable rate based on assessment/PASS ratio |
| **Basic Pension Rate** | 17,75 % | Includes disability-death component |
| **Supplementary Pension Rate** | ~6 % to 7 % | Depending on professional category |
| **Disability-Death Rate** | 1,30 % | Included in basic pension or separate |
| **Family Allowances Rate** | 5,25 % | Fixed |
| **CSG (Deductible)** | 6,80 % | Deductible portion from taxable income |
| **CSG (Non-Deductible)** | 2,40 % | — |
| **CRDS** | 0,50 % | — |
| **Professional Training** | 0,25 % | — |
| **ACRE Reduction** | 25 % | Applied to total contributions |

---

## 4. Calculation Logic

The calculation follows a **three-step sequential process**.

### Step 1: Determine the Contribution Assessment Base

```text
RBS (Social Gross Income)  = Gross Remuneration
Gross Allowance            = RBS × 26 %
Allowance Cap              = 1,3 × PASS
Effective Allowance        = Minimum(Gross Allowance, Allowance Cap)
Contribution Base          = RBS - Effective Allowance
```

> ⚠️ **Note:** If the assessment base is negative (rare case), it is set to **0**. Minimum contributions apply even in the absence of income.

### Step 2: Apply Contribution Rates

The following rates apply to the **Contribution Base**:

| Item | Rate (2026) | Calculation |
| :--- | :---------- | :---------- |
| **Sickness/Maternity** | Progressive (1,5 % to 8,5 %) | Variable rate depending on `Contribution_Base / PASS` ratio |
| **Basic Pension** | 17,75 % | `Contribution_Base × 0,1775` |
| **Supplementary Pension** | ~6 % | `Contribution_Base × 0,06` |
| **Disability-Death** | 1,30 % | `Contribution_Base × 0,013` |
| **Family Allowances** | 5,25 % | `Contribution_Base × 0,0525` |
| **CSG (Deductible)** | 6,80 % | `Contribution_Base × 0,068` |
| **CSG (Non-Deductible)** | 2,40 % | `Contribution_Base × 0,024` |
| **CRDS** | 0,50 % | `Contribution_Base × 0,005` |
| **Professional Training** | 0,25 % | `Contribution_Base × 0,0025` |

**Calculation:** `Contribution_Amount = Contribution_Base × Rate`

For **Sickness/Maternity** progressive rate, apply the following logic:

```
Ratio = Contribution_Base / PASS
If Ratio ≤ 1.0:
    Sickness_Rate = 1.5 %
Elif Ratio ≤ 1.5:
    Sickness_Rate = linear interpolation between 1.5 % and 8.5 %
Else:
    Sickness_Rate = 8.5 %
```

### Step 3: Apply ACRE Reduction (if applicable)

If the manager is eligible for ACRE:

```text
Total_Social_Contributions = Σ(Contribution_Amounts) × (1 - 0,25)
```

Otherwise:

```text
Total_Social_Contributions = Σ(Contribution_Amounts)
```

---

## 5. Output Specifications

The component shall return a structured JSON object containing:

```json
{
  "gross_remuneration": 60000.00,
  "contribution_base": 44400.00,
  "breakdown": {
    "sickness_maternity": {
      "rate": 0.015,
      "amount": 666.00
    },
    "basic_pension": {
      "rate": 0.1775,
      "amount": 7881.00
    },
    "supplementary_pension": {
      "rate": 0.06,
      "amount": 2664.00
    },
    "disability_death": {
      "rate": 0.013,
      "amount": 577.20
    },
    "family_allowances": {
      "rate": 0.0525,
      "amount": 2331.00
    },
    "csg_deductible": {
      "rate": 0.068,
      "amount": 3019.20
    },
    "csg_nondeductible": {
      "rate": 0.024,
      "amount": 1065.60
    },
    "crds": {
      "rate": 0.005,
      "amount": 222.00
    },
    "professional_training": {
      "rate": 0.0025,
      "amount": 111.00
    }
  },
  "total_social_contributions": 18537.00,
  "acre_applied": false,
  "net_remuneration_before_ir": 41463.00,
  "currency": "EUR"
}
```

### Output Fields

| Field | Description |
| :---- | :---------- |
| `gross_remuneration` | Input gross salary |
| `contribution_base` | Assessment base after allowance |
| `breakdown` | Detailed contribution breakdown per item |
| `total_social_contributions` | Sum of all contributions (after ACRE if applicable) |
| `acre_applied` | Whether ACRE reduction was applied |
| `net_remuneration_before_ir` | Gross remuneration minus total contributions |
| `currency` | Currency code (EUR) |

---

## 6. Edge Cases

| Case | Behavior |
| :--- | :------- |
| **Zero Remuneration** | Minimum contributions apply even with zero income; contribution base set to 0, but base minimum rates may still apply. |
| **Negative Assessment Base** | If `RBS - Effective Allowance < 0`, set Contribution Base to 0. |
| **Very High Remuneration** | Allowance is capped at 1,3 × PASS; contributions calculated on (RBS - cap). |
| **ACRE Not Eligible** | No reduction applied; total contributions computed at full rates. |

---

## 7. Dependencies and Interfacing

- **Depends on:** PASS value (external configuration).
- **Provides input to:** 
  - IS (Corporate Tax) calculation component (requires `total_social_contributions`).
  - Personal Income Tax calculation component (requires `net_remuneration_before_ir`).

---

> **Compliance Warning:** This component provides an estimate based on current regulations (2026). Social security rates are subject to annual revisions by French legislative authorities.
