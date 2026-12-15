---
name: drowned-dominion-art
description: Use when creating, changing or fixing any character art, chibi sprite, animation frame, HD portrait, full-body art or concept art for The Drowned Dominion, or when Will gives art feedback ("run it back", "make X look like...").
---

# Drowned Dominion art pipeline

Will wants the art made through his design connectors where possible:

- **Pixel art:** his pixel-art creator connector.
- **Concept art and background removal:** Canva.

The Python toolkit in `tools/art/` is the fallback, and the tool for whole-cast or frame-exact work.

## Before you start
1. Read `docs/ART_STYLE_GUIDE.md` (rules and Will's feedback) and `docs/CLAUDE_CODE_CONNECTORS.md` (connector setup and workflow).
2. Run `/mcp` to see which connectors are live.
3. `pip install -r tools/art/requirements.txt` (numpy and pillow).

## Choosing the tool
| Job | Use |
|---|---|
| A new character, a new outfit or pose, or a redesign | The pixel-art connector, given the current art and concept art as references. Then fit, check and copy (connectors doc, section 2). |
| Concept art | Canva generate-image, with the prompts in `concept/concept_art.json`. |
| Removing a background from connector output | Canva's background remover, then `check_art.py`. |
| Changing every chibi, adding frames, palette swaps | The Python toolkit (below). |
| Connector output fails the checks or drifts off style, or no connector is available | The Python toolkit. |

**Every file**, from any source, must pass `python tools/art/check_art.py assets <files>` before it goes into `assets/`.

## Python toolkit
| File | What it is |
|---|---|
| `tools/art/cast.py`, `chibi.py`, `anim.py`, `build_chibis.py` | Chibi specs, builder, animation frames, batch build |
| `tools/art/hd/specs.py` | HD specs (portrait and full body). One entry per character; the Gilded Charter is done. |
| `tools/art/hd/head.py` | Shared HD head: faces, hair styles, hats, expressions (neutral, smile, angry, shocked, nervous, intense) |
| `tools/art/hd/portrait.py`, `fullbody.py`, `build_hd.py` | HD portrait (128 x 160) and full-body (128 x 300) builders, and the batch build |
| `tools/art/check_art.py` | The gate every PNG must pass |
| `tools/art/preview.py` | Contact sheet or battle mock-up, for checking by eye |
| `tools/art/references/` | Will's reference images. Use them for direction only: never ship, trace or copy them. |

Commands:
```
python tools/art/build_chibis.py assets [ids...]   # chibi sheets, merged into assets/index.json
python tools/art/hd/build_hd.py assets [ids...]     # HD portraits + full body, merged into the index
python tools/art/check_art.py assets                # checks everything listed in the index
python tools/art/preview.py sheet assets /tmp/cast.png
```
To roll the HD style out to the next faction, add its characters to `tools/art/hd/specs.py`, copying the Charter entries. New hair or hat styles go in `head.py`, new outfits and props in `portrait.py` and `fullbody.py`. Open the preview PNG and look at it before you call anything done.

## Finishing a change
- The checker passes and the preview has been looked at.
- Sheet layouts and ids are unchanged, unless the index was updated to match.
- Will's feedback is logged in the style guide.
