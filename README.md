# BladeMania

An idle blade-forging game built on a real metallurgy and cutting physics engine.

Pick **any** steels and metals, in any combination, and forge them into a blade. The engine works out what happens from chemistry and process history: carbides, hardening, tempering, grain growth, forge welds, quench cracks, and how the edge wears. Then the **Test Grounds** put the blade through rope, wood, bone, metal, flex and corrosion tests. Mistakes made at the forge stay **hidden** until a test exposes them.

- `src/engine/`: the physics engine (TypeScript, zero runtime dependencies, deterministic, seedable)
- `playground/index.html`: a self-contained, playable forge and test-grounds page that runs the engine in the browser
- `docs/RESEARCH.md`: the research report the engine is built on (steels, Damascus, heat treatment, cutting science), with every value tagged cited, derived, unverified or game-balance
- `docs/PHYSICS.md`: every model and formula the engine uses, and how each was calibrated
- `app/` + `android/`: the rendered, touch-controlled mobile game and its APK wrapper (see below)

## Quick start

```bash
npm install
npm test                 # builds + runs the test suite (includes a 120-combination fuzz test)
npm run sim              # prints textbook properties for ~36 steels
npm run playground       # rebuilds playground/index.html
node scripts/scenario.mjs   # good vs sloppy forging, run through the test grounds
```

## BladeMania 2 (Godot app)

`godot/` is the current mobile app, rebuilt in Godot 4.7.2. It runs the same physics: `tools/ts2gd.mjs` translates `src/engine/` to `godot/engine/eng.gd`, and `tools/parity.sh` checks both versions give the same numbers. Never edit `eng.gd` or `scripts/data.gd` by hand. `data.gd` comes from `node tools/gen_data.mjs`.

- **Forge**: every step is its own hands-on 3D scene, from scrubbing to sharpening, with the handle fitted after heat treatment.
- **Difficulty**: Apprentice, Journeyman, Master and Legend change target widths, guides, redos and reputation. Pick it at the top of the screen.
- **Test**: 29 tests to swipe through. "Why?" explains the result, and flaws are ringed on the blade.
- **Gel dummy**: six attacks, four outfits, bones, blood pockets and an X-ray view.
- **Vault**: ten famous blades from history, myth and public-domain stories with their metals, plus the blades you forged.
- **Lab** and **Book**: steel combos, the crucible, an alloy designer, records and credits.
- **Inspect**: a full-screen 360° view with preset angles and lights.
- **Settings**: display, picture quality, sound and play options.

```bash
godot --path godot                     # play on a computer
tools/parity.sh                        # TypeScript and GDScript engines agree
godot --headless --path godot res://tests/run_app.tscn -- - design,vault,lab   # scripted tour
ANDROID_SDK=~/Android/Sdk tools/build-godot-apk.sh   # signed BladeMania2.apk (needs the 4.7.2 export templates)
```

Assets and licences are listed in `godot/CREDITS.md` and in the app under Book → Credits.

## Version 1 mobile app (Android, WebView)

`app/` is a touch-first game that runs on the engine, and `android/` wraps it as an offline APK (a WebView with no network permission).

- **Rendered, not drawn**: three.js physically based rendering under real HDR lighting (Poly Haven workshop, studio and warehouse HDRIs, CC0, via `pmndrs/assets`).
  - The blade is a mesh built from its own geometry: profile per blade type, distal taper, the grind type actually chosen, the bevel from the real edge angle, and fullers.
  - The steel surface is the engine's pattern and etch, with anisotropic polish, so you can see the hamon and the wootz banding.
  - The handles and cord use scanned PBR wood and fabric from `KhronosGroup/glTF-Sample-Assets` (CC BY 4.0).
  - Heat glow is real blackbody colour (Planck → CIE 1931), with bloom.
- **Touch**:
  - Drag to turn the blade. Pinch zooms toward the point between your fingers and two fingers pan, like a photo gallery, and the view stays where you leave it. Double-tap zooms in on the spot you tapped; double-tap again to see the whole blade. The padlock locks zoom, or zoom and turning.
  - Bottom-sheet material pickers grouped into steel families (carbon, low-alloy, Japanese, stainless, tool, high-speed, historic, non-ferrous…), each with a one-line explainer and every material's melting point.
  - "Start from a guide" cards set up a proven blade for a job: chopping, fast and sharp, fighting, samurai sword, bushcraft, rust-proof, edge holding, showpiece Damascus, chef's knife.
