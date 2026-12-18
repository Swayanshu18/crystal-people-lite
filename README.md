# Crystal People (Lite)

Monthly performance check-ins for a team of 20. Managers score each person 1–5 on **Output Quality**, **Attendance** and **Teamwork** and write a comment; employees see their history as a timeline. AI is used in two places: a **review coach** for managers and a **growth summary** for employees.

- **Live:** https://crystal-people-lite-ebon.vercel.app
- **Stack:** React 19 + Vite + TypeScript · Supabase (Postgres) · any free OpenAI-compatible AI API (Groq by default) · Vercel (static site + one Edge Function)
- **Docs:** [one-page technical document](docs/TECHNICAL.md) · [why AI is used this way](docs/AI_NOTE.md)

## Try it

Every account uses the password **`crystal123`**.

| Role | Login |
|---|---|
| Manager | Ananya Sharma |
| Employee | any of the 20, e.g. Arjun Das (attendance trending down) or Vikram Singh (great output, recurring teamwork issue) |

The app ships with six months of generated demo history (Jun–Nov 2026), so December is "due" for everyone.

## Run locally

```bash
npm install
cp .env.example .env.local   # fill in what you have, or leave it all blank
npm run dev                  # http://localhost:5173
```

It degrades on purpose:

| Env set | Behaviour |
|---|---|
| nothing | **Demo mode.** Reviews are kept in the browser's localStorage. Rule-based checks still run; AI buttons are disabled. |
| `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` | Reviews are read and written in Supabase. |
| `AI_API_KEY` (+ optional `AI_BASE_URL`, `AI_MODEL`) | AI coach and growth summary turn on. The key stays on the server. |

`npm run dev` serves `/api/ai` through a small Vite middleware that runs the same code as the deployed Edge Function, so no Vercel CLI is needed locally.

## Set up Supabase

1. Create a free project at supabase.com.
2. In **SQL Editor**, run [`supabase/schema.sql`](supabase/schema.sql), then (optional) [`supabase/seed.sql`](supabase/seed.sql) for the demo history.
3. Copy **Project URL** and the **anon public** key into `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.

## Get a free AI key

Default is Groq (free tier, OpenAI-compatible): create a key at console.groq.com and set `AI_API_KEY`. To use another free provider, change two variables:

| Provider | `AI_BASE_URL` | `AI_MODEL` example |
|---|---|---|
| Groq (default) | `https://api.groq.com/openai/v1` | `llama-3.3-70b-versatile` |
| Google Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | a current Flash model |
| OpenRouter | `https://openrouter.ai/api/v1` | any `:free` model |

## Deploy (Vercel)

1. Push this folder to GitHub and import it in Vercel (framework preset: **Vite**; no other settings).
2. Add the environment variables above in **Project → Settings → Environment Variables**.
3. Deploy. `api/ai.ts` becomes the `/api/ai` Edge Function automatically.

## Project layout

```
api/ai.ts              Vercel Edge Function → server/ai.ts
server/ai.ts           prompts, input validation, model call, output sanitising
shared/types.ts        types shared by browser and server
src/lib/analysis.ts    deterministic signals + trends (the facts given to the AI)
src/lib/reviews.ts     data access: Supabase, or localStorage in demo mode
src/pages/             ManagerDashboard, EmployeeDashboard
src/components/        ReviewForm, ReviewCoach, GrowthDigest, TrendChart, …
supabase/              schema.sql, seed.sql
scripts/gen-seed.mjs   regenerates the demo history (npm run seed)
```
