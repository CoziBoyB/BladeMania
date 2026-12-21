// Writes the icons the Godot app uses as white SVGs (game-icons.net, CC BY 3.0).
import { createRequire } from "node:module";
import { writeFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
const set = createRequire(import.meta.url)("@iconify-json/game-icons/icons.json");
const out = "godot/assets/icons/";
mkdirSync(out, { recursive: true });
const alias = { gear: "gears", volume: "speaker", undo: "return-arrow", next: "play-button", back: "return-arrow", plus: "health-normal", eye: "semi-closed-eye", vault: "sword-in-stone", trophy: "trophy", dummy: "target-dummy", photo: "photo-camera", orbit: "clockwise-rotation", close: "cancel" };
const names = readFileSync("tools/icons.txt", "utf8").split(/\s+/).filter(Boolean);
for (const f of readdirSync(out)) if (f.endsWith(".svg")) rmSync(out + f);
const miss = [];
for (const n of names) {
  const src = alias[n] ?? n, ic = set.icons[src];
  if (!ic) { miss.push(n + "→" + src); continue; }
  writeFileSync(`${out}${n}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 512 512" color="#fff">${ic.body}</svg>\n`);
}
console.log(names.length - miss.length, "icons", miss.length ? "MISSING " + miss.join(" ") : "");
