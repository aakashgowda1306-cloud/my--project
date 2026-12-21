import { it, expect } from "vitest";
import { ALL_LESSONS } from "@/lib/content";
// Every inline-markup token must be balanced after removing `code` spans.
it("inline markup is balanced", () => {
  const bad: string[] = [];
  for (const l of ALL_LESSONS) for (const b of l.blocks) {
    const texts = b.type === "text" ? b.body : b.type === "takeaways" || b.type === "facts" ? b.items : [];
    for (const t of texts) {
      const parts = t.split(/(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g).filter((p, i) => i % 2 === 0);
      if (parts.some((p) => /[`*]/.test(p))) bad.push(`${l.id}: ${t.slice(0, 90)}`);
    }
  }
  expect(bad).toEqual([]);
});
