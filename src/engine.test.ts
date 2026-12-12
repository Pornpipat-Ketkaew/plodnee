import { describe, expect, it } from 'vitest';
import {
  annuityPayment, flatToEffective, firstMonthMinimum, minimumDue, presentValue, simulate,
  type Debt,
} from './engine';

const card = (over: Partial<Debt> = {}): Debt => ({
  id: 'c', name: 'Card', kind: 'card', balance: 10_000, rate: 16, minPercent: 8, minFloor: 1000,
  installment: 0, allowExtra: true, ...over,
});
const loan = (over: Partial<Debt> = {}): Debt => ({
  id: 'l', name: 'Loan', kind: 'loan', balance: 100_000, rate: 24, minPercent: 0, minFloor: 0,
  installment: annuityPayment(100_000, 24, 60), allowExtra: true, ...over,
});

describe('annuity maths', () => {
  it('100,000 at 24% over 60 months costs 2,876.80 a month', () => {
    expect(annuityPayment(100_000, 24, 60)).toBeCloseTo(2876.8, 1);
  });
  it('presentValue is the inverse of annuityPayment', () => {
    const p = annuityPayment(250_000, 9.5, 48);
    expect(presentValue(p, 9.5, 48)).toBeCloseTo(250_000, 4);
  });
  it('zero rate divides evenly', () => {
    expect(annuityPayment(12_000, 0, 12)).toBe(1000);
    expect(presentValue(1000, 0, 12)).toBe(12_000);
  });
});

describe('flat rate to effective rate', () => {
  it('a 1.98% flat car loan over 48 months is about 3.7% effective', () => {
    // Rule of thumb: effective is roughly 1.8-1.9x the flat rate for multi-year terms.
    const eff = flatToEffective(1.98, 48);
    expect(eff).toBeGreaterThan(3.6);
    expect(eff).toBeLessThan(3.85);
  });
  it('round-trips: the effective rate reproduces the flat-rate installment', () => {
    const flat = 5.25, n = 72, P = 500_000;
    const flatInstallment = (P * (1 + (flat / 100) * (n / 12))) / n;
    const eff = flatToEffective(flat, n);
    expect(annuityPayment(P, eff, n)).toBeCloseTo(flatInstallment, 2);
  });
  it('returns 0 for zero input', () => {
    expect(flatToEffective(0, 12)).toBe(0);
  });
});

describe('minimum payments', () => {
  it('card minimum is 8% or the floor, whichever is higher, capped at the balance', () => {
    expect(minimumDue(card(), 50_000)).toBe(4000);
    expect(minimumDue(card(), 5_000)).toBe(1000);
    expect(minimumDue(card(), 600)).toBe(600);
    expect(minimumDue(card(), 0)).toBe(0);
  });
  it('loan minimum is the installment', () => {
    expect(minimumDue(loan(), 100_000)).toBeCloseTo(2876.8, 1);
  });
  it('first month minimum includes interest for that month', () => {
    // 10,000 * (1 + 16/1200) = 10,133.33 -> 8% = 810.67 -> floor 1,000
    expect(firstMonthMinimum([card()])).toBe(1000);
  });
});

