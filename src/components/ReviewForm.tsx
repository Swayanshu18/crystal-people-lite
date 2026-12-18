import { useEffect, useMemo, useRef, useState } from 'react';
import { DIMENSIONS, DIMENSION_LABELS, type CoachResponse, type Dimension, type Review, type Scores } from '../../shared/types';
import { computeSignals, toHistory } from '../lib/analysis';
import { AiUnavailable, coachReview } from '../lib/ai';
import { dateTime, monthLabel } from '../lib/format';
import { saveReview } from '../lib/reviews';
import type { User } from '../lib/users';
import ReviewCoach from './ReviewCoach';
import { Delta, SCALE, ScorePills, Swatch } from './Scores';

type CoachState = { status: 'idle' } | { status: 'loading' } | { status: 'error'; message: string } | { status: 'done'; result: CoachResponse; stale: boolean };

interface Props {
  employee: User;
  manager: User;
  month: string; // YYYY-MM
  existing?: Review;
  history: Review[]; // reviews before `month`, newest first
  aiEnabled: boolean;
  onSaved: (r: Review) => void;
}

const PLACEHOLDER = /\[[^\]]{2,}\]/;

export default function ReviewForm({ employee, manager, month, existing, history, aiEnabled, onSaved }: Props) {
  const [scores, setScores] = useState<Partial<Scores>>(existing ? { output_quality: existing.output_quality, attendance: existing.attendance, teamwork: existing.teamwork } : {});
  const [comment, setComment] = useState(existing?.comment ?? '');
  const [aiAssisted, setAiAssisted] = useState(existing?.ai_assisted ?? false);
  const [coach, setCoach] = useState<CoachState>({ status: 'idle' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const coachedFor = useRef('');

  const previous = history[0];
  const complete = DIMENSIONS.every((d) => scores[d]);
  const signals = useMemo(() => (complete ? computeSignals(scores as Scores, comment, previous) : []), [scores, comment, previous, complete]);

  // Mark the coach result stale once the draft changes.
  const fingerprint = JSON.stringify([scores, comment]);
  useEffect(() => {
    setCoach((c) => (c.status === 'done' && !c.stale && fingerprint !== coachedFor.current ? { ...c, stale: true } : c));
  }, [fingerprint]);

  async function runCoach() {
    if (!complete || !comment.trim()) return;
    setCoach({ status: 'loading' });
    coachedFor.current = fingerprint;
    try {
      const result = await coachReview({
        employee: { name: employee.name, role: employee.role },
        month,
        scores: scores as Scores,
        comment,
        history: history.slice(0, 6).map(toHistory),
        signals,
      });
      setCoach({ status: 'done', result, stale: false });
    } catch (e) {
      setCoach({ status: 'error', message: e instanceof AiUnavailable ? `${e.message} The rule-based checks above still apply.` : (e as Error).message });
    }
  }

  function applyRewrite(text: string) {
    setComment(text);
    setAiAssisted(true);
    coachedFor.current = JSON.stringify([scores, text]);
    setCoach({ status: 'idle' });
  }

  async function submit() {
    setError('');
    if (!complete) return setError('Score all three dimensions.');
    if (!comment.trim()) return setError('Add a written comment.');
    if (PLACEHOLDER.test(comment)) return setError('Replace the [bracketed] placeholders with real details before submitting.');
    setSaving(true);
    try {
      const saved = await saveReview({
        employee_id: employee.id,
        employee_name: employee.name,
        manager_id: manager.id,
        manager_name: manager.name,
        review_month: `${month}-01`,
        output_quality: scores.output_quality!,
        attendance: scores.attendance!,
        teamwork: scores.teamwork!,
        comment: comment.trim(),
        ai_assisted: aiAssisted,
      });
      onSaved(saved);
    } catch (e) {
      setError(`Could not save: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  const setScore = (d: Dimension, v: number) => setScores((s) => ({ ...s, [d]: v }));

  return (
    <div className="stack" style={{ gap: 16 }}>
      {previous && (
        <details className="card card-pad" style={{ boxShadow: 'none', background: 'var(--surface-2)' }}>
          <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
            Last review · {monthLabel(previous.review_month, true)}
          </summary>
          <ScorePills scores={previous} />
          <p className="quote">{previous.comment}</p>
        </details>
      )}

      {existing && (
        <div className="notice">
          A review for {monthLabel(month, true)} was submitted {dateTime(existing.created_at)}. Saving will update it.
        </div>
      )}

      <div>
        {DIMENSIONS.map((d) => (
          <div className="score-row" key={d}>
            <div className="dim"><Swatch d={d} /> {DIMENSION_LABELS[d]}</div>
            <div className="seg" role="group" aria-label={DIMENSION_LABELS[d]}>
              {[1, 2, 3, 4, 5].map((v) => (
                <button key={v} type="button" aria-pressed={scores[d] === v} onClick={() => setScore(d, v)} title={`${v} — ${SCALE[v]}`}>
                  {v}<span>{SCALE[v]}</span>
                </button>
              ))}
            </div>
            {scores[d] ? <Delta now={scores[d]!} prev={previous?.[d]} /> : <span className="delta">not scored</span>}
          </div>
        ))}
      </div>

      <label className="field">
        <span className="row">Comment for {employee.name.split(' ')[0]} <span className="spacer" /> {aiAssisted && <span className="pill pill-ai">AI-assisted</span>}</span>
        <textarea
          className="textarea"
          value={comment}
          maxLength={4000}
          onChange={(e) => setComment(e.target.value)}
          placeholder="What went well, what didn't, and one concrete thing to focus on next month."
        />
      </label>

      {complete && comment.trim() && (
        <div className="stack" style={{ gap: 8 }}>
          <div className="row"><h3>Checks</h3><span className="small muted">rule-based, update as you type</span></div>
          <div className="signals">
            {signals.length === 0 ? (
              <div className="signal ok">✓ Every low or changed score is mentioned and the comment has some detail.</div>
            ) : (
              signals.map((s, i) => <div className="signal" key={i}>! {s.message}</div>)
            )}
          </div>
        </div>
      )}

      <ReviewCoach state={coach} draft={comment} onApply={applyRewrite} onRetry={runCoach} onDismiss={() => setCoach({ status: 'idle' })} />

      {error && <div className="error" role="alert">{error}</div>}

      <div className="row" style={{ flexWrap: 'wrap' }}>
        <button
          className="btn btn-ai"
          onClick={runCoach}
          disabled={!aiEnabled || !complete || !comment.trim() || coach.status === 'loading'}
          title={!aiEnabled ? 'AI is not configured on the server' : !complete || !comment.trim() ? 'Score all three and write a draft first' : ''}
        >
          ✦ {coach.status === 'loading' ? 'Checking…' : 'Check with AI coach'}
        </button>
        {!aiEnabled ? (
          <span className="small muted">AI off: set AI_API_KEY to enable the coach.</span>
        ) : !complete || !comment.trim() ? (
          <span className="small muted">
            {!complete
              ? `Select a score for ${DIMENSIONS.filter((d) => !scores[d]).map((d) => DIMENSION_LABELS[d]).join(', ')}${comment.trim() ? '' : ' and write a comment'} to use the coach.`
              : 'Write a comment to use the coach.'}
          </span>
        ) : null}
        <div className="spacer" />
        <button className="btn btn-primary" onClick={submit} disabled={saving}>
          {saving ? 'Saving…' : existing ? 'Update review' : 'Submit review'}
        </button>
      </div>
    </div>
  );
}
