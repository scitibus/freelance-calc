# Technical Specification: Personal Income Tax (IR) Calculation

**Date:** 16 May 2026
**Context:** Calculation of **Impôt sur le Revenu (IR)** — personal income tax — for the *Gérant Majoritaire Unique* of an EURL under the IS regime, based on the **net taxable income** (salary + dividends) and the manager's personal situation.
**Scope:** Computes progressive income tax using 2026 brackets, décote, and quotient familial. Receives `net_remuneration_before_ir`, `dividends_taxable_base`, `other_household_income`, `tax_household_shares`, and `dividend_option`; outputs `net_personal_income_tax` and full bracket breakdown.

---

## 1. Overview

This component computes the personal income tax due by the manager on their total taxable income. It takes into account:
- Net salary after social contributions (*Rémunération Nette Avant IR*)
- Taxable dividend base (if Barème Progressif option is chosen)
- Other household income
- Number of tax shares (*parts fiscales*)
- The progressive income tax scale
- Potential tax reduction (*décote*)

### Scope Constraints

- **Target Profile:** Gérant Majoritaire Unique (TNS status) of an EURL under IS.
- **Country:** France.
- **Year:** 2026 legislative parameters.
- **Exclusions:** This component does **not** calculate social contributions (TNS), corporate tax (IS), or the PFU flat tax on dividends. It only handles the progressive income tax.

---

## 2. Input Data Requirements

The component requires the following validated inputs:

| Parameter | Type | Description | Validation Rules |
| :--- | :--- | :--- | :--- |
| `net_remuneration_before_ir` | `Decimal` | Salary net of social contributions (output of Gérant Social Charges component). | Must be ≥ 0. |
| `dividends_taxable_base` | `Decimal` | Taxable portion of dividends for IR (from Barème Progressif component). Set to 0 if PFU option is chosen. | Must be ≥ 0. Default: 0. |
| `other_household_income` | `Decimal` | Other taxable income of the household outside EURL. | Must be ≥ 0. Default: 0. |
| `tax_household_shares` | `Integer` | Number of tax shares (*parts fiscales*) for the household. | Must be > 0. |
| `dividend_option` | `String` | Dividend tax option chosen. | `"PFU"` or `"BAREME_PROGRESSIF"`. |

---

## 3. Constants and Legislative Parameters (2026)

> **Note:** These values should be sourced from an external configuration file updated annually.

### Progressive Income Tax Brackets

| Bracket | Rate | Income Range |
| :------ | :--- | :----------- |
| 1 | **0 %** | Up to 11 600 € |
| 2 | **11 %** | From 11 601 € to 29 579 € |
| 3 | **30 %** | From 29 580 € to 84 577 € |
| 4 | **41 %** | From 84 578 € to 181 917 € |
| 5 | **45 %** | Above 181 917 € |

---

## 4. Calculation Logic

### Step 1: Calculate Net Taxable Income

```text
Net_Taxable_Income  = Net_Remuneration_Before_IR
                    + Dividends_Taxable_Base    (only if dividend_option = "BAREME_PROGRESSIF"; otherwise 0)
```

> **Note:** If the PFU option is chosen, dividends are taxed separately at the flat rate, and `dividends_taxable_base` must be 0.

### Step 2: Calculate Total Household Income

```text
Total_Household_Income  = Net_Taxable_Income + Other_Household_Income
```

### Step 3: Calculate Income Per Share

```text
Income_Per_Share  = Total_Household_Income / Tax_Household_Shares
```

### Step 4: Apply Progressive Tax Brackets

Apply the tax bracket scale to `Income_Per_Share`:

```text
Tax_Per_Share = 0

For each bracket (rate, lower_bound, upper_bound):
    if Income_Per_Share > lower_bound:
        taxable_in_bracket = Minimum(Income_Per_Share, upper_bound) - lower_bound
        Tax_Per_Share += taxable_in_bracket × rate
```

Where the brackets for 2026 are:

| Bracket | Lower Bound | Upper Bound | Rate |
| :------ | :---------- | :---------- | :--- |
| 1 | 0 € | 11 600 € | 0 % |
| 2 | 11 600 € | 29 579 € | 11 % |
| 3 | 29 579 € | 84 577 € | 30 % |
| 4 | 84 577 € | 181 917 € | 41 % |
| 5 | 181 917 € | ∞ | 45 % |

> **Note:** for this calculation, values are rounded to the nearest integer

### Step 5: Calculate Gross Tax

```text
Gross_Tax = Tax_Per_Share × Tax_Household_Shares
```

### Step 6: Apply Tax Reduction (*Décote*)

If the gross tax is low, a *décote* (tax reduction) may apply.

**Single-person discount rule (2026):**
```text
If Gross_Tax < 2 500 € (approximate threshold for célibataire):
    Décote = Gross_Tax - (Gross_Tax × 0,4525)   [approximately 45,25% reduction]
    Net_Tax = Gross_Tax - Décote
```

