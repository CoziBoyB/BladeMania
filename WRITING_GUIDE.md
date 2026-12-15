# Writing guide: adding dialogue

All story lives in `data/`. You never need to touch code to add a scene.

## A scene file
Make `data/dialogue/<scene_id>.json`. The file name must match `"id"`.

```json
{
  "id": "dock_gossip",
  "title": "Gossip on the dock",
  "draft": true,
  "location": "low_saltmarrow_harbour",
  "weather": "rain",
  "start": "g1",
  "nodes": {
    "g1": { "speaker": "marla", "expr": "smile", "text": "Back again, {captain}?", "next": "g2" },
    "g2": {
      "speaker": "marla", "text": "Heard anything about the Patience?",
      "choices": [
        { "text": "Only that she left in a dead calm.", "if": { "flag": "heard_patience" }, "next": "g3",
          "effects": [{ "standing": { "faction": "wardens", "delta": 5 } }] },
        { "text": "Not a thing.", "next": "g4" }
      ]
    },
    "g3": { "speaker": "marla", "expr": "shocked", "text": "A calm? In this harbour?", "effects": [{ "setFlag": "marla_curious" }], "next": "g4" },
    "g4": { "speaker": "narrator", "text": "She goes back to her nets.", "effects": [{ "end": true }] }
  }
}
```

## Lines (nodes)
- `speaker`: a character id from `data/characters.json`, or `narrator`.
- `expr`: neutral, smile, angry, shocked, nervous (Halcyon characters only have the five conversation ones). Leave it out for neutral.
- `text`: `{captain}` becomes the player's name.
- `next`: the next node. Or a list, where the first whose `if` passes wins:
  `"next": [{ "if": { "evidence": "almanac" }, "to": "x" }, { "to": "y" }]`
- `choices`: buttons. Each has `text`, optional `if`, optional `effects`, and `next`.
- `react`: force a weather hit on this line: `"lightning"`, `"wave"` or `"glare"`. `quip`: true to have them say their quip.

## Conditions (`if`)
`flag`, `notFlag`, `evidence`, `notEvidence`, `standing: {faction, min, max}`, `weather` (one or a list), `home`, and `all` / `any` / `not` to combine them.

## Effects
`setFlag`, `clearFlag`, `giveEvidence`, `takeEvidence`, `standing: {faction, delta}`, `unlockDryText` (a Dry Texts entry id like `dt_greaves`; the old name `unlockCodex` still works), `weather` (change the sky), `goto` (another scene), `startShowdown` (a showdown id), `startBattle` (a battle id from `data/battle/battles.json`), `end`.

## Presenting evidence in a conversation (`present`)
Any line can accept evidence. While that line is showing, the player taps **Evidence**, picks an item and taps **Present**. "MARK THIS!" slams on, then:
```json
"h17": { "speaker": "wardens_harbourmaster_greaves", "text": "...",
  "present": [{ "evidence": "almanac_calm_page", "next": "h17a", "effects": [{ "setFlag": "showed_greaves_page" }] }],
  "next": "h18" }
```
- `evidence` can be one id or a list. `effects` is optional.
- Present anything that has no rule and the speaker brushes it off with a line from `presentFallback` in `data/evidence.json` (`{name}` and `{evidence}` are filled in), then the same line shows again. Nothing is lost.
- Only put a rule on a line *after* the player can hold the item, or it can never fire.

## Showdowns (`data/showdowns/<id>.json`)
A showdown is a testimony fight: the witness gives statements, the player Presses them for more, or Presents the evidence that contradicts one. Start one from a dialogue line with `{ "startShowdown": "greaves" }`.

```json
{
  "id": "greaves", "title": "Greaves at the Tide-Moot", "draft": true,
  "setting": "tide_moot", "location": "low_saltmarrow_harbour", "weather": "overcast",
  "witness": "wardens_harbourmaster_greaves", "judge": "warden_ilse_varr",
  "composure": 5,
  "intro": [{ "speaker": "warden_ilse_varr", "text": "The Moot will hear it." }],
  "rounds": [{
    "id": "r1", "title": "The Patience departs",
    "statements": [
      { "id": "s1", "text": "She left at dusk, under sail.",
        "press": [{ "speaker": "wardens_harbourmaster_greaves", "text": "Saw her go myself." }] },
      { "id": "s2", "text": "A fair wind took her out.",
        "press": [{ "speaker": "wardens_harbourmaster_greaves", "text": "A good stiff breeze." }],
        "contradiction": { "evidence": "almanac_calm_page",
          "lines": [{ "speaker": "wardens_harbourmaster_greaves", "expr": "shocked", "text": "...that page proves nothing!" }] } },
      { "id": "s3", "text": "Nobody else was on the water.",
        "press": [{ "speaker": "wardens_harbourmaster_greaves", "text": "Well... Kio's tug, maybe." }],
        "pressEffects": [{ "giveEvidence": "greaves_log" }],
        "reveals": "s3b" },
      { "id": "s3b", "hidden": true, "text": "The tug went out after. Not with her.",
        "press": [{ "speaker": "wardens_harbourmaster_greaves", "text": "That's all." }] }
    ]
  }],
  "wrong": [[{ "speaker": "warden_ilse_varr", "text": "That has nothing to do with it." }]],
  "win":  { "lines": [ ... ], "effects": [{ "setFlag": "greaves_confessed" }, { "goto": "tidemoot_after" }] },
  "lose": { "lines": [ ... ], "effects": [{ "goto": "tidemoot_after" }] }
}
```
(Shortened; see `data/showdowns/greaves.json` for the full thing.)
- `setting`: `tide_moot` (Wardens), `tribunal` (Throne), `arbitration` (Charter). It names the top bar.
- Each round needs 3–6 visible statements and at least one `contradiction`. A right present moves to the next round, or wins after the last one.
- Every statement needs `press` (what the witness says when pressed). Optional `pressEffects` run on pressing (for example `giveEvidence`); `reveals` uncovers a `hidden` statement right after it.
- `contradiction`: the evidence (one id or a list) that breaks this statement, the `lines` that follow, and optional `effects`.
- Each round can have its own `intro` lines.
- `wrong`: sets of lines for wrong presents, used in turn. Each wrong present costs 1 composure; at 0 the `lose` branch plays. Losing is a story branch, not a game over.
- Lines inside a showdown use the same `speaker`, `expr`, `text` as dialogue.

