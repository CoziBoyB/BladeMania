# Changelog

## 0.5.0: Milestone 5 (battles) and art pack v5.1

**Milestone 5: battles**
- Turn-based battles (`src/battle/`, data in `data/battle/`): a turn-order strip, Attack / Skill / Item / Defend / Flee, tap a fighter or a name to target.
- Each faction's party: Land gets Ser Odo and Sister Mireille, Sea gets Kio and Crake, Air gets Juno and Hadiza, all with the Captain. Faction skills: Throne Smites and Litanies, Warden currents and **Read the Current** (shows what each enemy will do next), Charter contracts (**Garnish** steals items, **Collateral** trades HP for damage) and **Steward Summons**.
- Five statuses (Soaked, Singed, Dazzled, Bound, Undertow), five elements, weak/resist, buffs.
- Weather changes battles (rain soaks, storms boost storm skills, rough seas spoil aim, glare dazzles). It never touches Halcyon fighters.
- The Brass Steward boss fights by sealed orders, shows each order in a banner, and warns you before "THE CREW ARE A COST". Below half health it switches to a harder pattern.
- XP, levels and new skills, marks and item drops. Lose a fight and you can retry it.
- A new draft chapter after the Tide-Moot: the night on the docks (your recruits join, smugglers attack), a patrol, rowing out to the reef (wrack-eels), the wreck of the Patience, the Brass Steward, and the Clause Nine Order.
- Autosave at the start of each battle: Continue puts you back in the fight.
- Debug → Jump to scene now lists the battles too.
- Saves from 0.4.0 upgrade themselves (save version 3 adds the party).

**Art pack v5.1**
- HD portraits for the six Charter characters (Hale, Abernathy, Juno, Hadiza, Krell, Lady Gilt), with their intense showdown pose. Settings → **HD portraits** turns them off.
- Full-body figures in the Dry Texts (Hale, Juno, Hadiza).
- New chibi battle sprites for everyone; the wrack-eel keeps its older sprite.
- The art toolkit (`tools/art/`), the art style guide, the concept art and the Claude art skill are now in the project.
- Lady Ottilie Gilt's concept art was generated in Will's Canva, so all six Charter concepts are done.
- **New art (draft)**: chibi Captains for each faction (tricorn and cutlass in faction colours), made with the pack's toolkit. They pass `check_art.py`.

**New Dry Texts entries (draft)**: Ser Odo, Sister Mireille, Crake, Juno, Hadiza (with figures) and the Brass Steward, using the brief's character notes.

**Small decisions made without asking** (easy to change)
- The patrol you meet depends on your home: Throne players fight Charter Liquidators; Wardens and Charter players fight a Bellguard patrol.
- The party is back to full health after every fight. There are no inns yet.
- Running away earns nothing, but the story carries on.
- Someone hit by the weather drops back to their classic portrait until the HD sheets get weather rows.
- Battle backdrops are placeholders: the harbour with a quay, the reef from the pack's battle art, and a drawn wreck.
- All battle names and numbers are draft. The jar of still air is not found yet: that is Act 2.

### Android
- APK v0.5.0 (versionCode 3), same signing key: installs over 0.4.0 and keeps saves.

## 0.4.0: Milestone 4 (the Greaves showdown) and brief revisions

**Fixed**
- Evidence did nothing in conversations: you could look at it but not use it. The Evidence screen now has a **Present** button during conversations. Lines can react to a specific item (Greaves on the torn almanac page, Kio on the dry handkerchief); anything else gets a polite brush-off and the conversation carries on.
- The Halcyon Dry Texts entry could never unlock (it waited for a flag nothing set). It now unlocks when you get the almanac.

