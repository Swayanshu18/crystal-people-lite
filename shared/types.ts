// Types shared by the browser app and the serverless AI function.

export const DIMENSIONS = ['output_quality', 'attendance', 'teamwork'] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export const DIMENSION_LABELS: Record<Dimension, string> = {
  output_quality: 'Output Quality',
  attendance: 'Attendance',
  teamwork: 'Teamwork',
};

export type Scores = Record<Dimension, number>;

/** One row of the `reviews` table: one employee, one month. */
export interface Review extends Scores {
  id: string;
  employee_id: string;
  employee_name: string;
  manager_id: string;
  manager_name: string;
  /** First day of the month, `YYYY-MM-01`. */
  review_month: string;
  comment: string;
  ai_assisted: boolean;
  created_at: string;
  updated_at: string;
}

export type ReviewInput = Omit<Review, 'id' | 'created_at' | 'updated_at'>;

/** A computed, deterministic observation the AI is given as fact. */
export interface Signal {
  kind: 'big_change' | 'low_score_unmentioned' | 'high_score_unmentioned' | 'too_short' | 'repeated_comment';
  dimension?: Dimension;
  message: string;
}

// ── /api/ai: review coach (manager) ────────────────────────────────

export interface HistoryItem extends Scores {
  month: string; // YYYY-MM
  comment: string;
}

export interface CoachRequest {
  task: 'coach';
  employee: { name: string; role: string };
  month: string; // YYYY-MM
  scores: Scores;
  comment: string;
  history: HistoryItem[]; // most recent first
  signals: Signal[];
}

export type CoachIssueKind =
  | 'score_mismatch'
  | 'unexplained_change'
  | 'vague'
  | 'not_actionable'
  | 'missing_dimension'
  | 'tone';

export interface CoachResponse {
  verdict: 'ready' | 'needs_work';
  summary: string;
  issues: { kind: CoachIssueKind; dimension?: Dimension; message: string }[];
  suggested_comment: string;
}

// ── /api/ai: growth digest (employee) ──────────────────────────────

export interface DigestRequest {
  task: 'digest';
  employee: { name: string; role: string };
  reviews: HistoryItem[]; // oldest first
  trends: Record<Dimension, 'improving' | 'steady' | 'declining'>;
}

export interface DigestResponse {
  headline: string;
  strengths: { point: string; evidence: string[] }[];
  focus_areas: { area: string; why: string; next_step: string; evidence: string[] }[];
  ask_your_manager: string;
}

export type AiRequest = CoachRequest | DigestRequest;
