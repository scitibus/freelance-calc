# Technical Specification: French TNS Dividend Tax & Social Contribution Components

**Version:** 3.0  
**Date:** 2026-05-16  
**Scope:** Dividend distribution to a majority managing director (gérant majoritaire) of a French EURL/SARL under the TNS regime.

---

## 1. Overview

This document specifies two independent software components:

- **Social Contributions Calculator** — Computes social levies and TNS contributions on distributed dividends.
- **Income Tax Calculator** — Computes income tax liability and the taxable income adjustment on distributed dividends.

Each component owns its own configuration file and has no dependency on the other. They are designed as pure functions: given a set of inputs, they produce deterministic outputs with no side effects or internal state.

---

## 2. Glossary

| Term | Definition |
|------|------------|
| Distributed Dividends | Total gross dividend amount paid out in the fiscal year. |
| Capital Base | Sum of share capital, share premiums, and associate current account balances. |
| Exempt Threshold | 10% × Capital Base. Dividends below this are exempt from TNS contributions. |
| Social Levies | Fixed-rate contributions (CSG + CRDS + solidarity) applied to all dividends. |
| Deductible CSG | The 6.8% portion of social levies deductible from taxable income in the following year (under progressive scale only). |
| TNS Contributions | Social contributions applied only to dividends exceeding the exempt threshold. |
| PFU | Prélèvement Forfaitaire Unique — flat tax regime (12.8% income tax + 17.2% social levies). |
| Progressive Scale | Income tax regime where 60% of dividends are added to taxable income after a 40% abatement. |

---

## 3. Component 1: Social Contributions Calculator

### 3.1 Purpose

Calculates all social charges on distributed dividends:

- Social levies on the entirety of dividends.
- TNS contributions on the excess portion above the exempt threshold.
- The current year's deductible CSG amount (for use by external systems in year N+1).

### 3.2 Configuration File

| Key | Description | Example Value |
|-----|-------------|---------------|
| `social_levies_total_rate` | Combined CSG + CRDS + solidarity rate | `0.172` |
| `csg_deductible_rate` | Deductible portion of CSG | `0.068` |
| `tns_contribution_rate` | Combined TNS contribution rate | `0.45` |
| `exempt_threshold_percentage` | Percentage of capital base forming the exempt threshold | `0.10` |
| `progressive_abatement_rate` | Abatement applied to TNS base under progressive scale | `0.40` |

### 3.3 Inputs

