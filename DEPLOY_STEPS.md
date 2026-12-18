# Deploy steps — Crystal People (Lite)

The code is finished and tested locally. These steps put it online and produce the submission links.
Do them **in order**. Each step ends with a **Check**. Don't move on until the check passes.

Project folder: `D:\crystal`  ·  Node 20+ and git are already installed.

You will create 3 things and collect 3 values:

| Value | Where it comes from | Used as |
|---|---|---|
| Supabase Project URL | Step 2 | `VITE_SUPABASE_URL` |
| Supabase anon / publishable key | Step 2 | `VITE_SUPABASE_ANON_KEY` |
| Groq API key | Step 3 | `AI_API_KEY` |

> Never commit these values. `.env`, `.env.local` and `.vercel` are already in `.gitignore`.

---

## Step 1 — Push the code to GitHub

```powershell
cd D:\crystal
git init
git add .
git status
```

**Check:** `git status` lists files to commit and does **not** list `node_modules`, `dist`, `.env` or `.env.local`.

```powershell
git commit -m "Crystal People (Lite): React + Supabase + AI review coach"
gh repo create crystal-people-lite --public --source=. --remote=origin --push
```

(No `gh`? Create an empty public repo named `crystal-people-lite` on github.com, then run
`git remote add origin https://github.com/<user>/crystal-people-lite.git`, `git branch -M main` and `git push -u origin main`.)

**Check:** the repo page on GitHub shows `README.md`, `src/`, `api/`, `supabase/` and `docs/`.
→ Save the URL. This is the **GitHub link** for the submission.

---

## Step 2 — Create the Supabase database

1. Go to https://supabase.com, sign in, and click **New project**.
   - Name: `crystal-people`. Set a database password and save it somewhere. Pick the region closest to you. Free plan.
   - Wait about 2 minutes until the project shows as ready.
2. Open **SQL Editor** → **New query**. Paste **all** of `supabase/schema.sql` and click **Run**.
   **Check:** "Success. No rows returned".
3. Open a new query. Paste **all** of `supabase/seed.sql` and click **Run**.
4. Open a new query and run:
   ```sql
   select count(*) from public.reviews;
   ```
   **Check:** the result is **115**.
5. Go to **Project Settings → API** (or **Data API / API Keys** in newer dashboards) and copy:
   - **Project URL**, like `https://abcdefgh.supabase.co`
   - **anon public** key (newer dashboards call it **publishable** key, starting `sb_publishable_…`). Either works.
   - Do **not** use the `service_role` / secret key. It must never go in the browser.

---

## Step 3 — Get a free AI key (Groq)

1. Go to https://console.groq.com, sign in, then **API Keys → Create API Key**. Copy it (it starts with `gsk_`).
2. Confirm the key works and the default model exists:
   ```powershell
   curl.exe -s https://api.groq.com/openai/v1/models -H "Authorization: Bearer gsk_YOUR_KEY" | Select-String "llama-3.3-70b-versatile"
   ```
   **Check:** the command prints a line containing `llama-3.3-70b-versatile`.
   If nothing prints, the model has been retired. Open the full list (run the command without `| Select-String ...`), pick a current large Llama or similar chat model, and use its id as `AI_MODEL` in steps 4 and 5.

---

## Step 4 — Test locally with the real services

Create `D:\crystal\.env.local` (this file is git-ignored) with:

```
VITE_SUPABASE_URL=https://abcdefgh.supabase.co
VITE_SUPABASE_ANON_KEY=your_anon_or_publishable_key
AI_API_KEY=gsk_your_groq_key
AI_BASE_URL=https://api.groq.com/openai/v1
AI_MODEL=llama-3.3-70b-versatile
```

```powershell
cd D:\crystal
npm install
npm run dev
```

Open http://localhost:5173 and check each item:

