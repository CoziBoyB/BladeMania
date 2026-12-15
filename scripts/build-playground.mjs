// Bundles the engine + UI into one self-contained HTML file: playground/index.html
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = await build({
  entryPoints: [join(root, "playground/main.ts")],
  bundle: true, format: "iife", target: "es2020", minify: true, write: false,
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const html = readFileSync(join(root, "playground/template.html"), "utf8").replace("<script>/*__ENGINE__*/</script>", () => `<script>${js}</script>`);
writeFileSync(join(root, "playground/index.html"), html);
console.log(`playground/index.html written (${(html.length / 1024).toFixed(0)} KB)`);
