# Designing art through connectors (Claude Code)

Will wants Claude Code to make and rework the art through his design connectors. Use them as the first choice:

- **Pixel art:** his pixel-art creator connector.
- **Concept art and background removal:** Canva.

The Python toolkit in `tools/art/` stays as the fallback and the consistency tool. Whatever made a file, it must pass `tools/art/check_art.py` before it goes into `assets/`.

## 1. Connect the tools

Run `/mcp` in Claude Code to see what is connected.

**Pixel-art creator.** Use whichever pixel-art server Will has set up. If it is not listed, ask Will which one he uses, then add it the way that server's own docs describe. Some pixel-art servers that work with Claude Code:

| Server | What it does | Notes |
|---|---|---|
| PixelLab MCP | Generates pixel-art characters, animations and tilesets from text and reference images | Needs a PixelLab account and key. Setup is at pixellab.ai/vibe-coding. |
| pixel-mcp (Aseprite) | Draws and edits sprites in Aseprite, and exports PNGs and sprite sheets | Needs Aseprite installed. |
| MakePixel | Reads and edits sprites pixel by pixel, and exports to Godot, Unity or Aseprite | Hosted. Needs a Pro plan. |

**Canva.** If Claude Code is signed in to Will's Claude account, his Canva connector may already show in `/mcp`. If not, connect Canva's MCP server by following Canva's instructions.

**Keys and secrets** go in environment variables or your user-level Claude Code config. Never put them in a `.mcp.json` or any other file in the repo.

## 2. Making or changing a character with the pixel-art connector

1. Read `docs/ART_STYLE_GUIDE.md`. The rules and Will's feedback apply whatever tool draws the art.
2. **Collect references for the connector:**
   - that character's current art from `assets/`;
   - the chibi cast sheet or the HD preview, for style;
   - the concept art (`concept/`) for costume details.
3. **Ask for the exact size and layout the game uses:**

   | Asset | Size | Layout |
   |---|---|---|
   | Chibi | 52 x 58 frame in a 56 x 60 cell | Sheet rows: idle 2, attack 3, hit 2, defeat 2 |
   | HD portrait | 128 x 160 | Rows: neutral, smile, angry, shocked, nervous. Columns: base, blink, talk |
   | Full body | 128 x 300 | One image |

   Also ask for:
   - a transparent background;
   - the faction palette (style guide, section 2);
   - a dark outline (chibis) or soft coloured outlines (HD).
4. **Save the raw output** in `art_src/<id>/`, not in `assets/`.
5. **Fit it to the game:**
   - exact size;
   - scale only by whole numbers, with nearest-neighbour filtering;
   - no blur or anti-aliasing;
   - background removed (Canva's background remover can help);
   - padded into the cell, feet on the cell's bottom row.
6. **Run the checker:** `python tools/art/check_art.py assets art_src/<id>/<file>.png`. Fix whatever it reports.
7. **Copy the file in** at the path the index uses, keeping the sheet layout identical. Update `assets/index.json` only if the size or layout changed.
8. **Show Will** the result next to the current version (`tools/art/preview.py`), and log his verdict in the style guide's feedback log.

## 3. When to use the Python toolkit instead

- Whole-cast changes: a palette shift, a new hat for everyone, or rebuilding every chibi in one go.
- Animation frames that must line up exactly with the idle frame.
- When the connector's output fails the checker or drifts from the style, or no connector is available.

The toolkit's commands are in `.claude/skills/drowned-dominion-art/SKILL.md`.

## 4. Concept art with Canva

The prompts are in `concept/concept_art.json`.

- **Generating:** use Canva's generate-image tool with the stored prompt and a 9:16 portrait aspect. Each image uses Canva AI credits.
- **Downloading:** export full-size copies into `concept/full/<id>.png`.
- **Rules:** concept art is reference only. Never ship it in the game or trace it into sprites.
- **Status:** all six Charter characters are generated.
