import { describe, expect, it } from 'vitest';
import { blankDebt, effectiveRate, issuesOf, parseAmount, parseSaved, toDebt } from './model';
import { annuityPayment } from './engine';

describe('parseAmount', () => {
  it.each([
    ['48,000', 48_000],
    ['48 000', 48_000],
    [' 1,250.50 ', 1250.5],
    ['๑๒,๕๐๐', 12_500],
    ['', 0],
    ['16', 16],
    ['.5', 0.5],
  ])('%s -> %d', (text, expected) => {
    expect(parseAmount(text)).toBe(expected);
  });
  it.each(['abc', '-5', '1.2.3', '.', '1e5'])('rejects %s', (text) => {
    expect(parseAmount(text)).toBeNull();
  });
});

describe('issuesOf / toDebt', () => {
  it('a card needs a balance', () => {
    const d = blankDebt('card');
    expect(issuesOf(d)).toEqual(['needBalance']);
    expect(toDebt(d)).toBeNull();
  });
  it('a card with no minimum is included but reported', () => {
    const d = { ...blankDebt('card'), balance: 10_000, minPercent: 0, minFloor: 0 };
    expect(issuesOf(d)).toEqual(['needMinimum']);
    expect(toDebt(d)).not.toBeNull();
  });
  it('a loan needs an installment and months left', () => {
    expect(issuesOf(blankDebt('personal'))).toEqual(['needInstallment', 'needMonthsLeft']);
  });
  it('a flat-rate loan cannot have more months left than its whole term', () => {
    const d = { ...blankDebt('car'), installment: 9000, monthsLeft: 60, termMonths: 48 };
    expect(issuesOf(d)).toContain('termTooShort');
    expect(toDebt(d)).toBeNull();
  });
  it('derives the remaining principal of a loan from its installment', () => {
    const inst = annuityPayment(100_000, 24, 60);
    const d = { ...blankDebt('personal'), installment: inst, monthsLeft: 60, rate: 24, rateMode: 'effective' as const };
    expect(toDebt(d)?.balance).toBeCloseTo(100_000, 2);
  });
  it('converts a flat rate using the original term', () => {
    const d = { ...blankDebt('car'), installment: 9000, monthsLeft: 24, termMonths: 72, rate: 3 };
    expect(effectiveRate(d)).toBeGreaterThan(5.5);
    expect(effectiveRate(d)).toBeLessThan(5.7);
  });
});

describe('parseSaved (untrusted JSON)', () => {
  it('rejects non-objects', () => {
    expect(parseSaved(null)).toBeNull();
    expect(parseSaved('x')).toBeNull();
    expect(parseSaved({ debts: 'x' })).toBeNull();
  });
  it('clamps and cleans values', () => {
    const s = parseSaved({
      budget: 1e99,
      debts: [{ type: 'card', balance: -5, rate: 500, name: 'x'.repeat(200) }, { type: 'evil', installment: 'a' }, 7],
    });
    expect(s?.budget).toBe(1_000_000_000);
    expect(s?.debts).toHaveLength(2);
    expect(s?.debts[0].balance).toBe(0);
    expect(s?.debts[0].rate).toBe(100);
    expect(s?.debts[0].name).toHaveLength(60);
    expect(s?.debts[1].type).toBe('other');
    expect(s?.debts[1].installment).toBe(0);
  });
  it('keeps at most 50 debts', () => {
    const s = parseSaved({ budget: 0, debts: Array.from({ length: 80 }, () => ({ type: 'card' })) });
    expect(s?.debts).toHaveLength(50);
  });
});
