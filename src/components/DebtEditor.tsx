import { toDebt, defaultsFor, effectiveRate, isRevolving, issuesOf, LIMITS, type DebtInput, type DebtType } from '../model';
import { money, type Dict, type Lang } from '../i18n';
import { NumberField } from './NumberField';

const TYPES: DebtType[] = ['card', 'cashcard', 'personal', 'car', 'moto', 'bnpl', 'other'];

interface Props {
  d: DebtInput;
  index: number;
  t: Dict;
  lang: Lang;
  autoFocus: boolean;
  onChange: (p: Partial<DebtInput>) => void;
  onRemove: () => void;
}

export function DebtEditor({ d, index, t, lang, autoFocus, onChange, onRemove }: Props) {
  const revolving = isRevolving(d.type);
  const engine = toDebt(d);
  const issues = issuesOf(d);
  const nf = { invalidText: t.invalidNumber };
  return (
    <li className="debt">
      <div className="debt-head">
        <span className="debt-no num" aria-hidden="true">{index + 1}</span>
        <label className="field grow">
          <span>{t.name}</span>
          <input value={d.name} maxLength={60} placeholder={t.namePh} autoFocus={autoFocus}
            onChange={(e) => onChange({ name: e.target.value })} />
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
        <button type="button" className="icon-btn" onClick={onRemove} aria-label={`${t.remove} ${d.name || index + 1}`} title={t.remove}>×</button>
      </div>

      {revolving ? (
        <div className="grid">
          <NumberField {...nf} label={t.balance} value={d.balance} max={LIMITS.money} onChange={(v) => onChange({ balance: v })} />
          <NumberField {...nf} label={t.rate} value={d.rate} max={LIMITS.rate} onChange={(v) => onChange({ rate: v })} />
          <NumberField {...nf} label={t.minPercent} value={d.minPercent} max={LIMITS.rate} onChange={(v) => onChange({ minPercent: v })} />
          <NumberField {...nf} label={t.minFloor} value={d.minFloor} max={LIMITS.money} onChange={(v) => onChange({ minFloor: v })} />
        </div>
      ) : (
        <>
          <div className="grid">
            <NumberField {...nf} label={t.installment} value={d.installment} max={LIMITS.money} onChange={(v) => onChange({ installment: v })} />
            <NumberField {...nf} label={t.monthsLeft} value={d.monthsLeft} max={LIMITS.months} integer onChange={(v) => onChange({ monthsLeft: v })} />
            <label className="field">
              <span>{t.rateMode}</span>
              <select value={d.rateMode} onChange={(e) => onChange({ rateMode: e.target.value as 'flat' | 'effective' })}>
                <option value="effective">{t.effective}</option>
                <option value="flat">{t.flat}</option>
              </select>
            </label>
            <NumberField {...nf} label={t.rate} value={d.rate} max={LIMITS.rate} onChange={(v) => onChange({ rate: v })} />
            {d.rateMode === 'flat' && (
              <NumberField {...nf} label={t.termMonths} value={d.termMonths} max={LIMITS.months} integer onChange={(v) => onChange({ termMonths: v })} />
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
      {issues.length > 0 && (
        <ul className="issues">{issues.map((i) => <li key={i}>{t.issues[i]}</li>)}</ul>
      )}
    </li>
  );
}
