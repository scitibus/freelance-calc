# Technical Specification: Dividend Social Contributions

**Date:** 2026-05-16
**Context:** Dividend distribution to a majority managing director (gérant majoritaire) of a French EURL/SARL under the TNS regime.
**Scope:** Computes social levies (CSG/CRDS/solidarity) and TNS contributions on distributed dividends. Receives `distributed_dividends`, capital base components, and `regime_election`; outputs social charges breakdown including `total_social_charges` and `current_year_deductible_csg`.

---

## 1. Overview

This component calculates all social charges on distributed dividends:

- Social levies on the entirety of dividends (CSG + CRDS + solidarity).
- TNS contributions on the excess portion above the exempt threshold (10% of capital base).
- The current year's deductible CSG amount (for use by external systems in year N+1).

It is a pure function: given a set of inputs, it produces deterministic outputs with no side effects or internal state.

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

## 3. Configuration File

| Key | Description | Example Value |
|-----|-------------|---------------|
| `social_levies_total_rate` | Combined CSG + CRDS + solidarity rate | `0.172` |
| `csg_deductible_rate` | Deductible portion of CSG | `0.068` |
| `tns_contribution_rate` | Combined TNS contribution rate | `0.45` |
| `exempt_threshold_percentage` | Percentage of capital base forming the exempt threshold | `0.10` |
| `progressive_abatement_rate` | Abatement applied to TNS base under progressive scale | `0.40` |

---

## 4. Inputs

| Parameter | Type | Description |
|-----------|------|-------------|
| `distributed_dividends` | `Decimal` | Total gross dividends distributed in the fiscal year. |
| `share_capital` | `Decimal` | Registered share capital. |
| `share_premium` | `Decimal` | Share premiums (primes d'émission). |
| `associate_current_accounts` | `Decimal` | Associate current account balances. |
| `regime_election` | `Enum` (`PFU`, `PROGRESSIVE`) | Taxpayer's chosen regime. |

---

## 5. Calculation Logic

### Step 1 — Exempt Threshold

```
exempt_threshold = exempt_threshold_percentage × (share_capital + share_premium + associate_current_accounts)
```

### Step 2 — Partition Dividends

```
exempt_portion = min(distributed_dividends, exempt_threshold)
excess_portion = max(distributed_dividends - exempt_threshold, 0)
```

### Step 3 — Social Levies (all dividends, regardless of regime)

```
social_levies = distributed_dividends × social_levies_total_rate
current_year_deductible_csg = distributed_dividends × csg_deductible_rate
```

### Step 4 — TNS Contributions (excess portion only; base depends on regime)

- If `PFU`: `tns_base = excess_portion`
- If `PROGRESSIVE`: `tns_base = excess_portion × (1 - progressive_abatement_rate)`

```
tns_contributions = tns_base × tns_contribution_rate
```

### Step 5 — Total

```
total_social_charges = social_levies + tns_contributions
```

---

## 6. Output Specifications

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

---

## 7. Edge Cases

- If `distributed_dividends` ≤ 0, all monetary outputs are 0.
- If `excess_portion` = 0, then `tns_base` = 0 and `tns_contributions` = 0.
- If `regime_election` is `null` or unrecognized, the component must reject the input with a validation error.
- All monetary values rounded to the nearest cent using banker's rounding at the output stage only.

---

## 8. Dependencies and Interfacing

- **Depends on:** External configuration file for rates and thresholds.
- **Provides input to:**
  - Phase 3b (Dividend Income Tax) — requires `current_year_deductible_csg` for N+1 deduction.
  - Phase 4 (Personal Income Tax) — requires `total_social_charges` for overall fiscal synthesis.

---

## 9. Test Scenarios

| Scenario | Dividends | Threshold | Regime | Expected Behavior |
|----------|-----------|-----------|--------|-------------------|
| Zero dividends | 0 | Any | Any | All outputs = 0 |
| Below threshold | 500 | 1,000 | Any | `excess_portion` = 0, `tns_contributions` = 0 |
| Above threshold, PFU | 5,000 | 1,000 | PFU | `tns_base` = 4,000 (no abatement) |
| Above threshold, Progressive | 5,000 | 1,000 | PROGRESSIVE | `tns_base` = 2,400 (4,000 × 60%) |
| Deductible CSG generation | 10,000 | Any | Any | `current_year_deductible_csg` = 680 |

---

## 10. Implementation Notes

- **Decimal precision:** All calculations must use fixed-point decimal types (not floating-point). Round to 2 decimal places using banker's rounding at the output stage only; intermediate values must retain full precision.
- **Null safety:** `regime_election` must reject unrecognized non-null values with a validation error.
- **Configuration validation:** On load, validate that all required configuration keys are present and that rate values are within the `[0, 1]` range.

---

> **Compliance Warning:** This component provides an estimate based on current regulations (2026). Social contribution rates and thresholds are subject to annual revisions by French legislative authorities.