# ปลดหนี้ · PlodNee

A free debt payoff planner for Thai borrowers. Enter your credit cards, cash cards and installment loans, say how much you can pay each month, and get a month-by-month plan: what to pay each debt this month, the order to clear them, the debt-free date, and how much interest the plan saves compared with paying only the minimum.

**Live:** https://pornpipat-ketkaew.github.io/plodnee/

![Plan view in English](docs/plan-en.png)

## Why

- 91.8% of Thai households carry debt, average debt is a 17-year high (THB 794,945), and 67.5% missed or defaulted on a payment in the past 12 months ([UTCC survey of 1,720 people, Sep 2026](https://www.nationthailand.com/business/economy/40071155)).
- Paying only the minimum is a trap: the Bank of Thailand's own example shows a 15,000-baht cash advance at 25% with a 3% minimum taking 18 years 3 months and costing about 29,000 baht in interest.
- Thai installment loans are often quoted as a *flat rate*, which looks about half of the real (effective) rate. Most people cannot convert one to the other.

The Bank of Thailand's [Debt DIY tool](https://www.bot.or.th/th/satang-story/financial-tools/debt-diy.html) helps people who need to renegotiate with lenders. PlodNee covers the step before that: people who can still pay, and want the fastest and cheapest order to do it. It links to the BOT tool and the Debt Clinic for anyone whose budget is below their minimums.

## Features

- Thai and English, Buddhist-era dates in Thai.
- Debt types with typical Thai defaults: credit card (16%, 8% minimum), cash card (25%, 3% minimum), personal loan, car and motorcycle hire purchase (flat rate), BNPL.
- Installment loans are entered the way people know them: monthly installment and installments left. The remaining principal is derived.
- Flat rate to effective rate conversion, built into the form and as a standalone tool.
- Two strategies: highest rate first (avalanche) and smallest balance first (snowball), both compared with minimums only.
- Hire-purchase contracts can be marked "no extra payments", so extra money goes elsewhere.
- Warnings when the budget is below the minimums, or when a minimum does not cover the interest.
- "If I only pay the minimum" calculator for cards.
- Amounts can be typed the way people write them ("48,000", Thai digits); unreadable input is flagged, never silently used.
- Each debt says what is missing before it can join the plan; removing a debt can be undone.
- Explains leftover money when only fixed-installment loans remain.
- Works offline after the first visit and can be installed to the home screen.

## Privacy

There is no server and no account. Your numbers are saved only in your browser's local storage. A Content Security Policy with `connect-src 'none'` blocks the page from sending data anywhere, and the fonts are self-hosted. An end-to-end test checks that no request leaves the site. You can save your plan to a file, open it again, or delete everything.

## How the numbers are calculated

The engine (`src/engine.ts`) simulates the plan month by month:

1. Interest accrues: balance × annual rate ÷ 12. Thai banks charge daily (balance × rate × days ÷ 365), so results are close but not exact to the baht.
2. Every debt gets its minimum: card minimum is a percent of the balance with a floor (default 100 baht, paid in full when less is left); loans pay their installment.
3. Money left over goes to the focus debt (highest rate, or smallest balance). When a debt is cleared, its payment rolls to the next.

Flat rates are converted to the reducing-balance rate that gives the same installment (solved numerically). The 100-baht card floor is calibrated so the engine reproduces the BOT minimum-payment example within 10% (a unit test checks this). Fees, penalties, VAT, new spending and the OCPB early-settlement discount on hire purchase are not modelled. Results are estimates for planning, not financial advice.

## Development

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # engine unit tests (Vitest)
npm run e2e        # end-to-end tests on desktop and mobile (Playwright + axe)
npm run build
```

Stack: React 19, TypeScript, Vite, plain CSS and SVG (no UI or chart library). CI runs lint, type check, unit tests, build and end-to-end tests; CodeQL scans every push; pushes to `main` deploy to GitHub Pages.

```
src/engine.ts        payoff simulation and loan maths (pure functions)
src/model.ts         form inputs, validation, parsing, local storage
src/i18n.ts          Thai and English text, dates and money formatting
src/components/      UI components
e2e/                 Playwright tests (desktop and mobile, axe, offline)
docs/                product brief and audit report
```

## Feedback

Use the "Was this page useful?" prompt at the bottom of the page, or [open a feedback issue](https://github.com/Pornpipat-Ketkaew/plodnee/issues/new?template=feedback.yml). Please do not post your real balances.

## License

MIT
