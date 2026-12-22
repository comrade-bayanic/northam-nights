# Engine scaffold (`src/engine/`) — reusable 2D top-down game core

The Northam Nights code, refactored into a small engine that can host
multiple games with different core mechanics (melee, shooter, RPG) under one
top-down pixel aesthetic and one movement model. The shipped Northam Nights
game in `index.html` is untouched by this scaffold; the three demos under
`src/games/` prove the engine's range. Open them from the title screen:
**ENGINE** button (or append `?scaffold`), switch with `1/2/3`, `ESC` exits.

## Layout

```
src/engine/core/     rng.js (seeded mulberry32), math.js (pure helpers)
src/engine/sim/      world.js      — fixed-step world: actors/projectiles/
                                     particles/events, roll timers, separation
                     actor.js      — makeActor() plain-data actors, teams
                     steering.js   — accel movement, seek, perception, solids
                     weapons.js    — weapon defs, melee arcs, guns, guard/parry
                     grid.js       — spatial hash for separation + queries
src/engine/render/   pixbuf.js     — low-res buffer + filter + crisp pass
                     sprites.js    — pixel-block sprite baking helpers
                     humanoid.js   — parameterized hero/NPC/ally painter
                     styles.js     — style presets/vocab (see STYLES.md)
                     drawkit.js    — rooms, telegraphs, hearts, dialogue box…
src/engine/input/    commands.js   — devices -> one command object per step
src/engine/audio/    sfx.js        — synthesized cue recipes
src/scaffold/host.js — overlay host: loop, demo registry, test API
src/games/melee.js   — sword demo: guard/parry windows, stunned executions
src/games/shooter.js — gun demo: projectiles, cover, dash-roll, bots
src/games/village.js — RPG demo: NPC dialogue trees, quest flags, ally Pip
src/games/stylelab.js — live character-style playground (see STYLES.md)
```

## Design rules (the flexibility is in these)

1. **Sim is pure and headless.** `World.step(dt)` never touches the DOM,
   canvas, or devices. Controllers return command objects; the world
   integrates movement/weapons and emits events. All randomness flows from
   `world.rng` (seeded). Same seed + same commands = same outcome — tests
   step the sim synchronously instead of waiting for frames.
2. **One definition per concept.** A weapon def owns reach, damage, timing,
   and guard windows together; telegraphs are drawn from those same numbers.
   Tuning is an edit to data (`WEAPONS` in `weapons.js` or a game-local def),
   never a hunt for mirrored constants.
3. **Teams, not hardcoded sides.** `actor.team` strings drive hostility
   (`isHostile`). Allies, neutrals (NPCs), enemies and bots are all just
   actors with a team + a controller function. Perception/steering helpers
   (`nearestHostile`, `seek`, `accelMove`) are genre-neutral.
4. **Events out, games react.** Combat outcomes (`hit`, `parried`,
   `deflected`, `dodged`, `kill`, `shot`, `spark`, `roll`, `reloaded`…)
   are pushed to `world.events`; each game drains them to drive its own
   sfx/floaters/banners/score. The engine never plays a sound itself.
5. **Presentation is baked and layered.** Sprites are pre-rendered sheets
   (`makeHumanoidSet`); the world layer renders into the PIX buffer,
   text/HUD into the crisp pass (`Pixbuf.run`).

## Adding a new game (30-minute checklist)

1. Copy a demo (e.g. `src/games/melee.js`) to `src/games/<yours>.js`.
2. Export `mount(api)` returning `{hint, update(dt, cmd), drawWorld(g),
   drawCrisp(g), debug()}`. `api` provides `{canvas, ctx, W, H, input, sfx}`.
   Create a `World`, spawn actors with `makeActor`/`equip`, give each a
   `ctrl(world, actor, dt) -> cmd` brain (player ctrl reads the host's
   current input through a closure, as the demos do).
3. Register it in `src/scaffold/host.js` `DEMOS` (id/label/file) — it gets a
   button and a `1/2/3…` slot automatically.
4. Add a smoke check to `scratch/test-scaffold.js`: mount, step 120× with
   `__scaffold.stepCmd`, assert actors/state invariants.

**New weapon:** add a def to `WEAPONS` (melee or gun). **New NPC:** an actor
with `team:"neutral"`, a dialogue `meta.talk()` returning line data
(`{text, choices?:[{label, reply, do}]}`), and nameplate/interact handling
(village demo). **New ally:** actor with the player's team + a follow
controller (Pip in village.js).

## Testing (fast on purpose)

`scratch/test-scaffold.js` (run via page_eval `reload:true`): pure sim
scenarios import the engine modules directly and step worlds synchronously —
RNG determinism, melee arc/guard/parry outcomes, projectile vs solid/actor,
separation stability, faction targeting — plus per-demo smoke tests via
`__scaffold.stepCmd(cmd, n)` and `debug()` live refs. Target: whole suite in
seconds, no rAF timing involved. The host loop itself uses a fixed-step
accumulator (1/60, max 4 substeps) so live play and tests exercise the same
step size.

## Known scaffold limits (deliberate v1 scope)

- Top-down only (no iso transform in engine steering/render helpers; the
  shipped game and `src/pixel-proto.js` remain the iso references).
- Single static camera per demo (rooms fit the 960×620 canvas); a camera
  module is the first extraction when a game outgrows one screen.
- No save-game serializer yet — `world.meta` is the intended home for quest/
  progress state; persistence adapter is next when an RPG needs it.
- Solids are axis-aligned rects; actors are circles. Fine for the target
  genres, revisit for complex maps.
