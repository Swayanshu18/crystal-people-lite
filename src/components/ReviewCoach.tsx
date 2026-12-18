import { DIMENSION_LABELS, type CoachIssueKind, type CoachResponse } from '../../shared/types';

const KIND_LABEL: Record<CoachIssueKind, string> = {
  score_mismatch: 'Contradicts score',
  unexplained_change: 'Unexplained change',
  missing_dimension: 'Missing',
  vague: 'Vague',
  not_actionable: 'No next step',
  tone: 'Tone',
};

/** Highlights [placeholders] the manager still has to fill in. */
export function withPlaceholders(text: string) {
  return text.split(/(\[[^\]]+\])/g).map((part, i) => (/^\[[^\]]+\]$/.test(part) ? <mark key={i}>{part}</mark> : part));
}

interface Props {
  state: { status: 'idle' } | { status: 'loading' } | { status: 'error'; message: string } | { status: 'done'; result: CoachResponse; stale: boolean };
  draft: string;
  onApply: (text: string) => void;
  onRetry: () => void;
  onDismiss: () => void;
}

export default function ReviewCoach({ state, draft, onApply, onRetry, onDismiss }: Props) {
  if (state.status === 'idle') return null;

  return (
    <section className="ai-panel" aria-live="polite">
      <div className="card-head">
        <span className="ai-badge">✦ AI review coach</span>
        {state.status === 'done' && (
          <span className={`pill ${state.result.verdict === 'ready' ? 'pill-good' : 'pill-warn'}`}>
            {state.result.verdict === 'ready' ? 'Looks ready' : `${state.result.issues.length} thing${state.result.issues.length === 1 ? '' : 's'} to fix`}
          </span>
        )}
        <div className="spacer" />
        <button className="btn btn-ghost btn-sm" onClick={onDismiss} aria-label="Close coach">✕</button>
      </div>

      <div className="card-pad stack">
        {state.status === 'loading' && (
          <div className="stack" style={{ gap: 8 }}>
            <p className="small muted">Comparing your draft with the scores and this person's last six reviews…</p>
            <div className="skeleton" style={{ width: '90%' }} />
            <div className="skeleton" style={{ width: '75%' }} />
            <div className="skeleton" style={{ width: '82%' }} />
          </div>
        )}

        {state.status === 'error' && (
          <>
            <div className="error">{state.message}</div>
            <div><button className="btn btn-sm" onClick={onRetry}>Try again</button></div>
          </>
        )}

        {state.status === 'done' && (
          <>
            {state.stale && (
              <div className="notice row">
                The draft changed after this check.
                <div className="spacer" />
                <button className="link" onClick={onRetry}>Re-check</button>
              </div>
            )}
            {state.result.summary && <p>{state.result.summary}</p>}

            {state.result.issues.length > 0 && (
              <div>
                {state.result.issues.map((iss, i) => (
                  <div className="issue" key={i}>
                    <span className="issue-kind">{KIND_LABEL[iss.kind]}{iss.dimension ? ` · ${DIMENSION_LABELS[iss.dimension]}` : ''}</span>
                    <span>{iss.message}</span>
                  </div>
                ))}
              </div>
            )}

            {state.result.suggested_comment.trim() !== draft.trim() && (
              <div className="stack" style={{ gap: 8 }}>
                <h3>Suggested rewrite</h3>
                <div className="suggestion">{withPlaceholders(state.result.suggested_comment)}</div>
                {/\[[^\]]+\]/.test(state.result.suggested_comment) && (
                  <p className="diff-note">Highlighted <mark>[brackets]</mark> are details only you know. The coach never makes up examples; fill them in before submitting.</p>
                )}
                <div className="row">
                  <button className="btn btn-ai btn-sm" onClick={() => onApply(state.result.suggested_comment)}>Use this rewrite</button>
                  <button className="btn btn-sm" onClick={onDismiss}>Keep mine</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
