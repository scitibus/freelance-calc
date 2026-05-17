# Technical Specification: Dividend Income Tax

**Date:** 2026-05-16
**Context:** Dividend distribution to a majority managing director (gérant majoritaire) of a French EURL/SARL under the TNS regime.
**Scope:** Computes income tax liability and the taxable income adjustment on distributed dividends. Receives `distributed_dividends`, `regime_election`, and `prior_year_deductible_csg`; outputs `income_tax` (under PFU) or `taxable_income_addition` (under progressive scale) plus `unused_csg_deduction`.

---

## 1. Overview

This component calculates income tax liability and the net amount to be added to the taxpayer's taxable income, based on the elected regime. It accepts the prior year's deductible CSG as an explicit input to apply the deduction under the progressive scale.

It is a pure function: given a set of inputs, it produces deterministic outputs with no side effects or internal state.

---

## 2. Glossary

| Term | Definition |
|------|------------|
| Distributed Dividends | Total gross dividend amount paid out in the fiscal year. |
| PFU | Prélèvement Forfaitaire Unique — flat tax regime (12.8% income tax + 17.2% social levies). |
| Progressive Scale | Income tax regime where 60% of dividends are added to taxable income after a 40% abatement. |
| Deductible CSG | The 6.8% portion of social levies deductible from taxable income in the following year (under progressive scale only). |
| Prior Year Deductible CSG | Deductible CSG amount from year N-1, provided by the Phase 3a (Social Contributions) component. |

---

## 3. Configuration File

| Key | Description | Example Value |
|-----|-------------|---------------|
| `pfu_income_tax_rate` | Flat tax rate under PFU | `0.128` |
| `progressive_abatement_rate` | Abatement rate under progressive scale | `0.40` |
| `default_regime` | Default regime if none specified (`"PFU"` or `"PROGRESSIVE"`) | `"PFU"` |

---

## 4. Inputs

| Parameter | Type | Description |
|-----------|------|-------------|
| `distributed_dividends` | `Decimal` | Total gross dividends distributed in the fiscal year. |
| `regime_election` | `Enum` (`PFU`, `PROGRESSIVE`) or `null` | Taxpayer's chosen regime. Falls back to `default_regime` if `null`. |
| `prior_year_deductible_csg` | `Decimal` | Deductible CSG amount from year N-1. Must be provided explicitly by the caller. Defaults to 0 if `null`. |

---

## 5. Calculation Logic

### Case A — PFU Regime

```
income_tax = distributed_dividends × pfu_income_tax_rate
taxable_income_addition = 0
unused_csg_deduction = 0
```

> **Rationale:** Under PFU, income tax is settled at the flat rate. No amount enters the progressive tax base, so the prior-year CSG deduction has no effect.

### Case B — Progressive Scale

```
gross_taxable_addition = distributed_dividends × (1 - progressive_abatement_rate)
net_taxable_addition = gross_taxable_addition - prior_year_deductible_csg
```

Clamping: If `net_taxable_addition` < 0:

```
taxable_income_addition = 0
unused_csg_deduction = abs(net_taxable_addition)
```

Otherwise: `taxable_income_addition = net_taxable_addition` and `unused_csg_deduction = 0`

```
income_tax = 0
```

> **Rationale:** Under the progressive scale, the 40% abatement is applied first, then the prior-year deductible CSG reduces the addition. The actual tax is computed by Phase 4 (Personal Income Tax) on the aggregate taxable income — outside this component's scope.

### Case C — Null or Unrecognized Regime

Apply the regime specified by `default_regime` in the configuration file.

---

## 6. Output Specifications

| Field | Type | Description |
|-------|------|-------------|
| `regime_applied` | `Enum` (`PFU`, `PROGRESSIVE`) | The regime actually used for computation. |
| `income_tax` | `Decimal` | Income tax payable directly on dividends (non-zero only under PFU). |
| `taxable_income_addition` | `Decimal` | Net amount to add to total taxable income (non-zero only under PROGRESSIVE). |
| `unused_csg_deduction` | `Decimal` | Portion of `prior_year_deductible_csg` that exceeded `gross_taxable_addition` and could not be applied. |

---

## 7. Edge Cases

- If `distributed_dividends` ≤ 0, all monetary outputs are 0.
- If `prior_year_deductible_csg` is `null`, treat as 0.
- If `prior_year_deductible_csg` > `gross_taxable_addition`, clamp `taxable_income_addition` to 0 and report the excess in `unused_csg_deduction`.
- All monetary values rounded to the nearest cent using banker's rounding at the output stage only.

---

## 8. Dependencies and Interfacing

- **Depends on:**
  - Phase 3a (Dividend Social Contributions) — provides `current_year_deductible_csg` which becomes `prior_year_deductible_csg` in the following year.
  - External configuration file for tax rates and default regime.
- **Provides input to:**
  - Phase 4 (Personal Income Tax) — requires `taxable_income_addition` as `dividends_taxable_base` (under PROGRESSIVE) or `income_tax` as the flat tax amount already settled (under PFU).

---

## 9. Test Scenarios

| Scenario | Dividends | Regime | Prior CSG | Expected Behavior |
|----------|-----------|--------|-----------|-------------------|
| PFU standard | 10,000 | PFU | Any | `income_tax` = 1,280, `taxable_income_addition` = 0 |
| Progressive, no prior CSG | 10,000 | PROGRESSIVE | 0 | `taxable_income_addition` = 6,000, `income_tax` = 0 |
| Progressive, with prior CSG | 10,000 | PROGRESSIVE | 680 | `taxable_income_addition` = 5,320, `income_tax` = 0 |
| Progressive, CSG exceeds base | 10,000 | PROGRESSIVE | 7,000 | `taxable_income_addition` = 0, `unused_csg_deduction` = 1,000 |
| First year (null prior CSG) | 10,000 | PROGRESSIVE | `null` | Treated as 0; `taxable_income_addition` = 6,000 |
| Null regime | 10,000 | `null` | 0 | Falls back to `default_regime` |

---

## 10. Implementation Notes

- **Decimal precision:** All calculations must use fixed-point decimal types (not floating-point). Round to 2 decimal places using banker's rounding at the output stage only; intermediate values must retain full precision.
- **Null safety:** `prior_year_deductible_csg` defaults to 0 if `null`. `regime_election` falls back to `default_regime` if `null` but must reject unrecognized non-null values.
- **Configuration isolation:** This component reads from its own configuration file, separate from Phase 3a. The `progressive_abatement_rate` key also exists in Phase 3a's config but serves a different purpose (reducing the TNS contribution base). Maintaining separate configurations allows each to evolve independently if legislation changes one application but not the other.

---

> **Compliance Warning:** This component provides an estimate based on current regulations (2026). Income tax rates and abatement percentages are subject to annual revisions by French legislative authorities.