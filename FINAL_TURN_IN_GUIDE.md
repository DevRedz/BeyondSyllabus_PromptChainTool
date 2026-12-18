# Project 3 Final Turn-In: Prompt Chain Tool prep guide

You have to record and narrate the video yourself (no AI voices). This guide has
everything else: the persona, a timed script, a demo chain to paste in, and a
checklist so your PM can actually get in.

---

## 1. Read this first: you have no earlier versions to show

Your repo has only these commits:

| Commit | What it is | Useful as a "before"? |
|---|---|---|
| `123b895` | Initial commit (README only) | No |
| `852221c` | Stock Next.js starter page | Barely. It shows that nothing existed |
| `11e6c71` | The whole tool, built in one commit | This is the "after" |
| `0baffd4` | Deleted `.env.example` (same app as `11e6c71`) | **Latest. Submit this one** |

The rubric asks you to compare versions ("try the same task in an earlier version,
then the latest"). You can't do that from this repo alone. Pick one option:

- **A (best):** If your Weekly Assignment versions of this app live in another
  repo or Vercel project, open their commit-specific URLs from that project's
  Vercel **Deployments** tab and use them as the "before" clips.
- **B:** Use the manual workflow as the "before": run the same 3-step chain by
  copy-pasting each prompt into a chatbot and carrying the output forward by hand,
  with no saved record. Then do it in the tool. Show the stock-Next.js commit
  (`852221c`) for 5 seconds as "where this started."
- **C:** Ask Claude to rebuild the earlier weekly states as real commits before
  you record. You'd need to describe what each week's version looked like.

Fill in section 4 with the **real** feedback your PM gave you. The examples there
are guesses based on the features that exist, not quotes.

---

## 2. Persona (paste this into the submission)

> **Persona:** Jordan, a curriculum content lead at Beyond Syllabus and one of
> the staff superadmins. Jordan builds and tests multi-step prompt chains that
> turn a photo of lecture material into study aids (summary → key concepts →
> quiz). Goal: build a chain, tune its steps, run it on a real slide, and check
> each step's output before the chain goes to students.

Rename Jordan if you like. Keep "authorized staff / superadmin" in the wording.

**Original problem (say this in the intro):** "I was running these chains by
hand: paste step 1 into a chatbot, copy the answer, paste it into step 2, and so
on. If step 3 came out wrong, I couldn't tell which step caused it, and I had no
record of what prompt or temperature I used. Reordering steps meant rewriting
everything."

---

## 3. Demo chain to set up (paste ready)

**Before recording**, create the chain once to check that your OpenAI key works,
then delete it. Or keep a finished one and build a second one live.

Chain name: `Lecture slide → study quiz`
Description: `Turns a photo of a lecture slide into a short summary, key terms, and a 3-question quiz.`

| # | Step name | Image? | Temp | User prompt |
|---|---|---|---|---|
| 1 | Read the slide | ✅ | 0.2 | `Describe everything written or drawn on this lecture slide. Keep the original wording for headings and definitions. {{input}}` |
| 2 | Key concepts | ☐ | 0.3 | `From this slide description, list the 3–5 most important concepts, each with a one-sentence plain-English definition:\n\n{{previous_output}}` |
| 3 | Quiz | ☐ | 0.7 | `Write a 3-question multiple-choice quiz (4 options each, mark the answer) for a first-year student, based only on these concepts:\n\n{{previous_output}}` |

System prompt for all three (optional): `You are a careful teaching assistant. Be accurate and concise.`

**Planned slip to show reordering:** add "Quiz" *before* "Key concepts" so it
lands at position 2. On camera, press **↓** on Quiz (or **↑** on Key concepts) and
show the "Moved to step 3" notice.

Have a slide photo ready (JPEG/PNG, under 4 MB). Extra context to type:
`Intro to Psychology, week 3`.

---

## 4. Timed script (about 4:15, aim for 3:30–4:45)

Stay in character the whole time. Say "I" as Jordan, never "the student" or "my
code."

**0:00–0:30 Intro (persona, goal, problem)**
> "Hi, I'm Jordan, a curriculum content lead at Beyond Syllabus. I'm one of the
> staff who builds the prompt chains behind our study tools. Today I want to turn
> a photo of a psych lecture slide into a quiz. Before this tool, I did it by hand:
> [describe the problem from section 2]."

**0:30–1:00 Before (option A or B from section 1)**
- A: open the older commit URL and try to do the same task. Point at what's
  missing or painful.
- B: show 15–20 s of copy-pasting between chatbot tabs. "This is what it was like."

**1:00–1:20 Staff-only access**
- Open the latest commit URL. Show the **Superadmin sign in** page. "Only staff
  marked as superadmin get in."
- Optional, strong: in an incognito window, sign in with a non-staff Google
  account and show "*email* is not a superadmin." Then sign in with your staff
  account.

**1:20–2:20 Manage the chain and steps**
- Create the chain (name + description). Point out the "Chain created. Add its
  first step." notice.
- Add steps 1, 3, 2 as planned. Mention the model picker, temperature, and the
  `{{previous_output}}` / `{{input}}` hint under the prompt box.
- "Oops, the quiz is before key concepts." Press ↓. "Now it's in order, and I
  didn't have to retype anything."
- Open **Edit step** on one step and tweak a word to show editing. Save.

**2:20–3:15 Run the chain and review the results**
- In **Run this chain**: note the image is marked *(required)* because step 1
  reads it. Upload the slide and type the extra context. Click **Generate**. The
  button shows "Running 3 steps…".
- Show the **Result** box with the quiz.
- Scroll to **Generated media**: status badge, timestamp, the image, and the
  context. Open **Step by step**: each step's model, temperature, and seconds.
  Open **Prompt sent** on step 2 to show the real prompt with step 1's output
  filled in.
- "This is the part that changed my workflow. If the quiz is off, I can see
  exactly which step went wrong and what it was given."

**3:15–4:00 PM feedback → changes (in character)**
Say it as "the product team asked for X, and now I can Y." Use your real feedback.
Examples of how to phrase it (replace with what actually happened):
- "Feedback: testers couldn't tell where a run broke." → "Now every step's prompt,
  output, time, and errors are saved, and a failed run says which step failed."
- "Feedback: reordering meant deleting and recreating steps." → "Now I use the
  ↑ ↓ arrows."
- "Feedback: it wasn't clear how outputs pass between steps." → "Now the prompt
  box explains the placeholders, and they're filled in automatically if I leave
  them out."
- "Feedback: anyone with the link could get in." → "Now only superadmins can."
- "Feedback: hard to use at night / in a bright room." → the theme picker in the
  header.
- "Feedback: I forgot to attach the image and the run failed late." → the image
  is now marked required, and the run refuses up front.

If you used option A, re-do one small task in the old version and then in the new
one here.

**4:00–4:15 Close**
> "So now I can build, fix, and test a chain in one place, and I have a record of
> every run to show the team. That's my workflow from now on."

---

## 5. Submission checklist

**Deployment (PM access).** Skipping any of these gives you 0 on that rubric row.
- [ ] Use the **commit-specific URL for `0baffd4`**: Vercel → Deployments → the
      deployment for that commit → copy its own URL (the long
      `…-<hash>-….vercel.app` one, not the production domain).
- [ ] Vercel → Settings → **Deployment Protection** → Vercel Authentication **off**.
      Otherwise the PM hits a Vercel login wall on commit URLs.
- [ ] Supabase → Authentication → URL Configuration → Redirect URLs include
      `https://<project>-*.vercel.app/**`, so Google sign-in works on the commit URL.
- [ ] **Make your PM a superadmin.** Get the Google email they'll use, have them
      sign in once, then run in the Supabase SQL editor:
      ```sql
      insert into public.profiles (id, email, is_superadmin)
      select id, email, true from auth.users where email = 'PM_EMAIL_HERE'
      on conflict (id) do update set is_superadmin = true;
      ```
      Without this, the PM sees "not a superadmin" and can't run the workflow.
- [ ] Vercel env vars are set for that deployment (Supabase URL/keys and OpenAI
      key), and one real run succeeds on the commit URL itself, not only on
      localhost.
- [ ] Leave at least one chain with a finished run in place so the PM sees
      results right away.

**Video**
- [ ] 3:00–5:00 long, your own voice, screen recording of the live app.
- [ ] The URL bar shows the same commit URL you submit.
- [ ] YouTube set to **Unlisted** (or Loom set so anyone with the link can view).
      Open it in Incognito to confirm.

**Submit**
- [ ] Video link
- [ ] Commit-specific Vercel URL (for `0baffd4`)
- [ ] Persona line from section 2

**Don't push new commits after recording.** Each push creates a new deployment,
and the URL you submit has to match the version in the video. If you do change
something, record again.
