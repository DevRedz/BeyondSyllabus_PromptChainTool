# Beyond Syllabus Prompt Chain Tool

Build, reorder and run multi-step prompt chains. Only users with
`profiles.is_superadmin = true` can use it.

## Set up

1. **Database.** In the Supabase SQL Editor, run
   `supabase/migrations/20261217000000_prompt_chain_tool.sql`.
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
