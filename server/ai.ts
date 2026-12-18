// Server-side AI logic. Runs in the Vercel Edge function (api/ai.ts) and in the
// Vite dev server (vite.config.ts), so the API key never reaches the browser.
import {
  DIMENSIONS,
  DIMENSION_LABELS,
  type AiRequest,
  type CoachIssueKind,
  type CoachRequest,
  type CoachResponse,
  type DigestRequest,
  type DigestResponse,
  type Dimension,
} from '../shared/types.js';

export interface AiEnv {
  AI_API_KEY?: string;
  AI_BASE_URL?: string;
  AI_MODEL?: string;
}

const DEFAULT_BASE_URL = 'https://api.groq.com/openai/v1';
const DEFAULT_MODEL = 'llama-3.3-70b-versatile';

// ── prompts ────────────────────────────────────────────────────────

const COACH_SYSTEM = `You are a review-writing coach for managers at Crystal Group.
A manager is about to submit a monthly performance review: three scores from 1 to 5
(Output Quality, Attendance, Teamwork) and one written comment. The employee will read
the comment. Your job is to make sure it is fair, specific, consistent with the scores,
and useful to the employee.

Check the draft for:
- score_mismatch: the text contradicts a score (praises attendance while Attendance is 2, or criticises output while Output Quality is 5).
- unexplained_change: a score moved by 2 or more since last month and the comment does not say why.
- missing_dimension: a low score (1-2) is not addressed at all.
- vague: no concrete, observable example ("good month", "keep it up").
- not_actionable: below-expectation scores with no clear next step the employee can take.
- tone: judgements about personality instead of behaviour, or wording that is harsh or dismissive.

The SIGNALS list was computed by the system from the scores and history. Treat it as fact.

Hard rules:
- Never invent facts, projects, incidents, names or numbers. Keep every fact the manager wrote.
- Where the rewrite needs a specific example the manager did not give, insert a short
  placeholder in square brackets, e.g. [example of a missed handoff]. The manager will fill it in.
- Keep the manager's voice and point of view (if they wrote "you", keep "you").
- suggested_comment: 3 to 6 sentences, plain professional English, covers every dimension that
  needs it, ends with at least one concrete next step when any score is 3 or below.
- If the draft is already good, return verdict "ready", no issues (or only minor ones), and a
  suggested_comment that is the draft with light edits at most.
- Each issue message: one sentence, specific, addressed to the manager.

Respond with JSON only, exactly this shape:
{"verdict":"ready"|"needs_work","summary":string,"issues":[{"kind":"score_mismatch"|"unexplained_change"|"missing_dimension"|"vague"|"not_actionable"|"tone","dimension":"output_quality"|"attendance"|"teamwork"|null,"message":string}],"suggested_comment":string}`;

const DIGEST_SYSTEM = `You help an employee at Crystal Group make sense of their monthly performance reviews.
You get every review they have received (month, three scores from 1 to 5, and the manager's comment)
plus a trend per dimension that the system computed. Write directly to the employee as "you".

Rules:
- Use only what the reviews say. Never invent projects, incidents or praise.
- Prefer themes that recur across months over one-off remarks.
- Every strength and focus area must cite evidence: the months (YYYY-MM, taken from the input)
  whose comments or scores support it.
- At most 3 strengths and at most 3 focus areas. If scores are uniformly high, focus areas can be
  about growth (e.g. mentoring) rather than problems; if there is only one review, say so and keep it short.
- next_step must be concrete and within the employee's control, ideally reusing the manager's own advice.
- headline: one honest, encouraging sentence about the overall picture, max 25 words.
- ask_your_manager: one specific question the employee could bring to their next 1:1.

Respond with JSON only, exactly this shape:
{"headline":string,"strengths":[{"point":string,"evidence":[string]}],"focus_areas":[{"area":string,"why":string,"next_step":string,"evidence":[string]}],"ask_your_manager":string}`;

// ── input validation ───────────────────────────────────────────────

class BadRequest extends Error {}

