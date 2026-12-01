"use client";

import { useState } from "react";

export function CopyText({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="relative">
      <pre className="whitespace-pre-wrap rounded-lg border border-line bg-paper p-4 pr-20 text-sm">{text}</pre>
      <button
        type="button"
        className="btn btn-ghost absolute right-2 top-2 px-3 py-1 text-xs"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