**Couple discount rule (2026):**
```text
If Gross_Tax < 4 000 € (approximate threshold for couple):
    Décote = Gross_Tax - (Gross_Tax × 0,4525)
    Net_Tax = Gross_Tax - Décote
```

> ⚠️ **Note:** The exact décote calculation rules (thresholds and reduction percentages) should be verified against the latest official 2026 tax legislation. The thresholds depend on the number of shares.

**Simplified approximation:**
```text
Décote = Maximum(0, (Threshold - Gross_Tax) × 0,4525)
Net_Tax = Gross_Tax - Décote

Where Threshold = 
    2 500 € if Tax_Household_Shares = 1
    4 000 € if Tax_Household_Shares > 1
```

### Step 7: Apply Quotient Familial Cap (if applicable)

The tax advantage from the quotient familial (additional shares for children) is capped. The cap for 2026 is approximately:

```text
Max_Tax_Advantage_Per_Half_Share = 1 759 € (approximate 2026 value)
```

> The detailed quotient familial cap calculation is a complex sub-component and may be approximated or handled separately.

---

## 5. Output Specifications

The component shall return a structured JSON object containing:

```json
{
  "net_remuneration_before_ir": 41463.00,
  "dividends_taxable_base": 30000.00,
  "other_household_income": 0.00,
  "tax_household_shares": 1,
  "net_taxable_income": 71463.00,
  "total_household_income": 71463.00,
  "income_per_share": 71463.00,
  "brackets_breakdown": [
    {
      "bracket": 1,
      "rate": 0.00,
      "lower_bound": 0.00,
      "upper_bound": 11600.00,
      "taxable_amount": 11600.00,
      "tax_amount": 0.00
    },
    {
      "bracket": 2,
      "rate": 0.11,
      "lower_bound": 11600.00,
      "upper_bound": 29579.00,
      "taxable_amount": 17979.00,
      "tax_amount": 1977.69
    },
    {
      "bracket": 3,
      "rate": 0.30,
      "lower_bound": 29579.00,
      "upper_bound": 84577.00,
      "taxable_amount": 41884.00,
      "tax_amount": 12565.20
    },
    {
      "bracket": 4,
      "rate": 0.41,
      "lower_bound": 84577.00,
      "upper_bound": 181917.00,
      "taxable_amount": 0.00,
      "tax_amount": 0.00
    },
    {
      "bracket": 5,
      "rate": 0.45,
      "lower_bound": 181917.00,
      "upper_bound": null,
      "taxable_amount": 0.00,
      "tax_amount": 0.00
    }
  ],
  "tax_per_share": 14542.89,
  "gross_tax": 14542.89,
  "decote_applied": false,
  "decote_amount": 0.00,
  "net_personal_income_tax": 14542.89,
  "currency": "EUR"
}
```

### Output Fields

| Field | Description |
| :---- | :---------- |
| `net_remuneration_before_ir` | Input net salary |
| `dividends_taxable_base` | Input taxable dividend base |
| `other_household_income` | Input other household income |
| `tax_household_shares` | Input number of tax shares |
| `net_taxable_income` | Net salary + taxable dividends |
| `total_household_income` | Net taxable income + other income |
| `income_per_share` | Total income divided by number of shares |
| `brackets_breakdown` | Detailed breakdown per tax bracket |
| `tax_per_share` | Tax calculated per share |
| `gross_tax` | Tax per share × number of shares (before décote) |
| `decote_applied` | Whether the décote was applied |
| `decote_amount` | Amount of the décote reduction |
| `net_personal_income_tax` | Final income tax after décote |
| `currency` | Currency code (EUR) |

---

## 6. Edge Cases

| Case | Behavior |
| :--- | :------- |
| **Zero Income** | Tax is 0. |
| **Income Below First Bracket (11 600 €)** | Tax is 0 (after the 0% bracket). |
| **PFU Dividend Option** | `dividends_taxable_base` is 0; dividends not included in IR calculation. |
| **Very High Income** | Progressive brackets apply up to the highest bracket (45%). |
| **Multiple Tax Shares** | Income per share is divided accordingly; quotient familial cap may apply. |
| **Single Share** | Standard calculation without quotient familial cap concerns. |

---

## 7. Dependencies and Interfacing

- **Depends on:**
  - **Gérant Social Charges** component (requires `net_remuneration_before_ir`).
  - **Dividend Progressive Scale (Barème)** component (requires `dividends_taxable_base` if that option is chosen).
  - External configuration for tax brackets and décote thresholds.
- **Provides input to:**
  - Overall fiscal synthesis for total fiscal charges.
  - Final net revenue calculation for the manager.

---

> **Compliance Warning:** This component provides an estimate based on current regulations (2026). Income tax brackets, décote thresholds, and quotient familial caps are subject to annual revisions by French legislative authorities.
