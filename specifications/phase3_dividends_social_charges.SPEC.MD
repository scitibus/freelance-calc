# Technical Specification: Dividend Social Charges Calculation (TNS)

**Document Version:** 1.0  
**Date:** 16 May 2026  
**Target Audience:** Backend Developers, Compliance Officers, QA Engineers  

**Context:** This component calculates the **TNS social security contributions on dividends** distributed to a *Gérant Majoritaire Unique* of an EURL under the IS regime. Dividends exceeding 10% of the company's share capital are subject to TNS contributions.

---

## 1. Overview

For a majority managing director (TNS status), dividends distributed beyond **10% of the share capital** are subject to the same social contribution regime as the manager's salary. This component calculates the excess portion and applies the TNS contribution logic on that amount.

### Scope Constraints

- **Target Profile:** Gérant Majoritaire Unique (TNS status) of an EURL under IS.
- **Country:** France.
- **Year:** 2026 legislative parameters.
- **Exclusions:** This component does **not** calculate the PFU flat tax, progressive income tax, CSG/CRDS prélèvements sociaux on dividends, or the manager's salary social charges.

---

## 2. Input Data Requirements

The component requires the following validated inputs:

| Parameter | Type | Description | Validation Rules |
| :--- | :--- | :--- | :--- |
| `dividends_distributed` | `Decimal` | Total amount of dividends paid to the manager. | Must be ≥ 0. Default: 0. |
| `share_capital` | `Decimal` | Company's share capital amount. | Must be > 0. |
| `pass_amount` | `Decimal` | Plafond Annuel de la Sécurité Sociale (PASS) for the current year. | Must be > 0. Default: 48 060 € (2026). |
| `acre_applies` | `Boolean` | Whether the ACRE reduction applies to the TNS contribution calculation. | Default: `false`. |

---

## 3. Constants and Legislative Parameters (2026)

> **Note:** These values should be sourced from an external configuration file updated annually.

### Exemption Threshold Parameters

| Parameter | Value | Details |
| :-------- | :---- | :------ |
| **Exempt Portion Rate** | 10 % | Of share capital |
| **Flat-Rate TNS Allowance Rate** | 26 % | Applied to the dividend portion subject to contributions |
| **Allowance Cap Multiplier** | 1,3 × PASS | Maximum abatement amount |

### TNS Contribution Rates on Dividends

| Item | Rate (2026) | Details |
| :--- | :---------- | :------ |
| **Sickness/Maternity** | Progressive (1,5 % to 8,5 %) | Variable rate based on assessment/PASS ratio |
| **Basic Pension** | 17,75 % | Includes disability-death component |
| **Supplementary Pension** | ~6 % | Depending on professional category |
| **Disability-Death** | 1,30 % | Included in basic pension or separate |
| **Family Allowances** | 5,25 % | Fixed |
| **CSG (Deductible)** | 6,80 % | Deductible portion from taxable income |
| **CSG (Non-Deductible)** | 2,40 % | — |
| **CRDS** | 0,50 % | — |
| **Professional Training** | 0,25 % | — |
| **ACRE Reduction** | 25 % | Applied to total contributions |

---

## 4. Calculation Logic

### Step 1: Determine the Dividend Portion Subject to TNS Contributions

```text
Exempt Threshold                = Share_Capital × 10 %
Dividends Subject to TNS        = Maximum(0, Dividends_Distributed - Exempt_Threshold)
```

If `Dividends_Subject_to_TNS = 0`: No TNS contributions apply on dividends.

### Step 2: Apply TNS Contribution Logic (Same as Salary Phase 1)

If `Dividends_Subject_to_TNS > 0`:

#### 2a: Determine the Contribution Assessment Base

```text
RBS (Social Gross Income)  = Dividends Subject to TNS
Gross Allowance            = RBS × 26 %
Allowance Cap              = 1,3 × PASS
Effective Allowance        = Minimum(Gross Allowance, Allowance Cap)
Contribution Base          = RBS - Effective Allowance
```

