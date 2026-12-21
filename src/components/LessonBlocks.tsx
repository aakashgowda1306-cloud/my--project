import type { Block } from "@/lib/types";
import { RichText } from "./RichText";
import { Diagram } from "./Diagram";
import { Calculator } from "./activities/Calculator";
import { Flashcards } from "./activities/Flashcards";
import { Timeline } from "./activities/Timeline";
import { SelfCheck } from "./activities/SelfCheck";
import { PythonRunner } from "./activities/PythonRunner";
import { CodeView } from "./CodeView";

function BlockView({ block }: { block: Block }) {
  switch (block.type) {
    case "text":
      return (
        <div className="prose-academic">
          {block.heading && <h3 className="text-xl font-semibold text-ink">{block.heading}</h3>}
          {block.body.map((p, i) => (
            <p key={i}>
              <RichText text={p} />
            </p>
          ))}
        </div>
      );
    case "formula":
      return (
        <figure className="rounded-lg border-l-4 border-gold bg-amber-50/60 px-5 py-4">
          <figcaption className="text-xs font-semibold uppercase tracking-wider text-gold">{block.label}</figcaption>
          <p className="formula mt-2 overflow-x-auto text-xl text-ink">{block.expr}</p>
          {block.note && <p className="mt-2 text-sm text-muted">{block.note}</p>}
        </figure>
      );
    case "example":
      return (
        <div className="rounded-lg border border-line bg-paper p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-navy">{block.title}</p>
          <p className="mt-2 font-medium">{block.problem}</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm leading-relaxed">
            {block.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <p className="mt-3 border-t border-line pt-3 text-sm">
            <span className="font-semibold text-navy">Answer: </span>
            {block.answer}
          </p>
        </div>
      );
    case "facts":
      return (
        <div>
          <h4 className="font-serif text-lg font-semibold">{block.title ?? "Important facts"}</h4>
          <ul className="mt-2 space-y-1.5">
            {block.items.map((f, i) => (
              <li key={i} className="flex gap-2 text-sm leading-relaxed">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                <span><RichText text={f} /></span>
              </li>
            ))}
          </ul>
        </div>
      );
    case "diagram":
      return (
        <figure className="flex flex-col items-center rounded-lg border border-line bg-white p-4">
          <Diagram id={block.id} />
          <figcaption className="mt-2 text-center text-sm italic text-muted">{block.caption}</figcaption>
        </figure>
      );
    case "takeaways":
      return (
        <div className="rounded-lg bg-navy p-5 text-white">
          <p className="text-xs font-semibold uppercase tracking-wider text-gold">Key takeaways</p>
          <ul className="mt-2 space-y-1.5 text-sm leading-relaxed">
            {block.items.map((t, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-gold">✓</span>
                <span><RichText text={t} /></span>
              </li>
            ))}
          </ul>
        </div>
      );
    case "code":
      return <CodeView code={block.code} output={block.output} title={block.title} />;
    case "activity": {
      const a = block.activity;
      return (
        <div className="rounded-lg border-2 border-dashed border-navy/25 bg-white p-5">
          {a.kind === "calculator" && <Calculator id={a.id} title={a.title} description={a.description} />}
          {a.kind === "flashcards" && <Flashcards title={a.title} cards={a.cards} />}
          {a.kind === "timeline" && <Timeline title={a.title} events={a.events} />}
          {a.kind === "python" && <PythonRunner title={a.title} description={a.description} starter={a.starter} />}
          {a.kind === "selfcheck" && <SelfCheck prompt={a.prompt} options={a.options} answerIndex={a.answerIndex} explanation={a.explanation} />}
        </div>
      );
    }
  }
}

export function LessonBlocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="space-y-6">
      {blocks.map((b, i) => (
        <BlockView key={i} block={b} />
      ))}
    </div>
  );
}
