// Form inputs (what the person types) and their conversion to engine debts.
import { flatToEffective, presentValue, type Debt } from './engine';

export type DebtType = 'card' | 'cashcard' | 'personal' | 'car' | 'moto' | 'bnpl' | 'other';

export interface DebtInput {
  id: string;
  name: string;
  type: DebtType;
  // revolving (card, cashcard)
  balance: number;
  minPercent: number;
  minFloor: number;
  // installment loans
  installment: number;
  monthsLeft: number;
  rateMode: 'effective' | 'flat';
  termMonths: number;
  allowExtra: boolean;
  // both
  rate: number;
}

export const isRevolving = (t: DebtType) => t === 'card' || t === 'cashcard';

/** Typical starting values. The UI tells people to check them against their statement. */
export function defaultsFor(type: DebtType): Partial<DebtInput> {
  switch (type) {
    case 'card': return { rate: 16, minPercent: 8, minFloor: 100 };
    case 'cashcard': return { rate: 25, minPercent: 3, minFloor: 100 };
    case 'personal': return { rate: 25, rateMode: 'effective', allowExtra: true };
    case 'car': return { rate: 3, rateMode: 'flat', termMonths: 72, allowExtra: false };
    case 'moto': return { rate: 12, rateMode: 'flat', termMonths: 36, allowExtra: false };
    case 'bnpl': return { rate: 20, rateMode: 'effective', allowExtra: true };
    case 'other': return { rate: 15, rateMode: 'effective', allowExtra: true };
  }
}

let counter = 0;
export function newId(): string {
  counter++;
  return `d${Date.now().toString(36)}${counter}`;
}

export function blankDebt(type: DebtType = 'card', name = ''): DebtInput {
  return {
    id: newId(), name, type, balance: 0, minPercent: 8, minFloor: 100,
    installment: 0, monthsLeft: 0, rateMode: 'effective', termMonths: 0, allowExtra: true,
    rate: 16, ...defaultsFor(type),
  };
}

export function effectiveRate(d: DebtInput): number {
  if (isRevolving(d.type) || d.rateMode === 'effective') return d.rate;
  return flatToEffective(d.rate, d.termMonths > 0 ? d.termMonths : d.monthsLeft);
}

export function toDebt(d: DebtInput): Debt | null {
  const rate = effectiveRate(d);
  if (isRevolving(d.type)) {
    if (!(d.balance > 0)) return null;
    return {
      id: d.id, name: d.name, kind: 'card', balance: d.balance, rate,
      minPercent: d.minPercent, minFloor: d.minFloor, installment: 0, allowExtra: true,
    };
  }
  if (!(d.installment > 0) || !(d.monthsLeft > 0)) return null;
  return {
    id: d.id, name: d.name, kind: 'loan',
    balance: presentValue(d.installment, rate, d.monthsLeft), rate,
    minPercent: 0, minFloor: 0, installment: d.installment, allowExtra: d.allowExtra,
  };
}

export function exampleDebts(lang: 'th' | 'en'): DebtInput[] {
  const n = lang === 'th'
    ? ['บัตรเครดิต A', 'บัตรเครดิต B', 'บัตรกดเงินสด', 'เช่าซื้อมอเตอร์ไซค์']
    : ['Credit card A', 'Credit card B', 'Cash card', 'Motorcycle'];
  return [
    { ...blankDebt('card', n[0]), balance: 48_000 },
    { ...blankDebt('card', n[1]), balance: 12_500 },
    { ...blankDebt('cashcard', n[2]), balance: 30_000 },
    { ...blankDebt('moto', n[3]), installment: 2_150, monthsLeft: 20, rate: 12, termMonths: 36 },
  ];
}

// ---- storage (this device only) ----
const KEY = 'plodnee.v1';

export interface Saved { debts: DebtInput[]; budget: number }

export function load(): Saved | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? parseSaved(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}

export function save(s: Saved): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked */ }
}

export function clearSaved(): void {
  try { localStorage.removeItem(KEY); } catch { /* ignore */ }
}

const TYPES: DebtType[] = ['card', 'cashcard', 'personal', 'car', 'moto', 'bnpl', 'other'];
const num = (v: unknown, fallback = 0) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : fallback);

/** Validate untrusted JSON (from storage or an imported file). Returns null if unusable. */
export function parseSaved(x: unknown): Saved | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as Record<string, unknown>;
  if (!Array.isArray(o.debts)) return null;
  const debts: DebtInput[] = [];
  for (const item of o.debts.slice(0, 50)) {
    if (!item || typeof item !== 'object') continue;
    const d = item as Record<string, unknown>;
    const type = TYPES.includes(d.type as DebtType) ? (d.type as DebtType) : 'other';
    const base = blankDebt(type);
    debts.push({
      ...base,
      name: typeof d.name === 'string' ? d.name.slice(0, 60) : '',
      balance: num(d.balance),
      minPercent: num(d.minPercent, base.minPercent),
      minFloor: num(d.minFloor),
      installment: num(d.installment),
      monthsLeft: Math.round(num(d.monthsLeft)),
      rateMode: d.rateMode === 'flat' ? 'flat' : 'effective',
      termMonths: Math.round(num(d.termMonths)),
      allowExtra: typeof d.allowExtra === 'boolean' ? d.allowExtra : base.allowExtra,
      rate: num(d.rate, base.rate),
    });
  }
  return { debts, budget: num(o.budget) };
}