**Brief revisions (art pack v3)**
- Art pack v3 loaded: homelands, 19 animation loops, rooms, world map, palaces data.
- Latin faction names and mottos; revised mottos.
- Codex renamed **the Dry Texts** (Libri Sicci): `data/dry_texts.json`, ids `dt_*`.
- Office of the Seal → **the Inkquisition**, Inkquisitor Vashti; Enforcer Krell → **Liquidator Krell**.
- Faction UI themes: menus and buttons take your faction's colours (Throne crimson, Wardens teal, Charter navy, Halcyon white).
- Title screen cycles the three homelands; in-game menus use your homeland as the backdrop.
- Settings → **Reduce motion**.
- Saves from 0.3.0 upgrade themselves (codex ids renamed, faction filled in).

**Milestone 4: showdowns**
- Showdown engine (`data/showdowns/`): testimony, cross-examination, Press, Present, composure, hidden statements, round banners.
- Callouts: "AVAST!", "MARK THIS!", "BELAY THAT!" with shake and colour-safe versions.
- New scene: the morning after, with Kio (draft). New showdown: Greaves at the Tide-Moot (draft), three rounds. Win or lose, the story continues (draft aftermath).
- New Dry Texts entries (draft): Greaves, Kio, the harbour log, the Tide-Moot, with redactions that lift as you uncover the truth.

**Small decisions made without asking** (easy to change)
- The Tide-Moot is held on the harbour steps, reusing the harbour backdrop (draft).
- The Moon-Pool room art is saved for the palace milestone.
- Showdowns have no Menu button; the game autosaves as the showdown starts, so quitting resumes there.
- A wrong present in an ordinary conversation costs nothing; only showdowns have composure.

### Android
- APK v0.4.0 (versionCode 2), same signing key: installs over 0.3.0 and keeps saves.

## 0.3.0: Milestones 1–3 (setup, core, dialogue)

**Milestone 1: setup**
- TypeScript + Vite project; Canvas 2D at 180×320, whole-number scaling, nearest-neighbour only, dithered sea border around the play area.
- Art loads through `assets/index.json`; every file and sheet size is checked on start (0 problems with pack v2).
- Pixel test screen (Debug → Pixel test): Hale's portrait at 2×, sprites at 1×, the tall variant, and the scale in use.
- Fonts (Press Start 2P, VT323) are bundled, so it works offline.

**Milestone 2: core**
- Fixed 60-steps-a-second loop, particle pool (700 max, never grows), screen shake, springs, sea waves.
- Title screen, first-launch "reduce flashing?" question, settings (text speed, text size, reduce flashing, screen shake, colour-safe callouts, sprite style).
- Choose your colours: Land, Sea or Air, with the lead's portrait and ship, then name your Captain.
- Saving: an autosave plus 3 slots, with versioned saves that upgrade themselves.
- Standing bar (LAND / SEA / AIR / ???), tap it for tiers. Home starts at +30, others at 0.

**Milestone 3: dialogue**
- Data-driven dialogue: speakers, expressions, choices, conditions (flags, evidence, standing, weather, home faction), effects (flags, evidence, standing, codex, weather, jump to scene).
- Three faction intros, then the Low Saltmarrow harbour arrival in a storm (Greaves, Marla, Mr. Vane, Hollis). It ends at "To be continued".
- Weather reactions on portraits: lightning (struck → sooty), wave (soaked, drips), glare (squint, sometimes shielding), with optional quips. Halcyon agents are never hit: the weather misses them and a stillcharm glint shows.
- Evidence screen and Codex (voices, redaction bars, the sealed silhouette).
- Weather test scene on the title screen shows every reaction on Hale, then on Hollis.
- Debug menu (`#debug`): weather, jump to scene, give all evidence, unlock codex, standing ±10, physics overlay, pixel test.

**Small decisions made without asking** (easy to change)
- Choices appear over the bottom of the scene, so the text box keeps its size.
- Standing changes sit on choices rather than on lines, so loading a save never applies them twice.
- Repeated pop-up notices ("Codex updated" three times) merge into one.
- Placeholder sound effects are made in code until real audio exists.

### Android
- First APK (v0.3.0, versionCode 1): offline WebView wrapper, portrait, immersive full screen, screen kept on, back button minimises.
