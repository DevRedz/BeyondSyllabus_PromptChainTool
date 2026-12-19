# QA review: Prompt Chain Tool, next iteration

**Reviewed:** Prompt Chain Tool at `0baffd4` and the consumer app
`DevRedz/BeyondSyllabus` at `da0b3fc`.
**Method:** code review of both repos, plus typecheck and lint (both pass). I
didn't run the live deployment because I have no access to the Supabase project
from here. Each finding below points at the code that shows it.

---

## Headline

**The requirement isn't met yet, and it fails on both sides.**

1. **The chain tool reads nothing from the consumer app.** It only uses its own
   tables (`prompt_chains`, `prompt_chain_steps`, `ai_generated_media`,
   `llm_responses`). It never queries the consumer app's `ai_generations` or
   anything else.
2. **The consumer app doesn't save a per-call history.** Even if the tool looked,
   there's nothing to show:
   - It makes **4 OpenAI calls**: `src/app/api/ai/extract/route.ts:171`
     (job-title check), `:362` (syllabus analysis),
     `src/app/api/ai/assignment/prepare/route.ts:129`, and
     `src/app/api/profile/course-import/parse/route.ts:152`. None of them log the
     prompt, response, model, tokens or latency.
   - `ai_generations` rows are written only when a student **saves** items
     (`src/app/api/ai/curate/route.ts:285`). Its `prompt` column holds a label
     like "User-curated syllabus analysis for …", not the real prompt (`:291`).
   - `model_name` in those rows **comes from the browser**
     (`curate/route.ts:73-75` reads `payload.model`). A student can send any
     value, or none.

Also, the chain tool's starter chain is **"Image to captions"** (a humor-project
leftover in the migration), and it can't take PDFs or structured output.
Staff can't use it to test the prompts Beyond Syllabus actually runs.

---

## MUST-DO for the next iteration (in order)

