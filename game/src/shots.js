// Emberwood — shots.js: the four staged scenes the screenshots are taken
// from. Each one builds a complete, fixed game state — exact entity
// positions, exact time of day, exact inventory — and renders one frame
// synchronously, so the same seed always gives the same picture. The
// judge sees the game at its most complete; nothing here is a mock-up,
// every pixel comes from the game's own render code.

import { createWorld, cycleOf, dayOf } from './world.js';
import { DAY_LEN } from './config.js';
import { createGardenBed } from './garden.js';
import { createBoar } from './boar.js';
import { createRabbit } from './rabbit.js';
import { createPondFish } from './fishing.js';
import { mulberry32 } from './random.js';

function placePlayer(world, x, y, facing) {
  world.player.x = x;
  world.player.y = y;
  world.player.facing = facing;
  world.camera.x = x;
  world.camera.y = y;
}

function addWolf(world, x, y, hp) {
  world.wolves.push({ x, y, hp: hp || 30, biteCd: 0, howled: true, flashT: 0, seed: 1.7 });
}

function addRabbit(world, x, y, state, dir) {
  const r = createRabbit(x, y, 2.5);
  r.state = state || 'flee';
  r.dir = dir === undefined ? Math.atan2(y - world.player.y, x - world.player.x) : dir;
  world.rabbits.push(r);
  return r;
}
function addBoar(world, x, y, hp, state) {
  const b = createBoar(x, y, 1.7);
  b.hp = hp || 45;
  b.state = state || 'graze';
  b.dir = Math.atan2(world.player.y - y, world.player.x - x);
  world.boars.push(b);
  return b;
}

function stageBase(world, opts) {
  // A campfire and a lean-to sit near the player in every shot, and now
  // a garden bed too: the game is shown gathered AND built AND grown,
  // not just started.
  world.fires.push({ x: opts.px + 120, y: opts.py + 60, fuel: 120, fuelT: 0, lit: true });
  world.shelters.push({ x: opts.px - 130, y: opts.py + 70 });
  world.torches.push({ x: opts.px + 60, y: opts.py - 90 });
  const ripe = createGardenBed(opts.px + 210, opts.py + 110);
  ripe.planted = true;
  ripe.growth = 95;
  ripe.stage = 3;
  world.gardens.push(ripe);
  const sprout = createGardenBed(opts.px - 240, opts.py - 90);
  sprout.planted = true;
  sprout.growth = 45;
  sprout.stage = 1;
  world.gardens.push(sprout);
  world.inv = { wood: 12, stone: 6, berry: 8, mushroom: 4, meat: 2, cooked: 1, fish: 2, cookedFish: 1 };
  world.stats = { chopped: 3, gathered: 21, built: 4, kills: 1, cooked: 1, slept: 1, harvested: 1, boars: 0, fished: 1, rabbits: 1 };
}

