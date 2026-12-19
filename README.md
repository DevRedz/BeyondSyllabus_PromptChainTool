# Beyond Syllabus Prompt Chain Tool

Build, reorder and run multi-step prompt chains. Only users with
`profiles.is_superadmin = true` can use it.

## Set up

1. **Database.** Use the **same Supabase project** as the Beyond Syllabus
   consumer app. In the SQL Editor, run in this order:
   1. `supabase/migrations/20261217000000_prompt_chain_tool.sql` (this repo)
   2. `supabase/migrations/20261219120000_create_llm_calls.sql` (the consumer app repo)
   3. `supabase/migrations/20261219130000_consumer_calls_replay.sql` (this repo)
2. **Superadmin.** Sign in to any Beyond Syllabus app once with Google, then run:

   ```sql
   insert into public.profiles (id, email, is_superadmin)
   select id, email, true from auth.users where email = 'you@example.com'
   on conflict (id) do update set is_superadmin = true;
   ```
3. **Vercel.** Import this repository and add the variables in `.env.example`.
4. **Sign-in.** In Supabase → Authentication → URL Configuration, add
   `https://<your-project>.vercel.app/**` and the wildcard for commit URLs,
   `https://<your-project>-*.vercel.app/**`, to the redirect URLs.
5. **Deployment Protection.** Vercel → Settings → Deployment Protection → turn
   off Vercel Authentication.

## Run locally

```bash
cp .env.example .env.local   # fill in the values
npm install
npm run dev
```

## How a run works

Steps run in order. `{{previous_output}}` is replaced with the prior step's
result and `{{input}}` with the optional extra context; if a template leaves one
out, it is appended. The image goes to every step with "Send the uploaded image"
checked. Each step's prompt, response and timing are saved in `llm_responses`,
and the final output in `ai_generated_media`. Images are stored in the private
`prompt-chain-media` bucket.

Models are rows in `llm_models`. `gpt-4o-mini` shuts down on January 14, 2027.

## Consumer calls

**Consumer calls** lists every model request the Beyond Syllabus app made,
read from its `llm_calls` table. You can filter by period, feature, model,
status and student email. Tiles show the call count, failure rate, average
time and tokens per model. Models with an announced shutdown date (set in
`MODEL_RETIREMENTS` in `lib/types.ts`) are flagged.

Open a call to see its prompts, settings and response. **Open in chain tool**
makes a one-step chain with the same model, prompts, temperature, output
length limit and JSON output format. Change the model or wording, then
Generate. The chain page shows the original response and the replay side by
side, with model, time, tokens and whether each output is valid JSON.
Images in the original call are not stored, so a replay sends text only.

Steps can set **Max output tokens** and a **Structured output format** (the
Responses API's `text.format`) under *Output settings*.