> ⚠️ **Note:** If the assessment base is negative, it is set to 0.

#### 2b: Apply Contribution Rates

| Item | Rate | Calculation |
| :--- | :--- | :---------- |
| **Sickness/Maternity** | Progressive | Variable rate depending on `Contribution_Base / PASS` ratio |
| **Basic Pension** | 17,75 % | `Contribution_Base × 0,1775` |
| **Supplementary Pension** | ~6 % | `Contribution_Base × 0,06` |
| **Disability-Death** | 1,30 % | `Contribution_Base × 0,013` |
| **Family Allowances** | 5,25 % | `Contribution_Base × 0,0525` |
| **CSG (Deductible)** | 6,80 % | `Contribution_Base × 0,068` |
| **CSG (Non-Deductible)** | 2,40 % | `Contribution_Base × 0,024` |
| **CRDS** | 0,50 % | `Contribution_Base × 0,005` |
| **Professional Training** | 0,25 % | `Contribution_Base × 0,0025` |

#### 2c: Apply ACRE Reduction (if applicable)

```text
Total_TNS_Dividend_Contributions = Σ(Contribution_Amounts) × (1 - 0,25)  [if ACRE applies]
                                   Σ(Contribution_Amounts)               [if ACRE does not apply]
```

---

## 5. Output Specifications

The component shall return a structured JSON object containing:

```json
{
  "dividends_distributed": 50000.00,
  "share_capital": 10000.00,
  "exempt_threshold": 1000.00,
  "dividends_subject_to_tns": 49000.00,
  "contribution_base": 36260.00,
  "acre_applied": false,
  "total_tns_dividend_contributions": 15138.74,
  "breakdown": {
    "sickness_maternity": {
      "rate": 0.015,
      "amount": 543.90
    },
    "basic_pension": {
      "rate": 0.1775,
      "amount": 6436.15
    },
    "supplementary_pension": {
      "rate": 0.06,
      "amount": 2175.60
    },
    "disability_death": {
      "rate": 0.013,
      "amount": 471.38
    },
    "family_allowances": {
      "rate": 0.0525,
      "amount": 1903.65
    },
    "csg_deductible": {
      "rate": 0.068,
      "amount": 2465.68
    },
    "csg_nondeductible": {
      "rate": 0.024,
      "amount": 870.24
    },
    "crds": {
      "rate": 0.005,
      "amount": 181.30
    },
    "professional_training": {
      "rate": 0.0025,
      "amount": 90.65
    }
  },
  "currency": "EUR"
}
```

### Output Fields

| Field | Description |
| :---- | :---------- |
| `dividends_distributed` | Input total dividends |
| `share_capital` | Input share capital |
| `exempt_threshold` | 10 % of share capital — exempt from TNS contributions |
| `dividends_subject_to_tns` | Portion of dividends subject to TNS contributions |
| `contribution_base` | Assessment base after TNS allowance |
| `breakdown` | Detailed contribution breakdown per item |
| `total_tns_dividend_contributions` | Total TNS contributions on dividends |
| `acre_applied` | Whether ACRE reduction was applied |
| `currency` | Currency code (EUR) |

---

## 6. Edge Cases

| Case | Behavior |
| :--- | :------- |
| **Dividends Below 10% of Capital** | No TNS contributions apply. All output amounts are zero. |
| **No Dividends Distributed** | All output amounts are zero. |
| **Dividends Exactly at 10% Threshold** | No TNS contributions apply (exact threshold is exempt). |
| **Small Capital, Large Dividends** | Most of the dividend amount is subject to TNS contributions. |

---

## 7. Dependencies and Interfacing

- **Depends on:** 
  - Share capital input.
  - PASS value (external configuration).
- **Provides input to:**
  - Overall fiscal synthesis for total social charges.
  - Dividend tax calculation components (the TNS contributions are separate from the PFU/Barème taxes).

---

> **Compliance Warning:** This component provides an estimate based on current regulations (2026). Social security rules on dividends are subject to annual revisions.
