# Technical Specification: Corporate Tax (IS) Calculation

**Date:** 16 May 2026
**Context:** Calculation of **Impôt sur les Sociétés (IS)** — corporate income tax — for an EURL under the IS regime, based on the company's taxable profit.
**Scope:** Computes corporate tax using 2026 brackets (15% reduced rate up to 42 500 €, 25% thereafter). Receives `turnover_ht`, `operating_expenses`, `gross_remuneration`, `total_social_contributions`, and `eligible_reduced_rate`; outputs `is_total`, `net_profit_after_is`, and tax breakdown.

---

## 1. Overview

This component computes the corporate tax due on the company's net profit after deducting all operating expenses, the manager's gross remuneration, and social security contributions.

### Scope Constraints

- **Target Profile:** EURL (Unipersonnelle) under IS regime.
- **Country:** France.
- **Year:** 2026 legislative parameters.
- **Exclusions:** This component does **not** handle CFE, TVA, social contributions, personal income tax, or dividend calculations.

---

## 2. Input Data Requirements

The component requires the following validated inputs:

| Parameter | Type | Description | Validation Rules |
| :--- | :--- | :--- | :--- |
| `turnover_ht` | `Decimal` | Annual turnover (CA HT) — total sales/services revenue excluding VAT. | Must be ≥ 0. |
| `operating_expenses` | `Decimal` | Deductible expenses excluding manager remuneration and social charges (rent, purchases, professional fees, depreciation, etc.). | Must be ≥ 0. |
| `gross_remuneration` | `Decimal` | Annual gross remuneration of the manager. | Must be ≥ 0. |
| `total_social_contributions` | `Decimal` | Total social security contributions on the manager's salary (output of the Gérant Social Charges component). | Must be ≥ 0. |
| `eligible_reduced_rate` | `Boolean` | Whether the company meets PME conditions (CA ≤ 10M€, capital held ≥ 75% by individuals) for the reduced IS rate. | Default: `true`. |

---

## 3. Constants and Legislative Parameters (2026)

> **Note:** These values should be sourced from an external configuration file updated annually.

| Parameter | Value | Details |
| :-------- | :---- | :------ |
| **Reduced IS Rate** | 15 % | For eligible PMEs, on profit up to 42 500 € |
| **Normal IS Rate** | 25 % | On profit exceeding 42 500 € or for non-eligible companies |
| **Reduced Rate Threshold** | 42 500 € | Maximum profit eligible for the reduced rate |
| **PME CA Ceiling** | 10 000 000 € | Maximum turnover for PME eligibility |
| **PME Capital Ownership Threshold** | 75 % | Minimum capital held by individuals for PME eligibility |

---

## 4. Calculation Logic

The calculation follows a **two-step sequential process**.

### Step 1: Calculate Taxable Profit

```text
Gross Profit          = Turnover HT - Operating Expenses
Profit Before Tax     = Gross Profit - Gross Remuneration - Total_Social_Contributions
```

> ⚠️ **Note:** Both the gross remuneration **AND** social security contributions are deductible expenses for the company.

### Step 2: Apply IS Tax Brackets

#### Precondition: PME Eligibility Check

> The company is eligible for the reduced rate if:
> - Turnover ≤ 10M€, **AND**
> - Capital is held at least 75% by individuals (or legal entities meeting the same conditions).

#### Case A: Eligible for Reduced Rate

```text
Portion at 15%  = Minimum(Profit_Before_Tax, 42 500 €)
Portion at 25%  = Maximum(0, Profit_Before_Tax - 42 500 €)
IS Total        = (Portion_at_15% × 0,15) + (Portion_at_25% × 0,25)
```

#### Case B: Not Eligible (Normal Rate Only)

```text
IS Total = Profit_Before_Tax × 0,25
```

#### Loss Handling

> ⚠️ If `Profit_Before_Tax < 0`: `IS Total = 0` (carry-forward loss — *déficit reportable* — is noted but not calculated in this component).

---

## 5. Output Specifications

The component shall return a structured JSON object containing:

```json
{
  "turnover_ht": 150000.00,
  "operating_expenses": 30000.00,
  "gross_profit": 120000.00,
  "gross_remuneration": 60000.00,
  "total_social_contributions": 18537.00,
  "profit_before_tax": 41463.00,
  "eligible_reduced_rate": true,
  "calculation_breakdown": {
    "portion_at_15_percent": 41463.00,
    "portion_at_25_percent": 0.00
  },
  "is_total": 6219.45,
  "net_profit_after_is": 35243.55,
  "is_loss": false,
  "loss_carry_forward": 0.00,
  "currency": "EUR"
}
```

### Output Fields

| Field | Description |
| :---- | :---------- |
| `turnover_ht` | Input turnover |
| `operating_expenses` | Input operating expenses |
| `gross_profit` | Turnover minus operating expenses |
| `gross_remuneration` | Input gross remuneration |
| `total_social_contributions` | Input social contributions |
| `profit_before_tax` | Taxable profit after all deductions |
| `eligible_reduced_rate` | Whether company qualifies for reduced rate |
| `calculation_breakdown` | Breakdown of portions taxed at each rate |
| `is_total` | Total corporate tax due |
| `net_profit_after_is` | Profit after corporate tax |
| `is_loss` | Whether the company made a loss |
| `loss_carry_forward` | Amount of loss available for carry-forward (if applicable) |
| `currency` | Currency code (EUR) |

---

## 6. Edge Cases

| Case | Behavior |
| :--- | :------- |
| **Loss (Profit Before Tax < 0)** | IS Total = 0. Loss carry-forward amount is recorded for informational purposes. |
| **Profit Exactly at Threshold (42 500 €)** | Entire profit taxed at reduced rate (15 %). |
| **Profit Above Threshold** | Split calculation: portion up to 42 500 € at 15 %, remainder at 25 %. |
| **Not Eligible for Reduced Rate** | Entire profit taxed at 25 % regardless of amount. |
| **Zero Profit** | IS Total = 0. |

---

## 7. Dependencies and Interfacing

- **Depends on:** Output of the **Gérant Social Charges** component (`total_social_contributions`).
- **Provides input to:** 
  - Dividend calculation components (requires `net_profit_after_is` and available profit for distribution).
  - Overall fiscal synthesis.

---

> **Compliance Warning:** This component provides an estimate based on current regulations (2026). Corporate tax rates are subject to annual revisions by French legislative authorities.
