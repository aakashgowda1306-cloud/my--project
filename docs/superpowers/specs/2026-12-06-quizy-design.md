# Quizy: design

Status: draft for approval · 2026-12-06
Mockups: https://claude.ai/artifact/K1oKTdJn78kAr9cahEXJf1 (Colors & icon, Home, playable Elevator challenge)

## 1. Intent

Quizy is a web game that trains the **logic behind programming**, not any language's syntax.

It's for students, IT professionals and hobbyists who can already write code but get stuck turning a
real-world problem into steps. Every challenge is a real-life scenario (a lift, a restaurant bill, a
rocket countdown, a traffic light). The player works out the logic that solves it. A short
"why it works" note after each one links that logic back to programming ideas: input, decisions,
loops, state, edge cases.

It should feel like a daily game, not a course. You get a small fresh set every day, finish it, come
back tomorrow, and compete on a leaderboard.

## 2. Goals, non-goals, anti-goals

**Goals**
- A new set of **3 challenges every day** (easy → medium → hard) that everyone gets at once.
- Two puzzle formats: **Arrange the steps** and **Pick the logic**. Every challenge ends with a
  "why it works" explanation.
- **Daily rotation:** when the day ends, today's set becomes "Yesterday" and stays playable in the
  **Archive** as practice.
- **XP, streaks and a leaderboard** (Today / This week / Streaks) that can't be faked from the browser.
- **Play without signing up:** pick a nickname the first time you solve something.
- **Installable:** players can add Quizy to their desktop or phone, showing the Branch icon.
- An elegant look built on muted tertiary colors (palette A, "Ivory Lab").

**Non-goals for v1** (possible later)
- AI-generated challenges from today's news. The content format is built so this can be added later
  (see §7).
- Email, Google or password login, and recovering an account on another device.
- Friends, following, chat, comments.
- Teaching syntax or running real code.
- Native mobile apps. The installable web app covers phones.

**Anti-goals** (would make it a failure even if it works)
- Showing more than the day's set as "new" content. Scarcity is part of the fun.
- A leaderboard anyone can top by editing requests in the browser.
- Feeling like a school exam: dry multiple choice with no explanation.
- Loud, toy-like colors.

## 3. Approaches considered

1. **React app + Supabase (hosted database).** Very little backend code: anonymous sign-in and
   database functions come built in. Rejected for now because the Supabase connection in this
   workspace is failing, so we couldn't create or test the database from here.
2. **Next.js + a hosted database.** Better for search engines and link previews, but more moving
   parts, and Quizy's value is the game, not search traffic.
3. **React app + a small server of our own (chosen).** One small Node server holds the challenge
   bank and answer keys, checks answers, awards XP and serves the leaderboard. It stores data in a
   single SQLite database file and also serves the built React app. It needs no outside service and
   can be fully built and tested here. The cost: we host it ourselves, on any Node host. That's
   cheap at this size.

The user handed the technical choice to Claude and asked for an alternative that doesn't depend on
the failing connection. Option 3 is that choice.

## 4. How the game works

### 4.1 The day
- One **game day** for everyone, so the daily leaderboard is fair. The day rolls over at
  **00:00 in one fixed time zone** (see §11, open question 1). The server decides the date; the
  browser's clock is never trusted.
- Each game day has exactly 3 challenges: easy, medium, hard.
- Home shows a countdown to the next set.

### 4.2 Puzzle formats
**Arrange the steps.** The player gets 4–7 shuffled step cards and reorders them (drag on desktop,
up/down buttons everywhere for keyboard and touch). They press **Check my logic**:
- Right: solved. Show XP and the "why it works" note.
- Wrong: show how many steps are in the right spot and a hint about the **first** wrong position.
  Don't reveal which cards are wrong beyond that count and that one hint. The player can retry.

**Pick the logic.** A scenario plus a question, with 3–4 options. Variants:
- *Choose the rule:* which condition or rule solves it.
- *Spot the bug:* a short list of steps with one broken step; pick the broken one.
- *Predict the outcome:* given the steps and an input, what happens.
Wrong: show a hint, and the player can retry. The wrong option they picked is disabled.

Every challenge has: title, difficulty, a scenario paragraph, the puzzle, hints, a
"why it works" explanation, a list of concept tags (e.g. `loop`, `condition`, `edge-case`), and a
scene illustration (§6.3).

