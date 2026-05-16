# Technical Specification: Dividend Flat Tax (PFU) Calculation

**Document Version:** 1.0  
**Date:** 16 May 2026  
**Target Audience:** Backend Developers, Compliance Officers, QA Engineers  

**Context:** This component calculates the **Prélèvement Forfaitaire Unique (PFU) — Flat Tax** on dividends distributed to a *Gérant Majoritaire Unique* of an EURL under the IS regime. The PFU is the default tax option for dividends, levied at a flat rate of 30%.

---

## 1. Overview

Under the PFU regime, dividends are subject to a single flat tax of **30%**, composed of:
- **12,8 %** Income Tax (*Impôt sur le Revenu*)
- **17,2 %** Social Levies (*Prélèvements Sociaux*: CSG, CRDS, etc.)

This component computes the tax amounts for both components separately.

> ⚠️ **Important:** The 17,2 % prélèvements sociaux from the PFU are **in addition to** any TNS social contributions calculated on the dividend portion exceeding 10% of share capital. These are separate charges.

### Scope Constraints

- **Target Profile:** Gérant Majoritaire Unique (TNS status) of an EURL under IS.
- **Country:** France.
- **Year:** 2026 legislative parameters.
- **Exclusions:** This component does **not** calculate TNS social contributions on dividends, progressive income tax (barème progressif), or the manager's salary social charges.

---

## 2. Input Data Requirements

The component requires the following validated inputs:

| Parameter | Type | Description | Validation Rules |
| :--- | :--- | :--- | :--- |
| `dividends_distributed` | `Decimal` | Total amount of dividends paid to the manager. | Must be ≥ 0. Default: 0. |

---

## 3. Constants and Legislative Parameters (2026)

> **Note:** These values should be sourced from an external configuration file updated annually.

| Parameter | Value | Details |
| :-------- | :---- | :------ |
| **PFU Flat Tax Rate** | 30 % | Combined rate |
| **Income Tax Component (PFU)** | 12,8 % | Portion representing income tax |
| **Social Levies Component (PFU)** | 17,2 % | Portion representing prélèvements sociaux |

---

## 4. Calculation Logic

The calculation is straightforward, applying fixed rates to the total dividend amount.

### Step 1: Calculate Income Tax Component

```text
Income_Tax_Dividends  = Dividends_Distributed × 12,8 %
```

### Step 2: Calculate Social Levies Component

```text
Social_Levies_Dividends  = Dividends_Distributed × 17,2 %
```

### Step 3: Calculate Total Flat Tax

```text
Total_Flat_Tax  = Dividends_Distributed × 30 %
               = Income_Tax_Dividends + Social_Levies_Dividends
```

---

## 5. Output Specifications

The component shall return a structured JSON object containing:

```json
{
  "dividends_distributed": 50000.00,
  "income_tax_dividends": 6400.00,
  "social_levies_dividends": 8600.00,
  "total_flat_tax": 15000.00,
  "tax_option": "PFU",
  "currency": "EUR",
  "note": "Social levies (17.2%) are in addition to any TNS contributions on the portion exceeding 10% of share capital."
}
```

### Output Fields

| Field | Description |
| :---- | :---------- |
| `dividends_distributed` | Input total dividends |
| `income_tax_dividends` | Income tax portion at 12,8 % |
| `social_levies_dividends` | Social levies portion at 17,2 % |
| `total_flat_tax` | Total PFU tax = both components combined |
| `tax_option` | Always `"PFU"` for this component |
| `currency` | Currency code (EUR) |
| `note` | Informational note about interaction with TNS contributions |

---

## 6. Edge Cases

| Case | Behavior |
| :--- | :------- |
| **No Dividends Distributed** | All output amounts are zero. |
| **Zero Dividends** | All output amounts are zero. |
| **Very Large Dividends** | Rates apply linearly with no cap. |

---

## 7. Dependencies and Interfacing

- **Depends on:** Dividend amount input.
- **Provides input to:**
  - Overall fiscal synthesis (total tax on dividends).
  - This component is mutually exclusive with the **Barème Progressif** component — only one dividend tax option should be applied.

---

> **Compliance Warning:** This component provides an estimate based on current regulations (2026). The PFU rate is subject to annual revisions by French legislative authorities.
