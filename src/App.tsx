import { useEffect, useMemo, useRef, useState } from 'react';
import { firstMonthMinimum, minimumOnlyCard, simulate, flatToEffective, type Debt, type PlanResult, type Strategy } from './engine';
import { dict, money, monthLabel, type Dict, type Lang } from './i18n';
import {
  blankDebt, clearSaved, defaultsFor, effectiveRate, exampleDebts, isRevolving, load, parseSaved, save, toDebt,
  type DebtInput, type DebtType,
} from './model';
import { Chart } from './Chart';

const REPO = 'https://github.com/Pornpipat-Ketkaew/plodnee';
const MIN_FLOOR = 100;
const TYPES: DebtType[] = ['card', 'cashcard', 'personal', 'car', 'moto', 'bnpl', 'other'];

function initialLang(): Lang {
  const saved = localStorage.getItem('plodnee.lang');
  if (saved === 'th' || saved === 'en') return saved;
  return navigator.language.toLowerCase().startsWith('th') ? 'th' : 'en';
}

export default function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = dict[lang];
  const [saved] = useState(load);
  const [debts, setDebts] = useState<DebtInput[]>(saved?.debts ?? []);
  const [budget, setBudget] = useState<number>(saved?.budget ?? 0);
  const [strategy, setStrategy] = useState<Exclude<Strategy, 'minimum'>>('avalanche');

  useEffect(() => { save({ debts, budget }); }, [debts, budget]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'th' ? 'ปลดหนี้ | วางแผนปิดหนี้' : 'PlodNee | Debt payoff planner';
    localStorage.setItem('plodnee.lang', lang);
  }, [lang]);

  const engineDebts = useMemo(() => debts.map(toDebt).filter((d): d is Debt => d !== null), [debts]);
  const minTotal = useMemo(() => firstMonthMinimum(engineDebts), [engineDebts]);
  const startTotal = engineDebts.reduce((s, d) => s + d.balance, 0);
  const [start] = useState(() => new Date());

  const plans = useMemo(() => {
    if (engineDebts.length === 0 || budget <= 0) return null;
    return {
      avalanche: simulate(engineDebts, budget, 'avalanche'),
      snowball: simulate(engineDebts, budget, 'snowball'),
      minimum: simulate(engineDebts, budget, 'minimum'),
    };
  }, [engineDebts, budget]);

  const update = (id: string, patch: Partial<DebtInput>) =>
    setDebts((ds) => ds.map((d) => (d.id === id ? { ...d, ...patch } : d)));

  return (
    <>
      <header className="top">
        <div className="wrap top-inner">
          <div>
            <h1 className="brand">{t.appName}</h1>
            <p className="tagline">{t.tagline}</p>
          </div>
          <button className="link-btn" onClick={() => setLang(lang === 'th' ? 'en' : 'th')} lang={lang === 'th' ? 'en' : 'th'}>
            {t.lang}
          </button>
        </div>
      </header>

      <main className="wrap">
        <p className="privacy"><LockIcon /> {t.privacy}</p>

        <section aria-labelledby="h-debts">
          <h2 id="h-debts">{t.stepDebts}</h2>
          {debts.length === 0 && <p className="muted">{t.noDebts}</p>}
          <ol className="debts">
            {debts.map((d, i) => (
              <DebtEditor key={d.id} d={d} index={i} t={t} lang={lang}
                onChange={(p) => update(d.id, p)}
                onRemove={() => setDebts((ds) => ds.filter((x) => x.id !== d.id))} />
            ))}
          </ol>
          <div className="row-actions">
            <button className="btn" onClick={() => setDebts((ds) => [...ds, blankDebt('card')])}>+ {t.addDebt}</button>
            {debts.length === 0 && (
              <button className="btn ghost" onClick={() => { setDebts(exampleDebts(lang)); setBudget(12_000); }}>
                {t.loadExample}
              </button>
            )}
          </div>
          {debts.length > 0 && <p className="hint">{t.defaultsHint}</p>}
        </section>

        <section aria-labelledby="h-budget">
          <h2 id="h-budget">{t.stepBudget}</h2>
          <div className="budget">
            <NumberField label={t.budget} value={budget} onChange={setBudget} id="budget" big />
            {engineDebts.length > 0 && (
              <p className="muted">{t.minTotal}: <strong className="num">{money(minTotal, lang)}</strong> {t.baht}</p>
            )}
          </div>
          {plans && budget + 0.5 < minTotal && (
            <div className="alert" role="alert">
              <strong>{t.shortfall}</strong>
              <p>{t.shortfallBody}</p>
            </div>
          )}
        </section>

        {plans && (
          <PlanView t={t} lang={lang} plans={plans} strategy={strategy} setStrategy={setStrategy}
            debts={engineDebts} start={start} startTotal={startTotal} />
        )}

        <section aria-labelledby="h-tools">
          <h2 id="h-tools">{t.tools}</h2>
          <div className="tools">
            <FlatTool t={t} />
            <MinTool t={t} lang={lang} />
          </div>
        </section>

        <section aria-labelledby="h-help" className="help">
          <h2 id="h-help">{t.help}</h2>
          <p>{t.helpBody}</p>
          <ul>
            <li><a href="https://www.bot.or.th/th/satang-story/financial-tools/debt-diy.html" target="_blank" rel="noopener noreferrer">{t.helpBot}</a></li>
            <li><a href="https://www.debtclinicbysam.com/" target="_blank" rel="noopener noreferrer">{t.helpClinic}</a></li>
            <li>{t.helpHotline}</li>
          </ul>
        </section>

        <details className="method">
          <summary>{t.method}</summary>
          <ul>{t.methodBody.map((s) => <li key={s}>{s}</li>)}</ul>
        </details>

        <Feedback t={t} />
      </main>

      <footer className="wrap foot">
        <DataButtons t={t} debts={debts} budget={budget}
          onLoad={(s) => { setDebts(s.debts); setBudget(s.budget); }}
          onClear={() => { if (confirm(t.confirmClear)) { clearSaved(); setDebts([]); setBudget(0); } }} />
        <p className="muted">{t.footer} · <a href={REPO} target="_blank" rel="noopener noreferrer">{t.source}</a></p>
      </footer>
    </>
  );
}

