# PlodNee audit, 12 Dec 2026 (v1.0.0 → v1.1.0)

Scope: everything that makes up the product. PlodNee has no server, so "backend" here means the calculation engine, data handling and storage, build, CI and deploy. "Frontend" means the interface, inputs, accessibility, mobile, dark mode, performance and discoverability.

Method: code review of every source file; edge-case probes against the engine and model; keyboard walk-through; screenshots on desktop, mobile and dark mode; Lighthouse; axe in the browser tests; review of the CSP, the import path and the workflows.

## Summary

| Area | v1.0 state | Findings | Fixed in 1.1 |
|---|---|---|---|
| Calculation engine | Correct on textbook cases, 20 tests | 2 | 2 |
| Data handling and storage | Validated import, local only | 3 | 3 |
| Interface and UX | Clean, but silent failures | 6 | 6 |
| Accessibility | axe clean, Lighthouse 100 | 2 | 2 |
| Security and privacy | Strong CSP, no network | 1 open (platform limit) | 0 |
| Performance | Lighthouse 99 | 1 accepted | 0 |
| SEO and sharing | Lighthouse 91 | 3 | 3 |
| Build, CI, deploy | CI + Pages | 3 | 3 |

Severity: **High** means a wrong number shown to the user with no warning. **Medium** means confusing or misleading but not wrong. **Low** means polish.

## Findings

### Engine and data

| # | Sev | Finding | Fix |
|---|---|---|---|
| E1 | High | Typing or pasting "48,000" into an amount was read as **48** (browser number parsing stops at the comma). The plan was then built on a wrong balance with no warning. | Inputs are now text fields with a dedicated parser: commas, spaces and Thai digits accepted; anything else is flagged "numbers only" and not used. Values show thousands separators. Unit and browser tests. |
| E2 | Medium | A card with a 0% minimum and no floor was never paid in the minimum-only plan but was not flagged as growing, because the check skipped a zero payment. | Flag any debt whose payment does not cover the month's interest, including zero. Test added. |
| E3 | Medium | A flat-rate loan with more installments left than its whole contract produced a meaningless principal and rate. | Rejected with a message on the debt ("installments left is more than the whole contract"). |
| E4 | Medium | Debts missing a field were left out of the plan silently. | Each debt lists what is missing ("enter the balance to include this debt"). |
| E5 | Low | Imported files could carry values like a budget of 1e99. | All values capped (money 1 billion, rates 100%, terms 600 months); names 60 chars; 50 debts max. Tests. |
| E6 | Note | Payments are modelled at the end of the month, after that month's interest. This is the standard amortization convention and is now stated by a test and in the method notes. | Documented. |

### Interface and accessibility

| # | Sev | Finding | Fix |
|---|---|---|---|
| U1 | Medium | When only "no extra payment" hire-purchase loans remain, part of the budget went unused with no explanation; the month total silently fell below the budget. | A "not allocated" row and a note: from which month money is left over, how much, and that it can be saved to settle the contract early under OCPB rules. |
| U2 | Medium | Removing a debt was instant and permanent. | 8-second undo, restoring the debt in its original position. |
| U3 | Low | After "Add a debt", focus stayed on the button; keyboard and screen-reader users had to hunt for the new row. | Focus moves to the new debt's name. |
| U4 | Low | Native checkboxes stayed light in dark mode. | `color-scheme: light dark`. |
| U5 | Low | No version or "as of" date for the legal rates the defaults rely on. | Footer shows the version; method notes give the rules and their dates (16% card cap, 8% minimum until 31 Dec 2028, 25% personal loan, 20% BNPL from 1 Jan 2027). |
| A1 | Low | No skip link. | Added. |
| A2 | Low | The schedule toggle did not point to the region it opens. | `aria-controls` and a labelled region. |

### Security and privacy

- Content Security Policy blocks all network connections (`connect-src 'none'`), forms and foreign scripts; fonts are self-hosted; `no-referrer`. A browser test proves no request leaves the site.
- Import is size-limited (200 KB) and validated field by field.
- **Open (platform limit):** GitHub Pages cannot send HTTP headers, so `frame-ancestors` (anti-clickjacking) cannot be set; a meta tag cannot carry it. Risk is low because the page holds no account and no secret. If the site ever moves to a host with header control (Vercel, Netlify, Cloudflare Pages), add `frame-ancestors 'none'` and HSTS.
- The service worker added in 1.1 only caches the app's own files. User data stays in local storage and is never requested over the network.

### Performance, SEO, sharing

- Lighthouse (local build, mobile emulation): Performance 99, Accessibility 100, Best Practices 100, SEO 91 → robots.txt added.
- Accepted: about 300 ms of render-blocking CSS (it contains the Thai font faces) and 44 KB of unused JavaScript reported by Lighthouse. The whole app is 80 KB gzipped; splitting would add complexity for little gain.
- Added: Open Graph and Twitter tags with a 1200×630 preview image, canonical URL, web manifest and icons (installable), offline support.

### Build, CI, deploy

- Added a build step to CI so type or bundling errors fail before deploy.
- Added CodeQL (JavaScript/TypeScript), weekly and on every push, matching the other portfolio repos.
- Code structure: the 400-line `App.tsx` was split into `components/` (DebtEditor, NumberField, PlanView, Tools, Chart, Extras).

## Test totals

| | v1.0 | v1.1 |
|---|---|---|
| Unit tests (engine + model) | 20 | 43 |
| Browser tests (desktop + mobile, incl. axe, offline, no-network) | 18 | 30 |

## Left for later (not defects)

1. Reminders before due dates (needs notifications).
2. OCPB early-settlement discount calculator for hire purchase.
3. "What if" controls (extra 1,000 baht a month, 0% balance transfer).
4. Printable PDF of the plan.
5. Branch protection rule on `main` (a GitHub setting the owner turns on).
