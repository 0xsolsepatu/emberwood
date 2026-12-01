// Emberwood — main.js: the frame loop, screen transitions and wiring.
// The simulation runs in fixed 1/60 s steps; rendering reads the state
// only. With ?shot=<name>&seed=<n> the game renders one staged frame
// synchronously and stops, which is how the screenshots are taken.

import { createWorld, stepWorld, darknessAt } from './world.js';
import { renderWorld, renderTitle, renderEnd } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { buildShot } from './shots.js';
import { VIEW_W, VIEW_H, STEP } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1');

const input = createInput(canvas);
const audio = createAudio();
let world = createWorld(seed);
let best = 0;
try {
  best = Number(localStorage.getItem('emberwood-best') || '0');
} catch (err) {
  best = 0;
}

function saveBest() {
  if (world.score > best) {
    best = world.score;
    try {
      localStorage.setItem('emberwood-best', String(best));
    } catch (err) {
      // Headless or private mode: the best score is a display nicety only.
    }
  }
}

// A staged screenshot: one fixed frame, no loop, no timers. Staged shots
// use a closer camera (zoom 1.6) so the character, the fire, the garden
// and the threat all read at contact-sheet size; the render code, the
// world and the HUD are the same as live play.
if (shotName) {
  world = buildShot(shotName, seed);
  if (world.phase === 'title') renderTitle(ctx, world);
  else if (world.phase === 'dead') renderEnd(ctx, world, false);
  else if (world.phase === 'won') renderEnd(ctx, world, true);
  else renderWorld(ctx, world, { zoom: 1.6 });
  document.title = 'Emberwood — shot ' + shotName;
  window.__emberWorld = world;
} else {
  let last = performance.now();
  let acc = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;

    // Title screen: the world idles behind the title (slow drift only).
    if (world.phase === 'title') {
      world.time += dt * 0.4;
      if (input.clicked || input.hit('action') || input.hit('confirm')) {
        audio.ensure();
        world.phase = 'play';
        world.time = 0;
        world.player.x = 1300;
        world.player.y = 950;
        world.camera.x = 1300;
        world.camera.y = 950;
      }
      renderTitle(ctx, world);
      input.endStep();
      return;
    }

    if (input.hit('pause') && (world.phase === 'play')) {
      world.paused = !world.paused;
    }
    if (input.hit('restart') && world.phase !== 'title') {
      const s = seed;
      world = createWorld(s);
      world.phase = 'play';
    }
    if (input.hit('mute')) {
      audio.ensure();
      audio.muted = !audio.muted;
    }

    if (world.phase === 'play' && !world.paused) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 5) {
        stepWorld(world, input, audio, STEP);
        input.endStep();
        acc -= STEP;
        n++;
      }
      if (n === 5) acc = 0;
    } else {
      input.endStep();
    }

    if (world.phase === 'dead' || world.phase === 'won') saveBest();

    if (world.phase === 'dead') renderEnd(ctx, world, false);
    else if (world.phase === 'won') renderEnd(ctx, world, true);
    else renderWorld(ctx, world);

    // Dusk hint, once per night, as a toast in the world itself.
    void darknessAt;
  }

  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  requestAnimationFrame(frame);
  window.__emberWorld = world;
  window.__emberInput = input;
}
