# freelance calculator

## Introduction

A web application to allow freelance developers to project their expected income before starting their activity. It provide a list of tools to estimate revenu, taxes and social charges. This is an MVP that focuses on a common case : an average earner choosing to go freelance through a mutual termination clause with their employer and opting for an EURL legal Status for their company.
This tools aims to provide an overall and comprehensive view of the user's projected financial situation to make decisions in a complex legal and financial framework. 

Accent will be placed on clarity and transparency : 
- the detail fo the calculation will be explained step by step to the user
- primary and secoudary source will be provided for transparency
- the impact of specific choices (for exemple choosing a tax regime or an other) will be made explicit to the user

The main way to achieve this challenging objective is to break the complexity of calculations into clearly defined steps. When a decision must be made by the user, it must only impact a single step of the calculation.
For exemple, when choosing PFU flat rate or progressive regime for taxes on dividend, the input and output format of the component must be identical in both cases, although value will vary, impacting calculations down the line. 

## implementation

The following calculation tools will be implemented :
- mutual termination minimum indemnities
- unemployment benefit
- income and charges for an EURL company. This tools is separated into different phases that act as independant component, although outputs and inputs are connected :
  - owner-manager social charges 
  - corporate tax
  - dividend social contributions
  - dividend income tax
  - personnal income tax

The goal is for the user to make various calculations using these components, then to aggregate them to have an overall view of their financial situation depending on choices of legal statuses and tax regimes : 
- net income
- social contribution paid and associated social benefits (unemployment, retirement, health insurance)
- taxes paid (IS, IR)
- social levies paid that do not unlock benefits (mostly on dividends)

the result of each calculation is stored in pinia data store and reused for other calculations (for exemple the woner's salary and dividends will be used to calculation income tax). 

## future features 

1. make a visual graph to combine calculation tools and display financial flux
2. handle scenarios to store several set of calculations for the user
3. Expand the tools to other juridic forms for freelancers : autoentrepreneur and SASU 
4. provide month by month financial projections
5. provide financial activity graphs


# technical stack

- framework : Vue3 + typescript
 - routing : vue router
 - state management : pinia
 - components : element plus
- css : tailwindcss
- test : vitest
- build : vite
- dependency management : yarn
- code quality : oxlint oxfmt eslint
- translations : vue i18n

## component structures

Visual component will not contain business logic
the component state lives inside the component
stateless composable expose method for business logic
calculation results will be saved in the store after the user's explicit input (ie: a save button)

## testing strategy

No test on visual components
unit tests on business logic

# pages : 
## navigation

### side panel

two levels navigation with the following menu : 
- personnal profile
- end of contract
 - termination indemnities
 - unemployment benefits
- company calculator : a 4 step calculator that calculates all the fluxes for a company based on user information and current legislation

### top header 

application logo
login and logout   
application settings