describe('simulate', () => {
  it('pays off an amortizing loan in exactly its term when paying the installment', () => {
    const r = simulate([loan()], 2876.8, 'avalanche');
    expect(r.finished).toBe(true);
    expect(r.months).toBe(60);
    expect(r.totalInterest).toBeCloseTo(2876.8 * 60 - 100_000, -1);
  });

  it('extra money shortens the loan and cuts interest', () => {
    const base = simulate([loan()], 2876.8, 'avalanche');
    const extra = simulate([loan()], 8000, 'avalanche');
    expect(extra.months).toBeLessThan(base.months);
    expect(extra.totalInterest).toBeLessThan(base.totalInterest);
  });

  it('avalanche never pays more interest than snowball', () => {
    const debts = [
      card({ id: 'a', balance: 30_000, rate: 16 }),
      card({ id: 'b', balance: 5_000, rate: 16, minFloor: 500 }),
      loan({ id: 'c', balance: 60_000, rate: 25, installment: annuityPayment(60_000, 25, 36) }),
    ];
    const av = simulate(debts, 9000, 'avalanche');
    const sn = simulate(debts, 9000, 'snowball');
    expect(av.finished && sn.finished).toBe(true);
    expect(av.totalInterest).toBeLessThanOrEqual(sn.totalInterest + 0.01);
  });

  it('snowball clears the smallest balance first', () => {
    const debts = [
      card({ id: 'big', balance: 40_000, rate: 16 }),
      loan({ id: 'small', balance: 8_000, rate: 25, installment: annuityPayment(8_000, 25, 24) }),
    ];
    const sn = simulate(debts, 7000, 'snowball');
    expect(sn.payoffOrder[0].id).toBe('small');
  });

  it('avalanche targets the highest rate first', () => {
    const debts = [
      card({ id: 'low', balance: 8_000, rate: 16 }),
      loan({ id: 'high', balance: 40_000, rate: 25, installment: annuityPayment(40_000, 25, 48) }),
    ];
    const av = simulate(debts, 9000, 'avalanche');
    // The first extra payment goes to 'high'.
    const m1 = av.rows[0];
    expect(m1.paid.high).toBeGreaterThan(annuityPayment(40_000, 25, 48) + 1);
  });

  it('does not send extra money to loans that do not allow it', () => {
    const hp = loan({ id: 'hp', balance: 200_000, rate: 9, installment: annuityPayment(200_000, 9, 48), allowExtra: false });
    const c = card({ id: 'c', balance: 20_000 });
    const r = simulate([hp, c], 12_000, 'avalanche');
    expect(r.rows[0].paid.hp).toBeCloseTo(hp.installment, 2);
  });

  it('total paid equals starting balance plus interest', () => {
    const debts = [card({ id: 'a', balance: 25_000 }), loan({ id: 'b' })];
    const r = simulate(debts, 7000, 'snowball');
    expect(r.totalPaid).toBeCloseTo(125_000 + r.totalInterest, 2);
  });

  it('minimum-only on a card takes far longer than a fixed payment', () => {
    const minOnly = simulate([card({ balance: 50_000 })], 0, 'minimum');
    const fixed = simulate([card({ balance: 50_000 })], 4000, 'avalanche');
    expect(minOnly.finished).toBe(true);
    expect(minOnly.months).toBeGreaterThan(fixed.months);
  });

  it('flags a debt whose minimum does not cover interest and stops at the cap', () => {
    const bad = card({ balance: 100_000, rate: 25, minPercent: 1, minFloor: 0 });
    const r = simulate([bad], 0, 'minimum');
    expect(r.growing).toContain('c');
    expect(r.finished).toBe(false);
  });

  it('flags a card with no minimum at all (0% and no floor)', () => {
    const r = simulate([card({ minPercent: 0, minFloor: 0 })], 0, 'minimum');
    expect(r.growing).toContain('c');
  });

  it('pays interest before principal: a huge budget clears a card in month 1 with one month of interest', () => {
    const r = simulate([card({ balance: 12_000, rate: 12 })], 1e9, 'avalanche');
    expect(r.months).toBe(1);
    expect(r.totalInterest).toBeCloseTo(120, 6);
  });

  it('handles an empty list', () => {
    const r = simulate([], 5000, 'avalanche');
    expect(r.months).toBe(0);
    expect(r.finished).toBe(true);
  });
});

describe('calibration against the Bank of Thailand example', () => {
  // BOT: 15,000 baht cash advance at 25%/yr paying a 3% minimum takes 18 years 3 months
  // (219 months) and about 29,000 baht of interest (as reported by Thairath, Mar 2026).
  it('lands within 10% on months and interest with a 100-baht floor', async () => {
    const { minimumOnlyCard } = await import('./engine');
    const r = minimumOnlyCard(15_000, 25, 3, 100);
    expect(r.finished).toBe(true);
    expect(Math.abs(r.months - 219) / 219).toBeLessThan(0.1);
    expect(Math.abs(r.interest - 29_000) / 29_000).toBeLessThan(0.1);
  });
});
