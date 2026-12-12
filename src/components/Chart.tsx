import type { PlanResult } from '../engine';
import { money, monthLabel, type Dict, type Lang } from '../i18n';

interface Props {
  plans: PlanResult[]; // first is the highlighted plan
  start: Date;
  lang: Lang;
  t: Dict;
  startTotal: number;
}

const W = 640;
const H = 240;
const PAD = { l: 56, r: 12, t: 12, b: 28 };

/** Line chart of total balance per month. Plain SVG, no library. */
export function Chart({ plans, start, lang, t, startTotal }: Props) {
  // Show the plans in full; the minimum-only line may run past the edge (it is clipped).
  const planMonths = Math.max(1, ...plans.filter((p) => p.strategy !== 'minimum').map((p) => p.rows.length));
  const longest = Math.max(1, ...plans.map((p) => p.rows.length));
  const maxMonths = Math.min(longest, Math.max(12, Math.ceil(planMonths * 2)));
  const clipped = longest > maxMonths;
  const maxY = Math.max(startTotal, ...plans.flatMap((p) => p.rows.map((r) => r.total)));
  if (maxY <= 0) return null;
  const x = (m: number) => PAD.l + (m / maxMonths) * (W - PAD.l - PAD.r);
  const y = (v: number) => PAD.t + (1 - v / maxY) * (H - PAD.t - PAD.b);

  const path = (p: PlanResult) =>
    [`M${x(0)},${y(startTotal)}`, ...p.rows.filter((r) => r.month <= maxMonths).map((r) => `L${x(r.month).toFixed(1)},${y(r.total).toFixed(1)}`)].join(' ');

  const yTicks = [0, 0.5, 1].map((f) => f * maxY);
  const xTicks = [0, Math.round(maxMonths / 2), maxMonths];
  const names = plans.map((p) => t.strategies[p.strategy]);

  return (
    <figure className="chart">
      <figcaption>{t.chartTitle}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={t.chartAlt(names[0], names.slice(1).join(', '))}>
        {yTicks.map((v) => (
          <g key={v}>
            <line x1={PAD.l} x2={W - PAD.r} y1={y(v)} y2={y(v)} className="grid" />
            <text x={PAD.l - 6} y={y(v) + 4} textAnchor="end" className="tick">{money(v, lang)}</text>
          </g>
        ))}
        {xTicks.map((m) => (
          <text key={m} x={x(m)} y={H - 8} textAnchor={m === 0 ? 'start' : m === maxMonths ? 'end' : 'middle'} className="tick">
            {monthLabel(lang, start, m)}
          </text>
        ))}
        {plans.slice().reverse().map((p, i) => (
          <path key={p.strategy} d={path(p)} className={`line line-${plans.length - 1 - i}`} />
        ))}
      </svg>
      <ul className="legend">
        {plans.map((p, i) => (
          <li key={p.strategy}><span className={`swatch line-${i}`} aria-hidden="true" />{names[i]}
            {clipped && p.strategy === 'minimum' && <> ({t.continuesPast} {monthLabel(lang, start, p.rows.length)})</>}</li>
        ))}
      </ul>
    </figure>
  );
}
