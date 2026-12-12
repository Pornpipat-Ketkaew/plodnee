import { useRef, useState } from 'react';
import type { Dict } from '../i18n';
import { parseSaved, type DebtInput, type Saved } from '../model';

export const REPO = 'https://github.com/Pornpipat-Ketkaew/plodnee';

export function Feedback({ t }: { t: Dict }) {
  const [answer, setAnswer] = useState<'yes' | 'no' | null>(null);
  const title = answer === 'yes' ? 'Useful: ' : 'Not useful yet: ';
  const url = `${REPO}/issues/new?template=feedback.yml&labels=feedback&title=${encodeURIComponent(title)}`;
  return (
    <section className="feedback" aria-live="polite">
      {answer === null ? (
        <>
          <span>{t.feedback}</span>
          <button type="button" className="btn small" onClick={() => setAnswer('yes')}>{t.feedbackYes}</button>
          <button type="button" className="btn small ghost" onClick={() => setAnswer('no')}>{t.feedbackNo}</button>
        </>
      ) : (
        <span>{t.feedbackThanks} <a href={url} target="_blank" rel="noopener noreferrer">{t.feedbackLink}</a></span>
      )}
    </section>
  );
}

interface DataProps {
  t: Dict;
  debts: DebtInput[];
  budget: number;
  onLoad: (s: Saved) => void;
  onClear: () => void;
}

export function DataButtons({ t, debts, budget, onLoad, onClear }: DataProps) {
  const file = useRef<HTMLInputElement>(null);
  const [err, setErr] = useState(false);
  const exportFile = () => {
    const blob = new Blob([JSON.stringify({ app: 'plodnee', version: 1, debts, budget }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'plodnee-plan.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  return (
    <div className="row-actions">
      <button type="button" className="btn ghost small" onClick={exportFile} disabled={debts.length === 0}>{t.exportData}</button>
      <button type="button" className="btn ghost small" onClick={() => file.current?.click()}>{t.importData}</button>
      <input ref={file} type="file" accept="application/json,.json" hidden onChange={async (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (!f) return;
        if (f.size > 200_000) { setErr(true); return; }
        try {
          const s = parseSaved(JSON.parse(await f.text()));
          if (!s) throw new Error('bad file');
          setErr(false);
          onLoad(s);
        } catch { setErr(true); }
      }} />
      <button type="button" className="btn ghost small danger" onClick={onClear} disabled={debts.length === 0}>{t.clearAll}</button>
      {err && <span className="error" role="alert">{t.importError}</span>}
    </div>
  );
}

export function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
    </svg>
  );
}