const isScore = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 5;
const str = (v: unknown, max: number, field: string): string => {
  if (typeof v !== 'string') throw new BadRequest(`${field} must be a string`);
  return v.slice(0, max);
};
const month = (v: unknown, field: string) => {
  const m = str(v, 7, field);
  if (!/^\d{4}-\d{2}$/.test(m)) throw new BadRequest(`${field} must be YYYY-MM`);
  return m;
};
const scores = (v: any, field: string) => {
  for (const d of DIMENSIONS) if (!isScore(v?.[d])) throw new BadRequest(`${field}.${d} must be 1-5`);
  return { output_quality: v.output_quality, attendance: v.attendance, teamwork: v.teamwork };
};
const history = (v: unknown, max: number) => {
  if (!Array.isArray(v)) throw new BadRequest('history must be an array');
  return v.slice(0, max).map((h: any, i) => ({
    month: month(h?.month, `history[${i}].month`),
    ...scores(h, `history[${i}]`),
    comment: str(h?.comment, 2000, `history[${i}].comment`),
  }));
};

function parseRequest(body: any): AiRequest {
  const employee = { name: str(body?.employee?.name, 80, 'employee.name'), role: str(body?.employee?.role, 80, 'employee.role') };
  if (body?.task === 'coach') {
    const comment = str(body.comment, 4000, 'comment');
    if (!comment.trim()) throw new BadRequest('comment is empty');
    return {
      task: 'coach',
      employee,
      month: month(body.month, 'month'),
      scores: scores(body.scores, 'scores'),
      comment,
      history: history(body.history ?? [], 6),
      signals: (Array.isArray(body.signals) ? body.signals : []).slice(0, 10).map((s: any) => ({
        kind: s?.kind,
        dimension: s?.dimension,
        message: str(s?.message, 300, 'signal.message'),
      })),
    };
  }
  if (body?.task === 'digest') {
    const reviews = history(body.reviews, 12);
    if (reviews.length === 0) throw new BadRequest('no reviews to summarise');
    return { task: 'digest', employee, reviews, trends: body.trends ?? {} };
  }
  throw new BadRequest('task must be "coach" or "digest"');
}

// ── output sanitising (never trust model JSON blindly) ─────────────

const ISSUE_KINDS: CoachIssueKind[] = ['score_mismatch', 'unexplained_change', 'missing_dimension', 'vague', 'not_actionable', 'tone'];
const asDim = (v: unknown): Dimension | undefined => (DIMENSIONS as readonly string[]).includes(v as string) ? (v as Dimension) : undefined;
const text = (v: unknown, max = 600) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function cleanCoach(raw: any, req: CoachRequest): CoachResponse {
  const issues = (Array.isArray(raw?.issues) ? raw.issues : [])
    .filter((i: any) => ISSUE_KINDS.includes(i?.kind) && text(i?.message))
    .slice(0, 6)
    .map((i: any) => ({ kind: i.kind, dimension: asDim(i.dimension), message: text(i.message, 300) }));
  const suggested = text(raw?.suggested_comment, 4000) || req.comment;
  const verdict = raw?.verdict === 'ready' && issues.length === 0 ? 'ready' : issues.length ? 'needs_work' : raw?.verdict === 'needs_work' ? 'needs_work' : 'ready';
  return { verdict, summary: text(raw?.summary, 300), issues, suggested_comment: suggested };
}

function cleanDigest(raw: any, req: DigestRequest): DigestResponse {
  const months = new Set(req.reviews.map((r) => r.month));
  // Drop any evidence month the model made up.
  const ev = (v: unknown) => (Array.isArray(v) ? v.filter((m) => months.has(m)).slice(0, 6) : []);
  return {
    headline: text(raw?.headline, 240),
    strengths: (Array.isArray(raw?.strengths) ? raw.strengths : [])
      .filter((s: any) => text(s?.point))
      .slice(0, 3)
      .map((s: any) => ({ point: text(s.point, 300), evidence: ev(s.evidence) })),
    focus_areas: (Array.isArray(raw?.focus_areas) ? raw.focus_areas : [])
      .filter((f: any) => text(f?.area))
      .slice(0, 3)
      .map((f: any) => ({ area: text(f.area, 120), why: text(f.why, 300), next_step: text(f.next_step, 300), evidence: ev(f.evidence) })),
    ask_your_manager: text(raw?.ask_your_manager, 300),
  };
}

