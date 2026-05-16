# Spécification Fonctionnelle : Calcul Fiscal et Social EURL (IS)

> Voici le document de spécification fonctionnelle dédié exclusivement au calcul des impôts et des cotisations sociales pour une **EURL à l'Impôt sur les Sociétés (IS)** avec un gérant majoritaire unique, basé sur la législation française en vigueur en **2026**.

- **Version :** 1.0
- **Date :** 16 Mai 2026
- **Cible :** Composant de calcul fiscal et social (excluant CFE, TVA et régime IR).

---

## 1. Périmètre et Hypothèses

Ce module calcule les flux financiers liés à la fiscalité et aux charges sociales d'une EURL soumise à l'Impôt sur les Sociétés (IS) avec un **Gérant Majoritaire Unique** (statut TNS — Travailleur Non Salarié).

### Hypothèses restrictives

| Domaine | Hypothèse |
| ------- | --------- |
| **Statut juridique** | EURL (Unipersonnelle) |
| **Régime fiscal** | Impôt sur les Sociétés (IS) uniquement |
| **Dirigeant** | Gérant unique et majoritaire (détient > 50% du capital) |
| **Régime social** | TNS (Sécurité Sociale des Indépendants) |
| **Régime d'imposition des revenus** | Hors régime micro-entreprise (calcul sur le réel) |
| **Exclusions** | La Cotisation Foncière des Entreprises (CFE) et la TVA sont traitées par d'autres modules |

---

## 2. Entrées du Système

Le calcul nécessite les données suivantes :

