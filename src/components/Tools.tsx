import { useState } from 'react';
import { flatToEffective, minimumOnlyCard } from '../engine';
import { duration, money, type Dict, type Lang } from '../i18n';
import { LIMITS } from '../model';
import { NumberField } from './NumberField';

const MIN_FLOOR = 100; // same default as the debt form; see the method notes

export function FlatTool({ t }: { t: Dict }) {
  const [flat, setFlat] = useState(3);
  const [months, setMonths] = useState(72);
  const eff = flatToEffective(flat, months);
  return (
    <div className="tool">
      <h3>{t.flatTool}</h3>
      <p className="muted">{t.flatToolBody}</p>
      <div className="grid">
        <NumberField id="ft-rate" invalidText={t.invalidNumber} label={t.flatRate} value={flat} onChange={setFlat} max={LIMITS.rate} />
        <NumberField id="ft-term" invalidText={t.invalidNumber} label={t.termMonths} value={months} onChange={setMonths} max={LIMITS.months} integer />
      </div>
      <p className="result" aria-live="polite">{t.equalsEffective} <strong className="num">{eff.toFixed(2)}%</strong> {t.perYear}</p>
    </div>
  );
}

export function MinTool({ t, lang }: { t: Dict; lang: Lang }) {
  const [bal, setBal] = useState(50_000);
  const [rate, setRate] = useState(16);
  const [pct, setPct] = useState(8);
  const r = bal > 0 && pct > 0 ? minimumOnlyCard(bal, rate, pct, MIN_FLOOR) : null;
  return (
    <div className="tool">
      <h3>{t.minTool}</h3>
      <p className="muted">{t.minToolBody}</p>
      <div className="grid">
        <NumberField id="mt-bal" invalidText={t.invalidNumber} label={t.balance} value={bal} onChange={setBal} max={LIMITS.money} />
        <NumberField id="mt-rate" invalidText={t.invalidNumber} label={t.rate} value={rate} onChange={setRate} max={LIMITS.rate} />
        <NumberField id="mt-pct" invalidText={t.invalidNumber} label={t.minPercent} value={pct} onChange={setPct} max={LIMITS.rate} />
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
