# Physics and feel: the numbers

Everything here is a dial. Change the number, rebuild, and look.

## The clock
- The game simulates in fixed steps of 1/60 s (`src/physics/loop.ts`), whatever the phone's screen rate. Drawing blends between the last two steps, so motion is smooth on 90/120 Hz screens too.
- `maxFrame = 0.25`: if the phone stalls (an incoming call, say), at most a quarter-second is caught up, so the game never fast-forwards wildly.

## Moving things (`body.ts`)
- `mass`: heavier things accelerate less from the same push.
- `drag`: fraction of speed lost per second (1 = all of it within about a second).
- `maxSpeed`: hard cap, in logical pixels per second.
- Positions are rounded to whole pixels only when drawn, so slow motion stays smooth.

## Particles (`particles.ts`)
- Pool of **700** (set in `src/game/app.ts`). When full, new particles are simply skipped (the debug overlay counts them). It never grows, so it can't slow the phone down over time.
- Each particle has gravity, drag, and a wind factor (smoke 1.0, rain about 0.3, heavy drips 0.2).

## Screen shake (`feel.ts`)
- `kick(pixels, seconds)`: lightning uses **4 px for 0.24 s**. Shake fades linearly and always lands on whole pixels. Settings → Screen shake turns it off.

## The sea (`sea.ts`)
- Three sine waves added together (lengths 61, 23, 11 px; amplitudes 1.0, 0.45, 0.2). Peak height is about 1.65 × the weather's `wave` value.

## Weather (`data/weather.json`, no code needed)
- `rain`: drops per second. `wind`: sideways push. `wave`: sea strength. `skyFlash`: chance per second of distant sheet lightning.
- `reactions`: chance per line that a speaker gets hit (storm lightning 0.04, rough wave 0.06, glare 0.10). Outdoors only.
- `reactionLimits`: most hits per scene (lightning 1, wave 2, glare 2), so it stays a gag and doesn't become noise.
- `quipChance` 0.5: how often a hit character says their line afterwards. `glareShieldChance` 0.6: how often glare moves on to the shielding pose.

## Reaction timings (`src/weather/reactions.ts`)
- Lightning: bright frame 0.08 s, dark frame 0.16 s, then sooty with smoke.
- Wave: sweeps in over 0.25 s, gone by 0.65 s, then soaked with drips.
- Glare: fades in over 0.4 s, then squint.
- The typewriter pauses while a reaction plays.
- Portrait blink: every 2–6 s for 0.12 s. Mouth (talk frame) flips every 0.11 s while text types.

## Homelands (brief section 9)
- Layer speeds come from `public/assets/index.json` (`homelands[].layers[].scroll.dx`): back clouds drift at **4 px/s**, front clouds at **9 px/s** (Charter and Halcyon only). Both tile and wrap.
- Airships on the `mid_moving` layer drift at **5 px/s**, alternating direction, and wrap off-screen (`src/game/homeland.ts`).
- Animated loops (flags, lamps, waterfalls) play at the fps in their `animations` entry.
- Title screen: each homeland shows for **9 s**, with a **1.2 s** crossfade. In-game menus use your faction's homeland, dimmed to 55%.
- Settings → Reduce motion freezes every layer and loop on its first frame and stops the title cycling.

## Callouts (`src/game/callout.ts`)
- Slams in over **0.12 s**, holds **0.75 s**, fades **0.15 s**.
- Screen shake: **6 px** for "BELAY THAT!", **4 px** for "AVAST!" and "MARK THIS!" (off if Screen shake is off).
- Colour-safe callouts: bone fill with a different dash pattern on each kind, so they don't rely on colour.

## Showdowns
- Composure starts at **5** (set per showdown in its file). Each wrong present costs 1.

## Battles (`data/battle/balance.json`; the rules are in `src/battle/engine.ts`)
- **Turn order**: fastest first, worked out again at the start of every round. Ties go to the party.
- **Attack**: Power × **2** − target's Guard × **1**. **Skills**: skill power + Wits × **1.5** − target's Wits × **0.6** (physical skills use the Attack sum plus the skill's power).
- **Hit chance** **95%**. Plain attacks crit **5%** of the time for **×1.5**. Every hit varies by **±10%**. Minimum 1.
- **Weak** ×**1.5**, **resist** ×**0.5**. **Defend**: half damage that turn, plus **2** Focus.
- **Buffs** move a stat by **25%** for **3** turns.
- **Flee**: **55%**, ±3% per point of speed difference, between 10% and 95%.
- **Statuses**: Soaked (3 turns, speed ×0.6, storm damage ×1.5, puts out Singed). Singed (3 turns, 8% of max HP a turn, at most 12). Dazzled (2 turns, −30% hit). Bound (3 turns, no items). Undertow (4 turns, 6% bleed, at most 12).
- **Weather**: overcast gloam ×1.1; rain may Soak anyone at the start (20%); storm boosts storm skills ×1.25; rough sea −10% hit; glare can Dazzle (10% a turn). **Never** on Halcyon fighters.
- **Levels**: XP to the next level 30, 70, 120, 180, 250, 330, 420, 520, 630. Everyone gets the full XP, fallen or not. The party is back to full health after each fight.
- **Playback**: words stay about 0.5–0.9 s; a hit 0.4 s (crits 0.55 s, 1.5 px shake, 3 px on a crit); a boss order banner 1.3 s; the telegraph warning 1.4 s with a flash (off with Reduce flashing).
- **Balance target** (checked by `tests/battle.test.ts`): a sensible player finishes the chapter at least 90% of the time with 3 tries per fight; the boss beats a party that only presses Attack more than 40% of the time.
