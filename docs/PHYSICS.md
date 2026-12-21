# BladeMania physics engine — models and calibration

Status tags follow `docs/RESEARCH.md`:
- **C**: cited
- **D**: derived from cited data
- **U**: unverified handbook value
- **G**: game-balance fit tuned to the cited anchors

Units are °C, seconds, mm, wt%, HRC and ft-lb (on Knife Steel Nerds' subsize unnotched Charpy scale).

## 1. Chemistry → structure (`metallurgy.ts`)

**Carbide partitioning** (`solutionState`). Elements form carbides in a fixed order:
1. Nitrides (Nb, V, then CrN when Cr > 10)
2. MC (Nb, Ti, then 75% of V)
3. M6C/M2C (W, Mo)
4. Chromium carbides, when Cr > 3
5. Alloyed cementite

Each family dissolves according to its own window of austenitising temperature:
- MC: 1100–1350 °C, at most half dissolves
- M6C: 1000–1290 °C
- Cementite follows the Acm line, shifted down by 0.35 × Cr (up to 3% Cr)

Matrix carbon in high-Cr steels is capped at `0.02 + 0.004·(T−900)·(12/Cr)`. Volumes are converted with carbide densities. Carbide size is about 1 µm for PM steels and grows with Cr/MC/M6C volume in ingot steels. (G, built to reproduce known matrix carbon: 52100 ≈ 0.6% at 843 °C, AEB-L ≈ 0.55–0.6% at ~1050 °C, MagnaCut ≈ 0.5% with no Cr carbides.)

**Critical temperatures**: Andrews Ac1/Ac3, and Acm from the Fe–C diagram, all computed on the matrix composition (U).

**Ms**: Andrews linear formula, with the Cr term tapered above 3% (12.1·min(Cr,3) + 5·(Cr−3)) because the plain Andrews form over-predicts for stainless (U/G). Martensite fraction comes from Koistinen–Marburger, `1 − exp(−0.011(Ms − Tq))`, and cryo is partial: it is reduced by any delay and by tempering before cryo.

**Martensite hardness**: `HRC = min(68.5, 67 − 45·exp(−Ceq/0.2))`, with Ceq = C + 0.8N (G fit to the classic Krauss curve).

**Hardenability**: Grossmann ideal diameter DI with multiplying factors for Mn, Si, Ni, Cr (with diminishing returns above 1.75%), Mo, V, W and grain size (U). A quench hardens a section when its cooling time through the pearlite nose, `t = 3.6e6·t_mm/(2·h) × 1.2`, is under 1.3 × `noseTime(DI)` = `1.45·r·(1 + (r/8)²)` with `r = DI/0.35` (G). The `h` values in kW/m²K are G, ranked by KSN's nickel-ball times:

| Quenchant | h |
|---|---|
| Brine | 35 |
| Water | 20 |
| Parks 50 | 6 |
| AAA | 4.5 |
| Slow oil | 3 |
| Canola | 2.2 |
| Plate | 0.6 |
| Forced air | 0.18 |
| Still air | 0.07 |

**Quench cracking** (G): `S = (crack·(1 + 0.3·agitation))^2.4 · (C_sol/0.75)^1.5`, scaled by the section-thickness ratio, residual stress, stress risers, coarse grain, mixed expansion, low Ms and clay, and by 0.6 for an interrupted quench. The chance of a crack is `sigmoid(6(S − 1)) · (1.15 − 0.3·skill)`. The exponent on the quenchant term was 0.8 in 1.x. That made oil nearly as harsh as water, and a carefully made 1095 bowie in the recommended oil cracked in about 70% of forgings. At 2.4 the same blade cracks in about 2%, W2 in fast oil in about 13%, and 1084 in water nearly always.

Calibration anchors (C, KSN):
- 3 mm 1095 hardens in AAA.
- 6 mm 1095/W2 doesn't fully harden in Parks 50.
- Canola fails 3 mm 1084.
- D2 and A2 air-harden.

**Grain**: each steel has a coarsening temperature Tc = max(recommended austenitise + 35, 930 °C). The target grain size is `9·exp((T − Tc)/35)` µm, approached with a 240 s time constant. Forging deformation and normalising recrystallise the grain, and grain-refining cycles multiply it by 0.75. The toughness multiplier is interpolated from KSN's Caldie data: 11 µm → 1.0, 16 µm → 0.84, 45 µm → 0.24 (D).

**Tempering**: the Hollomon–Jaffe parameter `P = T_K·(20 + log10 h)`. Loss = `0.0016·(P − 7500) + 1.2e-7·(P − 10000)²` (G, calibrated on 52100 and MagnaCut tempering tables). Secondary hardening is `min(22, 5Mo + 2.5W + 8V + (Cr−3) + 0.4Co) × gauss(T, 530, 45)`. Retained austenite transforms above `205 + 25(Cr+Mo+2V+W)` °C. A single cycle that transforms more than 8% RA leaves untempered fresh martensite. The TME band is centred on 300 °C (C range 230–370) and shifts up with Si.

**Toughness**: `40·exp(−0.15(HRC−60))·exp(−k·carbideVol)`, where k is 0.10 for PM steels and 0.13 for ingot steels, and cementite counts at 30% (G). This is multiplied by the grain factor and by temper-state factors (untempered 0.3, tempered under 150 °C 0.55, TME up to 0.55), blended with pearlite (≈20 ft-lb) where hardening was incomplete, and multiplied by an inclusion factor. Results:

| Steel | HRC | Toughness (ft-lb) |
|---|---|---|
| 52100 | 61 | 29 |
| AEB-L | 60 | ~37 |
| MagnaCut | 59 | 24 |
| D2 | 61 | 8 |
| S90V | 62 | 6.5 |

These are consistent with KSN's ordering (D). K_IC = `5.5·T^0.6` (U).

**Edge retention**: the KSN regression is used verbatim (C), with carbide volumes from the partition model:

`TCC = −157 + 15.8·HRC − 17.8·angle + 11.2·CrC + 26.2·MC + 9.5·M6C + 20.9·MN + 19.4·CrN + 5·M3C`

At 30° the engine gives 1084 ≈ 290 mm, D2 ≈ 420, S90V ≈ 630 and Rex 121 ≈ 870 (KSN's estimate for Rex 121 at ~70 HRC is 1135).

**Corrosion**: PREN = Cr + 2·Mo + 10·N in solution, scored `(PREN − 9.5)/0.6` on a 0–10 scale (G, fitted to KSN's ratings: D2 ≈ 0, AEB-L ≈ 4–5, MagnaCut ≈ 7–8, LC200N/Vanax = 10).

## 2. Joining (`joining.ts`)

- **Steel to steel**: weld up to the lower burn point minus 15 °C, where burn = solidus − 40 °C and solidus ≈ 1495 − 165·C_free − alloy terms. This gives 1084/15N20 at about 1160–1300 °C (C: 1260–1290). Stainless needs a canister or inert gas (C).
- **Ti + Fe**: intermetallic severity 0.95, inert gas required (C).
- **Cu/Ag/Au + steel**: a liquid phase at the non-ferrous solidus, which causes liquid-metal embrittlement (C).
- **Non-ferrous pairs**: diffusion bond at about 0.72–0.95 × the lower melting point. Cu–Ag is capped under the 779 °C eutectic (C). Ti–Ti (Timascus) bonds at 850–1000 °C in inert gas.
- **Bond quality** = temperature factor × time × pressure × atmosphere × cleanliness × (1 − 0.85 × intermetallic), plus scatter scaled by skill. A bond below 0.75 is recorded as a hidden incomplete-weld defect.
- **Carbon equalisation** uses `τ = h_layer²/(π²·D)` with D = 2.3e-5·exp(−148 kJ/RT) m²/s (U). It is complete in seconds at weld heat, as cited. San-mai migrates only near the interface.

## 3. Cutting and failure (`testgrounds.ts`)

- **Sharpness**: apex radius r (µm) is set by grit (`420/grit^0.93`), stropping (×0.6) and consistency. The floor is `0.05 + 0.04·carbideSize + 0.03·max(0, 55 − HRC)`. BESS = `450·r^0.9` (G, matching the cited anchors: razor ≈ 50, dull > 1000).
- **Cut energy** (Atkins energy-balance form, C):
  - Energy needed = `Gc·area·(0.6 + 0.8(r/0.3)^0.8)·wedge` (wedge = 1 + target.wedge × (2·tan(angle/2) + thickness behind the edge)).
  - Energy available: a chop gives `½(0.35m + 0.12)v²` using the blade type's swing speed; a draw cut gives ≈ 45 N over 60% of up to 160 mm of edge. Short blades can draw-cut soft targets.
  - **Strokes** (G, new in 2.0): a cut may take up to 6 slicing strokes, or 8 blows for pine, oak and bamboo; `strokes = ceil(needJ/availJ)`. Everything else still gets one go. The through rate is multiplied by `strokes^−0.4` in the score, so one clean pass is worth more than several. Before this, only single-stroke cuts counted, and a textbook gyuto scored 0/80 on beef. The beef target's cutting energy moved from 2 to 1.2 kJ/m² (G) in the same change.
- **Blunting**: `r = r0 + (2.2 − r0)·(cardEq/TCC)^0.6`. cardEq accumulates abrasiveness × sliding depth, relative to the CATRA card (= 1). The power law is front-loaded, matching the cited blunting data (24.6 → 74.5 → 120.2 N).
- **Edge contact**: contact stress is target hardness × 9.8 × 1.5 × load × thinness, where hard hits are grit (×0.25) or knots and bone (×2.5).
  - If `1.12σ√(πa)·√thin > K_IC`, the edge **chips**. The flaw size a is max(4 × carbide size, 12 µm), plus inclusions.
  - Otherwise, if σ exceeds the local yield (3.2·HV × 0.85), the edge **rolls**.
  - Soft spots, decarb skin, grinding burns and cladding at the edge lower the local hardness.
- **Body**:
  - Flat bending σ = M/Z, with Z for a wedge section; edge-wise bending for spine whacks.
  - A chop that cuts through only transmits the cutting force. One that stops short spreads its energy over at least 15 mm.
  - If `1.12σ√(πa_max) > K_IC,spine`, the blade **snaps**, where a_max is the largest crack-like defect (quench crack, cold shut, incomplete weld, stress riser…).
  - If σ exceeds yield, the blade takes a **set**; if the plastic strain exceeds ductility, it cracks and breaks.
  - The 90° flex test imposes a surface strain of t/(2R) with R = 2L/π, so a through-hardened blade snaps and a soft-spine blade passes, as the ABS test intends.
- **Reveal rules**: each event type reveals only the defect kinds that physically cause it (see `runTest`). Teardown reveals everything.

- **Pry and spine-whack verdicts** (changed): these used to fall through to the cutting verdict ("0/3 clean cuts", score ≈ 45 even when the blade passed). They now score `100 × flex-ok/reps`, minus 25 if any rep took a permanent set (G). A break still scores 0. No physics changed.

## 4. Reactions: smelting and combos (`reactions.ts`)

`smelt(charge, params)` melts **any** charge (any materials, any masses) and returns a new alloy registered through `customAlloy`, so it works everywhere. There are no recipe tables. Each effect is a rule about elements, base metal or melting point.

- **Mass balance**: each element is tracked in kg. The base metal is the largest metallic mass.
- **Melting range**:
  - Ferrous: solidus from `solidusC()`, liquidus = solidus + 45 + 30·min(C, 2) (D, Fe–C diagram slope).
  - Non-ferrous: solidus = 0.97 × the mass-weighted mean of the parts' solidus; liquidus = mean + 0.25 × (highest part solidus − mean) (G).
  - Below the solidus nothing melts (`material: null`). Between solidus and liquidus the melt is "mushy" and every rate below is scaled by the liquid fraction.
  - The furnace temperature scatters by `N(0, 25·(1 − skill))` °C (G).
- **Carburising**: Fe, Ni and Co dissolve carbon up to saturation, Csat(Fe) ≈ 1.3 + 0.00257·T wt% (C, Fe–C liquidus/graphite line); Ni and Co are capped at 2% (U).
  - Charcoal dissolves at 65% efficiency with τ = 15 min (G).
  - A graphite crucible closes half the gap to saturation with τ = 90 min (G).
  - This is the wootz route.
- **Selective oxidation** in Ellingham order, Al > Ti ≈ Zr > Si > V ≈ Mn > C > Cr > … > Fe (C for the order; G for the rates, per hour at 1550 °C).
  - Loss = `1 − exp(−k·A·e^{(T−1550)/220}·h)`.
  - Cover factor A: open = 1, glass flux = 0.32, argon = 0.06, vacuum = 0.015 (G).
  - Molten glass in the charge floats up and counts as a flux cover.
  - Ferro-silicon multiplies A by 0.55 and leaves +0.35% Si; aluminium multiplies by 0.35 and leaves +0.06% Al (U, typical deoxidiser residuals).
  - Oxide mass = 1.45 × the metal lost (D).
- **Volatiles**:
  - Zn boils at 907 °C (C) and leaves even under a cover.
  - Mn, Cu, Ag and Sn evaporate only under vacuum (C trend; G rates).
  - Argon halves the rate.
- **Crucible erosion**: clay sheds silicate grit above about 1600 °C, rising smoothly to 1750 °C (U).
- **Ceramics** never dissolve; they ride along as lumps. Glass that melts floats off as slag.
- **Slag that stays in the ingot (hidden)**: retained oxide = oxide × (0.06 + 0.5·e^{−min/(18 + 10·skill)}), × 0.55 under glass flux, plus 60% of crucible grit and any lumps (G).
  - It is stored as `castSlag` (0..1) on the new material and is **never shown**.
  - When a billet is made from that alloy, `createBillet` plants a hidden `inclusions` defect (stage "smelt") of severity `castSlag·√fraction`, with flaw size 0.2 + 1.5·slag mm. Re-welding does not clear it.
  - It reveals through chips, snaps and teardown, like any inclusion.
  - The skimmed slag (kg) **is** shown, because the smith sees it come off the top.
- **Non-ferrous melts** get rule-of-mixtures density, melting point, E and CTE. Their fixed hardness is the mass-weighted HV × 1.25 for a true alloy (solid-solution strengthening, G).
- **Log**: actions only ("Fired to 1560 °C under a glass-flux cover…"). The banned-word test covers smelting.

`analyzeCombo(ids)` describes any stack of 1–n materials for the Combo Lab and the Combo Book:

- **Interfaces**: every neighbour pair, plus last against first when there are more than 2 layers (restacking puts every layer next to every neighbour). Each interface goes through `analyzeJoin`.
- **Weld window**: the intersection of all the pair windows. If it is empty, the method becomes "impossible".
- **Etch contrast**: spread of `etchTone()` (Ni = 1, Cu/Au = 0.55).
- **Carbon migration**: spread of carbon between the steels and the equalised mean (§2).
- **Interface stress**: σ = E·ΔCTE·ΔT/(1 − ν)/2, with ΔT from the weld heat down to 25 °C and ν = 0.3 (D, bimetal mismatch).
  - Delamination risk = smoothstep(0.35, 1.3, σ / weakest yield) (G).
- **Name, score and rarity** are pure functions of the chemistry and an FNV hash of the order-free key, so the same stack always gets the same name.
- **Combo space**: `comboSpace(82, 4)` = 1,840,941 distinct stacks of up to four. Every smelted or invented alloy adds to it.
- **Predictions**: `predictCombo()` forges a textbook blade and returns `appraise()`, so it is as blind to defects as the bench.

## 5. Live heat transfer (`thermal.ts`)

This drives the touch forge, quench and renderer only. The blade's true outcome is still decided by the pure steps, which receive the temperatures the player actually reached.

- **Bar in air**: radiation (ε = 0.8, U; σ_SB, C) plus natural convection h = 6 + 1.3·ΔT^{1/3} W/m²K (U), from both faces.
  - ρ = 7850 kg/m³ (C).
  - c(T) = 450 + 0.28T J/kg·K, plus a 520 J/kg·K Gaussian Curie peak at 750 °C (D, handbook curve).
  - A 6 mm bar loses about 10 °C/s at 1100 °C and about 3.6 °C/s at 800 °C. A forge at 1300 °C brings it from cold to 1100 °C in about 45 s. The touch forge runs at 3× game speed.
- **Incandescence**: Planck spectrum → CIE 1931 colour matching (Wyman–Sloan–Shirley fit, C) → linear sRGB. Luminance is reported relative to 1300 °C and is zero below 400 °C. It sets the emissive glow, bloom and slider swatches.
- **Quench**: lumped capacitance for the edge and the spine section, each with its own thickness. Effective h (W/m²K) = `QUENCH_MEDIA.h` × 1000 × (1 + 0.6·agitation), in three stages:
  - **Vapour**: above Leidenfrost + 160·agitation, h × clamp(1 − 1.5·vapor·(1 − 0.7·agitation), 0.18, 1) × 0.55.
  - **Nucleate boiling**: h × 1.35.
  - **Convection**: h × 0.10–0.14 for oil and water.
  - Bath, boiling and Leidenfrost temperatures per medium are U; the stage factors are G, tuned so the 700→500 °C time matches the order of `coolingTimeS()`.
  - Salt, plates and air have no boiling stage.
- **Touch quench → `quench()` params**:
  - `straightEntry` = 1 − (mean |tilt| while entering)/35°.
  - `agitation` = 0.15 + 0.35 × swirl reversals per quench-second (clamped 0..1).
  - `interrupted` = lifted above half depth after 0.8 s.
- **Touch hammering → `forgeToShape({ heatLog })`**: each heat is `{ peakC, strikeC }`.
  - The bar soaks 15 s at its peak (grain growth and burning are judged there) and is then worked at its coldest strike temperature (cold-work cracking is judged there).
  - Plain numbers are still accepted. The slider path is unchanged.

## 6. Hand folding and surface evidence (`forge.ts`, `inspect.ts`)

### Fold actions (`restack({ folds })`)
Each hand fold is `{ alignment 0..1, tempC, cutOffset? }`. `misalign = 1 − alignment`.
- **Cold-shut chance per fold**: `p = 0.08·(1−skill)·atmo·(1.3−clean) + 0.55·misalign^1.5·(1.1−skill)` (G). A square fold adds nothing. At skill 0.5, a fold 40% off square adds about 0.08.
- **Seam size**: severity `U(0.3, 0.8) + 0.3·misalign`; flaw `U(1, 4) + 3·misalign` mm (G). Above 30% misalignment the lip sits at the edge, where cuts load it.
- **Pattern drift**: `drift += 0.45·misalign + 0.25·clamp(2·|cutOffset|)` (G, clamped 0..1). Drift steps and wanders the layer lines in `patternCoord`, by up to about ±0.12 of the pattern coordinate at drift 1. It is cosmetic: it is the visible record of sloppy folding and has no strength effect.
- Weld heat per fold uses `tempC` through the same window check as `forgeWeld`.

### Bevel skew (`roughGrind({ symmetry })`)
`geometry.bevelSkew = 1 − symmetry`. The renderer widens one bevel ×(1 + 1.1·skew) and narrows the other ×max(0.3, 1 − 0.6·skew). It is the visual counterpart of the existing `wander` rule.

### Surface signs (`surfaceSigns(blade)`, render-only)
Physical evidence a player could see with a loupe. It never names a defect, so design rule 2 holds: the bench card stays blind, and only Test Grounds events reveal and name flaws.
| Defect | Mark | Strength |
|---|---|---|
| quench / forging crack, twist tear | hairline | severity × (0.35 + 0.65·etched) |
| cold shut | seam along the layers, length ≈ 6·flawMm | severity × (0.25 + 0.75·etched) |
| incomplete weld, non-bonding | 1–3 broken seams | severity × (0.3 + 0.7·etched) |
| inclusions | dark specks | severity × (0.3 + 0.7·etched) |
| grinding burn | temper-colour rings at the edge; colour = heatColor(260 + 120·severity) | severity × (1 − 0.4·etched) |
| burnt (overheated) | pitting | 0.4 + 0.6·severity |
| liquid-metal embrittlement | hairline | severity × (0.2 + 0.8·etched) |
`etched` = `finish.etchDepth`. Etching makes layer-line defects far plainer, which is why smiths etch a test coupon (C, qualitative). A burn's colour is polished off partly by etching.
`warpMm` and `patternDrift` are passed through for the renderer. Positions come from `defectSpot()`, which uses the defect's location band and a seeded `Rng`, so a defect always shows in the same place.

## 7. Gel dummy (`strikeDummy`, `testgrounds.ts`)

A lethality test on a ballistic-gel head and torso. Each zone is a stack of layers the blade must get through, with blood pockets at set depths.
| Zone | Layers (mm) | Pockets (depth mm, weight) |
|---|---|---|
| head | skin-sim 3, scalp gel 5, synbone skull 6, brain gel 90 | temple artery 4 (0.25), brain 22 (1) |
| neck | skin 2, gel 40, vertebra (synbone) 14, gel 30 | jugular 12 (0.8), carotid 22 (1), windpipe 30 (0.4), spine 50 (1) |
| chest | skin 2, gel 12, rib (synbone, hit chance 0.55) 8, gel 110 | lung 28 (0.5), heart 48 (1), aorta 70 (1) |
| belly | skin 2, gel 140 | gut 25 (0.3), liver 45 (0.6), aorta 100 (1) |
Layer depths are G, shaped on adult anatomy. Lethality = 100·min(1, Σ weights of pockets reached) (G).

- **Targets**: `gel` = FBI-style 10% gelatin, gc 2 kJ/m² (G, tuned so a 45 J stab from a pointed knife reaches ~60–90 mm, in line with HOSDB/NIJ stab energies of 24–65 J, C). `skin-sim` gc 5 kJ/m², 2 mm (G). `synbone` gc 12 kJ/m², 6 mm, HV 50, density ~780 kg/m³ (Synbone-type bone simulant; gc G, tuned so a kitchen knife does not slash through a skull but a 1.7 kg felling axe chops through).
- **Energy**: stab = 45 J × power (C range above). Slash and chop use the chop model `½(0.35m + 0.12)v²` × power with v ≥ 9 m/s (slash) and ≥ 8 m/s (chop) (G).
- **Cost to cut** per mm of a layer: `gc·1000·engaged·1e-6·sharpF·wedgeF` J, with engaged = min(0.6L, 140 mm) for slash, min(0.4L, 90 mm) for chop. Sharpness and wedge factors are the same as `cutOnce`.
- **Stab resistance**: skin 25/pf N (skin puncture ~23–25 N with a sharp point, C), gel (20 + 1.5·min(width, 60))/pf N, bone 3000/pf N (skull fracture ~2 kN, C; raised for a blade edge, G). `pf` = `pointFactor(type)`: 1 needle points, 0.8 most knives, 0.55 sheepsfoot/kukri, 0.15 cleaver/nakiri, 0.1 axes (G). Depth is capped at 0.95 × blade length.
- **Bone contact** runs one `cutOnce` against the synbone target, so chips, rolls, cracks and snaps happen and reveal defects exactly as on any other test. Gel layers wear the edge through `wearBy`.
- **More zones (all G, adult anatomy rounded)**: shoulder (skin 2, gel 14, collarbone 11 at 0.65 chance, gel 70), upper arm (2/32/bone 10/34), forearm (2/14/bone 9 at 0.85/26), thigh (2/58/bone 16/62), lower leg (2/5/bone 13/75). Neck and limbs report `severed` when an edge cut passes every layer.
- **More attacks (G)**: `draw` swings at 0.75× speed but costs 45% less per mm in soft layers (HV < 40) because it saws; `lunge` is a two-handed 90 J stab; `twist` is a stab that also opens pockets within 12 mm of where the point stopped.
- **Outfits (G)**: leather jacket 2 mm, gambeson 12 mm linen (`linen` target, gc 9), mail 3 mm over 8 mm linen, worn on the torso, arms and legs. Stab resistance in N: leather 900/pf, linen 1400/pf, mail 18000/pf (a mail link costs ~54 J, so a 45 J stab stops and a 90 J lunge gets through). Mail contact runs the normal edge-contact model, so it chips and rolls edges.
- **Bleed**: each pocket has a `flow` in mL/min, resting physiological blood flow rounded (heart 5000, carotid 400, femoral 350, brachial 100; G for how a cut translates to it). `bleed` is their sum.
- Deterministic: the session `Rng` state carries through each strike.

## 8. Blade dimensions (`blades.ts`)
Axe heads were re-cut to published sizes (C, from maker specs and museum pieces): hatchet 140×80 mm head; felling axe (Dayton) 178 mm head, 121 mm bit, 1.59–1.81 kg; Viking bearded axe 155–190 mm, 110–130 mm edge, 640–800 g; tomahawk 0.45–0.9 kg; Dane axe 280×244 mm, ~966 g; double-bit 2.1–2.4 kg with haft. `spineMm` (cheek thickness) is G, tuned so the 5160 head masses land inside those ranges: hatchet 866 g, felling 1727 g, bearded 747 g, tomahawk 658 g, double-bit 1643 g, Dane 1012 g. Pine-chop scores for the axes moved to 37–47 (previously the bearded axe was over twice its real weight).

The material picker shows each material's melting (solidus) point from `solidusC()`, rounded to 5 °C, so it matches what the forge uses.

## 9. Famous blades (`famous.ts`)
Ten blades forged through the ordinary steps with a careful smith (skill 1), then set to their recorded or typical size. The first attempt without a planted defect is kept (up to 12). Nothing about a blade's fame touches the physics.
| Blade | Metal used | Basis |
|---|---|---|
| Goujian | tin bronze (12% Sn) | real alloy is bronze, higher tin at the edge (C); 55.6 cm overall, 8.4 cm hilt, 4.6 cm wide (C) |
| Tutankhamun's dagger | Gibeon meteorite | real blade is meteoric iron, ~11% Ni, 0.6% Co (C); size U |
| Ulfberht | wootz | high-carbon, low-slag steel up to ~1.2% C (C); crucible origin disputed; size U |
| Honjō Masamune | 1075 edge, 1045/1060 body, clay | folded tamahagane (C); typical katana size (U), the sword is missing |
| Bowie's knife | 1095 | size from Rezin Bowie's letter, 9¼ × 1½ in (U); steel G |
| Excalibur, Durendal, Gram, Vorpal, Harker's kukri | 3V, L6, 1084/15N20, Rex 121, 5160 | fiction: metals and sizes are G |

## 10. Difficulty (`difficulty.ts`)
Four levels (all G) set smith skill (0.9 / 0.6 / 0.35 / 0.1), hands-on tolerance (1.6 / 1 / 0.65 / 0.4), pace (0.6 / 1 / 1.15 / 1.3), guide zones, number readouts, redo, and a score multiplier (1 / 1.25 / 1.6 / 2). `stepQuality(miss)` is flat to 0.35 of a band, then falls linearly to 0 at 2 bands. Formulas are the same at every level.

## Known simplifications

- Hardness → yield and K_IC are single conversions, not per-steel data.
- Grain growth, corrosion and Ms are fitted, not computed thermodynamically.
- Pattern geometry is cosmetic apart from a small toughness factor per pattern (ladder −7%, etc.); layer count adds up to about +10% toughness (C trend).
- Target fracture energies outside wood are game-balance values (U/G in the research).
- Smelting has no thermodynamic solver: oxidation, volatilisation and carbon pickup are first-order rates in Ellingham / boiling-point order, not equilibrium calculations.
- Surface signs are drawn from defects, not simulated: a crack's path is a seeded random walk, not a fracture solution.
- The gel dummy is a layered 1-D path, not a wound-ballistics simulation: no temporary cavity, no angle of attack, no hydraulic effects.
- The live quench curve is lumped capacitance (no through-thickness gradient). The hardening outcome is still `hardenedFraction()` from §1, not this curve.
