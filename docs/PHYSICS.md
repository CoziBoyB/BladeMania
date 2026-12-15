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

## Known simplifications

- Hardness → yield and K_IC are single conversions, not per-steel data.
- Grain growth, corrosion and Ms are fitted, not computed thermodynamically.
- Pattern geometry is cosmetic apart from a small toughness factor per pattern (ladder −7%, etc.); layer count adds up to about +10% toughness (C trend).
- Target fracture energies outside wood are game-balance values (U/G in the research).