### 4.3 XP and scoring
- Base XP: easy 20, medium 40, hard 60. A perfect day is 120.
- Each wrong check before solving costs 25% of the base. The minimum award is 25% of the base, so
  solving always earns something.
- XP is only earned on **today's** set, and only the first time it's solved. Archive play earns no
  XP but is marked "practised".
- The server computes the XP. The browser only sends the player's answer.

### 4.4 Streaks
- A streak day is a game day on which the player solved **at least one** of that day's challenges
  during that day.
- The current streak is the number of consecutive streak days, ending today or yesterday. Missing a
  full day resets it to 0. The best streak is also stored.

### 4.5 Leaderboard
- **Today:** sum of XP earned on today's set. Ties go to whoever finished their last solve earlier.
- **This week:** sum of XP for the current game week (Monday–Sunday in the game time zone).
- **Streaks:** current streak, with ties broken by best streak and then by who reached it first.
- Show the top 50, and always show the player's own row and rank, even if they're outside the top 50.

### 4.6 Players and nicknames
- No sign-up. On a visitor's first answer check, the server silently creates a player with **no
  nickname** and returns a player token. That way wrong tries and XP are counted from the very first
  try. After their first solve, they're asked to pick a nickname. A player without a nickname earns
  XP but doesn't appear on the leaderboards until they choose one. *(Claude's call.)*
- Nickname rules: 3–20 characters, letters, digits and `_`. Must be unique (case-insensitive) and
  pass a basic blocklist of offensive words.
- The server creates a player and returns a long random **player token**. The browser keeps it in a
  long-lived cookie and in local storage. Losing it means losing the account (accepted for v1,
  shown in an About/FAQ line). The player can rename once a day.
- The schedule starts on a **launch date** set in config. Day 1 of the bank is that date.

### 4.7 Archive
- Lists every past game day, newest first, with its 3 challenges and the player's status for each
  (solved that day / practised / not tried).
- Any past challenge can be played the same way, with no XP. "Yesterday" on Home is just the
  archive's first entry.

## 5. Cheating and safety
- The answer key and the order of the correct steps **never leave the server**. Steps are sent with
  IDs in a shuffled order, and the browser sends back the order it chose.
- The server checks every submission, counts wrong attempts and awards XP. The player token decides
  who gets the XP.
- Rate limits: answer submissions per player per minute, and new players per IP address per hour.
- Challenges for future dates are never served.
- A hint is computed on the server from the submitted order, so hints can't reveal the full key in
  one request.

## 6. Look and feel

### 6.1 Palette A, "Ivory Lab"
| Token | Hex | Use |
|---|---|---|
| ivory | `#F6F3EE` | page background |
| ink | `#1C2321` | text |
| muted | `#4A5350` | secondary text (passes 4.5:1 on ivory) |
| line | `#E4DED4` | borders |
| teal | `#1F6F6B` | primary (buttons, links, focus), "easy" |
| marigold | `#E3A13B` | XP, highlights, "medium"; only ever with ink text on it |
| plum | `#6B3F69` | "hard", accents |
| tints | `#E6F0EF`, `#FBEBD0`, `#EFE6EE` | chip and badge backgrounds |

Fonts: Space Grotesk (headings, numbers), Inter (body). A subtle dot-grid background on the
challenge screens.

### 6.2 App icon
The **Branch** icon: a deep-teal rounded tile with an ivory decision diamond splitting into two
paths. The right path ends in a marigold dot. It's drawn as SVG (shown on the mockup canvas), with a
simplified version for small sizes. It's exported as the favicon, Apple touch icon, and
installable-app icons at 192 and 512 px, plus a maskable version.

### 6.3 Scene illustrations
Each challenge has a small flat SVG scene in the palette, shown as the banner behind its title (like
the lift shaft in the Elevator mockup). Scenes are reusable by theme (building, restaurant, road,
launch pad, bank, delivery, phone), so new challenges can reuse one. No stock photos: the session's
network blocks the photo site, and drawn scenes stay sharp and on-palette.

### 6.4 Screens
1. **Home / Today:** date, the 3 challenge cards with status and XP, streak, total XP, a countdown,
   yesterday's set, and a leaderboard panel (as in the mockup).
