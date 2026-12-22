# Character styles — where they came from, and how to iterate fast

## How we got these styles (derivation)

The engine's character looks were not designed in the abstract — they were
**extracted from Northam Nights' shipped painters**, in three steps:

1. **The monolith painters (main game).** In `index.html`, every character
   is hand-painted canvas code (`drawPlayer`, `drawEnemyKnight`, …). The
   hero (gold gambeson, red headband, beard, buckler + sword), the knight
   (steel, plume helm, violet cape), boss 1 (bright steel, burgundy cape)
   etc. each had their own draw function, but they all shared one skeleton:
   the same 26×28 proportions, leg-frame blocks, torso/head layout — and
   they kept reusing the same handful of palettes (gambeson gold `#c9a227`,
   steel `#8b95a3`, burgundy `#7e2a35`…).

2. **The pixel prototype (`src/pixel-proto.js`).** Rebuilt those characters
   as pixel-block baked sprite sheets (authored block by block onto
   offscreen canvases, then blitted at integer scale). This proved the
   "bake once, blit cheap" approach and added pose sheets (idle/windup/
   slash/settle, guard, parry) — but still one painter per character.

3. **The engine extraction (`render/humanoid.js`).** Comparing the painters
   showed the *differences* were small and data-shaped: palette colors,
   headgear, cape or not, shield or not, weapon in hand. So the engine
   painter was rewritten as **one skeleton + an options object**:
   `makeHumanoidSet({skin, skinShade, cloth, clothShade, trim, hair, beard,
   helm, cape, shield, weapon})`. `render/styles.js` then collected the
   live specs from the three demo games into named **presets** (Northam
   Hero, Grey Knight, Champion, Ranger, Raider, Elder Mage, Villager, Pip)
   plus curated palette tables — a style is now pure data you can copy,
   diff, randomize and test, instead of a pile of fillRect calls.

Design rules that fell out of the extraction (all visible in the painter):

- **Silhouette first, palette second.** At 26×28 the headgear (band / cap /
  hood / bare hair), cape, shield and weapon silhouette read before any
  color does. Faction/role coding leans on those + cloth color.
- **3-value costume system.** `cloth` (base), `clothShade` (sleeves/legs/
  shade side), `trim` (buckle, shield boss, headband, cape clasp) gives
  readable shading with zero per-character shading code.
- **Facings:** front and back are painted; the side sheet is painted facing
  right and horizontally flipped for left. The **raise** pose sheet doubles
  as the attack/aim telegraph (sword up, gun levelled, staff lifted).
- **Defaults = the hero.** `makeHumanoidSet()` with no arguments is the
  gold-gambeson hero, so the common case is one call.

## The iteration workflow (Style Lab)

Open the scaffold → **🎨 STYLE LAB** (key **4**, or `?scaffold` then 4).
You get a model you can walk around (WASD, auto-face showcase when idle)
plus a live contact sheet (4 facings × idle/raise) and the current spec.

| Key | Tweak |
|---|---|
| `Q` / `E` | helm: band → cap → hood → none |
| `Z` / `X` | weapon: sword → gun → staff → none |
| `C` | cape: cycle colors / none |
| `V` / `B` | shield / beard toggle |
| `H` / `N` | hair color / skin tone |
| `,` / `.` | previous / next preset |
| `R` | random curated style (seeded sequence — repeatable) |
| `F` | auto-face on/off · `SPACE` idle/raise pose |
| `T` | **export**: copies `makeHumanoidSet({...})` code (`window.__styleExport`) |

Every keypress rebakes the sheet instantly (24 tiny canvases — effectively
free), so the loop is: *tweak → check contact sheet front **and back**
(back view is where cape/hood mistakes hide) → walk a few steps → export*.

**Landing a new style** takes one paste: drop the exported
`makeHumanoidSet({...})` call into your game file where the actor's sprite
set is created (that's all `src/games/*.js` lines like `heroSet = …` are),
or append it to `STYLE_PRESETS` in `styles.js` to make it a lab preset.
For scripted tests, `debug().act("random")` / `act("presetNext")` and
`debug().style` give the same controls without key events, and
`styleFingerprint(spec)` hashes the painter-relevant fields.

**Random styles** deliberately roll from curated tables (`STYLE_SKINS`,
`STYLE_HAIRS`, `STYLE_CLOTHS`, gear lists in `styles.js`) rather than
arbitrary RGB — random hex at 26×28 reads as noise; curated 3-value
palettes stay readable. Light combo rules apply (shield mostly with
sword, cape ~40%).

## Extending the vocabulary (when a look needs new geometry)

Palette/gear combos are free; new *shapes* need a small painter branch:

- **New headgear:** add a branch in `headFront()` + `side()` in
  `humanoid.js` (e.g. `"horns"`, `"crown"`, `"plume"`), add the name to
  `STYLE_HELMS`.
- **New weapon look:** add branches in `weaponFront()` + `weaponSide()`
  (both poses), add to `STYLE_WEAPONS`. The sim side already supports
  arbitrary weapon defs — the look is independent of the stats.
- **Bigger/odd proportions** (bosses, halflings): **not yet supported** —
  the painter is fixed 26×28. Cheap interim: blit at a larger `S` (reads
  as "big" but pixel-cruncher). Proper support = a `scale`/width option
  threaded through the skeleton boxes; do it when a game actually needs it.

Checklist for any new style: reads in all 4 facings · back view has a
silhouette (cape/hood/shield carry it) · hood+beard and cap+beard combos
checked · weapon silhouette distinct at side facing · 3-value palette
contrast holds after the PIX filter (don't rely on 1-value differences).
