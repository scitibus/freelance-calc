# freelance-calc

A web application that helps freelance developers project their expected income before starting their activity in France. It provides tools to estimate revenue, taxes, and social charges, with a focus on clarity and transparency — each calculation step is explained, source references are provided, and the impact of choices (e.g. tax regime selection) is made explicit.

The current MVP targets a common case: an average earner choosing to go freelance through a mutual termination (*rupture conventionnelle*) with their employer, opting for an **EURL** legal status.

## Current state

- **Specifications** — Detailed French tax and social contribution rules have been documented under [`specifications/`](specifications/):
  - Mutual termination minimum indemnities (default and Syntech minimas)
  - Taxes and social contributions on those indemnities
  - EURL income and charges broken into 4 calculation phases:
    - Owner-manager social charges (TNS regime)
    - Corporate tax (IS)
    - Dividend social contributions
    - Dividend income tax (PFU flat rate / progressive regime)
    - Personal income tax (IR)
  - Unemployment benefits
- **Frontend skeleton** — A Vue 3 + TypeScript project has been scaffolded with:
  - Vue Router for page navigation (sidebar with two-level menu)
  - Pinia stores for state management (calculation results are persisted on explicit user save)
  - Element Plus UI component library
  - Tailwind CSS for styling
  - vue-i18n for translations
  - Vitest for unit testing business logic
  - Vite as the build tool
- **Pages created** — Placeholder pages for:
  - Mutual termination calculator
  - Unemployment benefit calculator
  - Freelance (EURL) revenue calculator

## Project setup

```sh
yarn
```

### Compile and hot-reload for development

```sh
yarn dev
```

### Type-check, compile and minify for production

```sh
yarn build
```

### Run unit tests

```sh
yarn test:unit
```

### Lint and format

```sh
yarn lint
yarn format
```

## Tech stack

| Layer              | Technology                        |
|--------------------|-----------------------------------|
| Framework          | Vue 3 + TypeScript                |
| Routing            | Vue Router                        |
| State management   | Pinia                             |
| UI components      | Element Plus                      |
| CSS                | Tailwind CSS                      |
| Tests              | Vitest                            |
| Build              | Vite                              |
| Linting / Format   | oxlint, oxfmt, ESLint             |
| Translations       | vue-i18n                          |
| Package manager    | Yarn                              |

## Architecture notes

- Visual components contain **no business logic**.
- Component state lives inside the component.
- Stateless composables expose methods for business logic.
- Calculation results are saved to the Pinia store only after explicit user action (a **save** button).
- Unit tests cover business logic only — visual components are not tested.