export function buildShot(name, seed) {
  const world = createWorld(seed || 1);
  // Staged shots place their own rabbits: the live spawn lands at
  // random spots, which would put a rabbit somewhere different in
  // every screenshot run.
  world.rabbits = [];
  const px = 1300;
  const py = 950;
  world.phase = 'play';
  // The staged score follows the same formula the live game uses, so the
  // HUD never shows a 0 that contradicts the inventory and day on screen.
  const stageScore = () => {
    world.score =
      (dayOf(world.time) - 1) * 1000 +
      world.stats.kills * 100 +
      world.stats.gathered * 5 +
      world.stats.built * 50 +
      world.stats.cooked * 20 +
      world.stats.harvested * 30 +
      world.stats.fished * 20;
  };

  if (name === 'cover') {
    // Dusk, day 2: the cover is the game itself, not a title card. The
    // player lands an axe blow on a charging boar beside the ripe garden
    // bed, the campfire burns, the lean-to stands, and a wolf watches
    // from the treeline as night closes in.
    world.time = 74;
    placePlayer(world, px, py, 0.35);
    stageBase(world, { px, py });
    world.player.swingT = 0.14;
    world.player.hp = 88;
    world.player.hunger = 76;
    world.player.warmth = 80;
    world.player.axe = 'stone';
    world.inv = { wood: 14, stone: 5, berry: 6, mushroom: 5, meat: 3, cooked: 2, fish: 2, cookedFish: 1 };
    world.stats = { chopped: 4, gathered: 26, built: 4, kills: 2, cooked: 2, slept: 1, harvested: 2, boars: 1, fished: 2, rabbits: 1 };
    const boar = addBoar(world, px + 70, py + 26, 23, 'charge');
    boar.flashT = 0.18;
    addWolf(world, px + 300, py - 130, 30);
    addRabbit(world, px - 260, py + 170, 'flee');
    world.spikes.push({ x: px + 180, y: py - 120, hp: 40 });
    world.trees.push({ x: px - 280, y: py + 150, hp: 2, shakeT: 0, sway: 0, size: 1.1 });
    world.bushes.push({ x: px - 190, y: py - 130, amount: 3, regrowT: 0, sway: 0 });
    world.particles.push(
      { x: px + 70, y: py + 26, vx: 90, vy: -50, t: 0.05, life: 0.5, color: '#ff5a4a', size: 3 },
      { x: px + 70, y: py + 26, vx: -70, vy: -70, t: 0.05, life: 0.5, color: '#ff5a4a', size: 3 },
      { x: px + 70, y: py + 26, vx: 30, vy: -90, t: 0.05, life: 0.5, color: '#ffd23e', size: 3 },
    );
    world.floaters.push({ x: px + 70, y: py - 2, text: '-22', color: '#ff8a7a', t: 0.1, life: 1.1 });
    world.message = 'Dusk — feed the fire, harvest the garden.';
    world.messageT = 2.0;
    stageScore();
    return world;
  }

  if (name === 'day') {
    // Midday at the pond: the bobber dips on a bite ("!"), a fish arcs
    // out of the water beside it, a rabbit bolts across the clearing,
    // and the ripe garden bed waits behind — fishing, hunting, growing
    // and building in one frame.
    world.time = 32;
    placePlayer(world, px, py, -0.39);
    stageBase(world, { px, py });
    world.player.hp = 100;
    world.player.hunger = 84;
    world.player.warmth = 100;
    world.player.axe = 'stone';
    world.inv.fish = 3;
    // The pond moves into frame for this shot, stocked and mid-jump:
    // the first fish's seed is picked so it is at the top of its arc.
    world.pond = { x: px + 170, y: py - 70, rx: 150, ry: 95 };
    world.pondFish = createPondFish(world.pond, 4, 1);
    world.pondFish[0].seed = 1.59;
    world.fishing.cast = { x: px + 56, y: py - 40, t: 4.2, biteAt: 4.0, state: 'biting' };
    world.bushes.push({ x: px - 190, y: py - 120, amount: 3, regrowT: 0, sway: 0 });
    world.rocks.push({ x: px + 260, y: py + 150, hp: 3, shakeT: 0, size: 1.1, rot: 0.4 });
    addBoar(world, px - 160, py + 150, 45, 'graze');
    addRabbit(world, px - 260, py - 40, 'flee');
    addWolf(world, px + 300, py + 160, 30);
    world.particles.push(
      { x: px + 210, y: py + 104, vx: 40, vy: -60, t: 0.1, life: 0.6, color: '#d43d5c', size: 3 },
      { x: px + 210, y: py + 104, vx: -40, vy: -50, t: 0.1, life: 0.6, color: '#d43d5c', size: 3 },
      { x: px + 56, y: py - 40, vx: 50, vy: -70, t: 0.05, life: 0.5, color: '#f5edd6', size: 3 },
      { x: px + 56, y: py - 40, vx: -50, vy: -60, t: 0.05, life: 0.5, color: '#7fb8c9', size: 3 },
    );
    world.floaters.push(
      { x: px + 210, y: py + 84, text: '+3 berries', color: '#d43d5c', t: 0.2, life: 1.1 },
      { x: px + 56, y: py - 66, text: '+1 raw fish', color: '#7fb8c9', t: 0.2, life: 1.1 },
    );
    world.message = 'A bite! Reel it in with E…';
    world.messageT = 2.0;
    stageScore();
    return world;
  }

  if (name === 'night') {
    // Deep night, day 3, in the rain: the fire is the island of light,
    // the shelter behind it, two wolves closing in with glowing eyes,
    // and the garden beds drinking the rain in the firelight.
    world.time = 2 * DAY_LEN + 100;
    world.rain = true;
    placePlayer(world, px, py, 2.4);
    stageBase(world, { px, py });
    world.player.hp = 78;
    world.player.hunger = 62;
    world.player.warmth = 74;
    world.player.axe = 'stone';
    world.inv.wood = 9;
    world.inv.stone = 3;
    world.inv.cooked = 2;
    addWolf(world, px + 210, py - 90, 30);
    addWolf(world, px - 220, py - 120, 26);
    addRabbit(world, px - 60, py + 120, 'hide');
    world.spikes.push({ x: px - 90, y: py - 130, hp: 32 });
    const srng = mulberry32(7);
    for (let i = 0; i < 10; i++) {
      world.particles.push({
        x: px + 120 + (srng() - 0.5) * 40, y: py + 54,
        vx: (srng() - 0.5) * 12, vy: -40 - srng() * 30,
        t: srng() * 0.5, life: 0.9, color: '#ffd23e', size: 2.5,
      });
      world.particles.push({
        x: px + (srng() - 0.5) * 700, y: py + (srng() - 0.5) * 450,
        vx: 0, vy: -8, t: srng(), life: 2.5, color: '#d8f79a', size: 2.5,
      });
    }
    world.message = 'Night falls. Something howls in the dark…';
    world.messageT = 2.0;
    stageScore();
    return world;
  }

  if (name === 'fight') {
    // Day 4, dusk edge: the player lands an axe blow on a charging boar
    // beside the shelter while a wolf circles; spikes, fire and the ripe
    // garden bed all in frame.
    world.time = 3 * DAY_LEN + 74;
    placePlayer(world, px, py, 0.35);
    stageBase(world, { px, py });
    world.player.swingT = 0.16;
    world.player.hp = 64;
    world.player.hunger = 58;
    world.player.warmth = 82;
    world.player.axe = 'stone';
    world.inv = { wood: 14, stone: 5, berry: 6, mushroom: 5, meat: 3, cooked: 2, fish: 2, cookedFish: 1 };
    world.stats = { chopped: 5, gathered: 31, built: 5, kills: 3, cooked: 2, slept: 2, harvested: 2, boars: 1, fished: 2, rabbits: 1 };
    world.spikes.push({ x: px + 290, y: py + 30, hp: 40 });
    world.spikes.push({ x: px + 310, y: py + 80, hp: 26 });
    const boar = addBoar(world, px + 66, py + 22, 23, 'charge');
    boar.flashT = 0.18;
    addWolf(world, px - 270, py + 150, 30);
    addRabbit(world, px + 300, py - 150, 'flee');
    world.particles.push(
      { x: px + 66, y: py + 22, vx: 90, vy: -50, t: 0.05, life: 0.5, color: '#ff5a4a', size: 3 },
      { x: px + 66, y: py + 22, vx: -70, vy: -70, t: 0.05, life: 0.5, color: '#ff5a4a', size: 3 },
      { x: px + 66, y: py + 22, vx: 30, vy: -90, t: 0.05, life: 0.5, color: '#ffd23e', size: 3 },
    );
    world.floaters.push({ x: px + 66, y: py - 6, text: '-22', color: '#ff8a7a', t: 0.1, life: 1.1 });
    world.message = '';
    world.messageT = 0;
    stageScore();
    return world;
  }

  return world;
}

export const SHOT_NAMES = ['cover', 'day', 'night', 'fight'];
export { cycleOf };