// ── model call ─────────────────────────────────────────────────────

async function chatJson(env: AiEnv, system: string, user: string): Promise<unknown> {
  const base = (env.AI_BASE_URL || DEFAULT_BASE_URL).replace(/\/$/, '');
  const model = env.AI_MODEL || DEFAULT_MODEL;
  const reasoning = /gpt-oss|deepseek-r1|qwq/i.test(model);
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25_000);
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.AI_API_KEY}` },
      body: JSON.stringify({
        model,
        temperature: 0.3,
        // Reasoning models (e.g. gpt-oss) spend tokens thinking before they answer.
        max_tokens: reasoning ? 4000 : 1200,
        ...(reasoning ? { reasoning_effort: 'low' } : {}),
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: user },
        ],
      }),
    });
    if (!res.ok) {
      const detail = (await res.text()).slice(0, 300);
      throw new Error(`AI provider returned ${res.status}: ${detail}`);
    }
    const data: any = await res.json();
    const content: string = data?.choices?.[0]?.message?.content ?? '';
    const json = content.replace(/^\s*```(?:json)?/i, '').replace(/```\s*$/, '').trim();
    return JSON.parse(json);
  } finally {
    clearTimeout(timer);
  }
}

const label = (d: Dimension) => DIMENSION_LABELS[d];
const fmtScores = (s: Record<Dimension, number>) => DIMENSIONS.map((d) => `${label(d)} ${s[d]}/5`).join(', ');

export async function runAi(req: AiRequest, env: AiEnv): Promise<CoachResponse | DigestResponse> {
  if (req.task === 'coach') {
    const user = [
      `EMPLOYEE: ${req.employee.name} (${req.employee.role})`,
      `REVIEW MONTH: ${req.month}`,
      `SCORES: ${fmtScores(req.scores)}`,
      `SIGNALS:\n${req.signals.length ? req.signals.map((s) => `- ${s.message}`).join('\n') : '- none'}`,
      `PREVIOUS REVIEWS (most recent first):\n${req.history.length ? req.history.map((h) => `- ${h.month}: ${fmtScores(h)}. "${h.comment}"`).join('\n') : '- none (first review)'}`,
      `DRAFT COMMENT:\n"""\n${req.comment}\n"""`,
    ].join('\n\n');
    return cleanCoach(await chatJson(env, COACH_SYSTEM, user), req);
  }
  const user = [
    `EMPLOYEE: ${req.employee.name} (${req.employee.role})`,
    `TRENDS (computed): ${DIMENSIONS.map((d) => `${label(d)} ${req.trends[d] ?? 'unknown'}`).join(', ')}`,
    `REVIEWS (oldest first):\n${req.reviews.map((r) => `- ${r.month}: ${fmtScores(r)}. "${r.comment}"`).join('\n')}`,
  ].join('\n\n');
  return cleanDigest(await chatJson(env, DIGEST_SYSTEM, user), req);
}

// ── HTTP entry point (Web Request/Response) ────────────────────────

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export async function handleAiHttp(request: Request, env: AiEnv): Promise<Response> {
  const configured = Boolean(env.AI_API_KEY);
  if (request.method === 'GET') return json(200, { configured, model: configured ? env.AI_MODEL || DEFAULT_MODEL : null });
  if (request.method !== 'POST') return json(405, { error: 'Method not allowed' });
  if (!configured) return json(503, { error: 'AI is not configured on the server (AI_API_KEY missing).' });

  let parsed: AiRequest;
  try {
    const raw = await request.text();
    if (raw.length > 60_000) throw new BadRequest('request too large');
    parsed = parseRequest(JSON.parse(raw));
  } catch (e) {
    return json(400, { error: e instanceof BadRequest ? e.message : 'Invalid JSON body' });
  }

  try {
    return json(200, await runAi(parsed, env));
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error('[ai]', msg);
    return json(502, { error: msg.includes('abort') ? 'AI request timed out' : 'AI request failed', detail: msg.slice(0, 200) });
  }
}