- **Guided forge (newbie friendly)**:
  - The blade's stats sit at the top, in plain words.
  - One step at a time, in order, each with "what this does / why it matters", a target and a hands-on screen. Skip a step, or open "Advanced" to type the numbers.
  - Hands-on screens:
    - **Scrub & flux**: rub the faces bright.
    - **Forge weld**: heat into the band, then strike.
    - **Fold**: draw out, cut, drag the half over and weld each fold. A crooked fold can leave a cold shut and wobbles the pattern.
    - **Pattern**: press the marks or twist.
    - **Normalise / anneal / wootz**: heat-and-cool cycles.
    - **Harden / temper**: a kiln dial with lag and soak.
    - **Grind**: keep inside the angle band, flip between sides, dunk before the edge burns.
    - **Hammer** and **dunk**: as below.
    - **Cryo, etch, sharpen**: a cryo bath, an etch dip to the green zone, and stones from 400 to 6000 grit plus the strop.
  - **Quick forge** runs the recommended recipe in one tap.
  - The blade is bare steel with its tang (an axe is just its head) while you forge it. After heat treatment a **Handle** step fits it: woods, Micarta, G10, paracord or stacked leather, previewed on the blade.
- **Hammer it yourself**: hold to heat the bar in the fire, pull it out and tap to strike while it cools (radiation + convection, with the Curie bump). Every heat you take, including how hot it got and how cold you struck it, is fed to `forgeToShape`.
- **Dunk it yourself**: drag the blade into the tank. Tilt on entry becomes `straightEntry` and swirling becomes agitation. A live cooling-curve chart shows the vapour, boiling and convection stages against the steel's nose and Ms.
- **Combo Lab**:
  - Analyses any 1–4 material stack: weld window across every interface, carbon migration, expansion-mismatch stress, intermetallics, liquid phases and etch contrast.
  - Gives a procedural name and rarity, and a textbook prediction.
  - Up to 1.84 million stacks from the stock materials, and every alloy you smelt or invent adds more.
