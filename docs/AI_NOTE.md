# Why I used AI this way, and what I'd improve

## Why
The weakest part of any review tool is the written comment. A score of 2 next to "Good month, keep it up" tells the employee nothing, and the manager writing it is doing twenty reviews at once and has forgotten what they wrote last month. That gap is a language-and-memory problem. LLMs are good at that kind of problem, and a scoring form alone can't fix it.

So the AI sits **at the moment of writing**, not after the fact:

- **Review coach (manager):** it reads the scores, the last six reviews and the draft, and flags what an employee would be confused by: a score that dropped with no explanation, text that contradicts the number, no concrete example, no next step. Then it offers a rewrite. Better input makes everything downstream better, including the employee's view.
- **Growth summary (employee):** six months of comments are hard to read as a pattern. The summary pulls out recurring themes and a next step, and links each claim to the months it came from.

Three design choices keep it from being decoration or a liability:

1. **Code computes, AI writes.** Score deltas, trends and "this low score is never mentioned" are worked out in code and handed to the model as facts. These checks also run with AI turned off, so the tool is useful on day one and the model is never trusted with arithmetic.
2. **No invented facts.** The coach must use `[placeholders]` for examples only the manager knows, and the app will not submit until they are filled in. Summary claims must cite real months, and the server drops any it can't verify.
3. **Human in control.** Nothing is auto-submitted or auto-sent. The manager accepts or ignores the suggestion, and `ai_assisted` is recorded on the row so the team can see how much the coach is actually used.

## With more time
- **Measure it.** Compare comment length, specificity and employee "was this useful?" ratings for AI-assisted vs. unassisted reviews, and keep a small set of draft/rewrite examples to regression-test prompts when the model changes.
- **Team view for managers:** a monthly brief across all 20 (who is drifting, which themes recur across the team), plus nudges for reviews that are overdue.
- **Calibration:** flag when one manager's scores run consistently higher or lower than peers' for similar comments.
- **Employee replies:** let employees respond or acknowledge feedback, and feed that into next month's coach context.
- **Production hardening:** Supabase Auth with real RLS, rate limiting on `/api/ai`, streaming responses, and a provider with a zero-retention agreement for HR data.
