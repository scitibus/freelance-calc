# freelance calculator

A web application to allow freelance developers to project their expected income before starting their activity. It takes into account the following variables :

For now, the legal status will be an EURL. Later a radio button will allow to display variations of the calculator based on legal status and social security regime. 


# technical stack

framework : Vue3 + typescript
- routing : vue router
- state management : pinia
- components : element plus
css : tailwindcss
test : vitest
build : vite
dependency management : yarn
code quality : oxlint oxfmt eslint



# pages : 
## navigation

### side panel

display the navigation menu
- calculator
- resources

### top header
empty for now

## main calculator

this is the main feature. It is composed of an input form to establish the situation and a calculation table that lists all revenue and expenses

### input form

- current salary (gross annual)
- daily rate (number input, as paid by the end client)
- nb of worked days (number input)
- legal status : EURL only for now
- rupture conventionelle : boolean checkbox. If true :
  - indemnité de rupture (number input)
- owner's salary

If the user is already working for a consulting company, it also takes into account :
- leave payment (indemnité de rupture conventionnelle)
- social security payments (chômage)
- margin of the consulting firm (as a percent of daily rate) if it is used as an intermediary 

### output report 

It outputs a report detailing:
- gross revenue
- social charges
- taxable income (gross salary)
- income tax
- net salary
- net company account balance (at the end of the year)
- potential dividends (at the end of the year)
  - flat tax on dividends  
- social security payment (unemployment beenfits)
- total disposable income

### calculation logic 

TODO : add the calculation steps. Two flows : 
- from daily rate, nb of billed days, deductible expenditures and desired salary, calculate 
  - company taxes and charges
  - income tax
  - net income
  - company account balance
  - potential dividends before and after flat tax
- based on the income and leave indemnity (rupture conventionelle), calculate the eligible unemployment befenit
  - start date based on leave indemnity
  - end date based on status (cadre) 
  - max amount (based on current salary)
  - amount (based on max amount and freelance salary)
  - total payment at the end of the year
  - unclaimed benefits at the end of the year

## resources

a list of links to various website relevant to the subject (governement, legal code...)