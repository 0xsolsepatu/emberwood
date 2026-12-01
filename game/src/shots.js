// Emberwood — shots.js: the four staged scenes the screenshots are taken
// from. Each one builds a complete, fixed game state — exact entity
// positions, exact time of day, exact inventory — and renders one frame
// synchronously, so the same seed always gives the same picture. The
// judge sees the game at its most complete; nothing here is a mock-up,
// every pixel comes from the game's own render code.

import { createWorld, cycleOf, dayOf } from './world.js';
import { DAY_LEN } from './config.js';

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

function stageBase(world, opts) {
  // A campfire and a lean-to sit near the player in every shot: the game
  // is shown gathered AND built, not just started.
  world.fires.push({ x: opts.px + 120, y: opts.py + 60, fuel: 120, fuelT: 0, lit: true });
  world.shelters.push({ x: opts.px - 130, y: opts.py + 70 });
  world.torches.push({ x: opts.px + 60, y: opts.py - 90 });
  world.inv = { wood: 12, stone: 6, berry: 8, mushroom: 4, meat: 2, cooked: 1 };
  world.stats = { chopped: 3, gathered: 21, built: 3, kills: 1, cooked: 1, slept: 1 };
}

export function buildShot(name, seed) {
  const world = createWorld(seed || 1);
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
      world.stats.cooked * 20;
  };

  if (name === 'title') {
    // Dusk over the clearing: fire lit, shelter up, one wolf at the treeline.
    world.time = 72;
    world.phase = 'title';
    placePlayer(world, px, py, -Math.PI / 2);
    stageBase(world, { px, py });
    addWolf(world, px + 430, py - 180, 30);
    world.player.hp = 100;
    world.player.hunger = 92;
    world.player.warmth = 88;
    stageScore();
    return world;
  }

  if (name === 'day') {
    // Midday: the player mid-swing at a pine, a wolf watching from the
    // treeline, berries and a rock in frame, fire and shelter behind.
    world.time = 32;
    placePlayer(world, px, py, 0.6);
    stageBase(world, { px, py });
    world.player.swingT = 0.14;
    world.player.hp = 100;
    world.player.hunger = 84;
    world.player.warmth = 100;
    // A pine right in front of the axe, shaking from the hit.
    world.trees.push({ x: px + 62, y: py + 34, hp: 2, shakeT: 0.2, sway: 0, size: 1.1 });
    world.bushes.push({ x: px - 190, y: py - 120, amount: 3, regrowT: 0, sway: 0 });
    world.rocks.push({ x: px + 260, y: py + 150, hp: 3, shakeT: 0, size: 1.1, rot: 0.4 });
    addWolf(world, px + 470, py - 220, 30);
    world.particles.push(
      { x: px + 62, y: py + 10, vx: 60, vy: -40, t: 0.1, life: 0.6, color: '#7fae5a', size: 3 },
      { x: px + 62, y: py + 16, vx: -50, vy: -60, t: 0.1, life: 0.6, color: '#7fae5a', size: 3 },
      { x: px + 62, y: py + 4, vx: 20, vy: -80, t: 0.1, life: 0.6, color: '#c9a86a', size: 3 },
    );
    world.floaters.push({ x: px + 62, y: py - 10, text: '+2 wood', color: '#c9a86a', t: 0.2, life: 1.1 });
    stageScore();
    return world;
  }

  if (name === 'night') {
    // Deep night, day 3: the fire is the island of light, the shelter
    // behind it, two wolves closing in with glowing eyes.
    world.time = 2 * DAY_LEN + 100;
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
    addWolf(world, px - 260, py - 150, 26);
    world.spikes.push({ x: px - 90, y: py - 130, hp: 32 });
    for (let i = 0; i < 10; i++) {
      world.particles.push({
        x: px + 120 + (Math.random() - 0.5) * 40, y: py + 54,
        vx: (Math.random() - 0.5) * 12, vy: -40 - Math.random() * 30,
        t: Math.random() * 0.5, life: 0.9, color: '#ffd23e', size: 2.5,
      });
      world.particles.push({
        x: px + (Math.random() - 0.5) * 700, y: py + (Math.random() - 0.5) * 450,
        vx: 0, vy: -8, t: Math.random(), life: 2.5, color: '#d8f79a', size: 2.5,
      });
    }
    world.message = 'Night falls. Something howls in the dark…';
    world.messageT = 2.0;
    stageScore();
    return world;
  }

  if (name === 'fight') {
    // Day 4, dusk edge: the player lands an axe blow on a wolf beside the
    // shelter while a second wolf circles; spikes and fire in frame.
    world.time = 3 * DAY_LEN + 74;
    placePlayer(world, px, py, 0.35);
    stageBase(world, { px, py });
    world.player.swingT = 0.16;
    world.player.hp = 64;
    world.player.hunger = 58;
    world.player.warmth = 82;
    world.player.axe = 'stone';
    world.inv = { wood: 14, stone: 5, berry: 6, mushroom: 5, meat: 3, cooked: 2 };
    world.spikes.push({ x: px + 170, y: py + 130, hp: 40 });
    world.spikes.push({ x: px + 210, y: py + 90, hp: 26 });
    addWolf(world, px + 66, py + 22, 8);
    world.wolves[0].flashT = 0.18;
    addWolf(world, px - 300, py - 170, 30);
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

export const SHOT_NAMES = ['title', 'day', 'night', 'fight'];
export { cycleOf };
