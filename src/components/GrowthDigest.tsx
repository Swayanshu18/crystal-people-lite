import { useCallback, useEffect, useState } from 'react';
import { DIMENSIONS, DIMENSION_LABELS, type DigestResponse, type Review } from '../../shared/types';
import { computeTrends, toHistory, type Trend } from '../lib/analysis';
import { AiUnavailable, aiStatus, growthDigest } from '../lib/ai';
import { fmt1, monthLabel } from '../lib/format';
import type { User } from '../lib/users';

type State = { status: 'idle' | 'loading' } | { status: 'error'; message: string } | { status: 'done'; result: DigestResponse };

const TREND_ICON: Record<Trend, string> = { improving: '↗', steady: '→', declining: '↘' };

interface Props {
  employee: User;
  reviews: Review[]; // oldest first
  onJump: (month: string) => void;
}

export default function GrowthDigest({ employee, reviews, onJump }: Props) {
  const [aiOn, setAiOn] = useState<boolean | null>(null);
  const [state, setState] = useState<State>({ status: 'idle' });

  // Cache per employee; invalidated when any review is added or edited.
  const cacheKey = `crystal.digest.${employee.id}`;
  const signature = reviews.map((r) => r.updated_at).join('|');
  const trends = computeTrends(reviews);

  const generate = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const result = await growthDigest({ employee: { name: employee.name, role: employee.role }, reviews: reviews.slice(-12).map(toHistory), trends });
      localStorage.setItem(cacheKey, JSON.stringify({ signature, result }));
      setState({ status: 'done', result });
    } catch (e) {
      setState({ status: 'error', message: e instanceof AiUnavailable ? e.message : (e as Error).message });
    }
  }, [employee, reviews, signature]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    aiStatus().then(({ configured }) => {
      setAiOn(configured);
      if (!reviews.length) return;
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) ?? 'null');
        if (cached?.signature === signature) return setState({ status: 'done', result: cached.result });
      } catch { /* ignore bad cache */ }
      if (configured) generate();
    });
  }, [signature]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!reviews.length) return null;

  // Rule-based facts, always shown (and the whole panel when AI is off).
  const avgs = DIMENSIONS.map((d) => ({ d, avg: reviews.reduce((a, r) => a + r[d], 0) / reviews.length })).sort((a, b) => b.avg - a.avg);

  const Evidence = ({ months }: { months: string[] }) =>
    months.length ? (
      <div>{months.map((m) => <button key={m} className="ev" onClick={() => onJump(m)} title="Jump to this review">{monthLabel(m)}</button>)}</div>
    ) : null;

  return (
    <section className="ai-panel">
      <div className="card-head">
        <span className="ai-badge">✦ Your growth summary</span>
        <div className="spacer" />
        {aiOn && state.status !== 'loading' && (
          <button className="btn btn-ghost btn-sm" onClick={generate} title="Regenerate from your latest reviews">↻ Refresh</button>
        )}
      </div>
      <div className="card-pad stack" style={{ gap: 16 }}>
        <div className="trend-chips">
          {DIMENSIONS.map((d) => (
            <span key={d} className={`pill ${trends[d] === 'improving' ? 'pill-good' : trends[d] === 'declining' ? 'pill-bad' : ''}`} title="Trend over your last four reviews">
              {TREND_ICON[trends[d]]} {DIMENSION_LABELS[d]} {trends[d]}
            </span>
          ))}
        </div>

        {state.status === 'loading' && (
          <div className="stack" style={{ gap: 8 }}>
            <p className="small muted">Reading {reviews.length} months of feedback…</p>
            <div className="skeleton" style={{ width: '95%' }} />
            <div className="skeleton" style={{ width: '70%' }} />
            <div className="skeleton" style={{ width: '85%' }} />
            <div className="skeleton" style={{ width: '60%' }} />
          </div>
        )}

        {state.status === 'error' && (
          <div className="stack" style={{ gap: 8 }}>
            <div className="error">{state.message}</div>
            <div><button className="btn btn-sm" onClick={generate}>Try again</button></div>
          </div>
        )}

        {state.status === 'done' && (
          <>
            {state.result.headline && <p style={{ fontSize: 15, fontWeight: 600, lineHeight: 1.45 }}>{state.result.headline}</p>}

            {state.result.strengths.length > 0 && (
              <div className="digest-sec">
                <h4>What's working</h4>
                {state.result.strengths.map((s, i) => (
                  <div className="digest-item" key={i}>
                    <div>{s.point}</div>
                    <Evidence months={s.evidence} />
                  </div>
                ))}
              </div>
            )}

            {state.result.focus_areas.length > 0 && (
              <div className="digest-sec">
                <h4>Focus next</h4>
                {state.result.focus_areas.map((f, i) => (
                  <div className="digest-item" key={i}>
                    <div style={{ fontWeight: 600 }}>{f.area}</div>
                    {f.why && <div className="muted">{f.why}</div>}
                    {f.next_step && <div style={{ marginTop: 4 }}><b>Try:</b> {f.next_step}</div>}
                    <Evidence months={f.evidence} />
                  </div>
                ))}
              </div>
            )}

            {state.result.ask_your_manager && (
              <div className="digest-sec">
                <h4>Bring to your next 1:1</h4>
                <p className="quote">{state.result.ask_your_manager}</p>
              </div>
            )}
            <p className="diff-note">Generated by AI from your reviews only. Month tags link to the feedback it is based on.</p>
          </>
        )}

        {aiOn === false && state.status !== 'done' && (
          <div className="stack" style={{ gap: 6 }}>
            <p>
              Your strongest area so far is <b>{DIMENSION_LABELS[avgs[0].d]}</b> (avg {fmt1(avgs[0].avg)}); the one with most room to grow is{' '}
              <b>{DIMENSION_LABELS[avgs[2].d]}</b> (avg {fmt1(avgs[2].avg)}).
            </p>
            <p className="diff-note">AI summary is off (no AI_API_KEY on the server), so only these computed facts are shown.</p>
          </div>
        )}
      </div>
    </section>
  );
}