- **Crucible**: melt anything together. Carbon burns, zinc boils off, Al/Ti/Si/Mn slag out before iron (Ellingham order), charcoal and graphite carburise toward Fe–C saturation, and slag that didn't float out stays **hidden** in the ingot until a test finds it.
- **Mistakes show on the steel**: seams, hairline cracks, slag specks, grinding-burn colours, pitting, warp, lopsided bevels and wobbly layers are drawn on the blade (`surfaceSigns`). They are never named on the bench, so finding them is the game.
- **Test Grounds**:
  - Animated chops, slices, flexes, pries, spine whacks, soaks and teardowns, with sparks and dust. A cut-through splits the target and the halves fall apart. A weak cut bites, sticks and is wrenched free.
  - Chips appear in the mesh, blades bend and snap, and rust is painted on.
  - A failed test gets a **"Why it failed"** card: what happened, the hidden flaws it revealed, and "Show me", which flies the camera to each flaw and rings it. Each flaw comes with a "Next time" fix.
  - A loupe slider lets you inspect the steel from tang to tip.
  - Tests are picked from one compact card (category chips, then that category's tests), and the result appears right under it.
  - **Gel dummy**: a 3D ballistic-gel head and torso with a synthetic skull (CC0 Khronos "Scattering Skull"), ribs, spine and blood pockets (temple, brain, jugular, carotid, windpipe, lungs, heart, aorta, liver, gut). Swipe across it to slash, swipe down to chop, tap to stab (or use the buttons). `strikeDummy` drives the blade through skin, gel and bone layers and reports depth, energy, bone contact, the pockets opened and a lethality score. Bone contact can chip or snap the blade and reveal hidden flaws like any other test.
- **Settings → Display**: interface contrast (standard, high or soft), 3D contrast and brightness, background (auto, workshop, studio, warehouse, plain dark or plain light), background blur, and the camera lock.

```bash
node app/build.mjs                    # → app/dist/index.html (one self-contained file; open it in Chrome)
ANDROID_SDK=~/Android/Sdk tools/build-apk.sh   # → BladeMania.apk (needs platforms;android-34 + build-tools;34.0.0 and a JDK)
```

The APK build uses no Gradle: aapt2 → javac → d8 → zipalign → apksigner. On first run it creates a local signing key in `build/`. Keep that key if you want later builds to install over earlier ones.

Credits: game-icons.net icons (CC BY 3.0: Lorc, Delapouite and contributors), the Barlow typeface (OFL), three.js (MIT), Poly Haven HDRIs (CC0), Khronos glTF sample textures (CC BY 4.0, Wayfair), the "Scattering Skull" model by Vladimir Petkovic (CC0, Khronos glTF-Sample-Assets) inside the gel dummy. Licences are listed in-game under Book → Settings.

## Using the engine

```ts
import * as E from "./dist/engine/index.js";

let b = E.createBillet({
  construction: "pattern-welded",
  body: [{ materialId: "1084", weight: 1 }, { materialId: "15n20", weight: 1 }],
  bladeTypeId: "bowie", seed: "my-seed", skill: 0.7,
});
b = E.prepBillet(b, { cleanliness: 0.9, atmosphere: "flux" });
b = E.forgeWeld(b, { tempC: 1270, seconds: 40, pressure: 0.8 });
b = E.restack(b, { pieces: 4, times: 3, tempC: 1260, seconds: 30, pressure: 0.8 });
b = E.manipulatePattern(b, { kind: "twist", tempC: 1150 });
b = E.forgeToShape(b, { forgedEdgeMm: 1.5, tempC: 1100, finishTempC: 870, heats: 6 });
b = E.normalize(b, { tempC: 870, cycles: 1, refineCycles: 2 });
b = E.roughGrind(b, { removalMm: 0.5, behindEdgeMm: 1.2, symmetry: 0.9, plungeRadiusMm: 3 });
b = E.austenitize(b, { tempC: 815, soakS: 300, atmosphere: "foil" });
b = E.quench(b, { medium: "fast-oil", agitation: 0.5, straightEntry: 0.95 });
b = E.temper(b, { tempC: 200, hours: 2, cycles: 2 });
b = E.finalGrind(b, { behindEdgeMm: 0.4, edgeAngle: 36, coolant: "wet", aggression: 0.4 });
b = E.applyFinish(b, { etchant: "ferric-chloride", etchDepth: 0.7 });
b = E.sharpen(b, { grit: 3000, strop: true, consistency: 0.85 });

b.log;                 // what the smith did (never what went wrong)
E.appraise(b);         // bench estimate: textbook ranges, blind to hidden defects

const s = E.startSession(b);         // Test Grounds
const r = E.runTest(s, "rope");      // events, verdict, score, newly revealed defects
E.revealedDefects(s);
```

Every step is a pure function: blade in, new blade out. Steps can be skipped or run in any order, and the physics deals with it. Quenching without austenitising does nothing; forging after heat treatment wipes it; skipping the temper leaves glass-brittle martensite.

### Any combination of materials

Materials are defined only by chemistry (wt%) plus a few physical constants, and every behaviour is derived from that. `E.customAlloy(id, name, composition)` adds a new alloy, and it immediately works everywhere: heat treatment, welding, testing. Joining rules (`E.analyzeJoin`) reason from base metal, melting points, oxide chemistry and known intermetallic systems, so even absurd pairings (titanium in a steel billet, copper at welding heat, zirconia in a Damascus stack) get physically sensible results.

### Hidden defects

Forge steps can plant defects: incomplete welds, inclusions, cold shuts, forging cracks, burnt steel, decarb, quench cracks, warp, soft spots, grinding burns, stress risers, intermetallics, liquid-metal embrittlement, cladding at the edge, and twist tears. When a session starts, the Test Grounds also diagnose process-state problems: never hardened, incomplete hardening, untempered, under-tempered, temper embrittlement, over-tempered, retained austenite, over-austenitised and coarse grain. All of these start `revealed: false`. They are revealed only when a test event they caused happens: a chip reveals untempered martensite, a snap at the ricasso reveals the sharp plunge line, rust bleeding from the pattern reveals unwelded layers. `teardown` reveals everything but destroys the blade.

### For the idle loop

`recipes.ts` turns a whole forging run into data (`Recipe`), and `runRecipe(recipe, { seed, skill })` replays it. An idle smith replays recipes on a timer, and quality emerges from the physics plus the smith's skill and luck. Higher skill narrows randomness (crack odds, soft spots, weld scatter) and tightens the bench-appraisal ranges.

## Engine map

| File | What it does |
|---|---|
| `materials.ts` | 82 materials (carbon, Japanese, stainless, tool, PM super steels, irons, wootz, meteorite, nickel, titanium, mokume metals, precious metals, Stellite, zirconia, obsidian); derived density, solidus, burn point, E, CTE, forging window |
| `metallurgy.ts` | carbide partitioning, critical temperatures, Ms, martensite hardness, hardenability (Grossmann DI) and pearlite-nose quench model, grain growth, Hollomon–Jaffe tempering with secondary hardening, toughness, corrosion (PREN), KSN edge-retention regression, carbon diffusion |
| `joining.ts` | weld/diffusion-bond windows, inert-atmosphere needs, intermetallics, liquid-phase attack, bond-quality model |
| `patterns.ts` | 16 patterns (ladder, raindrop, twist, W's, feather, mosaic, mokume…), layer math, etch contrast (Ni bright / Mn dark), temper colours, titanium anodising |
| `forge.ts` | the 16 process steps and hidden-defect generation |
| `properties.ts` | true blade properties (edge/spine HRC, toughness, K_IC, TCC, corrosion, sharpness, mass, flaws), chemistry-derived heat-treat recommendations, bench appraisal |
| `targets.ts` | 24 targets and 29 tests (CATRA, rope, tatami, bone, nails, armour, ABS flex, brass rod, salt soak, teardown) |
| `testgrounds.ts` | energy-balance cutting, power-law blunting, edge rolling vs chipping, beam bending, set and fracture mechanics, defect reveal |
| `blades.ts` | 35 blade types (kitchen, field, fighting knives, swords, axes, polearms) with geometry and swing speed |
| `recipes.ts` | data-driven recipes for idle automation |
