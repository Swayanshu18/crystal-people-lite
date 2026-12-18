import { useState } from 'react';
import { DIMENSIONS, DIMENSION_LABELS, type Review } from '../../shared/types';
import { monthLabel } from '../lib/format';

/**
 * Score history as three small multiples (one per dimension) on a shared month axis.
 * Scores are integers 1–5, so three lines on one plot would sit on top of each other;
 * separate panels keep every series readable. Hovering a month shows all three values.
 */
export default function TrendChart({ reviews }: { reviews: Review[] /* oldest first */ }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  if (reviews.length === 0) return null;

  const W = 640, LABEL_W = 116, RIGHT = 28, PANEL_H = 58, GAP = 14, AXIS_H = 26;
  const plotW = W - LABEL_W - RIGHT;
  const H = DIMENSIONS.length * (PANEL_H + GAP) + AXIS_H;
  const n = reviews.length;
  const x = (i: number) => LABEL_W + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number, p: number) => p * (PANEL_H + GAP) + 6 + (1 - (v - 1) / 4) * (PANEL_H - 12);
  const colW = n === 1 ? plotW : plotW / (n - 1);

  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="row">
        <h3>Score trend</h3>
        <span className="small muted">1–5 per month</span>
        <div className="spacer" />
        <button className="link small" onClick={() => setAsTable((t) => !t)}>{asTable ? 'Show chart' : 'Show as table'}</button>
      </div>

      {asTable ? (
        <table className="data">
          <thead>
            <tr><th>Month</th>{DIMENSIONS.map((d) => <th key={d} className="num">{DIMENSION_LABELS[d]}</th>)}</tr>
          </thead>
          <tbody>
            {reviews.map((r) => (
              <tr key={r.id}><td>{monthLabel(r.review_month)}</td>{DIMENSIONS.map((d) => <td key={d} className="num">{r[d]}</td>)}</tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="chart-wrap">
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Score history by dimension" onMouseLeave={() => setHover(null)}>
            {DIMENSIONS.map((d, p) => {
              const top = p * (PANEL_H + GAP);
              const pts = reviews.map((r, i) => [x(i), y(r[d], p)] as const);
              const last = reviews[n - 1][d];
              return (
                <g key={d}>
                  <text x={0} y={top + PANEL_H / 2 + 4} fontSize="12" fontWeight="600" fill="var(--text)">{DIMENSION_LABELS[d]}</text>
                  {[1, 3, 5].map((g) => (
                    <g key={g}>
                      <line x1={LABEL_W} x2={W - RIGHT} y1={y(g, p)} y2={y(g, p)} stroke="var(--border)" strokeWidth="1" strokeDasharray={g === 3 ? '3 3' : undefined} />
                      <text x={LABEL_W - 8} y={y(g, p) + 3.5} fontSize="10" textAnchor="end" fill="var(--text-3)">{g}</text>
                    </g>
                  ))}
                  {n > 1 && (
                    <polyline points={pts.map((pt) => pt.join(',')).join(' ')} fill="none" stroke={`var(--s-${d})`} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                  )}
                  {pts.map(([cx, cy], i) => (
                    <circle key={i} cx={cx} cy={cy} r={hover === i ? 5.5 : 4} fill={`var(--s-${d})`} stroke="var(--surface)" strokeWidth="2" />
                  ))}
                  <text x={x(n - 1) + 10} y={y(last, p) + 4} fontSize="11" fontWeight="700" fill="var(--text)">{last}</text>
                </g>
              );
            })}

            {reviews.map((r, i) => (
              <text key={r.id} x={x(i)} y={H - 8} fontSize="11" textAnchor="middle" fill={hover === i ? 'var(--text)' : 'var(--text-3)'} fontWeight={hover === i ? 600 : 400}>
                {monthLabel(r.review_month).replace(' 20', " '")}
              </text>
            ))}

            {hover !== null && (
              <line x1={x(hover)} x2={x(hover)} y1={0} y2={H - AXIS_H} stroke="var(--text-3)" strokeWidth="1" strokeDasharray="2 3" pointerEvents="none" />
            )}

            {/* hit targets: one full-height column per month */}
            {reviews.map((r, i) => (
              <rect key={r.id} x={x(i) - colW / 2} y={0} width={colW} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
            ))}
          </svg>

          {hover !== null && (
            <div className="chart-tip" style={{ left: `calc(${(x(hover) / W) * 100}% + ${x(hover) > W / 2 ? -12 : 12}px)`, top: 4, transform: x(hover) > W / 2 ? 'translateX(-100%)' : 'none' }}>
              <div style={{ fontWeight: 650, marginBottom: 4 }}>{monthLabel(reviews[hover].review_month, true)}</div>
              {DIMENSIONS.map((d) => (
                <div className="tip-row" key={d}>
                  <span className="swatch" style={{ background: `var(--s-${d})` }} /> {DIMENSION_LABELS[d]}
                  <span className="spacer" /> <b>{reviews[hover][d]}/5</b>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