> **Status (Dec 19):** #1, #2 and #3 are built and tested end to end against a
> local Postgres with both apps' migrations. #3 also brings part of #4
> (structured output format and max output tokens per step). Still to do: PDF
> input for chain runs, a shared model registry (#5), and new starter chains (#6).

### 1. Log every LLM call in the consumer app (shared Supabase)
Add an `llm_calls` table, written **server-side** at all 4 call sites. Wrap
them in one helper so new calls get logged automatically.

| Column | Why |
|---|---|
| `id`, `created_at` | |
| `user_id` → auth.users | Whose request it was |
| `feature` (`role_check`, `syllabus_analysis`, `assignment_prepare`, `course_import`) | Filter by which screen made the call |
| `course_id`, `offering_id` (nullable) | Find calls for one course |
| `provider`, `model` (the value **actually sent** to OpenAI), plus `response_model` from OpenAI's reply | Real model history, not a value from the browser |
| `system_prompt`, `user_prompt` (with the input text, but **not** the PDF bytes; use `syllabus_id` or a storage path instead) | Prompt history |
| `request_params` jsonb (temperature, max_output_tokens, schema name) | Lets you replay the call exactly |
| `response_text`, `status`, `error`, `http_status` | Debug failures |
| `input_tokens`, `output_tokens`, `duration_ms` | Cost and speed |
| `prompt_version` (text) | Which wording ran (see #5) |

Turn on RLS with **no** policies for `anon` or `authenticated`. Only the
service key can read it, the same pattern as the chain tool's tables. Also fix
`curate/route.ts:73` so it stores the server's model, not `payload.model`.

### 2. Add a "Consumer calls" page to the chain tool (superadmin-only)
- A list of `llm_calls` with filters for date, feature, model, status and
  student email, newest first, paginated.
- A detail view showing system prompt, user prompt, response, model, tokens,
  time and error.
- Summary tiles: calls per model, failure rate, average latency and tokens per
  feature, for the last 7 and 30 days.
- Keep `requireSuperadmin()` on the page and on every query. This is student
  data.

### 3. "Open in chain tool": replay a real call
From any consumer call, one click creates a 1-step chain with that call's model,
system prompt, user prompt and parameters. Re-run it on a different model or
with edited wording, and show the **original and the replay side by side**.
This is what turns the tool from a toy into a testing bench for production
prompts.

### 4. Support what the consumer app actually sends
- **PDF input:** the consumer sends syllabi as PDFs (`extract/route.ts:268`).
  The chain tool only takes JPEG, PNG, WebP and GIF
  (`app/api/chains/[id]/generate/route.ts:17-25`).
- **Structured output:** an optional JSON schema per step (`text.format`). The
  consumer's calls all use `json_schema`. Validate the result and show
  "schema valid ✓ / ✗".
- **`max_output_tokens`** per step.

### 5. One model registry, and a fix for the gpt-4o-mini shutdown
- The consumer app hard-codes `OPENAI_MODEL ?? "gpt-4o-mini"` in each route.
  **gpt-4o-mini shuts down on 2027-01-14**, about 4 weeks away (see the chain
  tool's README). After that, every consumer AI feature breaks.
- Make `llm_models` the single list both apps use. Add `is_default_for_feature`
  (or a `feature_models` table) so the consumer app reads its model from the
  database. Add `retires_on` to each model, and show a warning badge in the chain
  tool when a model in use is within 30 days of retiring.
- Use #3 to test the replacement model on real past calls before you switch.

### 6. Replace the starter data with Beyond Syllabus chains
Drop "Image to captions." Seed chains that copy the consumer app's flow, for
example: syllabus text → skills (JSON) → resume bullets (JSON) → honesty check
("is every bullet backed by evidence in the syllabus?").

---

## SHOULD-DO (makes it noticeably better)

7. **Chain versions.** Editing a step silently changes what the chain is, and a
   run doesn't record which version produced it. Save a snapshot (or version
   number) on each `ai_generated_media` row.
8. **Compare runs.** Pick two runs and see the diff per step. The history shows
   only the latest 20, with no filter (`app/chains/[id]/page.tsx:31`).
9. **Tokens and cost per run and per step.** The tool's `llm_responses` table has
   no token columns. `lib/openai.ts` ignores `usage`.
10. **Re-run from step N** without paying for steps 1 to N-1 again (reuse the
    saved outputs).
11. **Stuck "running" runs.** If the function dies mid-run, the row stays
    `running` forever (`generate/route.ts`). Mark rows older than about 5 minutes
    as failed when the page loads.
12. **Progress while it runs.** The page refreshes only at the end
    (`components/generate-form.tsx:36`), so a 3-step run looks frozen. Stream or
    poll the step status.
13. **Safer delete.** Deleting a chain cascades and destroys all its test history
    (`actions.ts:51`). Use archive or soft-delete instead.

## NICE-TO-HAVE

14. A superadmin management screen, so granting access (e.g., to your PM) doesn't
    need SQL. If it lives in `BeyondSyllabus-Admin`, link to it from the tool.
15. Export a run (or the consumer-call list) as CSV or JSON.
16. Duplicate a chain or step.

---

## Small issues found

- `updateStep`, `deleteStep` and `moveStep` don't check that the step belongs to
  the `chain_id` in the form (`actions.ts:103-155`). Only superadmins can reach
  them, so the risk is low, but a scope check costs one `.eq()`.
- The error page tells staff to "check the server logs" with no hint of which
  setting is missing (`app/error.tsx`).
- No automated tests. At minimum, add unit tests for `lib/prompt.ts`
  (placeholder filling) and the reorder logic.

## Privacy note for #1–#2
`llm_calls` will hold student syllabus text and resume content:
- Keep it service-key-only, and show it only to superadmins.
- Set a retention period (e.g., 90 days).
- Remove a student's rows when they delete their profile
  (`on delete cascade` from `auth.users`).

---

## Suggested demo story for the next video
"As Jordan (a staff prompt tester), I open **Consumer calls**. I see that
yesterday's syllabus analyses all ran on gpt-4o-mini, which shuts down in four
weeks, and 6% of them failed. I open a failed call, click **Open in chain tool**,
re-run it on the new model, and compare the two side by side. The new model
passes the schema check. I set it as the default for syllabus analysis."
That is a real before-and-after for the rubric. The "before" is today's
`0baffd4`, where none of this exists.
