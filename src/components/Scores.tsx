import { DIMENSIONS, DIMENSION_LABELS, type Dimension, type Scores } from '../../shared/types';
import { fmt1 } from '../lib/format';
import { overall } from '../lib/analysis';

export const SCALE: Record<number, string> = { 1: 'Poor', 2: 'Below', 3: 'Meets', 4: 'Strong', 5: 'Exceptional' };

export const Swatch = ({ d }: { d: Dimension }) => <span className="swatch" style={{ background: `var(--s-${d})` }} />;

export function OverallBadge({ scores }: { scores: Scores }) {
  const o = overall(scores);
  return <span className={`overall ${o >= 4 ? 'hi' : o >= 3 ? 'mid' : 'lo'}`} title="Average of the three scores">{fmt1(o)}</span>;
}

export function Delta({ now, prev }: { now: number; prev?: number }) {
  if (prev === undefined) return <span className="delta">—</span>;
  const d = now - prev;
  if (d === 0) return <span className="delta">= no change</span>;
  return <span className={`delta ${d > 0 ? 'up' : 'down'}`}>{d > 0 ? '▲' : '▼'} {Math.abs(d)} vs last</span>;
}

export function ScorePills({ scores, prev }: { scores: Scores; prev?: Scores }) {
  return (
    <div className="tl-scores">
      {DIMENSIONS.map((d) => {
        const delta = prev ? scores[d] - prev[d] : 0;
        return (
          <span className="score-pill" key={d}>
            <Swatch d={d} /> {DIMENSION_LABELS[d]} <b>{scores[d]}/5</b>
            {delta !== 0 && <span className={`delta ${delta > 0 ? 'up' : 'down'}`}>{delta > 0 ? '▲' : '▼'}{Math.abs(delta)}</span>}
          </span>
        );
      })}
    </div>
  );
}

/** Tiny trend line of the overall score, for the team list. */
export function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <span style={{ width: 56 }} />;
  const w = 56, h = 20;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * (w - 4) + 2, h - 2 - ((v - 1) / 4) * (h - 4)]);
  return (
    <svg width={w} height={h} aria-hidden="true">
      <polyline points={pts.map((p) => p.join(',')).join(' ')} fill="none" stroke="var(--brand)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="2.5" fill="var(--brand)" />
    </svg>
  );
}
