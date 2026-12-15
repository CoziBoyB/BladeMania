# The Drowned Dominion: art style guide

This is the art direction Will (the game's creator) has signed off on, plus every piece of feedback he has given so far. Read it before you draw or change any art. If a new request clashes with something here, the newest request wins. Write the change into the feedback log at the bottom.

## 1. The art layers

| Layer | Where it is used | Size | Look |
|---|---|---|---|
| **Chibi sprites** (`chibi_v4`) | Battle screen, field and town walking, menus | 52 x 58 canvas, 56 x 60 sheet cells | Quirky, funny, big-headed, crisp dark outline |
| **HD portraits** | Dialogue and showdown scenes | 128 x 160 (wider frame for big poses) | Ace Attorney DS-level detail: fun but semi-serious |
| **Full-body art** | Character select, Dry Texts entries, cutscenes, menus | 128 x 300 | The HD portrait style, head to toe, with a signature prop |
| **Concept art** (`concept/`) | Reference for designers only, never in the game | Painted, 9:16 | AI-painted through Canva |

Everything in the game is pixel art. Make it with Will's pixel-art connector or the Python toolkit (`tools/art/`); `docs/CLAUDE_CODE_CONNECTORS.md` says which to use when. Whatever made it, every file must pass `tools/art/check_art.py`. Painted concept art is for reference only: never ship it, and never trace it into sprites.

## 2. Chibi rules (current target)

The reference is a sheet of crisp chibi RPG sprites (see `tools/art/references/chibi_style_reference.png`). Will asked for that feel, at a slightly larger size.

- **Proportions:** the head is about 60% of the figure's height. The body is small and the legs are stubby, with boots. Keep it quirky and funny. Do not make realistic or slim versions.
- **Outline:** one dark ring (`#120e18`) around the whole silhouette. Between parts (hair and face, coat and shirt), use a darker shade of the top part's colour, not pure black.
- **Light:** from the top-left. Each colour gets base, shadow, deep shadow and highlight. Shadows shift toward purple. Highlights are warm. There is no dithering or noise on chibis.
- **Skin:** warm shadows (rose and red), never grey.
- **Eyes:** 3 x 4 px, set wide apart, with a dark lash row, a coloured iris, a dark pupil column, a white glint on the outer upper corner and a lighter iris base. Variants:
  - `wide`: innocent characters.
  - `half`: tired, sly or smug characters.
  - `glow`: Halcyon and sea-touched characters.
  - `hurt` (> <) and `ko` (x x): animation frames only.
- **Hair:** chunky zigzag fringe, with a shine band across the crown. Every character needs a readable silhouette (hat, hair shape or prop), so the cast can be told apart in black.
- **Props:** every character holds a signature prop in the screen-left hand, which is the side facing the enemy.
- **Masks and helmets** (the Emissary, the Brass Steward) show pain by changing visor colour.
- **Faction colours:**
  - Sunken Throne: crimson `#9a2c34`, bone `#e4dac2`, gold `#e2b23a`.
  - Tidewardens: teal `#24706f`, sea-glow `#7ef0e6`.
  - Gilded Charter: navy `#2e4078`, brass and gold.
  - Halcyon: white `#eef2f5`, sky `#7cc8f4`.

## 3. HD portrait rules

- These are drawn larger than the frame and then fitted to it, with smooth curves, so the edges look clean.
- **Arms** have a real upper arm and forearm. Crossed arms hang from the shoulders, with the forearms crossing and the gloves tucked in. Each folded arm (upper arm and its forearm) is one shape with no seam at the elbow. The torso sits inside the arms, so nothing bulges past them at the sides: Will said the bulges made it look like four arms. A pointing arm extends level with the shoulder, on a wider frame. Never draw short stubby arms.
- **Faces** use warm skin shading via `f.skin()`. Avoid grey or blotchy patches, because they read as dirt. Keep only a small shadow under the lip and the shadow the hat casts on the forehead.
- **Detail:** lashes, a three-tone iris with two highlights, hair strands and a shine, stitching, button and goggle glints, and a gentle dithered gradient down the coat.
- **Frames per expression:** base, blink and talk.
- **Expressions:** neutral, smile, angry, shocked and nervous, plus an intense showdown pose per character:
  - Hale points;
  - Abernathy clutches his ledger;
  - Juno shoulders her belaying pin;
  - Hadiza raises her wrench;
  - Krell draws his pistol;
  - Ottilie opens her fan.
- **Builder:** `tools/art/hd/` draws every portrait and full-body figure from one spec per character. The Gilded Charter is done; the other factions are next.

## 4. Battle screen (Final Fantasy IV style)

- The party stands on the right, facing left. Enemies stand on the left and are mirrored.
- Menu and HP boxes sit along the bottom.
- Weather effects (lightning, waves, sun glare) hit characters and swap in reaction frames; the effects art is already in `assets/effects`.

## 5. Things Will did not like (avoid)

- Stubby or wrongly proportioned arms on portraits.
- Chunky or chubby side-profile sprites. If you ever need a side view, make it a real scaled-down side view, not a squashed front view.
- Grey, blotchy face shading.
- Slim, realistic battle sprites. He tried those and went back to chibi because chibi "made it feel quirky and funny".

## 6. Reading Will's feedback

| Will says | Meaning |
|---|---|
| "real", "type shi", "valid" | He likes it. Keep it. |
| "run it back" | Redo it. |
| "push it further", "test your limits" | More detail and definition, same style. |

## 7. Feedback log (newest last)

1. **Portraits:** Ace Attorney DS character detail. **Battles:** Final Fantasy IV layout.
2. Push the pixel art further: larger, better definition, smoother edges, better clothing and body definition.
3. Arms need correct proportions. Side-profile chibis read as chubby.
4. Improve further. Bring back chibi (quirky and funny), at a high level of definition.
5. Rework the chibi style to match the crisp chibi reference sheet, slightly larger. This is the current `chibi_v4`, done for the whole cast.
6. Give Claude Code the tools and resources to rework designs as needed. This toolkit is the result.
7. Make the high-detail portraits, one faction at a time, starting with the Gilded Charter. Add high-res full-size characters, both as pixel art (in the game style) and as AI-painted concept art.
8. Claude Code should design with Will's connectors (his "pixel art creator", plus Canva), not only through Python code.
9. The bulges at the sides of folded-arm portraits made them look like four arms. Fixed: each arm is one streamlined shape, and the torso is narrower in that pose.