| Parameter | Type | Description |
|-----------|------|-------------|
| `distributed_dividends` | `Decimal` | Total gross dividends distributed in the fiscal year. |
| `share_capital` | `Decimal` | Registered share capital. |
| `share_premium` | `Decimal` | Share premiums (primes d'émission). |
| `associate_current_accounts` | `Decimal` | Associate current account balances. |
| `regime_election` | `Enum` (`PFU`, `PROGRESSIVE`) | Taxpayer's chosen regime. |

### 3.4 Processing Rules

**Step 1 — Exempt Threshold:**

```
exempt_threshold = exempt_threshold_percentage × (share_capital + share_premium + associate_current_accounts)
```

**Step 2 — Partition Dividends:**

```
exempt_portion = min(distributed_dividends, exempt_threshold)
excess_portion = max(distributed_dividends - exempt_threshold, 0)
```

**Step 3 — Social Levies** (all dividends, regardless of regime):

```
social_levies = distributed_dividends × social_levies_total_rate
current_year_deductible_csg = distributed_dividends × csg_deductible_rate
```

**Step 4 — TNS Contributions** (excess portion only; base depends on regime):

- If `PFU`: `tns_base = excess_portion`
- If `PROGRESSIVE`: `tns_base = excess_portion × (1 - progressive_abatement_rate)`

```
tns_contributions = tns_base × tns_contribution_rate
```

**Step 5 — Total:**

```
total_social_charges = social_levies + tns_contributions
```

### 3.5 Outputs

| Field | Type | Description |
|-------|------|-------------|
| `exempt_threshold` | `Decimal` | Computed exempt threshold amount. |
| `exempt_portion` | `Decimal` | Dividends within the threshold. |
| `excess_portion` | `Decimal` | Dividends exceeding the threshold. |
| `tns_base` | `Decimal` | Base used for TNS calculation (may be abated under progressive). |
| `social_levies` | `Decimal` | Total CSG/CRDS/solidarity on all dividends. |
| `current_year_deductible_csg` | `Decimal` | 6.8% of gross dividends — deductible from taxable income in N+1 under progressive scale. |
| `tns_contributions` | `Decimal` | TNS contributions on the excess portion. |
| `total_social_charges` | `Decimal` | Sum of social levies and TNS contributions. |

### 3.6 Edge Cases

- If `distributed_dividends` ≤ 0, all monetary outputs are 0.
- If `excess_portion` = 0, then `tns_base` = 0 and `tns_contributions` = 0.
- If `regime_election` is `null` or unrecognized, the component must reject the input with a validation error.
- All monetary values rounded to the nearest cent using banker's rounding at the output stage only.

---

## 4. Component 2: Income Tax Calculator

### 4.1 Purpose

Calculates income tax liability and the net amount to be added to the taxpayer's taxable income, based on the elected regime. Accepts the prior year's deductible CSG as an explicit input to apply the deduction under the progressive scale.

### 4.2 Configuration File

| Key | Description | Example Value |
|-----|-------------|---------------|
| `pfu_income_tax_rate` | Flat tax rate under PFU | `0.128` |
| `progressive_abatement_rate` | Abatement rate under progressive scale | `0.40` |
| `default_regime` | Default regime if none specified (`"PFU"` or `"PROGRESSIVE"`) | `"PFU"` |

### 4.3 Inputs

| Parameter | Type | Description |
|-----------|------|-------------|
| `distributed_dividends` | `Decimal` | Total gross dividends distributed in the fiscal year. |
| `regime_election` | `Enum` (`PFU`, `PROGRESSIVE`) or `null` | Taxpayer's chosen regime. Falls back to `default_regime` if `null`. |
| `prior_year_deductible_csg` | `Decimal` | Deductible CSG amount from year N-1. Must be provided explicitly by the caller. Defaults to 0 if `null`. |

### 4.4 Processing Rules

**Case A — PFU Regime:**

```
income_tax = distributed_dividends × pfu_income_tax_rate
taxable_income_addition = 0
unused_csg_deduction = 0
```

> **Rationale:** Under PFU, income tax is settled at the flat rate. No amount enters the progressive tax base, so the prior-year CSG deduction has no effect.

**Case B — Progressive Scale:**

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

> **Rationale:** Under the progressive scale, the 40% abatement is applied first, then the prior-year deductible CSG reduces the addition. The actual tax is computed by an external engine on the aggregate taxable income — outside this component's scope.

**Case C — Null or Unrecognized Regime:**

Apply the regime specified by `default_regime` in the configuration file.

### 4.5 Outputs

| Field | Type | Description |
|-------|------|-------------|
| `regime_applied` | `Enum` (`PFU`, `PROGRESSIVE`) | The regime actually used for computation. |
| `income_tax` | `Decimal` | Income tax payable directly on dividends (non-zero only under PFU). |
| `taxable_income_addition` | `Decimal` | Net amount to add to total taxable income (non-zero only under PROGRESSIVE). |
| `unused_csg_deduction` | `Decimal` | Portion of `prior_year_deductible_csg` that exceeded `gross_taxable_addition` and could not be applied. |

### 4.6 Edge Cases

- If `distributed_dividends` ≤ 0, all monetary outputs are 0.
- If `prior_year_deductible_csg` is `null`, treat as 0.
- If `prior_year_deductible_csg` > `gross_taxable_addition`, clamp `taxable_income_addition` to 0 and report the excess in `unused_csg_deduction`.
- All monetary values rounded to the nearest cent using banker's rounding at the output stage only.

---

## 5. Configuration Isolation

Each component reads from its own configuration file. There is no shared configuration. The `progressive_abatement_rate` key appears in both files because it serves different purposes:

| Component | Purpose of `progressive_abatement_rate` |
|-----------|----------------------------------------|
| Component 1 | Reduces the TNS contribution base under the progressive scale. |
| Component 2 | Reduces the dividend amount before adding to taxable income. |

While the value is currently identical (`0.40`) in both contexts, maintaining separate configurations allows each to evolve independently if legislation changes one application but not the other.

---

## 6. Validation & Testing Recommendations

### 6.1 Component 1 — Key Test Scenarios

| Scenario | Dividends | Threshold | Regime | Expected Behavior |
|----------|-----------|-----------|--------|-------------------|
| Zero dividends | 0 | Any | Any | All outputs = 0 |
| Below threshold | 500 | 1,000 | Any | `excess_portion` = 0, `tns_contributions` = 0 |
| Above threshold, PFU | 5,000 | 1,000 | PFU | `tns_base` = 4,000 (no abatement) |
| Above threshold, Progressive | 5,000 | 1,000 | PROGRESSIVE | `tns_base` = 2,400 (4,000 × 60%) |
| Deductible CSG generation | 10,000 | Any | Any | `current_year_deductible_csg` = 680 |

### 6.2 Component 2 — Key Test Scenarios

| Scenario | Dividends | Regime | Prior CSG | Expected Behavior |
|----------|-----------|--------|-----------|-------------------|
| PFU standard | 10,000 | PFU | Any | `income_tax` = 1,280, `taxable_income_addition` = 0 |
| Progressive, no prior CSG | 10,000 | PROGRESSIVE | 0 | `taxable_income_addition` = 6,000, `income_tax` = 0 |
| Progressive, with prior CSG | 10,000 | PROGRESSIVE | 680 | `taxable_income_addition` = 5,320, `income_tax` = 0 |
| Progressive, CSG exceeds base | 10,000 | PROGRESSIVE | 7,000 | `taxable_income_addition` = 0, `unused_csg_deduction` = 1,000 |
| First year (null prior CSG) | 10,000 | PROGRESSIVE | `null` | Treated as 0; `taxable_income_addition` = 6,000 |
| Null regime | 10,000 | `null` | 0 | Falls back to `default_regime` |

---

## 7. Implementation Notes

- **Decimal precision:** All calculations must use fixed-point decimal types (not floating-point). Round to 2 decimal places using banker's rounding at the output stage only; intermediate values must retain full precision.
- **Null safety:** `prior_year_deductible_csg` defaults to 0 if `null`. `regime_election` falls back to `default_regime` if `null` but must reject unrecognized non-null values.
- **Configuration validation:** On load, each component should validate that all required configuration keys are present and that rate values are within the `[0, 1]` range.