## Dry Texts (`data/dry_texts.json`)
The in-world codex is called **the Dry Texts** (Libri Sicci). Entry ids start `dt_`. `unlockedBy` is `flag:<id>`, `evidence:<id>`, or a list; `redactions` hide a phrase until a flag is set (`{ "text": "Harbour log: false.", "liftedBy": "greaves_confessed" }`). New entries that aren't in the brief get `"draft": true`.

## Battles (`data/battle/`)
Start a fight from a dialogue line with `{ "startBattle": "smugglers_quay" }`. The battle screen opens when the player taps past that line.

`battles.json`, one entry per fight:
```json
"reef_eels": { "title": "Wrack-eels at the reef", "draft": true,
  "enemies": ["enemy_wrack_eel", "enemy_wrack_eel", "enemy_wrack_eel"],
  "backdrop": "saltmarrow_reef", "weather": "rough", "canFlee": true,
  "onWin": [{ "setFlag": "won_eels" }, { "goto": "patience_wreck" }] }
```
- `enemies`: 1 to 4 ids from `enemies.json`. Two of the same are named "Smuggler A", "Smuggler B" for you.
- `backdrop`: a place id from `data/locations.json`, or `"wreck"`.
- `weather`: changes the fight (see PHYSICS.md, Battles). Halcyon fighters ignore it.
- `onWin` / `onLose`: ordinary dialogue effects. A `goto` carries the story on. With no `onLose`, losing offers **Retry**.
- `canFlee`: running away skips the rewards but still follows the `goto` in `onWin`.
- `boss: true` shows its orders in a banner. `tutorial: true` adds a "tap Attack" hint.

The other files:
- `enemies.json`: stats (`hp`, `focus`, `power`, `guard`, `wits`, `speed`), `weak` / `resist` elements, `moves` (a list of `[skill, weight]`, add `"low"` to use it only under half HP), or for a boss a fixed `pattern` and a `phase2` pattern below half HP. `drops`: `[item, chance]`, which Garnish can steal. `xp`, `marks`.
- `party.json`: each member's stats at level 1, `growth` per level, and `skills` as `[skill, level learned]`. `start` lists who is in the party for each home faction. A `name` of `{captain}` uses the player's name; otherwise the character's name from `characters.json`.
- `skills.json`: `cost` (Focus), `target` (`enemy`, `all_enemies`, `ally`, `all_allies`, `self`, `ko_ally`), `kind`, `power`, `element`, `physical`, `status: {id, chance}`, `buff`, `desc` (shown when picked; for a boss's `telegraph` move it is the warning).
- `items.json`: `heal`, `focus`, `cure`, `revive`, `price`, `desc`.
- `balance.json`: every number. See PHYSICS.md.

All battle names and numbers are draft. Run `npm test` after a change: it checks the files and plays the whole chapter a few hundred times to make sure it can still be won.

## Dry Texts pictures
A Dry Texts entry can show a full-body figure under its text: `"figure": "charter_deckhand_juno"` (an id from the art pack's `fullbody` list).

## Rules
- New lore that isn't in the brief gets `"draft": true` so Will can review it.
- Put standing changes on **choices**, not on lines.
- Halcyon characters are never hit by weather. Forcing a react on them shows the miss instead, which is the point.
- Names: the Inkquisition (never "Inquisition"), Inkquisitor Vashti, Liquidator Krell, the Dry Texts.
- Callouts are only "AVAST!", "MARK THIS!", "BELAY THAT!".

## Check it
Run `npm run check:content`. It names the file and the field for anything broken, for example
`data/dialogue/dock_gossip.json: nodes.g2.choices[0].next: no node "g9"`.
Then jump straight to your scene from Debug → Jump to scene.