// ---------- debt editor ----------

function DebtEditor({ d, index, t, lang, onChange, onRemove }: {
  d: DebtInput; index: number; t: Dict; lang: Lang;
  onChange: (p: Partial<DebtInput>) => void; onRemove: () => void;
}) {
  const p = `debt-${d.id}`;
  const revolving = isRevolving(d.type);
  const engine = toDebt(d);
  return (
    <li className="debt">
      <div className="debt-head">
        <span className="debt-no num" aria-hidden="true">{index + 1}</span>
        <label className="field grow">
          <span>{t.name}</span>
          <input value={d.name} maxLength={60} placeholder={t.namePh} onChange={(e) => onChange({ name: e.target.value })} />
        </label>
        <label className="field">
          <span>{t.type}</span>
          <select value={d.type} onChange={(e) => {
            const type = e.target.value as DebtType;
            onChange({ type, ...defaultsFor(type) });
          }}>
            {TYPES.map((ty) => <option key={ty} value={ty}>{t.types[ty]}</option>)}
          </select>
        </label>
        <button className="icon-btn" onClick={onRemove} aria-label={`${t.remove} ${d.name || index + 1}`} title={t.remove}>×</button>
      </div>

      {revolving ? (
        <div className="grid">
          <NumberField id={`${p}-bal`} label={t.balance} value={d.balance} onChange={(v) => onChange({ balance: v })} />
          <NumberField id={`${p}-rate`} label={t.rate} value={d.rate} onChange={(v) => onChange({ rate: v })} step={0.01} max={100} />
          <NumberField id={`${p}-minp`} label={t.minPercent} value={d.minPercent} onChange={(v) => onChange({ minPercent: v })} step={0.5} max={100} />
          <NumberField id={`${p}-minf`} label={t.minFloor} value={d.minFloor} onChange={(v) => onChange({ minFloor: v })} />
        </div>
      ) : (
        <>
          <div className="grid">
            <NumberField id={`${p}-inst`} label={t.installment} value={d.installment} onChange={(v) => onChange({ installment: v })} />
            <NumberField id={`${p}-left`} label={t.monthsLeft} value={d.monthsLeft} onChange={(v) => onChange({ monthsLeft: Math.round(v) })} max={600} />
            <label className="field">
              <span>{t.rateMode}</span>
              <select value={d.rateMode} onChange={(e) => onChange({ rateMode: e.target.value as 'flat' | 'effective' })}>
                <option value="effective">{t.effective}</option>
                <option value="flat">{t.flat}</option>
              </select>
            </label>
            <NumberField id={`${p}-rate`} label={t.rate} value={d.rate} onChange={(v) => onChange({ rate: v })} step={0.01} max={100} />
            {d.rateMode === 'flat' && (
              <NumberField id={`${p}-term`} label={t.termMonths} value={d.termMonths} onChange={(v) => onChange({ termMonths: Math.round(v) })} max={600} />
            )}
          </div>
          <label className="check">
            <input type="checkbox" checked={d.allowExtra} onChange={(e) => onChange({ allowExtra: e.target.checked })} />
            <span>{t.allowExtra}</span>
          </label>
          {!d.allowExtra && <p className="hint">{t.allowExtraHint}</p>}
          {engine && (
            <p className="derived">
              {t.derivedBalance}: <strong className="num">{money(engine.balance, lang)}</strong> {t.baht}
              {d.rateMode === 'flat' && <> · {t.derivedRate} <strong className="num">{effectiveRate(d).toFixed(2)}%</strong> {t.perYear}</>}
            </p>
          )}
        </>
      )}
    </li>
  );
}

