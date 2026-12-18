# Crystal People (Lite) — Technical document

## What it does
A manager scores each of 20 employees monthly (1–5 on Output Quality, Attendance, Teamwork) with a written comment. Employees see a timeline of their scores and feedback. AI helps the manager write a better review **before** it is submitted, and helps the employee turn months of feedback into a short plan.

## Architecture

```
Browser (React + Vite, static on Vercel)
  ├─ supabase-js ──────────────► Supabase Postgres: public.reviews (RLS on)
  └─ fetch /api/ai ────────────► Vercel Edge Function (api/ai.ts → server/ai.ts)
                                    └─► free OpenAI-compatible LLM (Groq by default)
```

- **No backend except one function.** Reads/writes go straight from the browser to Supabase. The only server code is `/api/ai`, which exists so the AI key never ships to the browser.
- **Works without any configuration.** Without Supabase keys the data layer (`src/lib/reviews.ts`) switches to localStorage seeded with the same demo history. Without an AI key the AI buttons are disabled and the rule-based checks still run. The header shows which mode is active.
- **Login** is hardcoded (as the brief allows): 1 manager + 20 employees in `src/data/users.json`, one shared password, session in localStorage.

## Data model — one row per employee per month

| column | type | notes |
|---|---|---|
| `id` | uuid | PK |
| `employee_id`, `employee_name` | text | name copied so rows read on their own |
| `manager_id`, `manager_name` | text | |
| `review_month` | date | always the 1st; `unique (employee_id, review_month)` |
| `output_quality`, `attendance`, `teamwork` | smallint | `check between 1 and 5` |
| `overall_score` | numeric | generated column: mean of the three |
| `comment` | text | 1–4000 chars |
| `ai_assisted` | boolean | true if the manager applied the coach's rewrite |
| `created_at`, `updated_at` | timestamptz | trigger keeps `updated_at` current |

Saving uses `upsert … on conflict (employee_id, review_month)`, so a second save for the same month edits the review instead of duplicating it.

## The AI features

**1. Review coach (manager).** After scoring and drafting, the manager clicks *Check with AI coach*.
- The browser first computes **signals** deterministically (`src/lib/analysis.ts`): score changes of ≥2 since last month, low (≤2) or top (5) scores the comment never mentions (keyword match per dimension), comments under 15 words, and near-copies of last month's comment. These show live as the manager types, with or without AI.
- The model receives scores, the signals (as facts), the last 6 reviews and the draft. It returns JSON: verdict, issues of fixed kinds (`score_mismatch`, `unexplained_change`, `missing_dimension`, `vague`, `not_actionable`, `tone`) and a suggested rewrite.
- **It may not invent facts.** Where a concrete example is needed, the rewrite contains a `[placeholder]`. Submitting is blocked until every placeholder is replaced, so made-up detail cannot reach an employee.
- The manager decides: *Use this rewrite* or *Keep mine*. Editing after a check marks it stale.

**2. Growth summary (employee).** Generated from all of the employee's reviews: a headline, up to 3 strengths and 3 focus areas, each with a concrete next step, and one question to take to the next 1:1.
- Trends (improving/steady/declining, least-squares slope over the last 4 months) are computed in code and passed in. The model writes the language, not the arithmetic.
- Every point cites **evidence months**. The server drops any month that is not in the input; in the UI each month is a link that scrolls to that review in the timeline.
- Cached per employee in localStorage and regenerated only when a review is added or edited.

**Guardrails in `server/ai.ts`:** strict input validation and size caps, `response_format: json_object`, low temperature, 25 s timeout, and output sanitising (unknown issue kinds dropped, arrays capped, invalid evidence removed). Provider, base URL and model are env vars, so any OpenAI-compatible free tier works.

## Security & limits (prototype trade-offs)
- No real auth, so RLS policies allow the anon role to select/insert/update (never delete). **Production:** Supabase Auth with `employee_id = auth.uid()` for employees and a manager→team mapping for managers.
- `/api/ai` has no rate limiting; production would add per-user limits (e.g. Upstash) and log token usage.
- Comments go to a third-party LLM. For real HR data, use a provider with a no-retention agreement or a self-hosted model.

## Testing done
Type-check and production build pass. Verified in the browser: login (wrong and right password), scoring, live signals, coach round-trip, applying a rewrite, the placeholder block on submit, upsert, the employee timeline, chart hover and table view, digest evidence links, and demo mode with AI off. The AI path was tested end to end against a local mock of an OpenAI-compatible API (including fenced JSON, an unknown issue kind and an invented evidence month, all handled). The Supabase path follows the standard supabase-js API but still needs a run against a live project.