- [ ] The top bar shows the green **Supabase** pill and the purple **AI on** pill. (Gray "Demo data" or "AI off" means a value in `.env.local` is wrong. Fix it and restart `npm run dev`.)
- [ ] Sign in as **Ananya Sharma** (password `crystal123`). The team list shows 20 people with scores.
- [ ] Pick anyone, score 4 / 2 / 4, type `Good month.` and click **Check with AI coach**. Issues and a suggested rewrite appear within about 10 seconds.
- [ ] Click **Use this rewrite**, replace any `[bracketed]` text with real words, then click **Submit review**. A "Review saved" toast appears.
- [ ] In Supabase, open **Table Editor → reviews**. The new row is there with `review_month` set to the current month and `ai_assisted = true`.
- [ ] Sign out and sign in as that employee. The new review is at the top of the timeline, and the **Your growth summary** panel fills in with month tags you can click.

Stop the server with `Ctrl+C`.

---

## Step 5 — Deploy to Vercel

**Option A: dashboard (easiest)**

1. Go to https://vercel.com, sign in with GitHub, then **Add New → Project** and import `crystal-people-lite`.
2. Framework preset: **Vite**. Leave build command, output directory and root directory at their defaults.
3. Expand **Environment Variables** and add all five (same values as `.env.local`):
   `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `AI_API_KEY`, `AI_BASE_URL`, `AI_MODEL`
4. Click **Deploy**.

**Option B: CLI**

```powershell
cd D:\crystal
vercel login
vercel link          # create a new project, accept the defaults
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
vercel env add AI_API_KEY production
vercel env add AI_BASE_URL production
vercel env add AI_MODEL production
vercel --prod
```

> **Important:** `VITE_*` values are baked in when the site is built. If you add or change them after a deploy, you must **redeploy** (Deployments → ⋯ → Redeploy), or the site stays in demo mode.

**Check:** run this against the deployed URL:

```powershell
curl.exe -s https://YOUR-APP.vercel.app/api/ai
```

The answer must be `{"configured":true,"model":"llama-3.3-70b-versatile"}`.
→ Save the URL. This is the **Hosted tool link**.

---

## Step 6 — Final check on the live site

Repeat the Step 4 checklist on `https://YOUR-APP.vercel.app`, in a private or incognito window.

**Optional — clean up test data before submitting.** This permanently deletes the reviews you created while testing (the current month only). The 115 seed rows from Jun–Nov 2026 are kept, and December starts "due" for everyone again. Run in the Supabase SQL editor:

```sql
delete from public.reviews where review_month >= date_trunc('month', now())::date;
```

---

## Step 7 — Submit

| Item | What to send |
|---|---|
| Hosted tool link | the URL from Step 5 |
| GitHub link | the repo URL from Step 1 |
| One-page technical document | `docs/TECHNICAL.md` (open it on GitHub and print to PDF if they want a file) |
| Short note (why AI, what next) | `docs/AI_NOTE.md` |
| Login for reviewers | Manager **Ananya Sharma**; employees e.g. **Arjun Das**, **Vikram Singh**; password `crystal123` for all |

---

## If something goes wrong

| Symptom | Cause → fix |
|---|---|
| "Demo data" pill on the live site | `VITE_SUPABASE_*` missing or added after the build → add both in Vercel, then **Redeploy**. |
| "AI off" pill | `AI_API_KEY` missing in Vercel → add it and redeploy. Check: `/api/ai` returns `configured:true`. |
| Coach shows "AI request failed" | Wrong key, or the model was retired → check the Vercel function logs and re-check Step 3. `AI_MODEL` must be an id from Groq's model list. |
| "Could not load reviews: … permission denied" or RLS error | `schema.sql` didn't run completely → run the whole file again (it's safe to re-run). |
| "Could not save: … violates check constraint" | A score outside 1–5 or an empty comment. The UI prevents this, so the table probably doesn't match `schema.sql` → re-run it. |
| Team list is empty | `seed.sql` wasn't run → run it (it's safe to re-run, and it skips rows that already exist). |
| 404 on `/api/ai` after deploying | The `api/` folder wasn't pushed, or the project's Root Directory isn't the repo root → fix it and redeploy. |
