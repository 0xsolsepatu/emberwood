# Emberwood — Survive the Long Night

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/0xsolsepatu/emberwood/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/0xsolsepatu/emberwood/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

An original top-down survival game for make.fun's `best-survival-game-20261130-2200`
bounty. Wren the forager wakes in a forest clearing with an axe, a lantern
and five nights to survive. Gather wood, stone and food by day; build a
campfire before dark — wolves hunt at night, and a fire left unfed burns
out. Plant a garden bed with a berry and harvest three back; mind the
boars that graze by day and charge when cornered; rain soaks the wood,
so fires burn twice as fast while gardens grow twice as fast. Sleep in
a lean-to to skip a night, cook the meat you hunt, and spend your scarce
stone on a campfire now or a stone axe that pays for itself later.

## Play

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit
http://localhost:8080). No network, no build step, no libraries.

- **WASD / arrows** — move (the axe follows your mouse)
- **Click / Space** — chop, gather, fight
- **E** — use: fish the pond (cast, reel in on the bite), plant or harvest a garden bed, stoke a fire with wood, cook meat or fish at a fire, sleep in a lean-to at night
- **Q** — eat the best food you carry
- **1–5** — pick a build (campfire / lean-to / spike wall / torch / garden bed), click to place
- **C** — craft a stone axe (3 stone)
- **P** — pause, **M** — mute, **R** — restart

HUD: hearts (health), hunger and warmth bars, day counter with a sun/moon
dial, and an eight-slot inventory (wood, stone, berries, mushrooms, meat,
fish, cooked meat, cooked fish). A day is 120 s; survive 5 nights to win.
Hunger drains, cold bites away from light, and health creeps back near a
lit fire. Fish swim the pond and jump; rabbits hop the clearing by day and
bolt when you get close — one axe swing is one meal.

Sound is synthesised with WebAudio (chops, pickups, howls, fire crackle) —
no audio files.

## Layout

- `main.ts` — hand-in program (Node 22): copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`
- `game/index.html`, `game/style.css` — page shell
- `game/src/config.js` — constants, palette, recipes, build menu
- `game/src/random.js` — seeded RNG (mulberry32)
- `game/src/audio.js` — synthesised sound effects
- `game/src/input.js` — keyboard and mouse input
- `game/src/world.js` — world gen, day/night, gather/build/craft, wolf AI,
  hunger, warmth, health
- `game/src/garden.js` — garden beds: planting, growth stages, harvest
- `game/src/boar.js` — boars: daytime graze, warning and charge
- `game/src/fishing.js` — pond fish, casting, bites, reeling in
- `game/src/rabbit.js` — rabbits: hopping, fleeing, hiding at night
- `game/src/weather.js` — rain: what it does to fires, gardens and wolves,
  and how it is drawn
- `game/src/render.js` — all canvas art (procedural, no image files) + HUD
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=…&seed=…`)
- `game/src/main.js` — frame loop, screen transitions, wiring
- `vendor/makefun-game.ts` — kit library, unchanged
- `screenshots/` — 4 real renders of the game's own code (1280×720)

## Determinism

The simulation advances in fixed 1/60 s steps from a seeded RNG; no wall
clock is read inside it. `?shot=cover|day|night|fight&seed=N` renders one
fixed frame synchronously — staged shots use a closer camera (zoom 1.6)
so the scene reads at contact-sheet size — so the same seed always gives
the same frame. `main.ts` is deterministic: same files in, same bytes out.

## Checks

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in
node cli/makefun.mjs check                              # kit check (from the kit dir)
```

MIT licensed.
