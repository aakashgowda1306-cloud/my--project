// Builds the GK Academy artifact: one self-contained HTML page (React app + compiled Tailwind CSS).
// Usage: node artifact/build.mjs [pageUrl]
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..");
const pageUrl = process.argv[2] ?? "";

const js = await build({
  entryPoints: [path.join(here, "main.tsx")],
  bundle: true,
  minify: true,
  format: "iife",
  target: "es2020",
  write: false,
  jsx: "automatic",
  alias: { "@": path.join(root, "src") },
  define: { "process.env.NODE_ENV": '"production"', __PAGE_URL__: JSON.stringify(pageUrl) },
  logLevel: "warning",
});

const cssSrc = await readFile(path.join(here, "styles.css"), "utf8");
const css = await postcss([tailwind({ base: root, optimize: { minify: true } })]).process(cssSrc, { from: path.join(here, "styles.css") });

const code = js.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GK Academy</title>
<style>${css.css}</style>
</head>
<body>
<div id="root"><p style="font-family:Georgia,serif;text-align:center;padding:64px 16px;color:#5b6169">Opening GK Academy…</p></div>
<script>${code}</script>
</body>
</html>
`;
await mkdir(path.join(here, "dist"), { recursive: true });
await writeFile(path.join(here, "dist", "index.html"), html);
console.log(`artifact/dist/index.html  ${(html.length / 1024).toFixed(0)} KB`);
