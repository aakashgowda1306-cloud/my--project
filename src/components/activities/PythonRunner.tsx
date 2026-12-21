"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * Runs real Python (Pyodide, CPython compiled to WebAssembly) in a Web Worker, so a
 * runaway loop can be stopped without freezing the page. The interpreter is downloaded
 * once, on the first Run, and shared by every runner on the page.
 */
const PYODIDE_URL = "https://cdn.jsdelivr.net/pyodide/v0.29.5/full/";
const TIME_LIMIT_MS = 15_000;

const WORKER_SOURCE = `
importScripts(${JSON.stringify(PYODIDE_URL + "pyodide.js")});
const ready = loadPyodide({ indexURL: ${JSON.stringify(PYODIDE_URL)} });
ready.then(() => postMessage({ type: "ready" }), (e) => postMessage({ type: "failed", text: String(e && e.message || e) }));
onmessage = async (e) => {
  const { id, code } = e.data;
  let py;
  try { py = await ready; } catch (err) { postMessage({ id, type: "error", text: "Python could not be loaded." }); return; }
  py.setStdout({ batched: (s) => postMessage({ id, type: "out", text: s }) });
  py.setStderr({ batched: (s) => postMessage({ id, type: "out", text: s }) });
  py.setStdin({ stdin: () => { throw new Error("input() is not available here — assign the value to a variable instead."); } });
  const scope = py.globals.get("dict")();
  try {
    await py.runPythonAsync(code, { globals: scope });
    postMessage({ id, type: "done" });
  } catch (err) {
    postMessage({ id, type: "error", text: String(err && err.message || err) });
  } finally {
    scope.destroy();
  }
};
`;

type Msg = { id?: number; type: "ready" | "failed" | "out" | "done" | "error"; text?: string };

let worker: Worker | null = null;
let workerReady = false;
let nextId = 1;
const listeners = new Set<(m: Msg) => void>();

function getWorker(): Worker {
  if (worker) return worker;
  const url = URL.createObjectURL(new Blob([WORKER_SOURCE], { type: "text/javascript" }));
  worker = new Worker(url);
  workerReady = false;
  worker.onmessage = (e: MessageEvent<Msg>) => {
    if (e.data.type === "ready") workerReady = true;
    for (const l of listeners) l(e.data);
  };
  worker.onerror = () => {
    for (const l of listeners) l({ type: "failed", text: "Python could not be started in this browser." });
  };
  return worker;
}

function resetWorker() {
  worker?.terminate();
  worker = null;
  workerReady = false;
}

/** Keep the student's own frames of a Python traceback; drop Pyodide's internal ones. */
function tidyError(text: string): string {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => l.includes('File "<exec>"'));
  return start >= 0 ? ["Traceback (most recent call last):", ...lines.slice(start)].join("\n").trim() : text.trim();
}

export function PythonRunner({ title, description, starter }: { title: string; description: string; starter: string }) {
  const uid = useId();
  const [code, setCode] = useState(starter);
  const [output, setOutput] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "running" | "error" | "done">("idle");
  const runId = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onMsg = (m: Msg) => {
      if (m.type === "failed" && runId.current) {
        setStatus("error");
        setOutput("Python could not be downloaded. Check your internet connection and try again.");
        runId.current = 0;
        resetWorker();
        return;
      }
      if (m.type === "ready" && runId.current) setStatus("running");
      if (m.id !== runId.current || !m.id) return;
      if (m.type === "out") setOutput((o) => o + (m.text ?? "") + "\n");
      if (m.type === "done" || m.type === "error") {
        if (timer.current) clearTimeout(timer.current);
        if (m.type === "error") setOutput((o) => o + tidyError(m.text ?? ""));
        setStatus(m.type === "error" ? "error" : "done");
        runId.current = 0;
      }
    };
    listeners.add(onMsg);
    return () => {
      listeners.delete(onMsg);
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const run = () => {
    if (runId.current) return;
    const w = getWorker();
    const id = nextId++;
    runId.current = id;
    setOutput("");
    setStatus(workerReady ? "running" : "loading");
    w.postMessage({ id, code });
    const startTimer = () => {
      timer.current = setTimeout(() => {
        if (runId.current !== id) return;
        resetWorker();
        runId.current = 0;
        setStatus("error");
        setOutput((o) => o + `\nStopped: the program ran for more than ${TIME_LIMIT_MS / 1000} seconds. Is there an infinite loop?`);
      }, TIME_LIMIT_MS);
    };
    if (workerReady) startTimer();
    else {
      // Start the time limit only once the interpreter has finished downloading.
      const waitReady = (m: Msg) => {
        if (m.type === "ready" || m.type === "failed") {
          listeners.delete(waitReady);
          if (m.type === "ready") startTimer();
        }
      };
      listeners.add(waitReady);
    }
  };

  const statusText =
    status === "loading" ? "Loading Python (first run only, a few seconds)…" : status === "running" ? "Running…" : status === "error" ? "Finished with an error" : status === "done" ? "Finished" : "";

  return (
    <div>
      <h4 className="font-serif text-lg font-semibold">{title}</h4>
      <p className="mt-1 text-sm text-muted">{description}</p>
      <label htmlFor={`${uid}-code`} className="sr-only">Python code</label>
      <textarea
        id={`${uid}-code`}
        value={code}
        onChange={(e) => setCode(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            run();
          } else if (e.key === "Tab" && !e.shiftKey) {
            e.preventDefault();
            const t = e.currentTarget;
            const { selectionStart: s, selectionEnd: end } = t;
            const next = code.slice(0, s) + "    " + code.slice(end);
            setCode(next);
            requestAnimationFrame(() => t.setSelectionRange(s + 4, s + 4));
          }
        }}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        rows={Math.min(Math.max(code.split("\n").length + 1, 6), 18)}
        className="mt-3 w-full resize-y rounded-lg border border-line bg-[#14202e] p-4 font-mono text-[14px] leading-relaxed text-[#e8eef5] caret-[#f2c14e]"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className="btn btn-primary" onClick={run} disabled={status === "loading" || status === "running"}>
          ▶ Run
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => { setCode(starter); setOutput(""); setStatus("idle"); }}>
          Reset code
        </button>
        <span className="text-[13px] text-muted">{statusText || "Ctrl + Enter also runs"}</span>
      </div>
      <pre
        aria-live="polite"
        aria-label="Program output"
        className={`mt-3 min-h-12 overflow-x-auto whitespace-pre-wrap rounded-lg border p-4 font-mono text-[13px] ${status === "error" ? "border-bad/40 bg-rose-50 text-bad" : "border-line bg-paper text-ink"}`}
      >
        {output || (status === "idle" ? "Output appears here." : "")}
      </pre>
    </div>
  );
}
