# The Drowned Dominion

A portrait-mode, turn-based pixel-art RPG. TypeScript + Vite, drawn on a single Canvas 2D at 180×320 logical pixels, scaled up by whole numbers.

## Run it

```
npm install
npm run dev          # opens on your computer and on your phone over the same Wi-Fi (use the "Network" address)
npm test             # all tests
npm run check:content  # only checks the data files (broken links, missing characters, unknown art)
npm run build        # makes dist/, the playable game
```

Add `#debug` to the end of the address to get the Debug button on the title screen.

## Where things live

| Folder | What's in it |
|---|---|
| `data/` | All story content: factions, characters, weather, places, evidence, the Dry Texts (`dry_texts.json`), palaces, `dialogue/` scenes and `showdowns/`. Edit these, not the code. |
| `public/assets/` | The art pack, unchanged. `index.json` is the source of truth for every image. |
| `src/physics/` | Movement, the fixed-step loop, particles, screen shake, the sea. See PHYSICS.md. |
| `src/engine/` | Loading art, the screen and scaling, drawing helpers, buttons, saving, sound. |
| `src/dialogue/` | The dialogue runner: conditions, effects, standing. |
| `data/battle/` | Battles: party, enemies, skills, items, encounters and every balance number. |
| `src/battle/` | The battle rules (turn order, damage, statuses, weather, bosses, rewards). No drawing. |
| `src/showdown/` | The showdown runner: statements, Press, Present, composure. |
| `src/weather/` | The weather scene and the lightning/wave/glare reactions. |
| `src/game/views/` | One file per screen. |
| `tests/` | Automated checks. |
| `tools/art/` | The art toolkit from pack v5: build chibis (`build_chibis.py`), HD art, and `check_art.py`, which every PNG must pass. `references/` is for looking at only: never ship, trace or copy it. |
| `concept/` | Concept art (reference only, never in the game). |
| `docs/` | The brief as text, the art style guide and the connector notes. |
| `.claude/skills/` | The Claude art skill from the pack. |

See also: CHANGELOG.md, PHYSICS.md, WRITING_GUIDE.md.

## Android APK

```
ANDROID_HOME=/path/to/android-sdk tools/build-apk.sh
```
makes `out/DrownedDominion-v<version>.apk`. The app is a full-screen WebView (`android/`) that plays the game from files packed inside the APK, fully offline. Portrait only, screen stays on, and the back button tucks the game away instead of quitting.

**Keep `android/drowned-dominion.keystore` safe.** It is deliberately not in git (see `.gitignore`); it lives in the source zips. Put it back at that path before building an APK. Every future APK must be signed with it, or Android won't install the update over the old one (you'd have to uninstall, which wipes saves). Its password is `drowned-dominion` unless you set `DD_KEY_PASS`. Bump `android:versionCode` in `android/AndroidManifest.xml` and `version` in `package.json` for each new release.
