# Technical Specification: Dividend Progressive Scale (Barème) Calculation

**Document Version:** 1.0  
**Date:** 16 May 2026  
**Target Audience:** Backend Developers, Compliance Officers, QA Engineers  

**Context:** This component calculates the tax on dividends distributed to a *Gérant Majoritaire Unique* of an EURL under the IS regime, using the **Barème Progressif** (Progressive Income Tax Scale) option. Under this option, dividends benefit from a **40% allowance** before being added to the manager's other income.

---

## 1. Overview

Under the Barème Progressif option, dividends are taxed through the progressive income tax scale. The calculation involves two distinct components:

1. **Taxable Base:** Dividends × (1 - 40 %) — the 40% allowance is applied.
2. **Social Levies (*Prélèvements Sociaux*):** Dividends × 17,2 % — always due regardless of the option chosen.
3. **Income Tax:** The taxable base is reported to the Personal Income Tax (IR) component for calculation via the progressive scale.

This component computes the **taxable base** (for the IR component) and the **prélèvements sociaux**, but does **not** compute the final income tax itself (that is the responsibility of the IR component).

### Scope Constraints

- **Target Profile:** Gérant Majoritaire Unique (TNS status) of an EURL under IS.
- **Country:** France.
- **Year:** 2026 legislative parameters.
- **Exclusions:** This component does **not** calculate the final income tax (IR) — it only prepares the taxable base. It does **not** calculate TNS contributions on dividends or the PFU flat tax.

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
| **Dividend Allowance Rate** | 40 % | Applied to dividends before income tax calculation |
| **Social Levies Rate** | 17,2 % | CSG/CRDS — always due on dividends |

---

## 4. Calculation Logic

### Step 1: Calculate Taxable Base (for Income Tax Purposes)

```text
Allowance_Amount      = Dividends_Distributed × 40 %
Taxable_Base          = Dividends_Distributed - Allowance_Amount
                     = Dividends_Distributed × (1 - 40 %)
                     = Dividends_Distributed × 60 %
```

> The `Taxable_Base` is passed to the **Personal Income Tax (IR)** component for progressive scale calculation.

### Step 2: Calculate Social Levies (*Prélèvements Sociaux*)

```text
Social_Levies_Dividends = Dividends_Distributed × 17,2 %
```

> These social levies are **always due** regardless of the tax option chosen (PFU or Barème). They are separate from TNS contributions.

---

## 5. Output Specifications

The component shall return a structured JSON object containing:

```json
{
  "dividends_distributed": 50000.00,
  "allowance_rate": 0.40,
  "allowance_amount": 20000.00,
  "taxable_base_for_ir": 30000.00,
  "social_levies_dividends": 8600.00,
  "tax_option": "BAREME_PROGRESSIF",
  "currency": "EUR",
  "note": "The taxable base (30000.00) must be passed to the Personal Income Tax (IR) component for progressive scale calculation. Social levies (17.2%) are always due and are in addition to any TNS contributions on the portion exceeding 10% of share capital."
}
```

### Output Fields

| Field | Description |
| :---- | :---------- |
| `dividends_distributed` | Input total dividends |
| `allowance_rate` | The 40 % allowance rate applied |
| `allowance_amount` | Amount of the allowance (40 % of dividends) |
| `taxable_base_for_ir` | Base amount to be included in taxable income for IR calculation |
| `social_levies_dividends` | Prélèvements sociaux at 17,2 % — always due |
| `tax_option` | Always `"BAREME_PROGRESSIF"` for this component |
| `currency` | Currency code (EUR) |
| `note` | Informational note about the interaction with IR and TNS |

---

## 6. Edge Cases

| Case | Behavior |
| :--- | :------- |
| **No Dividends Distributed** | All output amounts are zero. |
| **Zero Dividends** | All output amounts are zero. |
| **Very Large Dividends** | Allowance applies linearly with no cap. Social levies also apply linearly. |

---

## 7. Dependencies and Interfacing

- **Depends on:** Dividend amount input.
- **Provides input to:**
  - **Personal Income Tax (IR) Calculation** component (receives `taxable_base_for_ir`).
  - Overall fiscal synthesis (receives `social_levies_dividends`).
- **Mutual Exclusivity:** This component is mutually exclusive with the **PFU Flat Tax** component. Only one dividend tax option should be applied per calculation scenario.

---

> **Compliance Warning:** This component provides an estimate based on current regulations (2026). The allowance rate and social levies rates are subject to annual revisions by French legislative authorities.
