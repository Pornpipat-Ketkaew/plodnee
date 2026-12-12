import { useState } from 'react';
import { minimumDue, type Debt, type PlanResult, type Strategy } from '../engine';
import { duration, money, monthLabel, type Dict, type Lang } from '../i18n';
import { Chart } from './Chart';

type Payoff = 'avalanche' | 'snowball';

interface Props {
  t: Dict;
  lang: Lang;
  plans: Record<Strategy, PlanResult>;
  strategy: Payoff;
  setStrategy: (s: Payoff) => void;
  debts: Debt[];
  budget: number;
  start: Date;
  startTotal: number;
}


const sum = (r: Record<string, number>) => Object.values(r).reduce((a, b) => a + b, 0);

/** The debt that receives extra money in month 1. */
function focusDebt(plan: PlanResult, debts: Debt[]): string | null {
  const r = plan.rows[0];
  if (!r) return null;
  let best: string | null = null;
  let bestExtra = 0.5;
  for (const d of debts) {
    const extra = r.paid[d.id] - minimumDue(d, d.balance * (1 + d.rate / 1200));
    if (extra > bestExtra) { best = d.id; bestExtra = extra; }
  }
  return best;
}

/** First month where part of the budget cannot be used, while debts remain. */
function leftoverFrom(plan: PlanResult, budget: number): { month: number; amount: number } | null {
  for (const r of plan.rows) {
    const unused = budget - sum(r.paid);
    if (unused > 1 && r.total > 0.005) return { month: r.month, amount: unused };
  }
  return null;
}

export function PlanView({ t, lang, plans, strategy, setStrategy, debts, budget, start, startTotal }: Props) {
  const plan = plans[strategy];
  const base = plans.minimum;
  const [showTable, setShowTable] = useState(false);
  const byId = Object.fromEntries(debts.map((d) => [d.id, d]));
  const label = (id: string) => byId[id]?.name || `#${debts.findIndex((d) => d.id === id) + 1}`;
  const first = plan.rows[0];
  const focus = focusDebt(plan, debts);
  const saved = base.totalInterest - plan.totalInterest;
  const leftover = leftoverFrom(plan, budget);
  const firstPaid = first ? sum(first.paid) : 0;
  const unallocated = budget - firstPaid;

  return (
    <section aria-labelledby="h-plan">
      <h2 id="h-plan">{t.stepPlan}</h2>
      <div className="tabs" role="group" aria-label={t.stepPlan}>
        {(['avalanche', 'snowball'] as const).map((s) => (
          <button type="button" key={s} aria-pressed={strategy === s} className={`tab${strategy === s ? ' on' : ''}`} onClick={() => setStrategy(s)}>
            <span className="tab-name">{t.strategies[s]}{s === 'avalanche' && <em> · {t.recommended}</em>}</span>
            <span className="tab-help">{t.strategyHelp[s]}</span>
          </button>
        ))}
      </div>

      <dl className="stats">
        <div>
          <dt>{t.debtFree}</dt>
          <dd>
            {plan.finished ? (
              <><span className="big num">{monthLabel(lang, start, plan.months)}</span><span className="sub">{duration(t, plan.months)}</span></>
            ) : <span className="big">{t.never}</span>}
          </dd>
        </div>
        <div>
          <dt>{t.totalInterest}</dt>
          <dd><span className="big num">{money(plan.totalInterest, lang)}</span><span className="sub">{t.baht}</span></dd>
        </div>
        <div>
          <dt>{t.saves}</dt>
          <dd>
            <span className="big num good">{base.finished ? money(Math.max(0, saved), lang) : '—'}</span>
            <span className="sub">{base.finished ? `${t.baht} · ${t.strategies.minimum}: ${duration(t, base.months)}` : `${t.strategies.minimum}: ${t.never}`}</span>
          </dd>
        </div>
      </dl>

      {plan.growing.length > 0 && (
        <div className="alert" role="alert">
          {plan.growing.map((id) => <p key={id}><strong>{label(id)}</strong>: {t.growingWarn}</p>)}
        </div>
      )}

      <h3>{t.thisMonth}</h3>
      <table className="pay">
        <thead><tr><th scope="col">{t.name}</th><th scope="col" className="r">{t.pay} ({t.baht})</th></tr></thead>
        <tbody>
          {debts.map((d) => (
            <tr key={d.id} className={d.id === focus ? 'focus' : ''}>
              <th scope="row">{label(d.id)}{d.id === focus && <span className="badge">{t.target}</span>}</th>
              <td className="r num">{money(first?.paid[d.id] ?? 0, lang)}</td>
            </tr>
          ))}
          {unallocated > 1 && (
            <tr className="unallocated"><th scope="row">{t.unallocated}</th><td className="r num">{money(unallocated, lang)}</td></tr>
          )}
        </tbody>
        <tfoot><tr><th scope="row">{t.total}</th><td className="r num">{money(firstPaid + Math.max(0, unallocated), lang)}</td></tr></tfoot>
      </table>
      {leftover && <p className="note">{t.leftover(monthLabel(lang, start, leftover.month), money(leftover.amount, lang))}</p>}

      <h3>{t.order}</h3>
      <ol className="order">
        {plan.payoffOrder.map((p) => (
          <li key={p.id}><span>{label(p.id)}</span><span className="muted num">{t.paidOffIn} {monthLabel(lang, start, p.month)}</span></li>
        ))}
      </ol>

      <Chart plans={[plan, plans[strategy === 'avalanche' ? 'snowball' : 'avalanche'], base]} start={start} lang={lang} t={t} startTotal={startTotal} />

      <button type="button" className="link-btn" aria-expanded={showTable} aria-controls="schedule" onClick={() => setShowTable(!showTable)}>
        {showTable ? t.hideSchedule : t.showSchedule}
      </button>
      {showTable && (
        <div className="table-scroll" id="schedule" tabIndex={0} role="region" aria-label={t.schedule}>
          <table className="schedule">
            <thead>
              <tr><th scope="col">{t.month}</th>{debts.map((d) => <th key={d.id} scope="col" className="r">{label(d.id)}</th>)}<th scope="col" className="r">{t.total}</th></tr>
            </thead>
            <tbody>
              {plan.rows.map((r) => (
                <tr key={r.month}>
                  <th scope="row" className="num">{monthLabel(lang, start, r.month)}</th>
                  {debts.map((d) => (
                    <td key={d.id} className="r num">
                      {money(r.paid[d.id], lang)}<span className="bal">{money(r.balances[d.id], lang)}</span>
                    </td>
                  ))}
                  <td className="r num">{money(r.total, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