function NumberField({ id, label, value, onChange, step = 1, max, big }: {
  id: string; label: string; value: number; onChange: (v: number) => void; step?: number; max?: number; big?: boolean;
}) {
  const [text, setText] = useState(value ? String(value) : '');
  const last = useRef(value);
  // Follow outside changes (example data, import, type change) without fighting the user's typing.
  useEffect(() => {
    if (value !== last.current) { setText(value ? String(value) : ''); last.current = value; }
  }, [value]);
  return (
    <label className={`field${big ? ' big' : ''}`} htmlFor={id}>
      <span>{label}</span>
      <input id={id} inputMode="decimal" type="number" min={0} step={step} max={max} value={text}
        onChange={(e) => {
          setText(e.target.value);
          let v = parseFloat(e.target.value);
          if (!Number.isFinite(v) || v < 0) v = 0;
          if (max !== undefined) v = Math.min(v, max);
          last.current = v;
          onChange(v);
        }} />
    </label>
  );
}

// ---------- plan ----------

function duration(t: Dict, months: number) {
  return t.yearsMonths(Math.floor(months / 12), months % 12);
}

function PlanView({ t, lang, plans, strategy, setStrategy, debts, start, startTotal }: {
  t: Dict; lang: Lang; plans: Record<Strategy, PlanResult>; strategy: 'avalanche' | 'snowball';
  setStrategy: (s: 'avalanche' | 'snowball') => void; debts: Debt[]; start: Date; startTotal: number;
}) {
  const plan = plans[strategy];
  const base = plans.minimum;
  const [showTable, setShowTable] = useState(false);
  const byId = Object.fromEntries(debts.map((d) => [d.id, d]));
  const label = (id: string) => byId[id]?.name || `#${debts.findIndex((d) => d.id === id) + 1}`;
  const first = plan.rows[0];
  const focus = debtFocus(plan, debts);
  const saved = base.totalInterest - plan.totalInterest;

  return (
    <section aria-labelledby="h-plan">
      <h2 id="h-plan">{t.stepPlan}</h2>
      <div className="tabs" role="group" aria-label={t.stepPlan}>
        {(['avalanche', 'snowball'] as const).map((s) => (
          <button key={s} aria-pressed={strategy === s} className={`tab${strategy === s ? ' on' : ''}`} onClick={() => setStrategy(s)}>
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
        </tbody>
        <tfoot><tr><th scope="row">{t.total}</th><td className="r num">{money(debts.reduce((s, d) => s + (first?.paid[d.id] ?? 0), 0), lang)}</td></tr></tfoot>
      </table>

      <h3>{t.order}</h3>
      <ol className="order">
        {plan.payoffOrder.map((p) => (
          <li key={p.id}><span>{label(p.id)}</span><span className="muted num">{t.paidOffIn} {monthLabel(lang, start, p.month)}</span></li>
        ))}
      </ol>

      <Chart plans={[plan, plans[strategy === 'avalanche' ? 'snowball' : 'avalanche'], base]} start={start} lang={lang} t={t} startTotal={startTotal} />

      <button className="link-btn" aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>
        {showTable ? t.hideSchedule : t.showSchedule}
      </button>
      {showTable && (
        <div className="table-scroll" tabIndex={0} aria-label={t.schedule}>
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

/** The debt receiving extra money in month 1. */
function debtFocus(plan: PlanResult, debts: Debt[]): string | null {
  const r = plan.rows[0];
  if (!r) return null;
  let best: string | null = null;
  let bestExtra = 0.5;
  for (const d of debts) {
    const before = d.balance * (1 + d.rate / 1200);
    const min = d.kind === 'card' ? Math.min(before, Math.max((before * d.minPercent) / 100, d.minFloor)) : Math.min(before, d.installment);
    const extra = r.paid[d.id] - min;
    if (extra > bestExtra) { best = d.id; bestExtra = extra; }
  }
  return best;
}

// ---------- tools ----------

function FlatTool({ t }: { t: Dict }) {
  const [flat, setFlat] = useState(3);
  const [months, setMonths] = useState(72);
  const eff = flatToEffective(flat, months);
  return (
    <div className="tool">
      <h3>{t.flatTool}</h3>
      <p className="muted">{t.flatToolBody}</p>
      <div className="grid">
        <NumberField id="ft-rate" label={t.flatRate} value={flat} onChange={setFlat} step={0.01} max={100} />
        <NumberField id="ft-term" label={t.termMonths} value={months} onChange={(v) => setMonths(Math.round(v))} max={600} />
      </div>
      <p className="result" aria-live="polite">{t.equalsEffective} <strong className="num">{eff.toFixed(2)}%</strong> {t.perYear}</p>
    </div>
  );
}

function MinTool({ t, lang }: { t: Dict; lang: Lang }) {
  const [bal, setBal] = useState(50_000);
  const [rate, setRate] = useState(16);
  const [pct, setPct] = useState(8);
  const r = bal > 0 && pct > 0 ? minimumOnlyCard(bal, rate, pct, MIN_FLOOR) : null;
  return (
    <div className="tool">
      <h3>{t.minTool}</h3>
      <p className="muted">{t.minToolBody}</p>
      <div className="grid">
        <NumberField id="mt-bal" label={t.balance} value={bal} onChange={setBal} />
        <NumberField id="mt-rate" label={t.rate} value={rate} onChange={setRate} step={0.01} max={100} />
        <NumberField id="mt-pct" label={t.minPercent} value={pct} onChange={setPct} step={0.5} max={100} />
      </div>
      {r && (
        <p className="result" aria-live="polite">
          {r.finished ? <>{t.takes} <strong className="num">{duration(t, r.months)}</strong> · </> : <><strong>{t.never}</strong> · </>}
          {t.interestPaid} <strong className="num">{money(r.interest, lang)}</strong> {t.baht}
        </p>
      )}
    </div>
  );
}

// ---------- feedback, data ----------

function Feedback({ t }: { t: Dict }) {
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const url = `${REPO}/issues/new?template=feedback.yml&labels=feedback&title=${encodeURIComponent(answer === 'yes' ? 'Useful: ' : answer === 'no' ? 'Not useful yet: ' : '')}`;
  return (
    <section className="feedback" aria-live="polite">
      {answer === null ? (
        <>
          <span>{t.feedback}</span>
          <button className="btn small" onClick={() => setAnswer('yes')}>{t.feedbackYes}</button>
          <button className="btn small ghost" onClick={() => setAnswer('no')}>{t.feedbackNo}</button>
        </>
      ) : (
        <span>{t.feedbackThanks} <a href={url} target="_blank" rel="noopener noreferrer">{t.feedbackLink}</a></span>
      )}
    </section>
  );
}

function DataButtons({ t, debts, budget, onLoad, onClear }: {
  t: Dict; debts: DebtInput[]; budget: number; onLoad: (s: { debts: DebtInput[]; budget: number }) => void; onClear: () => void;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState(false);
  const exportFile = () => {
    const blob = new Blob([JSON.stringify({ debts, budget }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'plodnee-plan.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div className="row-actions">
      <button className="btn ghost small" onClick={exportFile} disabled={debts.length === 0}>{t.exportData}</button>
      <button className="btn ghost small" onClick={() => file.current?.click()}>{t.importData}</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f || f.size > 200_000) { setErr(true); return; }
        try {
          const s = parseSaved(JSON.parse(await f.text()));
          if (!s) throw new Error('bad');
          setErr(false);
          onLoad(s);
        } catch { setErr(true); }
      }} />
      <button className="btn ghost small danger" onClick={onClear} disabled={debts.length === 0}>{t.clearAll}</button>
      {err && <span className="error" role="alert">{t.importError}</span>}
    </div>
  );
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}
