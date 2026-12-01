/**
 * Publishes the code-authored curriculum to Supabase (departments, chapters, lessons, question bank).
 * Run only after `npm test` passes — the test suite is the publishing gate for content and maths.
 *
 *   NEXT_PUBLIC_SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npm run content:sync
 */
import { createHash } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { DEPARTMENTS } from "../src/lib/departments";
import { ALL_LESSONS, chaptersOf } from "../src/lib/content";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}
const db = createClient(url, key, { auth: { persistSession: false } });

async function upsert(table: string, rows: object[]) {
  const { error } = await db.from(table).upsert(rows);
  if (error) throw new Error(`${table}: ${error.message}`);
  console.log(`✓ ${table}: ${rows.length} rows`);
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

async function main() {
  await upsert(
    "departments",
    DEPARTMENTS.map((d, i) => ({ id: d.id, name: d.name, description: d.description, sort_order: i })),
  );
  await upsert(
    "chapters",
    DEPARTMENTS.flatMap((d) =>
      chaptersOf(d.id).map((c, i) => ({ id: `${d.id}:${slug(c.chapter)}`, department_id: d.id, title: c.chapter, sort_order: i })),
    ),
  );
  await upsert(
    "lessons",
    ALL_LESSONS.map((l) => ({
      id: l.id,
      department_id: l.department,
      chapter_id: `${l.department}:${slug(l.chapter)}`,
      title: l.title,
      summary: l.summary,
      minutes: l.minutes,
      content: l.blocks,
      content_version: createHash("sha256").update(JSON.stringify(l.blocks)).digest("hex").slice(0, 12),
    })),
  );
  await upsert(
    "question_bank",
    ALL_LESSONS.flatMap((l) =>
      l.questions.map((q) =>
        q.kind === "static"
          ? { id: q.id, lesson_id: l.id, kind: "static", difficulty: q.difficulty, prompt: q.prompt, options: q.options, answer_index: q.answerIndex, explanation: q.explanation }
          : { id: q.id, lesson_id: l.id, kind: "generated", difficulty: q.difficulty, prompt: null, options: null, answer_index: null, explanation: null },
      ),
    ),
  );
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