2. **Challenge:** scene banner, scenario, puzzle, Check button, feedback (hint, or solved +
   why it works), then a "Next challenge" button.
3. **Leaderboard:** Today / Week / Streaks tabs and the player's own row.
4. **Archive:** past days.
5. **Nickname dialog:** shown on the first solve.
6. **About:** what Quizy is, how scoring works, and that the account lives on this device.

The layout works from phone width (360 px) up to desktop. Everything is usable by keyboard. Arrange
puzzles have buttons as well as drag, and the app is screen-reader labelled.

## 7. Content
- Challenges are stored as **JSON files** in the repo (one file per challenge) and loaded into the
  database when the server starts. Each challenge has an ID, so it can be scheduled onto a date.
- A **schedule** file maps game dates to challenge IDs (easy, medium, hard). If the schedule runs out,
  the server repeats the bank from the start, labelled "Rerun", so there's never an empty day.
- **v1 ships with 30 days (90 challenges)**, written by Claude, in English, all set in real-life
  situations. They're spread across concepts: conditions, loops, ordering and sorting, state, edge
  cases, counting, and simple scheduling or queues.
- An "AI from today's news" feed can be added later: something that writes new challenge files and
  appends to the schedule after a human check. Nothing in v1 depends on it.

## 8. Technical shape
- **Frontend:** React and TypeScript, built with Vite. Includes an installable-app manifest and icons.
  No UI framework; the styles come from the tokens in §6.1.
- **Server:** Node 22 with TypeScript, using a small HTTP framework (Hono) and SQLite via
  `better-sqlite3`. In production it serves the built frontend and the API from one service.
- **Data (SQLite):**
  - `players` (id, nickname, token_hash, created_at, best_streak, current_streak, last_streak_day)
  - `challenges` (id, difficulty, format, content json, answer json)
  - `schedule` (game_date, slot, challenge_id)
  - `attempts` (player_id, challenge_id, game_date, wrong_count, solved_at, xp)
- **API (JSON):**
  - `GET /api/today`: the game date, seconds until rollover, today's 3 challenges without answers,
    and this player's status.
  - `GET /api/challenge/:id`: one challenge without its answer (past or today only).
  - `POST /api/challenge/:id/check`: the player's answer. Returns right/wrong, a hint or the
    explanation, and the XP awarded.
  - `POST /api/players`: choose a nickname, get a token. `PATCH /api/players/me`: rename.
  - `GET /api/leaderboard?board=today|week|streaks`
  - `GET /api/archive`
- **Tests:** unit tests for scoring, streaks, rollover and the hint logic. API tests for checking
  answers and the cheat cases (future challenge, answer not leaked, XP only once). Plus a browser
  test that plays a challenge from start to finish.
- **Hosting:** any Node host with a persistent disk for the SQLite file (for example Render, Railway
  or Fly). Picking and setting one up comes after the build (open question 2). Runs locally with one
  command.

## 9. Decisions made by the user
- Logic only, through real-world scenarios. Game-like.
- A daily set. Today's set becomes yesterday's at day end, and past ones stay for practice.
- Puzzle formats: arrange the steps + pick the logic, each with an explanation.
- A leaderboard is required. Players identify with a nickname, with no sign-up.
- Palette A "Ivory Lab" and the Branch icon.
- Technical approach left to Claude: our own small server (§3).

## 10. Calls Claude made (check these)
- 3 challenges a day, easy/medium/hard, with XP 20/40/60 and a 25% penalty per wrong try.
- Streak = at least one solve on the day itself.
- Archive play gives no XP.
- One rename a day. An account is tied to the device.
- A player record is created silently on the first answer check; the nickname comes after the first solve.
- Rerun the bank if the schedule runs out.
- v1 content: 30 days / 90 challenges, English only.

## 11. Open questions for the user
1. **Which time zone does the day roll over in?** It's the same moment for everyone. For example,
   midnight in India (IST) or midnight UTC.
2. **Where will it be hosted, and do you have an account there?** This doesn't block the build;
   it's needed to go live.

## 12. Left to the builder
Component structure, the exact copy, illustration details for each scene theme, the drag-and-drop
implementation, nickname blocklist contents, and the exact rate-limit numbers.
