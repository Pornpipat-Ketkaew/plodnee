# PlodNee product brief

Version 1.0 · 12 Dec 2026 · Non-profit, open source.

## Problem
Thai households are carrying record debt (UTCC, Sep 2026: average THB 794,945, 91.8% in debt, 67.5% missed a payment in 12 months). BNPL use more than doubled in a year (6.2% to 14.2%), and new BNPL rules start 1 Jan 2027. People with several debts rarely know which one to pay first, what paying only the minimum really costs, or what a "flat rate" means in real interest.

## Who it is for
1. **Primary:** working adults and students with 2 or more debts (cards, cash cards, installment loans, BNPL) who can still meet their minimums and want to get out faster.
2. **Out of scope:** people who cannot meet their minimums. The product sends them to free official help (BOT Debt DIY, Debt Clinic, BOT hotline 1213), not a payoff plan.

## What exists today, and the gap
| Option | What it does well | Gap for this user |
|---|---|---|
| BOT Debt DIY tool | Official, renegotiation options per lender, cash-flow view | Built for restructuring talks, not for choosing a payoff order when you can still pay |
| Bank articles (KTC, Krungsri) | Explain snowball/avalanche and the minimum trap | Text and fixed examples, not your numbers |
| Global apps (Undebt.it, Debt Payoff Planner) | Mature payoff engines | English, no Thai debt types, no flat-rate conversion, data stored on their servers or app-only |

## MVP scope (shipped in 1.0)
- Enter debts the way Thai statements and contracts show them (balance + minimum for cards; installment + installments left for loans; flat or effective rate).
- Monthly budget, two strategies vs minimums only: debt-free date, total interest, interest saved, this month's payment per debt, payoff order, chart, full schedule.
- Flat-to-effective converter and minimum-only calculator.
- Thai and English, mobile first, accessible (axe clean), no data leaves the device.

## Not in 1.0 (candidates for later)
- Reminders before due dates (needs notifications, maybe a PWA).
- OCPB early-settlement discount for hire purchase.
- "What if" sliders (extra 1,000 baht a month; a 0% balance transfer).
- Shareable plan as a printable PDF.

## Success measures
Because there are no interviews and no tracking, success is measured by what people tell us and by what the code can prove:
- **Correctness:** the engine reproduces textbook amortization exactly and the BOT minimum-payment example within 10% (automated tests).
- **Usefulness:** share of "Yes" answers in the feedback prompt; target at least 70% of the first 20 responses.
- **Reach:** 30 people using it from personal sharing in the first month (a count can be added later with cookie-free analytics, only if the user opts in).

## Risks
| Risk | Mitigation |
|---|---|
| Seen as financial advice | Clear "estimates, not advice" wording; shows options, never recommends products or lenders |
| Wrong numbers hurt trust | Unit tests against known examples; method and limits published on the page |
| Users enter sensitive data | Nothing is stored outside the browser; CSP blocks network calls; test proves it |
| Defaults go stale (rates, minimums) | Defaults are labelled "check your statement"; sources listed in the README |

## Sources
- UTCC household debt survey, Sep 2026, via [The Nation](https://www.nationthailand.com/business/economy/40071155)
- BOT 2027 household debt plan and BNPL rules, via [The Nation](https://www.nationthailand.com/business/banking-finance/40074086) and [Baker McKenzie](https://www.bakermckenzie.com/en/insight/publications/2026/12/thailand-bot-updates-bnpl-and-car-motorcycle-leasing-rules)
- 8% card minimum extended to 31 Dec 2028, via [Pattaya Mail / NNT](https://www.pattayamail.com/thailandnews/thailand-keeps-minimum-credit-card-repayment-rate-at-8-through-2028-572979)
- Card 16% and personal-loan 25% caps, daily interest formula, BOT minimum-payment example, via [Thairath](https://en.thairath.co.th/money/personal_finance/financial_planning/2918376)
- Hire-purchase effective-rate caps from 3 Dec 2025 (new car 10%, used 15%, motorcycle 23%), via [Krungsri](https://www.krungsri.com/th/krungsri-the-coach/loan/auto-loan/update-car-lease-agreement)
- BOT Debt DIY tool: [bot.or.th](https://www.bot.or.th/th/satang-story/financial-tools/debt-diy.html)