| Entrée | Description |
| ------ | ----------- |
| **Chiffre d'Affaires (CA) HT** | Montant total des ventes/prestations |
| **Charges d'Exploitation** | Frais déductibles hors rémunération du gérant et hors charges sociales (loyer, achats, honoraires, amortissements, etc.) |
| **Rémunération Brute du Gérant** | Montant annuel brut que le gérant souhaite se verser |
| **Capital Social** | Montant du capital de l'EURL (nécessaire pour le calcul des dividendes) |
| **Dividendes Distribués** | Montant des dividendes versés (optionnel, par défaut 0) |
| **Situation Personnelle** | Nombre de parts fiscales (pour l'impôt sur le revenu personnel du gérant) |
| **Autres Revenus du Foyer** | Revenus imposables hors EURL (pour le barème IR personnel) |
| **Option ACRE** | Booléen (Oui/Non) indiquant si l'aide à la création s'applique |
| **Option Dividendes** | Choix entre Prélèvement Forfaitaire Unique (PFU) ou Barème Progressif |

---

## 3. Constantes et Paramètres Législatifs (2026)

> **Note :** Toutes les valeurs proviennent d'un fichier de configuration externe mis à jour annuellement.

| Paramètre | Valeur | Détails |
| --------- | ------ | ------- |
| **PASS** (Plafond Annuel de la Sécurité Sociale) | 48 060 € | — |
| **Abattement forfaitaire TNS** (Assiette Unique) | 26 % | Plafonné à 1,3 × PASS |
| **Taux IS Réduit** | 15 % | Sous conditions PME, jusqu'à 42 500 € de bénéfice |
| **Taux IS Normal** | 25 % | — |
| **Taux PFU (Flat Tax)** | 30 % | 12,8 % IR + 17,2 % Prélèvements Sociaux |
| **Seuil Cotisations Dividendes** | 10 % | Du Capital Social |
| **Réduction ACRE** | 25 % | À partir du 1er juillet 2026 |

---

## 4. Algorithmes de Calcul

Le processus se déroule en **trois phases séquentielles** :

1. **Calcul des Cotisations Sociales du Gérant** (basé sur sa rémunération)
2. **Calcul de l'Impôt sur les Sociétés (IS)** (basé sur le résultat net)
3. **Calcul de l'Impôt Personnel et des Dividendes** (basé sur le revenu net du gérant)

---

### Phase 1 : Calcul des Cotisations Sociales du Gérant (TNS)

Depuis 2026, les cotisations sont calculées sur une **assiette unique** issue d'un abattement forfaitaire.

#### Étape 1.1 : Détermination de l'Assiette de Cotisations

```text
Revenu Brut Social (RBS)  = Rémunération Brute du Gérant
Abattement Brut           = RBS × 26 %
Plafond d'Abattement      = 1,3 × PASS (62 478 €)
Abattement Effectif       = Minimum(Abattement Brut, Plafond d'Abattement)
Assiette de Cotisations   = RBS - Abattement Effectif
```

> ⚠️ **Note :** Si l'assiette est négative (cas rare), elle est fixée à 0. Des cotisations minimales s'appliquent même en l'absence de revenu.

#### Étape 1.2 : Application des Taux de Cotisations

Les taux suivants s'appliquent sur l'**Assiette de Cotisations** :

| Poste | Taux (2026) | Note |
| ----- | ----------- | ---- |
| **Maladie / Maternité** | Progressif (1,5 % à 8,5 %) | Taux variable selon le ratio Assiette/PASS |
| **Retraite de Base** | 17,75 % | Dont partie invalidité-décès incluse |
| **Retraite Complémentaire** | ~6 % à 7 % | Selon catégorie pro (Libéral/Artisan) |
| **Invalidité-Décès** | 1,30 % | Inclus dans la retraite de base ou séparé selon régime |
| **Allocations Familiales** | 5,25 % | Fixe |
| **CSG (Déductible)** | 6,80 % | Partie déductible du revenu imposable IR |
| **CSG (Non Déductible)** | 2,40 % | — |
| **CRDS** | 0,50 % | — |
| **Formation Pro** | 0,25 % | — |

**Calcul :** `Montant_Cotisation = Assiette × Taux`

#### Étape 1.3 : Application de l'ACRE (si applicable)

Si le gérant est éligible à l'ACRE :

```text
Total_Cotisations_Sociales = Σ(Montant_Cotisations) × (1 - 0,25)
```

#### Sortie Phase 1

```text
Total_Cotisations_Sociales
Rémunération_Nette_Avant_IR = Rémunération_Brute - Total_Cotisations_Sociales
```

---

### Phase 2 : Calcul de l'Impôt sur les Sociétés (IS)

L'IS est calculé sur le bénéfice imposable de l'entreprise.

#### Étape 2.1 : Calcul du Résultat Imposable

```text
Bénéfice Brut      = Chiffre d'Affaires - Charges d'Exploitation
Résultat Avant IS  = Bénéfice Brut - Rémunération Brute du Gérant - Total_Cotisations_Sociales
```

> ⚠️ **Note :** La rémunération brute **ET** les cotisations sociales sont des charges déductibles pour l'entreprise.

#### Étape 2.2 : Application du Barème IS

> **Condition préalable :** Vérification des conditions PME (CA ≤ 10M€, capital détenu à 75% par des personnes physiques) pour le taux réduit.

**Cas A :** Éligible au taux réduit

```text
Part Imposée à 15%  = Minimum(Résultat Avant IS, 42 500 €)
Part Imposée à 25%  = Maximum(0, Résultat Avant IS - 42 500 €)
IS Total            = (Part 15% × 0,15) + (Part 25% × 0,25)
```

**Cas B :** Non éligible (Taux Normal)

```text
IS Total = Résultat Avant IS × 0,25
```

> ⚠️ Si `Résultat Avant IS < 0` : `IS Total = 0` (Déficit reportable).

#### Sortie Phase 2

```text
IS_Dû
Bénéfice_Net_Après_IS = Résultat_Avant_IS - IS_Dû
```

---

### Phase 3 : Calcul des Dividendes et Impôt Personnel

Cette phase traite la distribution des bénéfices restants et l'imposition personnelle du gérant.

#### Étape 3.1 : Calcul des Cotisations Sociales sur Dividendes

Pour un gérant majoritaire, les dividendes au-delà de **10% du capital** sont soumis aux cotisations TNS.

```text
Seuil Exonéré                  = Capital Social × 10 %
Dividendes Soumis aux Cotisations = Maximum(0, Dividendes Distribués - Seuil Exonéré)
```

Si `Dividendes_Soumis > 0` :

- On applique la logique de la **Phase 1** (Assiette unique + taux TNS) sur ce montant spécifique.
- `Cotisations_Sociales_Dividendes = Résultat du calcul`

#### Étape 3.2 : Calcul de l'Impôt sur les Dividendes

Selon l'option choisie par le gérant :

##### Option A : PFU (Flat Tax — Par défaut)

```text
Impôt Dividendes               = Dividendes Distribués × 12,8 %
Prélèvements Sociaux Dividendes = Dividendes Distribués × 17,2 %
Total Taxe Dividendes           = Dividendes Distribués × 30 %
```

> ⚠️ **Note :** Les prélèvements sociaux du PFU (17,2%) s'ajoutent aux cotisations TNS calculées à l'étape 3.1 sur la fraction excédentaire.

##### Option B : Barème Progressif

```text
Base Imposable         = Dividendes Distribués × (1 - 40 %)   (Abattement de 40%)
Prélèvements Sociaux   = Dividendes Distribués × 17,2 %       (Toujours dus)
Impôt Revenu          = Calculé via le barème progressif (voir Étape 3.3) sur la base imposable
```

#### Étape 3.3 : Calcul de l'Impôt sur le Revenu (IR) Personnel

L'impôt personnel est calculé sur le revenu net du gérant (salaire + dividendes imposables).

```text
Revenu Net Fiscal  = Rémunération_Nette_Avant_IR + (Dividendes Distribués × 40% si option Barème, sinon 0)
Revenu Global      = Revenu Net Fiscal + Autres Revenus du Foyer
Revenu par Part    = Revenu Global / Nombre de Parts
```

##### Barème Progressif 2026

| Tranche | Taux | Plafond |
| ------- | ---- | ------- |
| 1 | **0 %** | jusqu'à 11 600 € |
| 2 | **11 %** | de 11 601 € à 29 579 € |
| 3 | **30 %** | de 29 580 € à 84 577 € |
| 4 | **41 %** | de 84 578 € à 181 917 € |
| 5 | **45 %** | au-delà de 181 917 € |

**Calcul :** Somme des *(Tranche × Taux)* pour chaque segment.

```text
Impôt Brut = Somme × Nombre de Parts
```

> **Décote :** Appliquer si l'impôt est faible (selon règles légales).

```text
Impôt Personnel Final = Impôt Brut (après décote et plafonnement quotient familial)
```

---

## 5. Résultats Attendus (Sorties)

Le module doit retourner les valeurs suivantes :

### Pour l'Entreprise

| Sortie | Description |
| ------ | ----------- |
| `Résultat_Avant_IS` | Bénéfice imposable |
| `Montant_IS` | Impôt sur les sociétés dû |
| `Bénéfice_Net_Disponible` | Après IS |

### Pour le Gérant (Revenus)

| Sortie | Description |
| ------ | ----------- |
| `Rémunération_Brute` | Salaire brut |
| `Total_Cotisations_Sociales_Salaire` | Cotisations sociales sur salaire |
| `Rémunération_Nette_Avant_IR` | Salaire net avant IR |
| `Impôt_Revenu_Personnel` | Sur salaire + dividendes |
| `Revenu_Net_Final` | Après toutes taxes et charges |

### Pour les Dividendes (si distribués)

| Sortie | Description |
| ------ | ----------- |
| `Fraction_Sujette_Cotisations_TNS` | Part des dividendes soumise aux cotisations |
| `Montant_Cotisations_TNS_Dividendes` | Cotisations TNS sur dividendes |
| `Montant_Impôt_Dividendes` | PFU ou Barème |
| `Montant_Prélèvements_Sociaux_Dividendes` | Prélèvements sociaux sur dividendes |

### Synthèse Fiscale

| Sortie | Description |
| ------ | ----------- |
| `Charge_Sociale_Totale` | Salaire + Dividendes |
| `Charge_Fiscale_Totale` | IS + IR Personnel + Taxes Dividendes |
| `Taux_Effectif_Global` | Total Charges / Chiffre d'Affaires |

---

## 6. Règles de Gestion Spécifiques

| Règle | Description |
| ----- | ----------- |
| **Circularité** | Aucun calcul circulaire n'existe ici car la rémunération est une entrée fixe (contrairement au régime IR où elle dépend du bénéfice). |
| **Seuil 10%** | Si les dividendes distribués sont inférieurs à 10% du capital, aucune cotisation sociale TNS ne s'applique sur les dividendes (seul le PFU ou l'IR s'applique). |
| **Déficit** | Si le résultat avant IS est négatif, l'IS est nul. Le déficit peut être reporté (information à fournir, mais pas de calcul de crédit d'impôt immédiat dans ce module). |
| **ACRE** | La réduction de 25% s'applique uniquement sur les cotisations sociales (salaire et dividendes soumis), pas sur l'IS ni l'IR. |

---

> **Note finale :** Ce document décrit la logique métier pure. L'implémentation technique (langage, architecture) est hors périmètre.
