# GK Academy

An academic-style daily learning platform. Every morning students get an interactive textbook with one section per department (six departments), then a practice assessment with one question per department. Answers and explanations are shown after submission, and progress is tracked over time.

![Dashboard](docs/screenshots/dashboard.png)

## What's in the first release

| Spec item | Where it lives |
|---|---|
| Student login | Supabase Auth email + password (`/login`), or a local demo login when Supabase is not configured |
| Dashboard | `/dashboard`: today's learning, continue reading, learning calendar, score trend, accuracy by department, strengths and areas to improve, current level, streaks, achievements |
| Daily interactive textbook | `/lesson/[date]`: six sections with explanations, worked examples, formulas, SVG diagrams, code listings, key facts and takeaways, plus activities (calculators, flashcards, timelines, quick checks, and a runnable Python editor) |
| Six academic departments | `/library`: Science & Technology, History & World Knowledge, Advanced Mathematics, Everyday Mathematics, Business & Commerce Mathematics and Programming in Python — 6 lessons each, organised into chapters |
| Practice assessment + explanations | `/lesson/[date]/practice`: one question per department × 4 options, graded on the server against a hidden answer key, with results and explanations after submission |
| Database persistence | Supabase PostgreSQL (`supabase/migrations`) with row-level security |
| Learning history and progress | `/history`, plus the dashboard |
| Daily delivery | Vercel Cron at **03:30 UTC = 09:00 IST** sends the email reminder. A ChatGPT reminder prompt is provided under Settings (see below) |

## How it works

- **Curriculum.** Lessons are written as typed TypeScript in `src/lib/content/`. Each calendar date gets one lesson per department (`lessonsForDate`). Every student gets the same lessons on the same day, so the `/today` link in a reminder always points to the right page.
- **Fresh questions, never repeated.** Science and History use fixed question banks of 48 questions each. The three mathematics departments and Python use **parameterised generators**: the numbers are randomised and the answer is *computed* rather than typed by hand. Questions a student has already seen are excluded. The database also enforces this with `unique (student_id, question_id)`. When a fixed bank runs out, a freshly generated maths or Python question takes its place, so every paper is still entirely new.
- **Adaptive difficulty.** Questions are tagged Foundation, Challenging or Advanced, and the default is Challenging. Each department's level moves up or down based on the student's last six answers in that department (`levelsFrom`).
- **Answers stay hidden until submission.** The browser receives questions without answers. Keys are stored in `session_question_keys`, which has RLS enabled and no policies, so students can't read them. Grading happens in `submit_attempt()`, a transactional SQL function that only the service role can execute. It runs once per session, and a second submission is rejected.
- **Python, checked by Python.** Python questions show a code listing and ask what it prints. The answer is computed in TypeScript, and `tests/python.test.ts` runs every listing — including 200 random draws of each generator — through a real Python 3 interpreter to confirm the shown answer and that no wrong option is also correct. Lessons include a **runnable editor**: real CPython compiled to WebAssembly ([Pyodide](https://pyodide.org)), loaded from jsDelivr on the first Run and executed in a Web Worker with a 15-second limit so an infinite loop can't freeze the page.
- **Validation before publishing.** `npm test` checks every lesson and question. It runs each maths generator 300 times to check for four distinct options, a valid answer index and no `NaN` or `undefined`. It runs independent numeric checks on static maths items, and it simulates 120 consecutive days to confirm no question repeats. `npm run content:sync` runs the tests before it publishes the content catalogue to Supabase.

## Running locally (demo mode, no setup)

```bash
npm install
npm run dev        # http://localhost:3000
```

If no Supabase variables are set, the app runs in **demo mode**. Sign-in takes a name and email with no password, and data is saved to `.data/demo-store.json` (git-ignored). Demo mode is for trying the app on one machine only. It is not suitable for production.

## Production setup

1. **Supabase.** Create a project, then apply the migration with `supabase db push`, or paste `supabase/migrations/20261201000000_initial_schema.sql` into the SQL editor.
2. **Environment.** Copy `.env.example` to `.env.local` locally, or add the variables in Vercel project settings:
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`: server-only. It is only read in files marked `server-only` and never reaches the browser.
   - `APP_URL`: the public URL used in email links.
   - `CRON_SECRET`, `RESEND_API_KEY`, `EMAIL_FROM` (on a verified sender domain).
3. **Publish content:** `npm run content:sync`. This mirrors departments, chapters, lessons and the question bank into the database.
4. **Deploy to Vercel.** `vercel.json` registers the daily cron. Vercel sends `Authorization: Bearer $CRON_SECRET`, and the endpoint rejects any other request.
5. **Make an administrator** (optional): `update profiles set role = 'admin' where email = '…';`. Admins can read all students' records through RLS.

### Daily delivery details

- **Email.** `/api/cron/daily-reminder` claims a `(student, date, channel)` row in `notifications` before sending, and it also sends an idempotency key to Resend. Overlapping or retried runs therefore never send twice. Every outcome is recorded: `sent`, `skipped` (provider not configured) or `failed`. Students can see the last ten deliveries under Settings and can turn reminders off there.
- **ChatGPT reminder.** A web app can't push messages into someone's ChatGPT account. Settings gives each student a ready-made prompt to paste into ChatGPT's scheduled tasks. It schedules a 09:00 IST reminder that links to `/today`.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm test` | Content validation, curriculum, grading and progress tests (Vitest) |
| `npm run typecheck`, `npm run lint` | TypeScript and ESLint |
| `npm run content:sync` | Test the content, then publish it to Supabase |

## Adding content

Add a `Lesson` to the relevant file in `src/lib/content/`. For a maths question, prefer a `generated` template that computes its own answer and draws distractors from common mistakes, using the `distractors()` helper. Extra fixed questions for existing lessons can also go in `src/lib/content/more-questions.ts`. Then run `npm test`. Science and History banks need new questions over time: with 6 lessons × 8 questions, each covers about 48 days before maths or Python substitutes take over.

## Project layout

```
src/app/(app)/        authenticated pages: dashboard, lesson, practice, library, history, settings
src/app/api/cron/     daily reminder endpoint
src/components/       textbook blocks, activities, diagrams, charts, forms
src/lib/content/      curriculum (6 departments × 6 lessons)
src/lib/curriculum.ts daily plan, question selection, no-repeat logic
src/lib/stats.ts      streaks, accuracy, strengths, achievements, adaptive levels
src/lib/store/        Store interface; Supabase and demo implementations
supabase/migrations/  schema, RLS policies, transactional procedures
tests/                Vitest suites
```

## No-setup version (Claude artifact)

`artifact/` builds the same app as a single self-contained page that runs without Supabase, Vercel or email accounts: `node artifact/build.mjs [pageUrl]` writes `artifact/dist/index.html`. It reuses the lesson content, question engine, progress statistics and textbook components. Each signed-in viewer's progress is saved privately to their own Claude account (falling back to browser storage). Differences from the full app: grading happens in the browser, so the answer key is inside the page; there are no 09:00 emails (a ChatGPT reminder prompt is provided in Settings instead).
