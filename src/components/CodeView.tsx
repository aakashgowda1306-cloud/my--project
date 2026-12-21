/** A read-only Python listing with optional output, used in lessons and questions. */
export function CodeView({ code, output, title }: { code: string; output?: string; title?: string }) {
  return (
    <figure className="overflow-hidden rounded-lg border border-[#22324a]">
      {title && <figcaption className="bg-[#1c2b3d] px-4 py-2 text-[13px] font-medium text-[#c9d6e3]">{title}</figcaption>}
      <pre className="overflow-x-auto bg-[#14202e] p-4 font-mono text-[14px] leading-relaxed text-[#e8eef5]">
        <code>{code}</code>
      </pre>
      {output !== undefined && (
        <div className="border-t border-[#22324a] bg-[#0f1824] px-4 py-3">
          <p className="text-[12px] font-semibold text-[#f2c14e]">Output</p>
          <pre className="mt-1 overflow-x-auto font-mono text-[13px] text-[#c9e8d2]">{output}</pre>
        </div>
      )}
    </figure>
  );
}
