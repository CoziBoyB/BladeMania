# Carbides, Hardness and Heat Decide Every Blade

A blade-forging physics engine can run on a small set of measurable variables. They are Rockwell hardness (HRC), carbide volume and type, inclusive edge angle, toughness (Charpy energy), and the heat-treatment history that sets all of these. The most useful single equation is Knife Steel Nerds' CATRA regression: **TCC (mm of card cut) = −157 + 15.8·HRC − 17.8·edge angle(°) + 11.2·CrC% + 14.6·CrVC% + 26.2·MC% + 9.5·M6C% + 20.9·MN% + 19.4·CrN%**. It explains about 80% of the variance in edge retention across real steels ([KSN pt 2](https://knifesteelnerds.com/2018/11/26/steel-edge-retention2/)). Toughness runs the opposite way. Crucible's own data drops from **38 ft-lb for MagnaCut to 15 ft-lb for CPM 20CV** as carbide content rises ([NSM datasheet](https://nsm-ny.com/cpm-magnacut-data-sheet/)). Process quality outweighs steel choice: 52100 gives **23–28 ft-lb with a controlled furnace heat treatment but 7 ft-lb or less from a forge heat treatment** ([KSN ratings](https://knifesteelnerds.com/2021/10/19/knife-steels-rated-by-a-metallurgist-toughness-edge-retention-and-corrosion-resistance/)). Laminates follow rules many games get wrong. Carbon equalizes between layers within seconds at welding heat, so Damascus contrast comes from nickel and manganese rather than carbon. A laminate is about as tough as its weaker steel, and titanium and copper cannot be forge-welded to steel at all. Most defects stay hidden until a specific test exposes them, which gives an idle game a natural "forge, then find out" loop. A file test finds soft or decarburized skin, a flex test finds coarse grain and untempered martensite, a chop test finds chipping, and an etch finds weld flaws. The research could not verify many handbook constants: critical temperatures, fracture toughness (K_IC), carbide hardnesses, most blade dimensions and target-material fracture energies. Those values are included below but flagged.

**How to read the status tags.** In the tables and formulas, **C** means cited to a source fetched for this research. **D** means derived by simple arithmetic or unit conversion from cited values. **U** means UNVERIFIED: a standard handbook or practitioner figure that was not confirmed in this research and should be checked against ASM handbooks, Verhoeven or MatWeb before being presented as fact. **G** means a game-design assumption, for balancing only. Any number without a citation beside it is U or G.

## Chemistry sets the ceiling across four steel families

### Compositions cluster into four families with predictable trade-offs

Blade steels fall into four families. Simple carbon and low-alloy steels run about 0.45–1.5% C with trace alloying. Japanese "paper" steels are very pure, with 0.9–1.45% C. Stainless knife steels carry roughly 12–20% Cr. Powder-metallurgy (PM) "super steels" add 3–14.5% V, and the high-speed types add tungsten and cobalt as well. Several grades are near-duplicates and can share one model: **CPM-20CV ≈ M390 ≈ CTS-204P**, **AEB-L ≈ 13C26**, and **154CM ≈ CPM-154** (the same chemistry, made by ingot or by powder). Hitachi White #1, #2 and #3 differ almost only in carbon (1.3 / 1.1 / 0.9%), so one "pure carbon steel" model with carbon as a parameter covers all three ([Ichimonji](https://global.ichimonji.co.jp/blogs/japanese-knife-steel/blue-steel-1)). Spec ranges such as 1095's 0.90–1.03% C support a "batch variance" mechanic that rolls each bar's composition inside the range.

**Simple carbon and low-alloy steels (wt%, C)**, from [AG Russell](https://agrussell.com/chart/non-stainless), [Knife Informer](https://knifeinformer.com/knife-steel-composition-chart/) and [Wikipedia](https://en.wikipedia.org/wiki/List_of_blade_materials)

| Steel | C | Cr | Mn | Si | Other | Notes |
|---|---|---|---|---|---|---|
| 1045 | 0.45 | – | – | – | – | Low-carbon tools and practice stock |
| 1060 | 0.55–0.65 | – | – | – | – | Swords and machetes |
| 1075 | 0.75–0.85 | – | 0.1–0.5 | 0.1–0.3 | – | |
| 1084 | 0.80–0.90 (Wiki 0.80–0.93) | – | 0.70–0.90 | 0.15–0.35 | – | The standard beginner forging steel |
| 1095 | 0.90–1.03 | – | 0.30–0.50 | – | – | Shallow hardening |
| W1 | 0.70–1.50 | 0.15 | 0.10–0.40 | 0.10–0.40 | Mo 0.10, Ni 0.20, V 0.10, W 0.50 | |
| W2 | 0.85–1.50 | 0.15 | 0.10–0.40 | 0.10–0.40 | Mo 0.10, Ni 0.20, V 0.15–0.35, W 0.15 | |
| 5160 | 0.56–0.64 | 0.70–0.90 | 0.75–1.00 | 0.15–0.30 | – | Spring steel |
| 52100 | 0.98–1.10 (KI 0.93–1.1) | 1.30–1.60 | 0.25–0.45 | 0.15–0.35 | – | Bearing steel |
| 15N20 | 0.75 | – | ~0.4 (U) | ~0.25 (U) | Ni 2.0 | The bright Damascus layer |
| O1 | 0.85–1.00 | 0.40–0.60 | 1.00–1.40 | 0.20–0.50 | W 0.40–0.60, Ni 0.30, V 0.30 | Oil hardening |
| 80CrV2 | 0.75–0.85 | 0.40–0.70 | 0.30–0.50 | 0.15–0.33 | V 0.15–0.25, Ni ≤0.40 | |

**Japanese Yasuki and Takefu steels (wt%, C; HRC = typical as-quenched value listed by the retailer)**, from [Ichimonji](https://global.ichimonji.co.jp/blogs/japanese-knife-steel/blue-steel-1) and [Ichimonji Super](https://global.ichimonji.co.jp/blogs/japanese-knife-steel/blue-steel-super)

| Steel | C | Cr | W | V | P max | S max | HRC |
|---|---|---|---|---|---|---|---|
| White #1 | 1.3 | – | – | – | 0.025 | 0.004 | 66 |
| White #2 (Hitachi) | 1.1 | – | – | – | 0.025 | 0.004 | 61 |
| White #3 | 0.9 | – | – | – | 0.025 | 0.004 | 55 |
| Yellow #2 | 1.1 | – | – | – | 0.03 | 0.006 | 56 |
| Blue #1 | 1.3 | 0.4 | 1.75 | – | 0.025 | 0.004 | 65 |
| Blue #2 | 1.1 | 0.35 | 1.25 | – | 0.025 | 0.004 | 61 |
| Blue Super | 1.45 | 0.35 | 2.25 | 0.4 | 0.025 | 0.004 | 67 |
| SK4 | 0.95 | 0.3 | – | – | 0.03 | 0.03 | 55 |

Blue steels are White steels at the same carbon with about 0.35–0.4% Cr and 1.25–1.75% W added. Blue Super is often said to contain molybdenum, but the retailer leaves Mo blank for every Yasuki grade. The Mo content should be treated as unknown.

**Stainless knife steels (wt%, C)**, from [AG Russell](https://agrussell.com/chart), [Knife Informer](https://knifeinformer.com/knife-steel-composition-chart/) and the [NSM MagnaCut datasheet](https://nsm-ny.com/cpm-magnacut-data-sheet/)

| Steel | C | Cr | Mo | V | Other | Working HRC |
|---|---|---|---|---|---|---|
| 420HC | 0.40–0.50 | 12–14 | 0.6 | 0.18 | Mn 0.8 | 56–58 |
| 440C | 0.95–1.20 | 16–18 | 0.75 | – | Mn 1.0 | 57–59 |
| AUS-8 | 0.70–0.75 | 13–14.5 | 0.10–0.30 | 0.10–0.26 | Ni 0.49 | 57–59 |
| AEB-L | 0.67 | 13 | – | – | Mn 0.6, Si 0.4 | – |
| 14C28N | 0.62 | 14 | – | – | N 0.11 | 57–60 |
| Nitro-V | 0.66–0.70 | 12.7–13.3 | – | 0.05–0.10 (AGR lists 0.8; the sources conflict) | N 0.10–0.12 | 62–64 (AGR) |
| 154CM / CPM-154 | 1.05 | 14 | 4.0 | – | – | 58–62 |
| VG-10 | 0.95–1.05 | 14.5–15.5 | 0.90–1.20 | 0.10–0.30 | Co 1.30–1.50 | 59–61 |
| SG2 / R2 | 1.4 | 15 | 2.8 | 2 | – | – |
| LC200N | 0.3 | 15 | 1 | – | N ≤0.5 | – |
| Vanax | 0.35 | 18.2 | 1.1 | 3.5 | N 1.55 | ~60–61 max |
| Elmax | 1.70 | 18 | 1.0 | 3.0 | – | 58–62 |
| CPM-S30V | 1.45 | 14 | 2.0 | 4.0 | – | 59–61 |
| CPM-S35VN | 1.40 | 14 | 2.0 | 3.0 | Nb ~0.5 (U) | 59–61 |
| CPM-S90V | 2.30 | 14 | 1.0 | 9.0 | – | 56–59 (AGR) |
| CPM-20CV / M390 | 1.90 | 20 | 1.0 | 4.0 | W 0.60 | 60–62 |
| CPM MagnaCut | 1.15 | 10.70 | 2.00 | 4.00 | Nb 2.00, N 0.20 | 60–63 aim |
| ZDP-189 | 3.00 | 20 | 1.40 | – | W 0.60 | 64–66 |
| H1 | ≤0.15 | 14–16 | 0.5–1.5 | – | Ni 6–8, Si 3–4.5 | Work-hardened only |

**Tool and high-speed steels (wt%, C)**, from [AG Russell](https://agrussell.com/chart/non-stainless) and [Knife Informer](https://knifeinformer.com/knife-steel-composition-chart/)

| Steel | C | Cr | Mo | V | W | Co |
|---|---|---|---|---|---|---|
| A2 | 0.95–1.05 | 4.75–5.50 | 0.90–1.40 | 0.15–0.50 | – | – |
| D2 | 1.40–1.60 | 11–13 | 0.70–1.20 | 0.8–1.1 | – | – |
| M2 | 0.95–1.05 | 3.75–4.50 | 4.75–6.50 | 2.25–2.75 | 5.00–6.75 | – |
| CPM-3V | 0.80 | 7.50 | 1.30 | 2.75 | – | – |
| CPM-4V | 1.35 | 5 | 2.95 | 3.85 | – | – |
| Cru-Wear | 1.1 | 7.5 | 1.6 | 2.4 | 1.15 | – |
| CPM-10V | 2.45 | 5.25 | 1.30 | 9.75 | – | – |
| CPM-15V | 3.4 | 5.25 | 1.3 | 14.5 | – | – |
| CPM-M4 | 1.3–1.4 | 4.0–4.3 | 4.5–5.25 | 4.00 | 5.5–5.6 | – |
| K390 | 2.47 | 4.20 | 3.80 | 9.0 | 1.00 | 2.00 |
| CPM Rex 121 | 3.4 | 4 | 5 | 9.5 | 10 | 9 |
| Maxamet | 2.15 | 4.75 | – | 6.00 | 13.0 | 10.0 |

A composition-only rule decides stainlessness: a **Cr/C ratio above about 7 means stainless**. On that rule K190 (Cr/C 5.4) is not stainless and MagnaCut (9.3) is. Steels under 3% Cr count as "low alloy", and for them carbon is "the simplest predictor of edge retention" ([KSN 2026](https://knifesteelnerds.com/2026/07/13/how-to-estimate-knife-steel-properties/)).

### MagnaCut is the only fully characterized reference steel

Only one steel came with a complete, cited set of quantitative properties: CPM MagnaCut. Its datasheet makes it the natural calibration anchor for an engine. The recommended schedule is to austenitize at **2050°F (1120°C)**, quench below 125°F (50°C), then double temper at 350°F (175°C) for at least 2 h each time. That aims for **60–63 HRC**. Soak time shrinks from 30 min at the lowest austenitizing temperature to 5 min at the highest. MagnaCut should be forged at 2100°F (1150°C) and never below 1750°F (950°C). It anneals at 1650°F (900°C) for 2 h, cooling at no more than 25°F (15°C)/h, to about 235 BHN ([NSM datasheet](https://nsm-ny.com/cpm-magnacut-data-sheet/)).

**MagnaCut hardness (HRC) by austenitize and temper temperature, plate or air quench (C)**, from the [NSM datasheet](https://nsm-ny.com/cpm-magnacut-data-sheet/)

| Temper \ Austenitize | 1066°C | 1093°C | 1121°C | 1149°C | 1177°C | 1204°C |
|---|---|---|---|---|---|---|
| 149°C (300°F) | 60.5 | 62 | 62.5 | 63 | 63.5 | 63 |
| 177°C (350°F) | 59.5 | 60.5 | 61.5 | 61.5 | 62 | 61.5 |
| 204°C (400°F) | 58.5 | 59.5 | 60 | 60.5 | 60.5 | 60.5 |
| 260°C (500°F) | 57.5 | 58.5 | 58.5 | 59 | 60 | 59.5 |
| 538°C (1000°F) | 57 | 58.5 | 59.5 | 60.5 | 61.5 | 62 |

The table shows two behaviours an engine should reproduce. The first is a **secondary-hardening branch**: at a 538°C temper, hardness climbs with austenitizing temperature until it matches the low-temper branch. The second is a **retained-austenite rollover**: hardness at the 149°C and 177°C tempers peaks and then drops at the highest austenitizing temperature. The high-temper branch costs corrosion resistance, because "tempering above 750°F (400°C) results in a decrease in corrosion resistance" ([NSM datasheet](https://nsm-ny.com/cpm-magnacut-data-sheet/)).

The same datasheet compares toughness and edge retention across the CPM family. The two columns run in opposite directions, and they are the two axes of the core trade-off.

| Steel | HRC | Toughness (ft-lb) | HRC | CATRA (% of 440C at 56 HRC) |
|---|---|---|---|---|
| MagnaCut | 62.5 / 64 | 38 / 30 | 62.5 | 135 |
| CPM 4V | 62 | 36 | – | – |
| CPM 154 / 154CM | 60 | 26 | 61 | 120 |
| CPM S35VN | 61 | 25 | 61 | 130 |
| CPM S45VN | 61.5 | 19 | 61.5 | 140 |
| CPM S90V | 61 | 17 | 61.5 | 195 |
| CPM 20CV | 62 | 15 | 61.5 | 155 |
| 440C ESR | – | – | 56 | 100 |

All values C, from the [NSM datasheet](https://nsm-ny.com/cpm-magnacut-data-sheet/).

Other measured toughness points use KSN's subsize unnotched Charpy specimen (2.5 × 10 × 55 mm, at least 3 specimens per condition). 52100 gives **23–28 ft-lb at 61–62 HRC** with a controlled furnace heat treatment. CPM-10V gives **7–8 ft-lb tempered at 400–500°F and 4–5 ft-lb at 1000°F** ([KSN ratings](https://knifesteelnerds.com/2021/10/19/knife-steels-rated-by-a-metallurgist-toughness-edge-retention-and-corrosion-resistance/)). 1.4116 (0.5% C, 15% Cr) managed only about 8 ft-lb at 57 HRC ([KSN 2026](https://knifesteelnerds.com/2026/07/13/how-to-estimate-knife-steel-properties/)). Rex 121 at about 70 HRC has the highest measured CATRA, and Maxamet also rates above 10 on KSN's scale. Nitrogen steels such as Vanax and LC200N top out near 60–61 HRC ([KSN ratings](https://knifesteelnerds.com/2021/10/19/knife-steels-rated-by-a-metallurgist-toughness-edge-retention-and-corrosion-resistance/)). KSN's per-steel 1–10 ratings for about 60 steels exist only as chart images, so a complete verified property table for every grade would need manual transcription. Commonly cited carbide volumes are **U**: 1095 about 0%, AEB-L 1–2%, MagnaCut about 10%, D2 12–14%, S30V 13–14%, 10V 15–16% (mostly MC), M390 15–17% and S90V about 20%.

### Alloying rules and physical constants still need handbook verification

The research confirmed only part of the alloying picture. The KSN regression weights carbide types by hardness. MagnaCut gets corrosion resistance at 10.7% Cr because vanadium and niobium tie up the carbon, leaving chromium in solution instead of in chromium carbides ([NSM datasheet](https://nsm-ny.com/cpm-magnacut-data-sheet/)). Over-austenitizing 52100 cuts its toughness to 7 ft-lb or less ([KSN ratings](https://knifesteelnerds.com/2021/10/19/knife-steels-rated-by-a-metallurgist-toughness-edge-retention-and-corrosion-resistance/)). The rest of the element table below is standard metallurgy but **U**.

| Element | Primary effect (U) | Knife range |
|---|---|---|
| C | Martensite hardness up to ~0.6–0.8% in solution; the excess forms carbides (more wear resistance, less toughness) | 0.3–3.4% |
| Cr | Hardenability; over ~11–12% in solution makes steel stainless; forms M7C3/M23C6 | 0.2–20% |
| V | Very hard MC carbides; refines grain at 0.1–0.5%; wear resistance at 2–15% | 0–14.5% |
| Mo | Hardenability, temper resistance, secondary hardening, pitting resistance | 0–6% |
| W | Like Mo at about half the effect per wt%; M6C carbides; hot hardness | 0–13% |
| Co | Raises Ms, reduces retained austenite, enables very high HRC in high-speed steel | 0–10% |
| Ni | Toughness; lowers critical temperatures; etch-resistant bright layer | 0–8% |
| Mn | Hardenability; lowers Ms; darkens the etch | 0.2–2% |
| Si | Solid-solution strengthening; temper resistance | 0.1–1% (H1 3–4.5%) |
| Nb | Very stable MC carbide; grain refinement; keeps Cr in solution | 0–3% |
| N | Acts like carbon in martensite; finer nitrides; pitting resistance | 0–1.55% |

For the physical constants, MagnaCut gives a cited reference set for a modern PM stainless steel: **E = 215 GPa, ρ = 7.76 g/cm³, thermal conductivity k = 18.6 W/m·K, α = 11.6 × 10⁻⁶/°C** ([NSM datasheet](https://nsm-ny.com/cpm-magnacut-data-sheet/)). Density, modulus and expansion barely vary across blade steels. Thermal conductivity varies most by family, and it is the parameter that matters for quench simulation. The per-family table and empirical formulas below are **U**.

| Family (U) | ρ g/cm³ | E GPa | k W/m·K | Ac1 °C | Ac3/Acm °C | Ms °C |
|---|---|---|---|---|---|---|
| 1045 | 7.85 | ~205 | ~50 | ~725 | Ac3 ~780 | ~340 |
| 1080/1084 | 7.85 | ~205 | ~47 | ~727 | eutectoid ~727 | ~220 |
| 1095 / W1 / White | 7.83–7.85 | ~205 | ~45 | ~727–730 | Acm ~770–800 | ~180–210 |
| 5160 | 7.85 | ~205 | ~45 | ~740 | Ac3 ~770 | ~255 |
| 52100 | 7.81 | ~210 | ~40 | ~740–750 | Acm ~790 | ~245 |
| O1 | 7.83 | ~214 | ~32 | ~720–730 | – | ~200–220 |
| 15N20 | 7.86 | ~205 | ~40 | ~710 | – | ~220 |
| Martensitic stainless | 7.7–7.75 | ~200 | ~24 | ~800–830 | – | 150–250 |
| High-alloy PM | 7.4–7.7 | ~210–230 | ~16–25 | ~800–850 | – | low; cryo often used |

The Andrews (1965) composition formulas let an engine compute these values from chemistry (**U**, wt%): **Ms = 539 − 423C − 30.4Mn − 17.7Ni − 12.1Cr − 7.5Mo**, **Ac1 = 723 − 10.7Mn − 16.9Ni + 29.1Si + 16.9Cr + 6.38W**, and **Ac3 = 910 − 203√C − 15.2Ni + 44.7Si + 104V + 31.5Mo + 13.1W**. Ms overpredicts above about 0.6% C. In high-alloy steels, Ms depends on how much carbon and chromium actually dissolve at the austenitizing temperature, not on the bulk chemistry. That dependence is what produces the MagnaCut rollover in the table above.

### Non-steel materials mostly belong off the edge

Engineering ToolBox gives cited thermal-expansion coefficients that drive mismatch stress in laminates ([Engineering ToolBox](https://engineeringtoolbox.com/thermal-expansion-metals-d_859.html)).

| Material | α (10⁻⁶/°C) C | Material | α (10⁻⁶/°C) C |
|---|---|---|---|
| Wrought carbon steel | 14.0 | Copper | 17.6 |
| Mild steel | 10.6 | Yellow brass | 20.3 |
| Martensitic/ferritic stainless | 9.9–10.4 | Phosphor bronze | 17.8 |
| Austenitic stainless 304/316 | 17.3/15.8 | Silver | 19.8 |
| Pure iron | 12.2 | Gold | 14.2 |
| Nickel 200 | 15.3 | Cobalt | 12.1 |
| Titanium | 8.6 | Tungsten | 4.5 |
| Ti-5Al-2.5Sn | 9.5 | Aluminium alloys | 23.0–23.8 |

The qualitative facts are cited. Titanium is used in diving and explosive-ordnance-disposal knives because it resists corrosion and is non-magnetic. Obsidian "chips sharper than other stones but is more brittle". "Ceramics are harder than metals but more brittle" ([Wikipedia](https://en.wikipedia.org/wiki/List_of_blade_materials)). The property table below is **U**, and should be checked before use.

| Material (U) | ρ g/cm³ | Melt °C | Hardness | E GPa | Game role |
|---|---|---|---|---|---|
| Nickel 200 | ~8.89 | ~1435–1446 | ~HRB 50–70 | ~204 | Bright Damascus shim; never hardens |
| Wrought iron | ~7.7 | ~1480–1540 | ~HB 100 | ~190–200 | Soft jacket; 1–3% slag |
| Wootz | ~7.8 | ~1150–1450 | up to ~HRC 60+ | ~200 | 1.2–1.8% C crucible steel |
| Gibeon meteorite | ~7.9 | ~1450 | soft–moderate | ~200 | ~7.9% Ni; poor forgeability |
| Ti-6Al-4V | ~4.43 | ~1604–1660 | ~HRC 30–36 | ~114 | Handles, bolsters; not an edge steel |
| Timascus | ~4.5 | ~1600–1660 | HRC ~20–36 | ~105–115 | Fittings only |
| Copper C110 | 8.96 | 1085 | ~HV 40–100 | ~117 | Mokume; guards |
| Brass C260 | ~8.53 | ~915–955 | ~HB 55–150 | ~110 | Fittings |
| Fine/sterling silver | 10.49/10.36 | 961.8/~893 | ~HV 25/70 | ~83 | Mokume |
| Stellite 6B / Talonite | ~8.4 | ~1265–1355 | ~HRC 37–47 | ~210 | Non-rusting, not heat-treatable |
| Zirconia 3Y-TZP | ~6.05 | ~2715 | ~HV 1200–1300 | ~200–210 | Ceramic blade; K_IC ~5–10 MPa√m |
| Obsidian | ~2.35–2.6 | softens ~700–900 | Mohs 5–5.5 | ~70 | Edge radius ~3 nm; shatters |

## Pattern welding runs on diffusion physics, not carbon layering

### The welding window falls as carbon rises

Forge welding needs both pieces at the same temperature inside overlapping welding ranges. The window depends strongly on carbon. Pure iron welds "nearly white hot", at 1400–1500°C. Steels at 0.2–0.8% C weld at "a bright yellow heat". Steel at 2.0% C welds at an orangish-yellow 900–1100°C. "Iron and steels can be welded together only if their carbon contents are close enough that the welding ranges overlap" ([Wikipedia: Forge welding](https://en.wikipedia.org/wiki/Forge_welding)). For the standard 1084/15N20 pair, Knife Steel Nerds puts welding at **1260–1290°C (2300–2350°F)**. Above about 1.2% C (26C3, ApexUltra) the heat should drop to **1175–1205°C** with a longer soak. Overheating fails at the grain boundaries: "The grain boundaries melt first. After the grain boundaries melt the steel will crumble during forging" ([KSN 1084/15N20](https://knifesteelnerds.com/2025/02/12/is-1084-15n20-the-best-pattern-welded-damascus/)). Flux (borax, sometimes with iron filings, or historically silica sand) "mixes with the oxides that form and lowers the melting temperature and the viscosity of the oxides" so they squirt out under the hammer. Surfaces must be "extremely clean or the metal will not join properly". Even a little copper "severely reduces" weldability ([Wikipedia: Forge welding](https://en.wikipedia.org/wiki/Forge_welding)).

These points give an engine a weld-temperature curve against carbon. The anchors are C (cited): (0% C, 1400–1500°C), (0.8% C, 1260–1290°C), (>1.2% C, 1175–1205°C) and (2.0% C, 900–1100°C). Interpolating between them is **G**. One conflict needs care. The "steel burns at about 1260°C (2300°F)" figure in forging folklore was not confirmed by any source and contradicts KSN's routine 1260–1290°C welds. The burn threshold should therefore sit *above* each steel's welding window and fall with carbon, as Kevin Cashen describes ([ABS forum](https://americanbladesmith.org/community/heat-treating-101/how-hot-is-too-hot)). It should not be a fixed number.

### Layer counts multiply, but their effects are modest

Historical pattern-welded blades typically had "less than 20" layers ([Provos](https://provos.org/p/pattern-welding-explained)). KSN tested AEB-L/154CM ladder Damascus at **25, 125, 625 and 3125 layers**. In the 3125-layer billet the layers were about 1–2 µm thick. "The higher the layer count the higher the toughness, with a fairly convincing trend," but layer count had **no clear effect on CATRA edge retention** ([KSN combos test](https://knifesteelnerds.com/2023/07/13/does-damascus-outperform-super-steels-testing-different-combinations/)). KSN's series follows **L = L₀ × m^n** (5 layers, cut into 5 and restacked 4 times, gives 3125). The general **D** form is **L = L₀ × Π mᵢ**, where mᵢ is the number of pieces restacked in cycle i. Each layer is about **t_final / L** thick, so a 4 mm blade with 300 layers has layers of about 13 µm.

Patterns come from manipulating that layer geometry. The methods are C, from [BLADE](https://blademag.com/?p=24001) unless noted.

| Pattern | Operation (engine verb) | Key parameter |
|---|---|---|
| Random | Stack flat, forge; grinding the bevels reveals natural distortion | None |
| Twist | Square the bar, knock the corners down slightly, twist near welding heat | Twists per length; each twist centres a "star". Deeper grinding enlarges the stars. |
| Ladder | Press or grind grooves across the bar, then forge flat | Pressed grooves ~2× finished thickness deep; ground grooves ~1/3 of bar thickness |
| Raindrop | As ladder, but with dimples or drilled holes | Dimple spacing |
| W's | Weld, rotate 90°, draw, cut, restack, weld; repeat | "Any layer count works" |
| Basket weave | Weld a 5–9 layer billet, quarter it, restack with alternating orientation | Repeat count |
| Mosaic (4- or 9-way) | Tile pieces into a grid | At least 16 elements for large blades; 36 or 64 for small |
| Accordion | Anneal, saw alternating triangles, flatten at welding heat | Cut depth |
| Canister / powder | Pack a can with powder, chain or bearings; seal; forge | Firms up after ~1/3 reduction |
| Chevron | Two bars twisted in opposite directions, welded side by side | Twist direction ([Wikipedia: Pattern welding](https://en.wikipedia.org/wiki/Pattern_welded)) |

Canister Damascus uses a TiO₂ correction-fluid separator so the contents do not weld to the can ([Wikipedia: Pattern welding](https://en.wikipedia.org/wiki/Pattern_welded)). Feather, explosion and Turkish-twist patterns were not documented in the sources. They read as variants of W's, split-and-wedge and multi-bar twist builds (**G**).

### Contrast comes from nickel and manganese, because carbon equalizes in seconds

The most counter-intuitive finding is the one most important to get right. Verhoeven and Clark found that **carbon diffuses evenly between the two steels until both have the same carbon content**. The equalization "would happen in seconds at normal forge welding temperatures with typical layer counts", and the measured hardness of individual layers was the same ([KSN combos test](https://knifesteelnerds.com/2023/07/13/does-damascus-outperform-super-steels-testing-different-combinations/)). Substitutional elements such as nickel and manganese diffuse far more slowly, and they survive as the visible pattern. "Higher manganese leads to darker etching": 1018 at 0.75% Mn etched dark against 1086 at 0.4% Mn. "Higher nickel seems to lead to greater contrast". Chromium at 52100's 1.5% did little, and V, W and Mo did not appear to affect the etch ([KSN 1084/15N20](https://knifesteelnerds.com/2025/02/12/is-1084-15n20-the-best-pattern-welded-damascus/)). In practice the darkest common etcher is 1.2842 (2% Mn), and 15N20 (2% Ni) or pure nickel give the bright layer.

The engine can model etch contrast as **darkness ∝ a·Mn − b·Ni**, with pure nickel left unetched and carbon ignored after welding (**G**, built from the cited direction of each effect). A qualitative contrast ranking follows from the KSN observations (**D**): 1.2842/15N20 ≈ O1/15N20 > 1084/15N20 ≈ 1095/15N20 > 80CrV2/15N20 > 52100/L6, with 1095/pure nickel giving the most contrast but a soft composite. Carbon diffusivity in austenite was not sourced. The textbook values D₀ ≈ 2.3 × 10⁻⁵ m²/s and Q ≈ 148 kJ/mol (**U**) give √(Dt) of roughly 10 µm in 1 s and 80 µm in 1 min near welding heat. That is consistent with carbon homogenizing completely in high-layer billets.

### A laminate is about as tough as its weaker steel

"The less tough steel largely dictates the toughness of the Damascus laminate." Random-pattern 1084/15N20 measured about **34 ft-lb, against 45–50 ft-lb for 15N20 alone**. 1084/15N20 still had the highest toughness of the low-alloy combinations despite visible weld flaws. Ladder patterning reduced longitudinal toughness but improved edge retention ([KSN 1084/15N20](https://knifesteelnerds.com/2025/02/12/is-1084-15n20-the-best-pattern-welded-damascus/); [KSN combos test](https://knifesteelnerds.com/2023/07/13/does-damascus-outperform-super-steels-testing-different-combinations/)). The 1095/pure-nickel billet (about 8% nickel) tested at only **51.5 HRC composite, against about 62 HRC for its 1095 layers**, yet it had the **highest edge retention of the low-alloy combinations**. Among the stainless pairs, S90V/20CV led ([KSN combos test](https://knifesteelnerds.com/2023/07/13/does-damascus-outperform-super-steels-testing-different-combinations/)).

That result implies the engine should compute edge retention from the hardness of the layer at the apex, not from a bulk indentation that averages across soft nickel (**G**, inferred). Laminate toughness can be set to roughly min(toughnessᵢ), slightly above the weaker layer (**G**, built on the cited rule). Heat treatment must satisfy both steels at once. Normalize at the higher of the two required temperatures: 26C3 needs 925°C and 15N20 needs 845°C, so normalize at 925°C. 15N20 hardens from 720°C, 1084 reaches full hardness at 732°C, and 15N20 austenitized at 1065°C (1950°F) or higher has "very poor toughness from grain growth" ([KSN 1084/15N20](https://knifesteelnerds.com/2025/02/12/is-1084-15n20-the-best-pattern-welded-damascus/)). Because carbon averages out across the layers, a hardenability mismatch between two steels is mostly a matter of Mn, Cr, Ni and Mo, not carbon (**D**).

### Colour comes from oxide thickness, on both steel and titanium

Heat colours on steel are thin-film interference from an oxide layer. The sources disagree by up to about 20°C, so an engine should choose one table and treat ±20°C as noise.

| Colour (carbon steel) | West Yorkshire Steel °C (C) | Wikipedia Tempering °C (C) | Kraemer 1983 °C (C) |
|---|---|---|---|
| Light / faint yellow | 210 | 176 | – |
| Straw | 220 | 205 (light straw) | 232 |
| Dark straw / dark yellow | 240 | 226 | – |
| Brown / yellow-brown | 250–260 | 260 | 265 |
| Purple | 270 | 282 | 277 |
| Dark blue | 290 | 310 | 293 |
| Light blue | 310 | 337 | 288 |
| Grey-blue | 320 | ≥371 | – |

Sources: [West Yorkshire Steel](https://www.westyorkssteel.com/technical-information/steel-heat-treatment/tempering-temperatures/), [Wikipedia: Tempering](https://en.wikipedia.org/wiki/Tempering_(metallurgy)), [Wikipedia: Heat coloring](https://en.wikipedia.org/wiki/Heat_coloring_of_metals).

Stainless needs far more heat for the same hues: light yellow at 290°C, brown at 390°C, magenta at 450°C, blue at 540°C and dark blue at 600°C (British Stainless Steel Association). Heat colouring is described as "non-permanent" ([Wikipedia: Heat coloring](https://en.wikipedia.org/wiki/Heat_coloring_of_metals)). Titanium colours depend on anodizing voltage. The vendor table below is approximate (C, secondary source). It implies an oxide growth of about 2.5 nm per volt (**D**).

| Volts DC | 10 | 20 | 30 | 45 | 60 | 75 | 90 | 110 | 120 |
|---|---|---|---|---|---|---|---|---|---|
| Colour | Bronze | Purple | Blue | Light blue | Yellow-green | Gold | Magenta | Cyan | Green |
| Oxide nm | ~25 | ~50 | ~75 | ~110 | ~150 | ~185 | ~220 | ~270 | ~300 |

Source: [Industrial Monitor Direct](https://industrialmonitordirect.com/es/blogs/knowledgebase/anodizing-titanium-voltage-controlled-coloring-process-for-engineers), corroborated at the endpoints by [Xometry](https://www.xometry.com/resources/machining/titanium-anodizing-colors/) (about 12 V gives bronze, up to about 100 V gives green). A common electrolyte is TSP at about 10 g/L. "Coloured Damascus" in the steel sense therefore means etch contrast plus optional heat colouring or bluing. Stainless jackets stay bright against a darker etched carbon core ([BLADE, Steel Trinity](https://blademag.com/knifemaking/steel-trinity)). Japanese kurouchi leaves the blue-black forge scale on the blade flats ([zknives](https://www.zknives.com/knives/kitchen/misc/jpnktknvterms.shtml)). Ferric chloride and coffee etch recipes, hot bluing temperatures and PVD/DLC coatings were not sourced.

### Mokume-gane lives under a 779°C eutectic ceiling

Mokume-gane laminates non-ferrous metals by solid-state diffusion at about 750–950°C, under clamping pressure in a reducing or controlled atmosphere. It was developed in 17th-century Japan for sword fittings and is credited to Denbei Shoami. Traditional metals are gold, copper, silver, shakudō, shibuichi and kuromidō. Modern makers add titanium, platinum, brass, nickel silver and karat golds ([Wikipedia: Mokume-gane](https://en.wikipedia.org/wiki/Mokume-Gane)). The defining hazard is eutectic melting. Copper and silver form a liquid at **779°C (1435°F)**, far below either metal's melting point, so any silver-bearing stack must stay under that temperature ([Ganoksin forum](https://orchid.ganoksin.com/t/shibuishi-and-shakudo-temperatures/44268)). In Pijanowski's 1977 kiln tests, fine silver layers melted at 875°C after 7 min, and a bottom silver layer "started to melt" at 790°C. The recommended copper/copper schedule was 825°C for 30 min, then 875°C for 15 min, then up to 920°C while watching for "sweating", and never above 950°C. With fine silver the schedule was 750°C for 30 min, then 790°C ([Ganoksin, Lamination by Diffusion](https://ganoksin.com/article/lamination-of-non-ferrous-metals-diffusion)). Shakudō is about 96% Cu and 4% Au; shibuichi is 25–30% Ag and 70–75% Cu ([Ganoksin forum](https://orchid.ganoksin.com/t/shibuishi-and-shakudo-temperatures/44268)). Patinas such as the traditional niiro rokushō bath give each alloy a different colour ([Wikipedia: Mokume-gane](https://en.wikipedia.org/wiki/Mokume-Gane)). The specific patina hues (shakudō blue-black, shibuichi grey-green) are **U**.

### Timascus must be bonded in an inert gas, and never touches the edge

Timascus laminates CP titanium and Ti-6Al-4V, heat- and pressure-forged inside an inert-gas-filled metal box. It was developed by Tom Ferry and Bill Cottrell from Chuck Bybee's idea (US Patent 6,857,558, 2005). "Heat produces more contrast than anodizing" for the current alloys ([KnifeArt](https://www.knifeart.com/timascus.html)). Titanium is "commonly forge welded", and the solid-state bond is often stronger than a fusion weld ([Wikipedia: Forge welding](https://en.wikipedia.org/wiki/Forge_welding)). Titanium cannot be hardened like steel, so the engine should restrict Timascus to bolsters, guards, spacers and handles (**G**). Its colour can use the anodizing table with a per-alloy offset, giving two hues per voltage (**G**). The bonding temperature, pressure and time were not disclosed in the fetched sources.

### San-mai protects a hard core; wootz grows its own pattern

Japanese clad construction puts a hard high-carbon core (*hagane*) between softer cladding (*jigane*). **Honyaki** is a single piece of hard steel. **San-mai** clads both faces but not the spine. **Warikomi** wraps the sides and spine. **Ni-mai** clads one side only, for single-bevel knives. *Kasumi* is the "mist" look of the soft cladding, *kitaeji* is multi-layer cladding, and *suminagashi* is a Damascus-pattern knife ([zknives](https://www.zknives.com/knives/kitchen/misc/jpnktknvterms.shtml)). Modern san-mai keeps the core centred. If cladding reaches the edge, sharpening exposes soft steel there. Carbon migrating from the core into a low-carbon stainless jacket leaves "a distinct crystal-like line" at the interface, and some makers add a nickel layer as a carbon barrier ([BLADE, Steel Trinity](https://blademag.com/knifemaking/steel-trinity)). European pattern welding dates to the first millennium BC. By the 6th–7th centuries thin patterned steel was laid over soft iron cores, and the practice faded by the end of the Viking Age ([Wikipedia: Pattern welding](https://en.wikipedia.org/wiki/Pattern_welded)). Kobuse, hon-sanmai and soshu-kitae sword constructions were not sourced.

Wootz needs its own crafting path, because its pattern is grown rather than welded. Ingots weighed about 2.3 kg at about 1.5% C. Genuine blades carry 1.0–1.8% C, with carbide-formers at no more than about 0.03%. About **40 ppm vanadium** is enough for banding, and about 200 ppm manganese also induces it. Genuine blades contain 40–270 ppm V. The bands sit about 42–50 µm apart, within a 30–70 µm range. The mechanism is "a carbide-banding phenomenon produced by the microsegregation of minor amounts of carbide-forming elements". Forging must stay **below Acm**: fully austenitizing just above Acm erases the bands. Cycling 50–100°C below Acm starts the bands after a few cycles, and they are **clear after 6–8 cycles** ([Verhoeven et al., JOM 1998](https://tms.org/pubs/journals/jom/9809/verhoeven-9809.html)). The numeric Acm for 1.5% C was not given. Roughly 950–1000°C is **U**.

### Some metal pairs can never be forge-welded to steel

Weld failures trace mostly to oxide trapped at the interface. Stainless is the hard case: "flux doesn't work on it", and "no oxygen can touch the stainless steel during the process". Makers seal it in stainless foil or in a TIG-welded can, and some steels are ruined by overheating "by 20 degrees" ([BLADE, Stainless Damascus](https://blademag.com/knifemaking/stainless-damascus-challenges-in-forging)). Delamination comes from dirty mating surfaces, oxygen in the forge, pinholes in MIG tack welds, and drawing the billet too far at once, "since jacket and core move at different rates". The void left behind rusts "from the inside out" ([BLADE, Steel Trinity](https://blademag.com/knifemaking/steel-trinity)).

Two pairings fail for fundamental reasons. Titanium "can easily interact with iron to form highly brittle intermetallic compounds" (FeTi and Fe₂Ti), and β-Ti + FeTi form a eutectic at 1085°C. Even industrial Ti-to-steel welding needs Cu-bronze or Ni interlayers and low heat input to keep the FeTi layer to 1–2 µm ([MDPI Metals 13(8):1338](https://www.mdpi.com/2075-4701/13/8/1338)). Copper, bronze and brass "do not forge weld readily" ([Wikipedia: Forge welding](https://en.wikipedia.org/wiki/Forge_welding)). Copper melts at 1083°C, below steel's welding heat. At 1200°C liquid copper penetrates steel grain boundaries and networks at triple junctions, with premelted boundary diffusivity about 10× the solid-state value ([MDPI Coatings 15(4):408](https://www.mdpi.com/2079-6412/15/4/408/html)). High-phosphorus wrought iron tends to shear during twisting ([Provos](https://provos.org/p/pattern-welding-explained)).

| Pair | Joinable? | Method / failure | Status |
|---|---|---|---|
| Carbon steel + carbon steel (close carbon) | Yes | Flux forge weld in the shared window | C |
| Steel + pure nickel | Yes | Ni stays bright, blocks carbon, lowers composite HRC | C ([KSN combos](https://knifesteelnerds.com/2023/07/13/does-damascus-outperform-super-steels-testing-different-combinations/)) |
| Stainless + stainless/carbon | Only sealed | Can or foil, no flux; a failed weld means scrap | C ([BLADE](https://blademag.com/knifemaking/stainless-damascus-challenges-in-forging)) |
| Carbon steel + austenitic stainless | Yes, with a side effect | Carbon migrates in and forms large Cr carbides in the austenitic layer | C ([KSN combos](https://knifesteelnerds.com/2023/07/13/does-damascus-outperform-super-steels-testing-different-combinations/)) |
| Steel + titanium | No | Brittle FeTi/Fe₂Ti; the joint shatters | C/G |
| Steel + Cu/brass/bronze | No | Cu melts below welding heat and causes grain-boundary embrittlement | C/G |
| Ti + Ti alloys | Yes, in inert gas | Timascus | C |
| Cu/Ag/Au alloys | Yes | Diffusion bond 750–950°C, kept under the eutectics | C |

Thermal-expansion mismatch adds interface stress on every heat cycle. Nickel (15.3), copper (17.6) and austenitic stainless (17.3) all expand more than carbon steel (about 11–14 × 10⁻⁶/°C) ([Engineering ToolBox](https://engineeringtoolbox.com/thermal-expansion-metals-d_859.html)). The engine can use mismatch strain **ε = Δα·ΔT** and stress **σ ≈ E·Δα·ΔT** as a delamination and warp driver (**U**: a standard form, not sourced, that ignores plasticity at forging temperatures).

## Every process step can plant a defect that only testing reveals

### The canonical sequence has twelve steps

For simple and low-alloy steels, the sourced sequence is: forge, normalize, grain refine, anneal or stress relieve, rough grind, austenitize, quench, optional cryo, temper twice, finish grind, fit the handle, then etch and sharpen.

| Step | Correct parameter (C) | Source |
|---|---|---|
| Forge | Maximum 1149°C (2100°F) when no datasheet value exists; 5160 never above 1204°C (2200°F). Cashen works at about 982°C and drops the temperature as the blade nears finish. | [KSN datasheet](https://knifesteelnerds.com/2021/03/01/how-to-use-a-steel-datasheet-to-develop-a-heat-treatment/); [ABS forum](https://americanbladesmith.org/community/heat-treating-101/how-hot-is-too-hot) |
| Normalize | 845–925°C, 10 min, air cool. High-C/Cr steels (52100, White #1, 26C3) need higher temperatures. | [KSN forge HT](https://knifesteelnerds.com/2021/09/23/how-to-heat-treat-knife-steel-in-a-forge/) |
| Grain refine | 1–3 cycles at 760–788°C or just non-magnetic, air cool, at descending temperatures (871 → 843 → 816°C) | [KSN datasheet](https://knifesteelnerds.com/2021/03/01/how-to-use-a-steel-datasheet-to-develop-a-heat-treatment/) |
| Stress relieve | 649°C, 2 h | same |
| Anneal | Heat at ≤222°C/h to 760–900°C, hold 1 h per inch (2 h minimum), furnace cool at ≤28°C/h to 538°C | [Recipes PDF](https://cdn.shopify.com/s/files/1/0675/7541/files/Common-Heat-Treating-Recipes.pdf) |
| Austenitize | Low alloy: ~5–10 min soak. High alloy: 15–30 min. | [KSN datasheet](https://knifesteelnerds.com/2021/03/01/how-to-use-a-steel-datasheet-to-develop-a-heat-treatment/) |
| Quench | Oil for low-alloy steel; plate quench at 4% Cr or more | same |
| Cryo (optional) | Immediately after the quench; ~1 h is enough | [KSN cryo pt 2](https://knifesteelnerds.com/2018/12/10/cryogenic-processing-of-steel-part-2/) |
| Temper | 2 × 2 h; three cycles if tempering above 399°C. Start at 204°C; rarely go below 149°C. | [KSN datasheet](https://knifesteelnerds.com/2021/03/01/how-to-use-a-steel-datasheet-to-develop-a-heat-treatment/) |

The starting microstructure changes the soak the engine needs. Pearlitic 52100 reaches full hardness in under 1 min at temperature, while a spheroidized structure takes more than 2 h ([KSN forge HT](https://knifesteelnerds.com/2021/09/23/how-to-heat-treat-knife-steel-in-a-forge/)). Scale and decarburization during hardening can be prevented with heat-treat foil, anti-scale coatings or salt pots ([KSN](https://knifesteelnerds.com/?p=3055)).

### Heat colour maps to forging zones

| Colour (seen in shade) | °C | °F |
|---|---|---|
| Brown-red | 600 | 1112 |
| Blood red | 650 | 1202 |
| Dark cherry | 700 | 1292 |
| Cherry | 760 | 1400 |
| Light cherry | 810 | 1490 |
| Light red | 870 | 1598 |
| Orange | ~930 (the source's 980 appears to be a typo for 1706°F) | 1706 |
| Light orange | 980 | 1796 |
| Yellow | 1050 | 1922 |
| Light yellow | 1100 | 2012 |
| White | 1200 | 2192 |

Source: [West Yorkshire Steel](https://www.westyorkssteel.com/technical-information/steel-heat-treatment/hardening-temperatures) (C).

Burning is "aggressive oxidation at the grain boundaries", not carbon burning out. Burnt steel can crumble on the anvil, and a "sparkler" marks permanent damage. Coal forges show sparks but gas forges often do not, so failure can arrive with no warning. Higher carbon lowers the melting point, so high-carbon steel burns more easily. Plain grain growth from overheating is "not the issue many believe": unless the steel is burnt, a couple of normalizing cycles fix it ([ABS forum](https://americanbladesmith.org/community/heat-treating-101/how-hot-is-too-hot)). A thin tip reaches temperature before the rest of the blade, so it is the first place to decarburize or grow grain (same source).

The engine's forging zones for simple carbon steel are **G**, inferred from the chart and cited practice. Below about 760°C the steel is too cold, and crack risk rises under the hammer. 760–870°C is light finishing only. 870–1100°C is ideal forging. Above that comes the steel-specific welding window, where scale, decarburization and grain growth accelerate if the steel is held without working. Above the burn threshold the damage is permanent and hidden until fracture. The coal-forge sparks versus silent gas-forge failure split maps directly onto a hidden-information mechanic.

### Hardening parameters by steel, and quench speeds

| Steel | Austenitize (C) | Soak | Quench | Temper | Source |
|---|---|---|---|---|---|
| 1084 | 816°C (forge test: ~752°C at non-magnetic) | n/s | Fast–medium oil | 2 × 2 h | [Alpha](https://www.alphaknifesupply.com/shop/?p=8343); [KSN forge HT](https://knifesteelnerds.com/2021/09/23/how-to-heat-treat-knife-steel-in-a-forge/) |
| 1095 | 802°C | n/s | Fast oil; water above 3 mm | 2 × 2 h | [Alpha](https://www.alphaknifesupply.com/shop/?p=8343); [KSN oils](https://knifesteelnerds.com/?p=5405) |
| 1075 | 816°C | n/s | Medium oil | 2 × 2 h | [Alpha](https://www.alphaknifesupply.com/shop/?p=8343) |
| 15N20 | 804°C | n/s | Medium oil | 2 × 2 h | same |
| 26C3 | 802°C | 10 min | Water, or Parks 50 at ≤3 mm | 2 × 2 h; just under 68 HRC as quenched | same |
| 80CrV2 | 841–879°C | 5 min | Medium oil | 2 × 2 h | same |
| 52100 | 841–879°C | 5 min | Medium oil | 2 × 2 h at ~204°C | same |
| O1 | 788–816°C | 20–30 min | Medium oil or hot oil (149–204°C) | 177–204°C, twice | same; [Recipes PDF](https://cdn.shopify.com/s/files/1/0675/7541/files/Common-Heat-Treating-Recipes.pdf) |
| 5160 / 8670 | Keep well below 843°C | – | Oil | 204°C gives 58–60 HRC | [KSN forge HT](https://knifesteelnerds.com/2021/09/23/how-to-heat-treat-knife-steel-in-a-forge/) |
| AEB-L | 1060–1079°C | 15 min at the low end, 5 min at the high end | Plate/oil/air, fast | Cryo −71°C, then ≥2 × 2 h | [Alpha](https://www.alphaknifesupply.com/shop/?p=8343) |
| 440C | 1010–1066°C | 30 min | Plate/air/oil to <52°C | ≥2 h | same |
| D2 | 996–1024°C | 30–45 min | Plate/air/gas to <52°C | 2 × 2 h at 204–538°C | same |
| CPM S35VN | 1066°C | 30 min | Plate/air/gas | 2 × 2 h at 316°C | same |
| CPM MagnaCut | 1121°C (range 1066–1204°C) | 20 min | Plate/air/gas or interrupted oil | 2 × 2 h at 177°C | same |

The magnet check is a ready-made player cue: quench once the steel is non-magnetic. Fast heating shifts the transformation a few degrees higher, long holds shift it lower, and uneven forge heating is a major source of variability ([KSN forge HT](https://knifesteelnerds.com/2021/09/23/how-to-heat-treat-knife-steel-in-a-forge/)). Lower austenitizing temperatures also gave better toughness for O1 and 1095: 774 or 802°C beat 843°C (same source).

Quench speeds come from KSN's nickel-ball test: a 12 mm Ni ball is heated to 882°C and timed until it turns magnetic at 354°C. Lower times mean faster oils ([KSN quench oils](https://knifesteelnerds.com/?p=5405)).

| Quenchant | Ni-ball time (C) | What it hardens (C) |
|---|---|---|
| Water | Fastest (not timed); hot water forms an uneven vapour jacket | Needed for W2/1095/26C3 above 3 mm |
| Parks 50 | 7–9 s | Best single oil, but did not fully harden 6 mm W2/1095/26C3 |
| Parks AAA | 9–11 s | 1095/W2 at 3 mm but not 26C3; 1084 to 62 HRC surface, 60 HRC core |
| Quenchfast | 11 s | Similar to Parks 50 on 15N20 |
| Quenchol 521 | 14–16 s | – |
| Quenchall | 26–28 s | 80CrV2 about 2 HRC low |
| Canola | Slowest oil tested | Failed on 3 mm 1084 and 6 mm 80CrV2; fine for O1 and CruForgeV |

KSN's rule is that high-hardenability steels can take a fast oil, but low-hardenability steels cannot take a slow oil. Relative quench severity, with still water at 1.0, is about 4.0 for agitated water, 2–5 for brine and 0.25–1.0 for oil ([NPTEL](https://archive.nptel.ac.in/content/storage2/courses/113101003/parts/partVI/module3/1.3.html)). The critical benchmark for plain carbon steel is **750 → 450°C in under 1 s** to avoid pearlite, with the pearlite nose near 566°C ([Wikipedia: Differential HT](https://en.wikipedia.org/wiki/Differential_heat_treatment); [KSN oils](https://knifesteelnerds.com/?p=5405)). From these results the engine can sort steels into three hardenability tiers (**G**, inferred). Shallow steels (W1, W2, 1095, 26C3) need water, or Parks 50 at 3 mm or less. Medium steels (1084, 1075, 15N20, 80CrV2, 52100, 5160) need AAA-class oil or faster; canola costs them 1–3 HRC plus a pearlite toughness penalty. Deep steels (O1, CruForgeV and the air-hardening grades) harden in any oil or a plate. Full Grossmann H tables and TTT nose times were not retrieved. The values still oil ≈ 0.25–0.3, still brine ≈ 2.0 and air ≈ 0.02 are **U**.

### Temper and austenitize data turn into lookup curves

52100's data shows how austenitizing temperature shifts the whole tempering curve ([KSN austenitizing pt 2](https://knifesteelnerds.com/2018/03/01/austenitizing-part-2-effects-on-properties/)).

| 52100 austenitize | As quenched | 170°C temper | 230°C temper |
|---|---|---|---|
| 816°C | 63 | 61 | 60 |
| 843°C | 64.5 | 62 | 60 |
| 871°C | 65 | 62.5 | 61 |

D2 gives 62–64 HRC after a 149–177°C temper, 58–60 HRC at 260–288°C, and under 58 HRC after a double temper above 510°C ([Recipes PDF](https://cdn.shopify.com/s/files/1/0675/7541/files/Common-Heat-Treating-Recipes.pdf)). Retained austenite in 52100 runs 8–17% after a 150°C temper and 0% after 230°C, while high-alloy steels need tempers above 482°C to clear it ([KSN austenitizing pt 2](https://knifesteelnerds.com/2018/03/01/austenitizing-part-2-effects-on-properties/)). The general bands from [Wikipedia: Tempering](https://en.wikipedia.org/wiki/Tempering_(metallurgy)) are: 66–148°C, stress relief only; 148–205°C, a slight hardness drop (the usual ceiling for strength tools); 370–540°C, strength traded for toughness; 540–600°C, excellent toughness at much lower hardness.

Grain size is the strongest cited toughness lever. In Uddeholm Caldie tempered at 200°C ([KSN austenitizing pt 2](https://knifesteelnerds.com/2018/03/01/austenitizing-part-2-effects-on-properties/)):

| Austenitize | Retained austenite | Grain | HRC | Toughness (ft-lb) | Multiplier (D) |
|---|---|---|---|---|---|
| 1020°C | 19% | 11 µm | 60.3 | 156 | 1.00 |
| 1050°C | 23% | 16 µm | 60.0 | 131 | ~0.84 |
| 1075°C | 28% | 45 µm | 59.7 | 37 | ~0.24 |

Hardness barely moves while toughness collapses by a factor of four. That makes over-austenitizing the ideal hidden defect: the file test passes and the blade shatters later. Caldie is a tool steel tested on a larger specimen than KSN's subsize knife coupons, so the engine should use only the multiplier column for other steels.

Differential hardening (hamon) uses clay laid thick over the spine and thin at the edge, with austenitizing at about 820–870°C. The nioi boundary zone is about 1–2 mm wide, and a 204°C temper leaves the edge near 60 HRC. Sori (curvature) forms because the edge freezes in an expanded state while the back contracts. The blade first bends toward the edge, then away. "Up to one third of all swords are ruined during the quenching process" ([Wikipedia: Differential HT](https://en.wikipedia.org/wiki/Differential_heat_treatment)). That figure is a direct balancing anchor for clay-quench failure rates.

### The defect catalogue doubles as a reveal-test map

| Defect | Engine trigger (cited cause) | Hidden until | Effect at test | Source |
|---|---|---|---|---|
| Burnt steel | Far above the welding/forging window; worse at high carbon | Sparks in a coal forge only; otherwise first fracture | Permanent brittleness; normalizing cannot fix it | [ABS forum](https://americanbladesmith.org/community/heat-treating-101/how-hot-is-too-hot) |
| Coarse grain | Overheating or long holds without deformation; over-austenitizing | Flex or fracture test (coarse, sparkly grain) | Brittle snap; 45 µm grain gives about 0.24× toughness | [KSN aust pt 2](https://knifesteelnerds.com/2018/03/01/austenitizing-part-2-effects-on-properties/) |
| Over-austenitizing | Hardening temperature too high | HRC test (low), chop test | Chipping; CruForgeV at 843°C gave under 2 ft-lb | [KSN forge HT](https://knifesteelnerds.com/2021/09/23/how-to-heat-treat-knife-steel-in-a-forge/) |
| Under-austenitizing | Too cool or too short | File test bites; likely under 50 HRC if ferrite remains | Bends and rolls | [KSN](https://knifesteelnerds.com/?p=3055) |
| Decarburization | Time at high heat with scale | File skates on the core but bites the surface | Soft edge until ground past | [KSN](https://knifesteelnerds.com/?p=3055); [Wikipedia: Forge welding](https://en.wikipedia.org/wiki/Forge_welding) |
| Incomplete weld / inclusion | Dirty or oxidized surface, no flux, Cu contamination, burnt weld | Grinding or etching shows lines or voids | Delamination under flex or impact; internal rust | [Wikipedia: Forge welding](https://en.wikipedia.org/wiki/Forge_welding); [BLADE](https://blademag.com/knifemaking/steel-trinity) |
| Slow quench | Oil too slow for the steel and thickness | HRC gradient (62 → 60 in 1084/AAA) | Soft spots; lower toughness at the same HRC | [KSN oils](https://knifesteelnerds.com/?p=5405) |
| Quench crack | Over-aggressive quenchant, section changes without radii, delayed temper, seams | Etch, flex. Temper scale on the crack face means it cracked before the temper; decarb on the face means before the quench. | Snaps at the flaw | [Production Machining](https://productionmachining.com/articles/seven-causes-for-quench-cracking-in-steel-) |
| Warp | Uneven cooling; non-vertical plunge | Visible | Out of true; may crack if straightened cold | [KSN](https://knifesteelnerds.com/?p=3055) |
| Untempered martensite | Temper skipped, or only one cycle (Caldie had ~20% untempered martensite after one temper) | Very high HRC | Glass-like chipping or shattering | [KSN cryo pt 2](https://knifesteelnerds.com/2018/12/10/cryogenic-processing-of-steel-part-2/) |
| Under-tempering | Temper too low for the steel. 5160 at 177°C had under half the toughness of 191°C; L6 gave 15 ft-lb at 149°C vs 43 at 204°C. | Normal-looking HRC | Chipping | [KSN](https://knifesteelnerds.com/?p=3055); [KSN datasheet](https://knifesteelnerds.com/2021/03/01/how-to-use-a-steel-datasheet-to-develop-a-heat-treatment/) |
| Tempered martensite embrittlement (TME) | Tempering inside ~230–370°C. The sources differ: 260–370°C (Thermal Processing); 230–290°C carbon steel and 260–340°C low-alloy (Wikipedia); ~232–343°C (KSN). 52100 at 232°C is cited. | Hardness drops but toughness does not rise | Unexpected intergranular fracture | [Thermal Processing](https://thermalprocessing.com/tempered-martensite-embrittlement/); [Wikipedia: Tempering](https://en.wikipedia.org/wiki/Tempering_(metallurgy)) |
| Temper embrittlement | Long holds at, or slow cooling through, ~370–560°C | Fracture | Brittle; reversed by heating above 600°C and quenching | [Wikipedia: Tempering](https://en.wikipedia.org/wiki/Tempering_(metallurgy)) |
| Retained austenite | Over-austenitizing, high alloy, too few tempers | HRC lower than expected | Burrs; transforms under stress into brittle martensite | [KSN](https://knifesteelnerds.com/?p=3055) |
| Stress riser | Sharp plunge lines, tang shoulders, holes | First heavy chop | Snaps at the ricasso or tang | [Production Machining](https://productionmachining.com/articles/seven-causes-for-quench-cracking-in-steel-) |
| Cryo toughness loss | Cryo applied. Across 21 studies toughness rose in 3, fell in 12 and was unchanged in 6. Elmax with dry ice was "basically halved". | Charpy | Higher HRC, lower toughness | [KSN cryo pt 2](https://knifesteelnerds.com/2018/12/10/cryogenic-processing-of-steel-part-2/) |

The reveal mapping follows from the table (**G**). A **file or HRC test** exposes soft skin, decarburization, under-austenitizing, slow quenching and over-tempering. A **flex test** separates brittle snaps (coarse grain, untempered martensite, TME, cracks, bad welds) from a soft set. A **chop or brass-rod test** separates chipping (too hard or brittle) from rolling (too soft, or retained austenite). An **etch** shows weld flaws, hamon and cracks. **Long-term use** brings out corrosion pits and fatigue at stress risers. Grinding burn is inferred from the tempering bands rather than sourced. Any edge excursion above the last tempering temperature should lower local HRC. A blue edge (about 310–340°C) means it has been over-tempered, and a burn into the TME band could also cost toughness. Cold shuts, laps, forging-too-cold cracks and hydrogen embrittlement from acid etching were not sourced, so their parameters are pure **G**.

## Edge life drops 17.8 mm of card per degree of angle

### Sharpness is apex radius; durability is everything else

The BESS scale gives the force in grams needed to cut a standard test medium. Typical edges read **100–1000 g**. "Below 100 are exceedingly sharp edges" and "above 1000 are very dull edges" ([Sharpening Supplies](https://www.sharpeningsupplies.com/What-is-the-BESS-Scale-of-Edge-Sharpness-W395.aspx)). The physical variable underneath is apex radius. Sharpness "sort of begins at a radius of curvature of a few micrometers", razor-sharp needs about 10 nm, and the atomic limit is about 0.1 nm ([Uni Kiel](https://www.tf.uni-kiel.de/matwis/amat/iss/kap_c/backbone/rc_2_4.html)). A comfortable shaving razor is "thinned to about 100nm", and the practical honing limit is "on the order of 50nm" ([Science of Sharp](https://scienceofsharp.com/2014/01/25/quantifying-sharp)). The Blade Sharpness Index is "a linear function of an edge's tip radius and the force required at cut initiation" ([Kent paper](https://kar.kent.ac.uk/id/document/570229), reporting [Schuldt et al. 2016](https://dx.doi.org/10.1016/j.jfoodeng.2016.04.022)).

Blunting is heavily front-loaded, which matters for idle-game pacing.

| Steel blade condition | Force to initiate cut (N) | Displacement (mm) | Work (J) |
|---|---|---|---|
| Fresh | 24.6 | 6.7 | 0.084 |
| After 1 abrasive stroke | 74.5 | 13.4 | 0.532 |
| After 5 strokes | 120.2 | 17.2 | 1.063 |

Source: [Kent paper](https://kar.kent.ac.uk/id/document/570229) (C). "Subsequent strokes produced limited further change." Sharpening method affects durability too. On bamboo skewers, a stone-sharpened edge lost about 9% of its score in 30 cuts and 18% in 90, while a belt-sharpened edge lost about 23% in 30 cuts ([Mulder & Scott 2016](https://researchcommons.waikato.ac.nz/bitstream/handle/10289/10004/KnifeSharpnessAndDurability-MulderScott2016.pdf?sequence=2)). The engine should model wear as an exponential or power-law approach to a "working edge" radius, not as a straight line (**G**). The commonly quoted BESS anchors are **U**: double-edge razor about 50, utility blade about 150–200, very sharp knife about 200–250, new factory knife about 250–400, "needs sharpening" about 600, butter knife about 1500. A radius-to-BESS mapping (0.1 µm ≈ 50–100, 0.5 µm ≈ 200–300, 2–3 µm ≈ 1000+) is **G** only.

### The KSN regression is the engine's wear-resistance score

The full regression is **TCC (mm) = −157 + 15.8·HRC − 17.8·angle(°) + 11.2·CrC% + 14.6·CrVC% + 26.2·MC% + 9.5·M6C% + 20.9·MN% + 19.4·CrN%**. Here MC is VC or NbC, MN is VN or NbN, and CrVC is vanadium-enriched M7C3. A cementite coefficient of about 5 is "not experimentally verified". The fit is R² = 0.79 linear and 0.83 with a non-linear angle term, over data spanning 46–69 HRC and 20–61° edges ([KSN pt 2](https://knifesteelnerds.com/2018/11/26/steel-edge-retention2/); [KSN pt 1](https://knifesteelnerds.com/2018/11/19/steel-edge-retention/)). CATRA cuts 5% silica-impregnated card with silica averaging about 7.5 µm, and TCC is the total cut over 60 cycles. KSN's own testing used a 15°-per-side edge, a 400-grit CBN finish, a 50 N load and 120 strokes ([KSN 48 steels](https://knifesteelnerds.com/2020/05/01/testing-the-edge-retention-of-48-knife-steels/)). At a 30° edge, real steels span **about 180 to 850 mm**. Rex 121 at about 70 HRC is estimated at 1135 mm ([KSN pt 1](https://knifesteelnerds.com/2018/11/19/steel-edge-retention/); [KSN ratings](https://knifesteelnerds.com/2021/10/19/knife-steels-rated-by-a-metallurgist-toughness-edge-retention-and-corrosion-resistance/)). The hardness slope is about 16 mm per HRC in the regression, and an independent CPM-M4 study measured 12.8 mm per HRC ([KSN pt 2](https://knifesteelnerds.com/2018/11/26/steel-edge-retention2/)). AEB-L's TCC was about 75% of CPM-154's ([KSN 48 steels](https://knifesteelnerds.com/2020/05/01/testing-the-edge-retention-of-48-knife-steels/)).

| Edge angle (inclusive) | Average TCC (mm) | Use class |
|---|---|---|
| 20–24° | 643 | Thin slicer |
| 33–34° | 395 | General knife |
| 40–44° | 243 | Heavy duty |

Source: [KSN pt 2](https://knifesteelnerds.com/2018/11/26/steel-edge-retention2/) (C). At obtuse angles the differences between steels shrink, so "even the 'super' steels don't cut very much cardstock" ([KSN pt 1](https://knifesteelnerds.com/2018/11/19/steel-edge-retention/)). That is a built-in check against steel-tier power creep. A serrated edge at 22° cut 837 mm against 732 mm for a plain edge at 26° ([KSN pt 2](https://knifesteelnerds.com/2018/11/26/steel-edge-retention2/)). That is a single comparison, and it suggests serrations add 0–10% once the angle difference is accounted for (**G**).

Carbide hardness explains why MC carries the largest coefficient. "The hardest carbides include niobium (NbC), vanadium (VC), titanium (TiC), and tungsten carbides". (Cr,V)₇C₃ is "still significantly softer than VC", and Mo₂C is 1500–1800 HV ([KSN carbides](https://knifesteelnerds.com/?p=3124)). The other hardnesses are **U**: martensite ~700–900 HV, Fe₃C ~800–1100, Cr₂₃C₆ ~1000–1500, Cr₇C₃ ~1600–1800, M6C ~1500–1800, VC ~2500–2900, NbC ~2000–2400, WC ~2200–2600 and quartz ~1100. Archard's law gives the wear form **Q = K·W·L/H**, with K ≈ 10⁻⁸ for mild wear and ≈ 10⁻² for severe wear, and H the hardness of the softer surface ([Wikipedia: Archard](https://en.wikipedia.org/wiki/Archard_equation)). The engine can use Archard per contact and TCC as the per-steel resistance score (**G**). Silica is harder than martensite and cementite but softer than VC/NbC, which is consistent with the coefficient ranking.

### Toughness decides whether an edge rolls, chips or snaps

Carbides "act as crack initiation sites". "The larger the carbides are, the lower the toughness", and powder metallurgy is tougher at equal carbide volume, but "the hardness of carbide does not affect toughness" ([KSN carbides](https://knifesteelnerds.com/?p=3124)). The trade-off slope between Z-Tuff and 3V is a drop of "over 10 ft-lbs" in toughness for 100 mm more CATRA ([KSN ratings](https://knifesteelnerds.com/2021/10/19/knife-steels-rated-by-a-metallurgist-toughness-edge-retention-and-corrosion-resistance/)). A rolled edge can be partly restored by stropping because "the sharp edge is still there". Case-hardened edges "chip easily" and survive only a few resharpenings ([Uni Kiel](https://www.tf.uni-kiel.de/matwis/amat/iss/kap_c/backbone/rc_2_4.html)). Differentially hardened swords show their own pattern: the spine bends under heavy load, the edge chips or cracks, and only a few resharpenings are possible before soft steel is reached ([Wikipedia: Differential HT](https://en.wikipedia.org/wiki/Differential_heat_treatment)).

The engine's failure decision, per impact or cut event, is **G**. First compute the apex stress, σ_apex ≈ F / (L_contact × w_apex). If it exceeds yield and toughness is adequate, the edge rolls (recoverable). If it exceeds yield and the steel is low-toughness with large carbides, the edge chips (unrecoverable, chip depth scaling with carbide size). If blade-level bending stress exceeds yield, the blade takes a set. If it exceeds fracture stress, the blade snaps. Hardness converts to yield strength by **σ_y ≈ 3.2 × HV MPa** (**U**), so 60 HRC ≈ 700 HV gives about 2.0–2.3 GPa. Fracture-toughness values are **U**: low-alloy carbon steels at 58–62 HRC ~15–30 MPa√m, D2 at 60 HRC ~18–22, PM high-vanadium steels ~10–20, and 5160 at 50–55 HRC ~40–60+. The qualitative toughness ordering at about 60 HRC is also **U**: 3V and AEB-L/14C28N high (~25–40 ft-lb), MagnaCut and 52100 high, 1095 moderate, and D2/S90V/S110V low (~4–10 ft-lb).

### Target materials need fracture energy, abrasiveness and hardness

The cutting-mechanics framework comes from Atkins-style energy balance: **F_c·dx = G_c·b·dx + friction + plastic work**, with Coulomb friction μ = tan β. For μ = 0.2 the optimal tool orientation gives a **minimum F_c/(b·G_c) = 1.24**. Thick chips (non-dimensional thickness x > 3) crack elastically, 1 < x < 3 bend elasto-plastically and curl, and 0 < x < 1 shear plastically. The characteristic fracture length is **δ_c = G_c/σ_Y** ([PMC4843621](https://pmc.ncbi.nlm.nih.gov/articles/PMC4843621/)). Each target therefore needs four numbers: G_c (J/m²), abrasiveness relative to the CATRA card (= 1.0), hardness, and a slice/chop impact class (**G**).

Wood has cited hardness data. Janka is the force to embed an 11.28 mm ball halfway into the wood ([Wikipedia: Janka](https://en.wikipedia.org/wiki/Janka_hardness_test)).

| Wood | Janka N | Wood | Janka N |
|---|---|---|---|
| Balsa | 310 | Northern red oak | 5,700 |
| Eastern white pine | 1,700 | White oak | 6,000 |
| Basswood | 1,800 | Bamboo, natural | 6,100 |
| Douglas fir | 2,900 | Hard maple | 6,400 |
| Cherry | 4,430 | Hickory | 8,100 |
| Black walnut | 4,500 | Strand-woven bamboo | 13,000 |
| Ipê | 16,390 | Lignum vitae | 20,000 |

BladeSports-style events cut rope, water bottles and wooden dowels ([SMKW](https://smkw.com/knife-101-history-of-bladesports)). Food Gc values exist in the literature, but none were extracted ([PMC4843621](https://pmc.ncbi.nlm.nih.gov/articles/PMC4843621/)). Every non-wood target number below is **U, for balancing only**.

| Target (U) | G_c | Abrasiveness note |
|---|---|---|
| Carrot / apple | ~100–300 J/m² | Low |
| Raw meat / muscle | ~1–3 kJ/m² | Low |
| Skin / leather | ~10–20 kJ/m² | Moderate |
| Wood along the grain | ~100–500 J/m² | Low–moderate |
| Wood across the grain | ~10–20 kJ/m² | Moderate; scales with Janka |
| Cortical bone | ~1–3 kJ/m² | High hardness and abrasion |
| Rope (manila vs nylon) | – | Manila abrasive, nylon tough |
| PET bottle | wall ~0.3 mm | Low |
| Mild steel sheet | ~100+ kJ/m² | Knives cannot cut it; chopping relies on shear yielding |

### Blade catalogues are mostly unverified outside historical swords

Historical sword weights are lighter than myth. Most fighting swords weighed **1.1–1.6 kg**, hand-and-a-half swords "rarely weigh more than 4.5 lbs" (~2.0 kg), and two-handers "seldom weighed more than 3 kg". Parade greatswords reached 8–9 lb or more but were not fighting weapons. Rapiers weighed 0.9–1.1 kg and 16th-century swords averaged 0.9 kg ([ARMA](https://thearma.org/essays/weights.htm)). Katana blades run about **60–80 cm** and must exceed 60.6 cm (2 shaku). The average dropped to about 60 cm in the early 16th century and returned to about 73 cm in the late 16th century, and Bakumatsu blades were "often longer than 90 cm" ([Wikipedia: Katana](https://en.wikipedia.org/wiki/Katana)). An engine should flag any fighting sword above 3 kg as ceremonial (**D**).

| Blade (U, balancing only) | Length | Mass | Edge per side / notes |
|---|---|---|---|
| Gyuto | 210–270 mm | 150–250 g | 10–15° |
| Santoku / Nakiri | 165–180 mm | – | Very thin |
| Deba | 150–210 mm | – | Single bevel, 6–9 mm spine |
| Yanagiba | 240–330 mm | – | Single bevel |
| Western chef's knife | 200–250 mm | – | ~20° |
| EDC / hunting | – | – | 15–20° |
| Bushcraft | – | – | 3–4 mm spine, scandi ~12° |
| Machete | 300–600 mm | – | 2–3 mm thick, 48–55 HRC, 25–30° |
| Kukri | 250–380 mm | 450–900 g | – |
| Bowie | 200–300 mm | – | – |
| Gladius | 45–68 cm | 0.7–1.0 kg | – |
| Viking sword | 75–90 cm | 1.0–1.3 kg | – |
| Arming sword | 70–80 cm | 0.9–1.2 kg | – |
| Longsword | 90–110 cm | 1.1–1.8 kg | – |
| Katana | (C above) | 0.9–1.4 kg | Sori 1–2.5 cm |
| Axe | – | – | 25–35° |

Geometry guidance is also **U**: thickness behind the edge about 0.1–0.3 mm for laser kitchen knives and 0.5–1.0 mm for hard use; spines of 1.5–2.5 mm (gyuto), 3–5 mm (bushcraft/bowie) and 6–8 mm (sword base) tapering to 2–3 mm at the tip. Convex grinds trade a little cutting ease for impact resistance. Hollow grinds are thinnest behind the edge and weakest sideways.

## Engine-ready formulas and their confidence levels

The table collects the equations an engine needs, ordered from most to least trustworthy. Each steel record can then carry: composition (for Ms, Ac1 and Ac3), HRC as a function of austenitize, temper and quench, carbide volume by type, carbide size, Cr/C ratio, toughness T in KSN subsize ft-lb, welding window, etch darkness, thermal expansion α and conductivity k.

| # | Formula | Purpose | Status |
|---|---|---|---|
| 1 | TCC = −157 + 15.8·HRC − 17.8·θ + 11.2·CrC + 14.6·CrVC + 26.2·MC + 9.5·M6C + 20.9·MN + 19.4·CrN (+~5·M3C) | Edge retention (θ = inclusive angle, carbides in vol%) | C ([KSN pt 2](https://knifesteelnerds.com/2018/11/26/steel-edge-retention2/)); the M3C term is unverified |
| 2 | Stainless if Cr/C > ~7 | Corrosion class | C ([KSN 2026](https://knifesteelnerds.com/2026/07/13/how-to-estimate-knife-steel-properties/)) |
| 3 | F_c·dx = G_c·b·dx + μ-friction + plastic work; min F_c/(bG_c) = 1.24 at μ = 0.2; δ_c = G_c/σ_Y | Cutting force | C ([PMC4843621](https://pmc.ncbi.nlm.nih.gov/articles/PMC4843621/)) |
| 4 | Q = K·W·L/H, K 10⁻⁸ (mild) to 10⁻² (severe) | Abrasive wear | C ([Archard](https://en.wikipedia.org/wiki/Archard_equation)) |
| 5 | F_init ∝ apex radius r; anchors 24.6 N fresh, 74.5 N after 1 stroke, 120.2 N after 5 | Cut initiation and blunting | C ([Kent](https://kar.kent.ac.uk/id/document/570229)); the linear-in-r form is from Schuldt as reported |
| 6 | Toughness multiplier by grain: 11 µm = 1.0, 16 µm ≈ 0.84, 45 µm ≈ 0.24 | Over-austenitizing penalty | D from Caldie ([KSN](https://knifesteelnerds.com/2018/03/01/austenitizing-part-2-effects-on-properties/)) |
| 7 | Forge or bad heat treatment toughness ≈ 0.25–0.3 × good (52100: 7 vs 23–28) | Process quality | D ([KSN ratings](https://knifesteelnerds.com/2021/10/19/knife-steels-rated-by-a-metallurgist-toughness-edge-retention-and-corrosion-resistance/)) |
| 8 | L = L₀ × Π mᵢ; layer thickness = t/L | Damascus layers | D |
| 9 | T_laminate ≈ min(Tᵢ), slightly above | Laminate toughness | C rule ([KSN](https://knifesteelnerds.com/2025/02/12/is-1084-15n20-the-best-pattern-welded-damascus/)), G form |
| 10 | Etch darkness ∝ a·Mn − b·Ni; carbon ignored after welding; Ni = bright | Pattern contrast | C direction, G coefficients |
| 11 | Ti oxide ≈ 2.5 nm/V; hue from the voltage table | Anodizing | D from vendor table |
| 12 | Ag-bearing mokume T_max < 779°C; Cu/Cu ≤ 950°C | Mokume bond window | C ([Ganoksin](https://ganoksin.com/article/lamination-of-non-ferrous-metals-diffusion)) |
| 13 | Wootz bands appear after 6–8 cycles at Acm − (50–100°C) with V ≥ ~40 ppm; erased above Acm | Wootz | C ([Verhoeven](https://tms.org/pubs/journals/jom/9809/verhoeven-9809.html)) |
| 14 | Pearlite avoided if 750 → 450°C in < 1 s (plain carbon) | Quench success | C ([Wikipedia: Differential HT](https://en.wikipedia.org/wiki/Differential_heat_treatment)) |
| 15 | Ms = 539 − 423C − 30.4Mn − 17.7Ni − 12.1Cr − 7.5Mo; Ac1 and Ac3 (Andrews) | Critical temperatures | U |
| 16 | √(D·t), D = D₀·exp(−Q/RT), D₀ ≈ 2.3×10⁻⁵ m²/s, Q ≈ 148 kJ/mol | Carbon diffusion and decarburization | U |
| 17 | δ = F·L³/(3·E·I), I = w·t³/12; σ = 6·F·L/(w·t²); E ≈ 200–215 GPa | Flex, set and snap | U form; E = 215 GPa C for MagnaCut |
| 18 | K_t ≈ 1 + 2√(a/ρ) | Crack start at chips and notches | U (Inglis) |
| 19 | σ_y ≈ 3.2·HV | Hardness to yield | U |
| 20 | σ_thermal ≈ E·Δα·ΔT | Laminate mismatch stress | U form; α values C |
| 21 | Δr_n ∝ n^−0.5; chip depth ≈ c·carbide_size·(HRC/60)²; P_weld(T, scale, flux) | Wear decay, chipping, weld success | G |

## Conclusion

The research corrects several assumptions a forging game would naturally make. Fold count and layer count are not power stats. Carbon homogenizes within seconds, so layers mainly change appearance. Higher counts give a modest toughness gain and no measurable edge-retention gain, and the visible pattern depends on nickel and manganese, not carbon. Steel choice also matters less than process. The same 52100 spans 7 to 28 ft-lb on heat treatment alone, and Caldie loses three-quarters of its toughness to a 55°C overshoot while its hardness barely changes. An idle progression that rewards process mastery (thermometry, quench selection, temper discipline) more than material unlocks would match real metallurgy. It also gives the hidden-defect loop real teeth, because the worst failures (burnt steel, coarse grain, TME) pass a hardness check and appear only under flex or impact.

The main open risk is the target side of the simulation. Edge retention against silica card is well quantified. Fracture energies for rope, meat, bone and armour, fracture toughness (K_IC) for knife steels, and modern blade dimensions are not, so the test-ground half of the engine currently rests on placeholder values. The most valuable next step is a calibration pass that fixes those values against Atkins' *The Science and Engineering of Cutting* and Verhoeven's metallurgy texts. Until then, the cited steel-side equations should be treated as the physics and the target-side numbers as tuning knobs.
