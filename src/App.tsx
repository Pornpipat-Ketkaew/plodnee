import { useEffect, useMemo, useState } from 'react';
import { firstMonthMinimum, simulate, type Debt } from './engine';
import { dict, money, type Lang } from './i18n';
import { blankDebt, clearSaved, exampleDebts, LIMITS, load, save, toDebt, type DebtInput } from './model';
import { DebtEditor } from './components/DebtEditor';
import { NumberField } from './components/NumberField';
import { PlanView } from './components/PlanView';
import { FlatTool, MinTool } from './components/Tools';
import { DataButtons, Feedback, LockIcon, REPO } from './components/Extras';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem('plodnee.lang');
    if (saved === 'th' || saved === 'en') return saved;
  } catch { /* storage blocked */ }
  return navigator.language.toLowerCase().startsWith('th') ? 'th' : 'en';
}

interface Removed { debt: DebtInput; index: number }

export default function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = dict[lang];
  const [saved] = useState(load);
  const [debts, setDebts] = useState<DebtInput[]>(saved?.debts ?? []);
  const [budget, setBudget] = useState<number>(saved?.budget ?? 0);
  const [strategy, setStrategy] = useState<'avalanche' | 'snowball'>('avalanche');
  const [newId, setNewId] = useState<string | null>(null);
  const [removed, setRemoved] = useState<Removed | null>(null);
  const [start] = useState(() => new Date());

  useEffect(() => { save({ debts, budget }); }, [debts, budget]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = lang === 'th' ? 'ปลดหนี้ | วางแผนปิดหนี้' : 'PlodNee | Debt payoff planner';
    try { localStorage.setItem('plodnee.lang', lang); } catch { /* storage blocked */ }
  }, [lang]);
  useEffect(() => {
    if (!removed) return;
    const timer = setTimeout(() => setRemoved(null), 8000);
    return () => clearTimeout(timer);
  }, [removed]);

  const engineDebts = useMemo(() => debts.map(toDebt).filter((d): d is Debt => d !== null), [debts]);
  const minTotal = useMemo(() => firstMonthMinimum(engineDebts), [engineDebts]);
  const startTotal = engineDebts.reduce((s, d) => s + d.balance, 0);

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

  const add = () => {
    const d = blankDebt('card');
    setNewId(d.id);
    setDebts((ds) => [...ds, d]);
  };

  const remove = (id: string) => {
    const index = debts.findIndex((d) => d.id === id);
    if (index < 0) return;
    setRemoved({ debt: debts[index], index });
    setDebts((ds) => ds.filter((d) => d.id !== id));
  };

  const undo = () => {
    if (!removed) return;
    setDebts((ds) => {
      const copy = ds.slice();
      copy.splice(Math.min(removed.index, copy.length), 0, removed.debt);
      return copy;
    });
    setRemoved(null);
  };

  return (
    <>
      <a className="skip" href="#main">{lang === 'th' ? 'ข้ามไปเนื้อหา' : 'Skip to content'}</a>
      <header className="top">
        <div className="wrap top-inner">
          <div>
            <h1 className="brand">{t.appName}</h1>
            <p className="tagline">{t.tagline}</p>
          </div>
          <button type="button" className="link-btn" onClick={() => setLang(lang === 'th' ? 'en' : 'th')} lang={lang === 'th' ? 'en' : 'th'}>
            {t.lang}
          </button>
        </div>
      </header>

      <main className="wrap" id="main">
        <p className="privacy"><LockIcon /> {t.privacy}</p>

        <section aria-labelledby="h-debts">
          <h2 id="h-debts">{t.stepDebts}</h2>
          {debts.length === 0 && <p className="muted">{t.noDebts}</p>}
          <ol className="debts">
            {debts.map((d, i) => (
              <DebtEditor key={d.id} d={d} index={i} t={t} lang={lang} autoFocus={d.id === newId}
                onChange={(p) => update(d.id, p)} onRemove={() => remove(d.id)} />
            ))}
          </ol>
          {removed && (
            <p className="toast" role="status">
              {t.removed(removed.debt.name || `#${removed.index + 1}`)}
              <button type="button" className="link-btn" onClick={undo}>{t.undo}</button>
            </p>
          )}
          <div className="row-actions">
            <button type="button" className="btn" onClick={add} disabled={debts.length >= 50}>+ {t.addDebt}</button>
            {debts.length === 0 && (
              <button type="button" className="btn ghost" onClick={() => { setDebts(exampleDebts(lang)); setBudget(12_000); }}>
                {t.loadExample}
              </button>
            )}
          </div>
          {debts.length > 0 && <p className="hint">{t.defaultsHint}</p>}
        </section>

        <section aria-labelledby="h-budget">
          <h2 id="h-budget">{t.stepBudget}</h2>
          <div className="budget">
            <NumberField id="budget" invalidText={t.invalidNumber} label={t.budget} value={budget} onChange={setBudget} max={LIMITS.money} big />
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
            debts={engineDebts} budget={budget} start={start} startTotal={startTotal} />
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
          <p className="hint">{t.ratesAsOf}</p>
        </details>

        <Feedback t={t} />
      </main>

      <footer className="wrap foot">
        <DataButtons t={t} debts={debts} budget={budget}
          onLoad={(s) => { setDebts(s.debts); setBudget(s.budget); }}
          onClear={() => { if (confirm(t.confirmClear)) { clearSaved(); setDebts([]); setBudget(0); setRemoved(null); } }} />
        <p className="muted">{t.footer} · <a href={REPO} target="_blank" rel="noopener noreferrer">{t.source}</a> · v{__APP_VERSION__}</p>
      </footer>
    </>
  );
}
