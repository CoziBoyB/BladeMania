#!/usr/bin/env bash
# Runs the same cases on the TypeScript engine and its GDScript translation and compares every number.
#   GODOT=path/to/godot tools/parity.sh
set -euo pipefail
cd "$(dirname "$0")/.."
OUT="${TMPDIR:-/tmp}/blademania-parity"; mkdir -p "$OUT"
npx esbuild test/parity.ts --bundle --platform=node --format=esm --outfile="$OUT/parity.mjs" --log-level=warning
cat > "$OUT/run.mjs" <<'JS'
import { parityCases } from "./parity.mjs"; import { writeFileSync } from "node:fs";
const rep = (k, v) => (v instanceof Set ? { __set: [...v] } : typeof v === "number" && !Number.isFinite(v) ? { __num: String(v) } : v);
const i = +process.argv[2]; writeFileSync(new URL(`./case${i}.json`, import.meta.url), JSON.stringify(parityCases(i), rep));
JS
for i in 0 1 2 3; do node "$OUT/run.mjs" $i & done; wait
"${GODOT:-godot}" --headless --path godot --import >/dev/null 2>&1 || true
pids=(); for i in 0 1 2 3; do "${GODOT:-godot}" --headless --path godot --script res://tests/parity.gd -- "$OUT/case$i.json" "$i" > "$OUT/log$i" 2>&1 & pids+=($!); done
ok=0; for p in "${pids[@]}"; do wait "$p" || ok=1; done
for i in 0 1 2 3; do grep -vE "^Godot Engine|^$" "$OUT/log$i" | head -${LINES_MAX:-25}; done
exit $ok
