// Deterministic analysis: everything that can be computed is computed here, not by the AI.
// The AI receives these results as facts and only does the language work.
import { DIMENSIONS, DIMENSION_LABELS, type Dimension, type HistoryItem, type Review, type Scores, type Signal } from '../../shared/types';
import { monthLabel } from './format';

const KEYWORDS: Record<Dimension, RegExp> = {
  output_quality:
    /\b(output|quality|deliver\w*|ship\w*|work|code|bugs?|defects?|rework|tasks?|projects?|accura\w*|detail|tests?|testing|design\w*|analys\w*|tickets?|feature\w*|release\w*|fix\w*)\b/i,
  attendance:
    /\b(attend\w*|absen\w*|late|leaves?|present|punctual\w*|on time|stand-?ups?|log-?ins?|sick|hours|show(ed)? up|ooo|out of office|time ?off|availab\w*)\b/i,
  teamwork:
    /\b(team\w*|collaborat\w*|help\w*|mentor\w*|pair\w*|communicat\w*|shar\w*|support\w*|hand-?offs?|peers?|together|colleagues?|isolation|responsive\w*|unblock\w*)\b/i,
};

export const mentions = (comment: string, d: Dimension) => KEYWORDS[d].test(comment);

const words = (s: string) => s.toLowerCase().match(/[a-z']+/g) ?? [];
function similarity(a: string, b: string) {
  const A = new Set(words(a));
  const B = new Set(words(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((w) => B.has(w) && inter++);
  return inter / (A.size + B.size - inter);
}

/** Facts about a draft review, compared with the employee's previous review. */
export function computeSignals(scores: Scores, comment: string, previous?: Review): Signal[] {
  const out: Signal[] = [];
  const text = comment.trim();
  for (const d of DIMENSIONS) {
    const label = DIMENSION_LABELS[d];
    if (previous) {
      const delta = scores[d] - previous[d];
      if (Math.abs(delta) >= 2) {
        out.push({
          kind: 'big_change',
          dimension: d,
          message: `${label} ${delta > 0 ? 'rose' : 'dropped'} from ${previous[d]} to ${scores[d]} since ${monthLabel(previous.review_month)}${
            mentions(text, d) ? '.' : ', and the comment does not mention it.'
          }`,
        });
        continue;
      }
    }
    if (scores[d] <= 2 && text && !mentions(text, d)) {
      out.push({ kind: 'low_score_unmentioned', dimension: d, message: `${label} is ${scores[d]}/5 but the comment does not address it.` });
    } else if (scores[d] === 5 && text && !mentions(text, d)) {
      out.push({ kind: 'high_score_unmentioned', dimension: d, message: `${label} is 5/5 but the comment does not recognise it.` });
    }
  }
  const n = words(text).length;
  if (text && n < 15) out.push({ kind: 'too_short', message: `The comment is only ${n} words; employees get more from a specific example and a next step.` });
  if (previous && text && similarity(text, previous.comment) > 0.7) {
    out.push({ kind: 'repeated_comment', message: `The comment is almost identical to ${monthLabel(previous.review_month)}'s review.` });
  }
  return out;
}

export type Trend = 'improving' | 'steady' | 'declining';

/** Least-squares slope over the last 4 reviews (oldest → newest). */
export function computeTrends(reviewsOldestFirst: Review[]): Record<Dimension, Trend> {
  const recent = reviewsOldestFirst.slice(-4);
  const result = {} as Record<Dimension, Trend>;
  for (const d of DIMENSIONS) {
    if (recent.length < 2) { result[d] = 'steady'; continue; }
    const ys = recent.map((r) => r[d]);
    const n = ys.length;
    const mx = (n - 1) / 2;
    const my = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0, den = 0;
    ys.forEach((y, x) => { num += (x - mx) * (y - my); den += (x - mx) ** 2; });
    const slope = num / den;
    result[d] = slope >= 0.3 ? 'improving' : slope <= -0.3 ? 'declining' : 'steady';
  }
  return result;
}

export const overall = (s: Scores) => (s.output_quality + s.attendance + s.teamwork) / 3;

export const toHistory = (r: Review): HistoryItem => ({
  month: r.review_month.slice(0, 7),
  output_quality: r.output_quality,
  attendance: r.attendance,
  teamwork: r.teamwork,
  comment: r.comment,
});
