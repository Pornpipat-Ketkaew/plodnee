// Debt payoff engine. Pure functions, no UI, no storage.
// Model: monthly steps. Interest on a balance is balance * annualRate / 12,
// which approximates Thai daily interest (balance * rate * days / 365).

export type DebtKind = 'card' | 'loan';

export interface Debt {
  id: string;
  name: string;
  kind: DebtKind;
  /** Outstanding principal in baht. */
  balance: number;
  /** Effective (reducing-balance) annual rate, percent, e.g. 16 for 16%. */
  rate: number;
  /** card: minimum payment as percent of the balance (e.g. 8). */
  minPercent: number;
  /** card: minimum payment never below this amount in baht (0 = no floor). */
  minFloor: number;
  /** loan: fixed monthly installment in baht. */
  installment: number;
  /** loan: false for contracts where paying extra early is not practical (e.g. hire purchase). */
  allowExtra: boolean;
}

export type Strategy = 'avalanche' | 'snowball' | 'minimum';

export interface MonthRow {
  month: number; // 1-based
  balances: Record<string, number>; // end-of-month balance per debt
  paid: Record<string, number>;
  interest: Record<string, number>;
  total: number; // sum of end-of-month balances
}

export interface PlanResult {
  strategy: Strategy;
  months: number; // months until all debts are cleared (or MAX_MONTHS if never)
  finished: boolean;
  totalInterest: number;
  totalPaid: number;
  /** Debt ids in the order they were fully paid. */
  payoffOrder: { id: string; month: number }[];
  rows: MonthRow[];
  /** Debts whose minimum payment does not cover the interest (balance would grow). */
  growing: string[];
}

export const MAX_MONTHS = 600; // 50 years
const EPS = 0.005; // half a satang

export function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

/** Minimum payment due this month on a balance that already includes this month's interest. */
export function minimumDue(d: Debt, balance: number): number {
  if (balance <= EPS) return 0;
  if (d.kind === 'card') {
    const pct = (balance * d.minPercent) / 100;
    return Math.min(balance, Math.max(pct, d.minFloor));
  }
  return Math.min(balance, d.installment);
}

/** Sum of minimum payments for the first month. */
export function firstMonthMinimum(debts: Debt[]): number {
  return debts.reduce((s, d) => {
    const bal = d.balance * (1 + d.rate / 1200);
    return s + minimumDue(d, bal);
  }, 0);
}

function orderFor(strategy: Strategy, debts: Debt[]): string[] {
  const list = debts.slice();
  if (strategy === 'avalanche') {
    list.sort((a, b) => b.rate - a.rate || a.balance - b.balance);
  } else if (strategy === 'snowball') {
    list.sort((a, b) => a.balance - b.balance || b.rate - a.rate);
  }
  return list.map((d) => d.id);
}

/**
 * Simulate paying `budget` baht a month across `debts`.
 * - Every debt gets its minimum first.
 * - 'minimum': only minimums are paid, nothing more (the "do nothing different" baseline).
 * - 'avalanche' / 'snowball': money left over goes to the first unpaid debt in the order,
 *   skipping loans that do not allow extra payment. Money freed by a cleared debt rolls on.
 * If the budget is below the minimums, minimums are paid as far as the budget goes,
 * in strategy order (the shortfall is reported by the caller via firstMonthMinimum).
 */
export function simulate(debts: Debt[], budget: number, strategy: Strategy): PlanResult {
  const bal: Record<string, number> = {};
  for (const d of debts) bal[d.id] = Math.max(0, d.balance);
  const order = orderFor(strategy, debts);
  const byId: Record<string, Debt> = Object.fromEntries(debts.map((d) => [d.id, d]));

  const rows: MonthRow[] = [];
  const payoffOrder: { id: string; month: number }[] = [];
  const growing = new Set<string>();
  let totalInterest = 0;
  let totalPaid = 0;
  let month = 0;

  const remaining = () => debts.reduce((s, d) => s + bal[d.id], 0);

  while (remaining() > EPS && month < MAX_MONTHS) {
    month++;
    const interest: Record<string, number> = {};
    const paid: Record<string, number> = {};
    // 1. Interest accrues.
    for (const d of debts) {
      const i = bal[d.id] > EPS ? (bal[d.id] * d.rate) / 1200 : 0;
      interest[d.id] = i;
      bal[d.id] += i;
      totalInterest += i;
      paid[d.id] = 0;
    }
    // 2. Minimums, in strategy order, limited by budget for the two payoff strategies.
    let money = strategy === 'minimum' ? Infinity : budget;
    for (const id of order) {
      const d = byId[id];
      const due = minimumDue(d, bal[id]);
      if (due > 0 && due + EPS < interest[id] && bal[id] > EPS) growing.add(id);
      const pay = Math.min(due, money);
      bal[id] -= pay;
      paid[id] += pay;
      money -= pay;
    }
    // 3. Extra money.
    if (strategy !== 'minimum') {
      for (const id of order) {
        if (money <= EPS) break;
        const d = byId[id];
        if (d.kind === 'loan' && !d.allowExtra) continue;
        const pay = Math.min(bal[id], money);
        bal[id] -= pay;
        paid[id] += pay;
        money -= pay;
      }
    }
    // 4. Bookkeeping.
    const balances: Record<string, number> = {};
    let total = 0;
    for (const d of debts) {
      if (bal[d.id] <= EPS && bal[d.id] !== 0) bal[d.id] = 0;
      balances[d.id] = bal[d.id];
      total += bal[d.id];
      totalPaid += paid[d.id];
      if (bal[d.id] === 0 && !payoffOrder.some((p) => p.id === d.id)) {
        payoffOrder.push({ id: d.id, month });
      }
    }
    rows.push({ month, balances, paid, interest, total });
  }

  return {
    strategy,
    months: month,
    finished: remaining() <= EPS,
    totalInterest,
    totalPaid,
    payoffOrder,
    rows,
    growing: [...growing],
  };
}

/** Monthly payment of an amortizing loan. */
export function annuityPayment(principal: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 1200;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

/** Remaining principal implied by `months` installments of `payment` at an effective annual rate. */
export function presentValue(payment: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 1200;
  if (r === 0) return payment * months;
  return (payment * (1 - Math.pow(1 + r, -months))) / r;
}

/**
 * Convert a Thai "flat rate" (ดอกเบี้ยคงที่) to the effective annual rate.
 * Under a flat rate, interest = principal * flat * years, spread equally over `months` installments.
 * The effective rate is the reducing-balance rate that gives the same installment.
 */
export function flatToEffective(flatPct: number, months: number): number {
  if (flatPct <= 0 || months <= 0) return 0;
  const payment = (1 + (flatPct / 100) * (months / 12)) / months; // per 1 baht borrowed
  let lo = 0;
  let hi = 2; // 200% a month upper bound
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const pmt = mid / (1 - Math.pow(1 + mid, -months));
    if (pmt > payment) hi = mid;
    else lo = mid;
  }
  return ((lo + hi) / 2) * 1200;
}

/** Months and interest to clear a card balance paying only the minimum, no new spending. */
export function minimumOnlyCard(balance: number, ratePct: number, minPercent: number, minFloor: number) {
  const d: Debt = {
    id: 'x', name: '', kind: 'card', balance, rate: ratePct, minPercent, minFloor,
    installment: 0, allowExtra: true,
  };
  const r = simulate([d], 0, 'minimum');
  return { months: r.months, interest: r.totalInterest, finished: r.finished };
}
