// Emberwood — render.js: every pixel the game shows. All art is procedural
// canvas drawing — no image files — with a dark outline under the player,
// wolves and buildings so they still read at contact-sheet size. The HUD
// is drawn on the same canvas in the same art, oversized and high contrast.

import { VIEW_W, VIEW_H, DAY_LEN, DAWN_END, DAY_END, DUSK_END, BUILDS, PALETTE, NIGHTS_TO_WIN } from './config.js';
import { darknessAt, cycleOf, dayOf, isNight } from './world.js';
import { clamp, lerp } from './random.js';
import { drawRain } from './weather.js';
import { fishJumpHeight } from './fishing.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function outline(ctx) {
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(10, 16, 10, 0.55)';
  ctx.stroke();
}

function drawHeart(ctx, x, y, s, filled) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s, y - s * 0.55, x - s * 0.45, y - s * 1.15, x, y - s * 0.35);
  ctx.bezierCurveTo(x + s * 0.45, y - s * 1.15, x + s, y - s * 0.55, x, y + s * 0.35);
  ctx.closePath();
  ctx.fillStyle = filled ? PALETTE.heart : PALETTE.heartEmpty;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(10, 10, 10, 0.6)';
  ctx.stroke();
}

function drawPine(ctx, x, y, size, sway, time) {
  const wob = Math.sin(time * 0.9 + sway) * 2 * size;
  ctx.save();
  ctx.translate(x + wob, y);
  // Trunk.
  ctx.fillStyle = PALETTE.trunk;
  ctx.fillRect(-3 * size, -6 * size, 6 * size, 14 * size);
  // Three layered triangles, darkest at the back.
  const layers = [
    { w: 46, h: 34, y: -52, c: PALETTE.pineDark },
    { w: 38, h: 32, y: -36, c: PALETTE.pine },
    { w: 28, h: 28, y: -20, c: PALETTE.pineSnow },
  ];
  for (const L of layers) {
    ctx.beginPath();
    ctx.moveTo(-L.w / 2 * size, L.y * size);
    ctx.lineTo(L.w / 2 * size, L.y * size);
    ctx.lineTo(0, (L.y - L.h) * size);
    ctx.closePath();
    ctx.fillStyle = L.c;
    ctx.fill();
    outline(ctx);
  }
  ctx.restore();
}

function drawRock(ctx, x, y, size, rot) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(-18 * size, 6 * size);
  ctx.lineTo(-12 * size, -12 * size);
  ctx.lineTo(4 * size, -16 * size);
  ctx.lineTo(18 * size, -4 * size);
  ctx.lineTo(14 * size, 8 * size);
  ctx.lineTo(-6 * size, 10 * size);
  ctx.closePath();
  ctx.fillStyle = PALETTE.rock;
  ctx.fill();
  outline(ctx);
  ctx.beginPath();
  ctx.moveTo(-12 * size, -12 * size);
  ctx.lineTo(4 * size, -16 * size);
  ctx.lineTo(10 * size, -2 * size);
  ctx.lineTo(-8 * size, -2 * size);
  ctx.closePath();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.fill();
  ctx.restore();
}

function drawBush(ctx, x, y, amount, sway, time) {
  const wob = Math.sin(time * 1.1 + sway) * 1.5;
  ctx.save();
  ctx.translate(x + wob, y);
  ctx.beginPath();
  ctx.arc(-10, -6, 13, 0, Math.PI * 2);
  ctx.arc(8, -10, 14, 0, Math.PI * 2);
  ctx.arc(0, 2, 14, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.berryBush;
  ctx.fill();
  outline(ctx);
  if (amount > 0) {
    ctx.fillStyle = PALETTE.berry;
    for (let i = 0; i < amount * 2; i++) {
      const a = (i / (amount * 2)) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 11, -6 + Math.sin(a) * 8, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMushroom(ctx, x, y, amount) {
  if (amount <= 0) {
    ctx.fillStyle = '#6b8a4a';
    ctx.beginPath();
    ctx.ellipse(x, y, 8, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  for (let i = 0; i < amount; i++) {
    const ox = (i - (amount - 1) / 2) * 12;
    ctx.fillStyle = '#efe6c8';
    ctx.fillRect(x + ox - 2, y - 8, 4, 10);
    ctx.beginPath();
    ctx.arc(x + ox, y - 8, 8, Math.PI, 0);
    ctx.closePath();
    ctx.fillStyle = PALETTE.mushroomCap;
    ctx.fill();
    outline(ctx);
    ctx.fillStyle = '#f5edd6';
    ctx.beginPath();
    ctx.arc(x + ox - 3, y - 12, 1.6, 0, Math.PI * 2);
    ctx.arc(x + ox + 3, y - 10, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFire(ctx, x, y, fuel, time, lit) {
  // Stone ring.
  ctx.fillStyle = PALETTE.rockDark;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Crossed logs.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(-16, -3, 32, 6);
  ctx.rotate(-1.0);
  ctx.fillRect(-16, -3, 32, 6);
  ctx.restore();
  if (!lit) {
    ctx.fillStyle = 'rgba(30, 30, 30, 0.5)';
    ctx.beginPath();
    ctx.arc(x, y - 4, 10, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  const flick = 1 + Math.sin(time * 9 + x) * 0.12 + Math.sin(time * 23) * 0.06;
  const h = 42 * flick;
  ctx.beginPath();
  ctx.moveTo(x - 15, y);
  ctx.quadraticCurveTo(x - 17, y - h * 0.7, x, y - h);
  ctx.quadraticCurveTo(x + 17, y - h * 0.7, x + 15, y);
  ctx.closePath();
  ctx.fillStyle = PALETTE.fireEdge;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 10, y);
  ctx.quadraticCurveTo(x - 11, y - h * 0.5, x, y - h * 0.68);
  ctx.quadraticCurveTo(x + 11, y - h * 0.5, x + 10, y);
  ctx.closePath();
  ctx.fillStyle = PALETTE.fireMid;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x - 5, y);
  ctx.quadraticCurveTo(x - 6, y - h * 0.35, x, y - h * 0.45);
  ctx.quadraticCurveTo(x + 6, y - h * 0.35, x + 5, y);
  ctx.closePath();
  ctx.fillStyle = PALETTE.fireCore;
  ctx.fill();
  // Fuel pips above the fire.
  for (let i = 0; i < Math.min(8, Math.ceil(fuel / 30)); i++) {
    ctx.fillStyle = i < Math.ceil(fuel / 30) ? '#ff7a1a' : 'rgba(255,255,255,0.25)';
    ctx.fillRect(x - 20 + i * 6, y - 52, 4, 6);
  }
}

function drawShelter(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  // Lean-to: two poles and a thatched slope.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-26, 6);
  ctx.lineTo(-6, -30);
  ctx.moveTo(26, 6);
  ctx.lineTo(6, -30);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-30, 8);
  ctx.lineTo(0, -34);
  ctx.lineTo(30, 8);
  ctx.closePath();
  ctx.fillStyle = '#a8843f';
  ctx.fill();
  outline(ctx);
  ctx.strokeStyle = 'rgba(90, 58, 34, 0.7)';
  ctx.lineWidth = 1.5;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 11 - 4, -24 + Math.abs(i) * 7);
    ctx.lineTo(i * 11 + 4, -8 + Math.abs(i) * 3);
    ctx.stroke();
  }
  ctx.fillStyle = '#7a5a30';
  ctx.fillRect(-24, 2, 48, 7);
  ctx.restore();
}

function drawSpikes(ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 14 - 6, 8);
    ctx.lineTo(i * 14, -22);
    ctx.lineTo(i * 14 + 6, 8);
    ctx.closePath();
    ctx.fillStyle = '#c9a86a';
    ctx.fill();
    outline(ctx);
  }
  ctx.restore();
}

function drawGarden(ctx, x, y, garden, time) {
  ctx.save();
  ctx.translate(x, y);
  // Tilled soil bed, darker than the grass around it.
  ctx.fillStyle = '#6b4a2f';
  rr(ctx, -36, -14, 72, 28, 7);
  ctx.fill();
  outline(ctx);
  // Furrows down the bed.
  ctx.strokeStyle = 'rgba(40, 26, 14, 0.65)';
  ctx.lineWidth = 2;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(-30, i * 8);
    ctx.lineTo(30, i * 8);
    ctx.stroke();
  }
  if (!garden.planted) {
    // Empty bed: a few pale seed dots, waiting for a berry.
    ctx.fillStyle = 'rgba(245, 237, 214, 0.55)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(-24 + i * 12, -6 + (i % 2) * 10, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }
  const stage = garden.stage;
  const sway = Math.sin(time * 1.4 + x) * 1.5;
  ctx.strokeStyle = '#3f7038';
  ctx.lineWidth = 2;
  if (stage === 0) {
    // Fresh shoots: three tiny green spikes.
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 16, 4);
      ctx.lineTo(i * 16 + sway, -8);
      ctx.stroke();
    }
  } else if (stage === 1) {
    // Leaves opening: small green fans.
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = '#5d8a4a';
      ctx.beginPath();
      ctx.arc(i * 16 + sway, -4, 7, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // A full bush: three leafy crowns, berries when ripe.
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = '#3f7038';
      ctx.beginPath();
      ctx.arc(i * 16 + sway, -8, 11, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx);
    }
    if (stage >= 3) {
      // Ripe: bright berries the player can spot at a glance.
      ctx.fillStyle = '#d43d5c';
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 20, -8 + Math.sin(a) * 8, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(255, 210, 62, 0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -6, 40, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawBoar(ctx, x, y, boar, time) {
  const facing = boar.dir;
  const charging = boar.state === 'charge';
  const bob = Math.sin(time * 7 + boar.seed) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob * 0.5);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 16, 24, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs, trotting when it charges.
  ctx.strokeStyle = '#5a3a22';
  ctx.lineWidth = 4;
  const legSwing = charging ? Math.sin(time * 18) * 5 : 0;
  for (let i = -1; i <= 1; i += 2) {
    ctx.beginPath();
    ctx.moveTo(i * 14, 6);
    ctx.lineTo(i * 14 + legSwing, 16);
    ctx.stroke();
  }
  // Body: a big brown barrel, darker than a wolf and twice as wide.
  ctx.beginPath();
  ctx.ellipse(0, 0, 27, 15, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#7a5230';
  ctx.fill();
  outline(ctx);
  // Bristled back: a dark ridge of spikes along the spine.
  ctx.fillStyle = '#4a3018';
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 9 - 4, -10);
    ctx.lineTo(i * 9, -20);
    ctx.lineTo(i * 9 + 4, -10);
    ctx.closePath();
    ctx.fill();
  }
  // Head, turned toward facing.
  const hx = Math.cos(facing) * 26;
  const hy = Math.sin(facing) * 4 - 4;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 12, 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#6b4526';
  ctx.fill();
  outline(ctx);
  // Snout.
  ctx.beginPath();
  ctx.ellipse(hx + Math.cos(facing) * 11, hy + Math.sin(facing) * 5 + 2, 6, 4, facing, 0, Math.PI * 2);
  ctx.fillStyle = '#8a6b4a';
  ctx.fill();
  // Tusks: two white points, the thing that tells it from a wolf.
  ctx.fillStyle = '#f5edd6';
  for (let i = -1; i <= 1; i += 2) {
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(facing) * 12 - i * 3, hy + 4);
    ctx.lineTo(hx + Math.cos(facing) * 16 - i * 3, hy - 4);
    ctx.lineTo(hx + Math.cos(facing) * 12 - i * 3, hy - 1);
    ctx.closePath();
    ctx.fill();
  }
  // Eye: amber while grazing, red while charging.
  ctx.fillStyle = charging ? '#ff3b30' : '#ffb347';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(facing) * 3, hy - 3, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // A hit keeps the boar brown and adds a red damage ring.
  if (boar.flashT > 0) {
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -2, 36, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Warning beat: a bold "!" above its head before it charges.
  if (boar.state === 'warn') {
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', 0, -30);
  }
  ctx.restore();
}

function drawTorch(ctx, x, y, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#5a3a22';
  ctx.fillRect(-2, -22, 4, 26);
  const flick = 1 + Math.sin(time * 11 + y) * 0.15;
  ctx.beginPath();
  ctx.ellipse(0, -28, 6 * flick, 9 * flick, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.fireMid;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(0, -28, 3 * flick, 5 * flick, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.fireCore;
  ctx.fill();
  ctx.restore();
}

function drawWolf(ctx, x, y, facing, flashT, time, seed) {
  const bob = Math.sin(time * 6 + seed) * 1.5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(clamp(Math.sin(facing) * 0.2, -0.2, 0.2));
  // Tail.
  ctx.strokeStyle = PALETTE.wolfDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-16, -2);
  ctx.quadraticCurveTo(-26, -6 + Math.sin(time * 3 + seed) * 3, -24, 2);
  ctx.stroke();
  // Body. A hit keeps the wolf grey and adds a red damage ring: the
  // shape must still read as a wolf inside the fire's light pool.
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.wolf;
  ctx.fill();
  outline(ctx);
  if (flashT > 0) {
    ctx.strokeStyle = '#ff3b30';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -2, 28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 22, -2 + Math.sin(a) * 22);
      ctx.lineTo(Math.cos(a) * 28, -2 + Math.sin(a) * 28);
      ctx.stroke();
    }
  }
  // Head, facing direction.
  const hx = Math.cos(facing) * 20;
  const hy = Math.sin(facing) * 4 - 4;
  ctx.beginPath();
  ctx.ellipse(hx, hy, 11, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.wolf;
  ctx.fill();
  outline(ctx);
  // Ears.
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 6);
  ctx.lineTo(hx - 3, hy - 14);
  ctx.lineTo(hx + 1, hy - 6);
  ctx.moveTo(hx + 3, hy - 6);
  ctx.lineTo(hx + 7, hy - 14);
  ctx.lineTo(hx + 9, hy - 5);
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.fill();
  // Snout.
  ctx.beginPath();
  ctx.ellipse(hx + Math.cos(facing) * 10, hy + Math.sin(facing) * 6 + 2, 5, 3.5, facing, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.wolfDark;
  ctx.fill();
  // Glowing eyes — the threat must read at a glance, day or night.
  const ex = hx + Math.cos(facing) * 4;
  const ey = hy - 2;
  ctx.fillStyle = PALETTE.wolfEye;
  ctx.beginPath();
  ctx.arc(ex - 3, ey, 2.4, 0, Math.PI * 2);
  ctx.arc(ex + 3, ey, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRabbit(ctx, x, y, rabbit, time) {
  const hopping = rabbit.state !== 'hide' && Math.sin(time * 9 + rabbit.seed) > 0;
  const bob = hopping ? -3 : 0;
  ctx.save();
  ctx.translate(x, y + bob);
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 8, 11, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: a small grey-brown crouch, half a wolf's size.
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#9a8a76';
  ctx.fill();
  outline(ctx);
  // Head and long ears: the silhouette that says rabbit at a glance.
  const dir = Math.cos(rabbit.dir) >= 0 ? 1 : -1;
  ctx.beginPath();
  ctx.arc(dir * 10, -6, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#9a8a76';
  ctx.fill();
  outline(ctx);
  ctx.fillStyle = '#8a7a66';
  ctx.beginPath();
  ctx.ellipse(dir * 8 - 2, -18, 2.5, 8, -0.2 * dir, 0, Math.PI * 2);
  ctx.ellipse(dir * 12 - 1, -18, 2.5, 8, 0.15 * dir, 0, Math.PI * 2);
  ctx.fill();
  // Eye.
  ctx.fillStyle = '#1d1a16';
  ctx.beginPath();
  ctx.arc(dir * 13, -7, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // White tail: the flash that reads at contact-sheet size.
  ctx.fillStyle = '#f5edd6';
  ctx.beginPath();
  ctx.arc(-dir * 12, -2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// Fish in the pond: slow darts under the surface, and every few
// seconds one arcs out of the water with a white splash ring — the
// pond reads as alive even before anyone fishes it.
function drawPondFish(ctx, world, time) {
  const pond = world.pond;
  for (const f of world.pondFish) {
    const fx = pond.x + Math.cos(f.angle + time * 0.08) * pond.rx * 0.45;
    const fy = pond.y + Math.sin(f.angle + time * 0.08) * pond.ry * 0.45;
    const jump = fishJumpHeight(f, time);
    if (jump > 0) {
      // Mid-jump: a pale fish arcs out of the water over a white
      // splash ring — big and bright enough to read at thumbnail size.
      ctx.strokeStyle = 'rgba(245, 237, 214, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 18 + jump * 0.25, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.save();
      ctx.translate(fx, fy - jump);
      ctx.rotate(-0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 5, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#d8ecf2';
      ctx.fill();
      outline(ctx);
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(fx, fy);
      ctx.beginPath();
      ctx.ellipse(0, 0, 9, 3.5, Math.sin(time * 0.5 + f.seed), 0, Math.PI * 2);
      ctx.fillStyle = '#2e5f6e';
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 1, 6, 2, Math.sin(time * 0.5 + f.seed), 0, Math.PI * 2);
      ctx.fillStyle = '#7fb8c9';
      ctx.fill();
      ctx.restore();
    }
  }
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(p.walkT * 12) * 2 : Math.sin(time * 2) * 1;
  ctx.save();
  ctx.translate(p.x, p.y + bob * 0.4);
  if (p.invulnT > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.45;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Axe, mid-swing when swinging.
  const swing = p.swingT > 0 ? (1 - p.swingT / 0.28) : 0;
  const axeAngle = p.facing + (p.swingT > 0 ? lerp(-1.2, 1.2, swing) : -0.5);
  ctx.save();
  ctx.rotate(axeAngle);
  ctx.translate(16, 0);
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(14, 0);
  ctx.stroke();
  ctx.fillStyle = p.axe === 'stone' ? '#9a9aa2' : '#c9a86a';
  ctx.beginPath();
  ctx.moveTo(14, -7);
  ctx.lineTo(22, 0);
  ctx.lineTo(14, 7);
  ctx.closePath();
  ctx.fill();
  outline(ctx);
  ctx.restore();
  // Cloak body.
  ctx.beginPath();
  ctx.moveTo(-12, 12);
  ctx.quadraticCurveTo(-14, -6, 0, -10);
  ctx.quadraticCurveTo(14, -6, 12, 12);
  ctx.quadraticCurveTo(0, 16, -12, 12);
  ctx.closePath();
  ctx.fillStyle = PALETTE.cloak;
  ctx.fill();
  outline(ctx);
  ctx.beginPath();
  ctx.moveTo(-8, 10);
  ctx.lineTo(0, -8);
  ctx.lineTo(8, 10);
  ctx.closePath();
  ctx.fillStyle = PALETTE.cloakDark;
  ctx.fill();
  // Hood + face, turned toward facing.
  const fx = Math.cos(p.facing) * 4;
  const fy = Math.sin(p.facing) * 3;
  ctx.beginPath();
  ctx.arc(fx, -12 + fy * 0.4, 9, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.hood;
  ctx.fill();
  outline(ctx);
  ctx.beginPath();
  ctx.arc(fx + 2, -11 + fy * 0.4, 5.5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.skin;
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(fx + 1, -12 + fy * 0.4, 1.2, 0, Math.PI * 2);
  ctx.arc(fx + 5, -12 + fy * 0.4, 1.2, 0, Math.PI * 2);
  ctx.fill();
  // Lantern glow in the off hand.
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.arc(-12, 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawGround(ctx, world, camX, camY, time) {
  const dark = darknessAt(world.time);
  const day = dayOf(world.time);
  // Grass base shifts with the time of day.
  const base = dark < 0.5
    ? (dark < 0.2 ? PALETTE.grassDay : PALETTE.grassDusk)
    : PALETTE.grassNight;
  ctx.fillStyle = base;
  ctx.fillRect(camX - 40, camY - 40, VIEW_W + 80, VIEW_H + 80);
  // Dirt patches.
  ctx.fillStyle = dark > 0.5 ? '#5a4630' : PALETTE.dirt;
  for (let i = 0; i < 7; i++) {
    const px = ((i * 397) % 2400) + 80;
    const py = ((i * 613) % 1700) + 80;
    ctx.beginPath();
    ctx.ellipse(px, py, 90 + (i % 3) * 30, 46 + (i % 2) * 18, 0.4 * i, 0, Math.PI * 2);
    ctx.fill();
  }
  // Pond.
  const pond = world.pond;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.pondDeep;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx - 12, pond.ry - 9, 0, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.pond;
  ctx.fill();
  ctx.strokeStyle = 'rgba(245, 237, 214, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(pond.x - 30, pond.y - 10, 60, 22, -0.3, 0.2, 1.4);
  ctx.stroke();
  // Reeds at the pond edge.
  ctx.strokeStyle = '#3f7038';
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const rx = pond.x + Math.cos(a) * pond.rx;
    const ry = pond.y + Math.sin(a) * pond.ry;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + Math.sin(time + i) * 3, ry - 16);
    ctx.stroke();
  }
  drawPondFish(ctx, world, time);
  // Grass tufts and flowers, drawn only near the camera.
  for (const g of world.grass) {
    if (g.x < camX - 60 || g.x > camX + VIEW_W + 60 || g.y < camY - 60 || g.y > camY + VIEW_H + 60) continue;
    ctx.strokeStyle = g.hue > 0.7 ? '#7fae5a' : '#4a7038';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x - 3 * g.s, g.y - 8 * g.s);
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(g.x + 3 * g.s, g.y - 9 * g.s);
    ctx.stroke();
  }
  for (const f of world.flowers) {
    if (f.x < camX - 20 || f.x > camX + VIEW_W + 20 || f.y < camY - 20 || f.y > camY + VIEW_H + 20) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  void day;
}

function drawNight(ctx, world, time, zoom) {
  const dark = darknessAt(world.time);
  if (dark <= 0.02) return;
  ctx.fillStyle = `rgba(8, 12, 40, ${0.62 * dark})`;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Light pools, additive, so fires and torches cut the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const z = zoom || 1;
  const lights = [];
  for (const f of world.fires) if (f.lit) lights.push({ x: f.x, y: f.y, r: 230 });
  for (const t of world.torches) lights.push({ x: t.x, y: t.y, r: 130 });
  lights.push({ x: world.player.x, y: world.player.y, r: 120 });
  const cam = world.camera;
  for (const L of lights) {
    const sx = (L.x - cam.x) * z + VIEW_W / 2;
    const sy = (L.y - cam.y) * z + VIEW_H / 2;
    const grad = ctx.createRadialGradient(sx, sy, 10, sx, sy, L.r * z);
    grad.addColorStop(0, 'rgba(255, 190, 90, 0.5)');
    grad.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(sx, sy, L.r * z, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawItemIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'wood') {
    ctx.fillStyle = '#8a6b4a';
    ctx.fillRect(-9, -4, 18, 8);
    ctx.fillStyle = '#c9a86a';
    ctx.beginPath();
    ctx.arc(9, 0, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'stone') {
    ctx.fillStyle = PALETTE.rock;
    ctx.beginPath();
    ctx.moveTo(-8, 5);
    ctx.lineTo(-4, -6);
    ctx.lineTo(6, -5);
    ctx.lineTo(8, 5);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'berry') {
    ctx.fillStyle = PALETTE.berry;
    ctx.beginPath();
    ctx.arc(-3, -2, 4, 0, Math.PI * 2);
    ctx.arc(4, 2, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'mushroom') {
    ctx.fillStyle = PALETTE.mushroomCap;
    ctx.beginPath();
    ctx.arc(0, -2, 7, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#efe6c8';
    ctx.fillRect(-2, -2, 4, 6);
  } else if (kind === 'meat') {
    ctx.fillStyle = '#c96a5a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#efe6c8';
    ctx.beginPath();
    ctx.arc(9, -4, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'cooked') {
    ctx.fillStyle = '#a85a30';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(9, -4, 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'fish') {
    ctx.fillStyle = '#7fb8c9';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-13, -5);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1d1a16';
    ctx.beginPath();
    ctx.arc(5, -1, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'cookedFish') {
    ctx.fillStyle = '#a85a30';
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-13, -5);
    ctx.lineTo(-13, 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.arc(5, -1, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHUD(ctx, world) {
  const p = world.player;
  const inv = world.inv;
  ctx.save();
  // Top-left panel: health, hunger, warmth.
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, 12, 12, 300, 96, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Hearts: 10 hearts, 10 hp each.
  for (let i = 0; i < 10; i++) {
    drawHeart(ctx, 30 + i * 27, 34, 9, p.hp > i * 10);
  }
  // Hunger bar.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  rr(ctx, 18, 52, 220, 14, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.hunger;
  rr(ctx, 18, 52, Math.max(14, 220 * (p.hunger / 100)), 14, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HUNGER', 246, 64);
  // Warmth bar.
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  rr(ctx, 18, 74, 220, 14, 7);
  ctx.fill();
  ctx.fillStyle = p.warmth > 30 ? PALETTE.warmth : PALETTE.cold;
  rr(ctx, 18, 74, Math.max(14, 220 * (p.warmth / 100)), 14, 7);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('WARMTH', 246, 86);

  // Top-centre: day + sun/moon dial.
  const cyc = cycleOf(world.time);
  const day = dayOf(world.time);
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, VIEW_W / 2 - 130, 12, 260, 56, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('DAY ' + day + ' / ' + NIGHTS_TO_WIN, VIEW_W / 2, 36);
  // Dial: an arc the sun/moon travels across.
  ctx.strokeStyle = 'rgba(245, 237, 214, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 62, 26, Math.PI, 0);
  ctx.stroke();
  const dialA = Math.PI + (cyc / DAY_LEN) * Math.PI;
  const dx = VIEW_W / 2 + Math.cos(dialA) * 26;
  const dy = 62 - Math.sin(dialA) * 26;
  ctx.fillStyle = isNight(world.time) ? '#e8ecf5' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(dx, dy, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '12px sans-serif';
  const phaseLabel = isNight(world.time) ? 'NIGHT — wolves hunt'
    : world.rain ? 'RAIN — fires burn fast, gardens grow fast'
    : cyc < DAWN_END ? 'DAWN'
    : cyc < DAY_END ? 'DAY — gather, fish & hunt'
    : 'DUSK — get to your fire';
  ctx.fillText(phaseLabel, VIEW_W / 2, 106);

  // Top-right: score + objective.
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, VIEW_W - 262, 12, 250, 56, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('SCORE ' + world.score, VIEW_W - 24, 34);
  ctx.fillStyle = PALETTE.textDim;
  ctx.font = '13px sans-serif';
  ctx.fillText(day > NIGHTS_TO_WIN ? 'You survived!' : 'Survive ' + NIGHTS_TO_WIN + ' nights', VIEW_W - 24, 54);

  // Bottom-centre hotbar: the small inventory.
  const items = [
    ['wood', inv.wood], ['stone', inv.stone], ['berry', inv.berry],
    ['mushroom', inv.mushroom], ['meat', inv.meat], ['fish', inv.fish],
    ['cooked', inv.cooked], ['cookedFish', inv.cookedFish],
  ];
  const slotW = 62;
  const barW = items.length * slotW + 10;
  const bx = VIEW_W / 2 - barW / 2;
  const by = VIEW_H - 62;
  ctx.fillStyle = PALETTE.hudPanel;
  rr(ctx, bx, by, barW, 52, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.stroke();
  ctx.textAlign = 'center';
  items.forEach(([kind, n], i) => {
    const cx = bx + 5 + slotW / 2 + i * slotW;
    drawItemIcon(ctx, kind, cx, by + 20);
    ctx.fillStyle = n > 0 ? PALETTE.text : PALETTE.textDim;
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText(String(n), cx, by + 44);
  });

  // Build menu, bottom-left, when a build is selected.
  if (world.buildSel > 0) {
    const def = BUILDS[world.buildSel];
    ctx.fillStyle = PALETTE.hudPanel;
    rr(ctx, 12, VIEW_H - 92, 330, 80, 10);
    ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BUILD: ' + def.name + '  —  ' + def.cost.wood + ' wood' + (def.cost.stone ? ' + ' + def.cost.stone + ' stone' : ''), 24, VIEW_H - 66);
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '13px sans-serif';
    ctx.fillText(def.hint, 24, VIEW_H - 44);
    ctx.fillText('Click to place · 1-5 to switch · right-click to cancel', 24, VIEW_H - 24);
  } else {
    ctx.fillStyle = 'rgba(12, 18, 14, 0.6)';
    rr(ctx, 12, VIEW_H - 52, 330, 40, 10);
    ctx.fill();
    ctx.fillStyle = PALETTE.textDim;
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('1 Fire · 2 Lean-to · 3 Spikes · 4 Torch · 5 Garden · C axe · Q eat · E use', 24, VIEW_H - 27);
  }

  // Message toast.
  if (world.messageT > 0 && world.message) {
    ctx.globalAlpha = clamp(world.messageT, 0, 1);
    ctx.fillStyle = PALETTE.hudPanel;
    const w = ctx.measureText(world.message).width + 36;
    rr(ctx, VIEW_W / 2 - w / 2, 112, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(world.message, VIEW_W / 2, 134);
    ctx.globalAlpha = 1;
  }

  // Low-health pulse.
  if (p.hp > 0 && p.hp <= 30) {
    const pulse = 0.12 + 0.08 * Math.sin(world.time * 6);
    ctx.fillStyle = `rgba(232, 56, 79, ${pulse})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  ctx.restore();
}

function drawFloaters(ctx, world) {
  ctx.save();
  ctx.font = 'bold 14px sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    const a = 1 - f.t / f.life;
    ctx.globalAlpha = a;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - f.t * 34);
  }
  ctx.restore();
}

function drawParticles(ctx, world) {
  ctx.save();
  for (const pt of world.particles) {
    ctx.globalAlpha = 1 - pt.t / pt.life;
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
  }
  ctx.restore();
}

// opts.zoom pulls the camera closer for staged screenshots: the same
// render code, the same world, just a tighter frame so the character,
// the fire, the garden and the threat all read at contact-sheet size.
// Live play always runs at zoom 1.
export function renderWorld(ctx, world, opts) {
  const zoom = (opts && opts.zoom) || 1;
  const time = world.time;
  const cam = world.camera;
  const shakeX = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  const shakeY = world.shake > 0 ? (Math.random() - 0.5) * world.shake : 0;
  const camX = cam.x - VIEW_W / (2 * zoom) + shakeX;
  const camY = cam.y - VIEW_H / (2 * zoom) + shakeY;

  ctx.save();
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cam.x - shakeX, -cam.y - shakeY);
  drawGround(ctx, world, camX, camY, time);
  // World edge: a ring of dark pines hems the clearing in.
  ctx.fillStyle = '#1d3a24';
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const ex = 1300 + Math.cos(a) * 1330;
    const ey = 950 + Math.sin(a) * 980;
    ctx.beginPath();
    ctx.moveTo(ex - 26, ey + 20);
    ctx.lineTo(ex, ey - 52);
    ctx.lineTo(ex + 26, ey + 20);
    ctx.closePath();
    ctx.fill();
  }
  // Entities, roughly back to front by y.
  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, f: () => drawPine(ctx, t.x + (t.shakeT > 0 ? Math.sin(time * 40) * 3 : 0), t.y, t.size, t.sway, time) });
  for (const r of world.rocks) drawables.push({ y: r.y, f: () => drawRock(ctx, r.x, r.y, r.size, r.rot) });
  for (const b of world.bushes) drawables.push({ y: b.y, f: () => drawBush(ctx, b.x, b.y, b.amount, b.sway, time) });
  for (const m of world.mushrooms) drawables.push({ y: m.y, f: () => drawMushroom(ctx, m.x, m.y, m.amount) });
  for (const s of world.shelters) drawables.push({ y: s.y, f: () => drawShelter(ctx, s.x, s.y) });
  for (const s of world.spikes) drawables.push({ y: s.y, f: () => drawSpikes(ctx, s.x, s.y) });
  for (const t of world.torches) drawables.push({ y: t.y, f: () => drawTorch(ctx, t.x, t.y, time) });
  for (const f of world.fires) drawables.push({ y: f.y, f: () => drawFire(ctx, f.x, f.y, f.fuel, time, f.lit) });
  for (const g of world.gardens) drawables.push({ y: g.y, f: () => drawGarden(ctx, g.x, g.y, g, time) });
  for (const w of world.wolves) {
    drawables.push({ y: w.y, f: () => drawWolf(ctx, w.x, w.y, Math.atan2(world.player.y - w.y, world.player.x - w.x), w.flashT, time, w.seed) });
  }
  for (const b of world.boars) {
    drawables.push({ y: b.y, f: () => drawBoar(ctx, b.x, b.y, b, time) });
  }
  for (const r of world.rabbits) {
    drawables.push({ y: r.y, f: () => drawRabbit(ctx, r.x, r.y, r, time) });
  }
  drawables.push({ y: world.player.y, f: () => drawPlayer(ctx, world.player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.f();

  // Build ghost: where the selected build would land.
  if (world.buildSel > 0 && world.phase === 'play') {
    const p = world.player;
    const gx = p.x + Math.cos(p.facing) * 64;
    const gy = p.y + Math.sin(p.facing) * 64;
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(gx, gy, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Fishing line: from the player's hands to the bobber, with a gold
  // "!" and splash rings while a fish is biting.
  const cast = world.fishing.cast;
  if (cast) {
    const p = world.player;
    ctx.save();
    ctx.strokeStyle = 'rgba(245, 237, 214, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 10);
    ctx.lineTo(cast.x, cast.y);
    ctx.stroke();
    const bobY = cast.y + Math.sin(time * 4) * 2 - (cast.state === 'biting' ? 4 : 0);
    ctx.fillStyle = '#e8384f';
    ctx.beginPath();
    ctx.arc(cast.x, bobY - 3, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f5edd6';
    ctx.beginPath();
    ctx.arc(cast.x, bobY + 2, 5, Math.PI * 0.15, Math.PI * 0.85);
    ctx.fill();
    if (cast.state === 'biting') {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cast.x, cast.y, 12 + Math.sin(time * 10) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffd23e';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', cast.x, cast.y - 18);
    }
    ctx.restore();
  }

  drawParticles(ctx, world);
  drawFloaters(ctx, world);
  ctx.restore();

  drawNight(ctx, world, time, zoom);
  if (world.rain) drawRain(ctx, VIEW_W, VIEW_H, time);
  if (world.phase === 'play' || world.phase === 'dead' || world.phase === 'won') drawHUD(ctx, world);
}

export function renderTitle(ctx, world) {
  renderWorld(ctx, world);
  ctx.save();
  ctx.fillStyle = 'rgba(8, 14, 10, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 92px Georgia, serif';
  ctx.fillText('EMBERWOOD', VIEW_W / 2, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'italic 30px Georgia, serif';
  ctx.fillText('Survive the Long Night', VIEW_W / 2, 260);
  ctx.font = '17px sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  const lines = [
    'Gather wood, stone and food by day. Build a campfire before dark.',
    'Plant a garden bed with a berry — rain grows it, harvest gives three.',
    'Fish the pond: E casts a line, reel in (E) when the bobber dips.',
    'Rabbits hop the clearing by day; boars charge, wolves hunt at night.',
    'Rain soaks the wood: fires burn fast, gardens grow fast.',
    'Survive 5 nights. The forest is listening.',
    '',
    'WASD / arrows — move      Click / Space — chop, gather, fight',
    'E — use, cook, plant, stoke fire      Q — eat      1-5 — build      C — stone axe',
    'P — pause      M — mute      R — restart',
  ];
  lines.forEach((L, i) => ctx.fillText(L, VIEW_W / 2, 330 + i * 28));
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 26px sans-serif';
  const blink = 0.65 + 0.35 * Math.sin(world.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('CLICK OR PRESS SPACE TO PLAY', VIEW_W / 2, 590);
  ctx.restore();
}

export function renderEnd(ctx, world, won) {
  renderWorld(ctx, world);
  ctx.save();
  ctx.fillStyle = won ? 'rgba(20, 40, 18, 0.72)' : 'rgba(30, 8, 10, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#ffd23e' : '#ff6a5a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText(won ? 'YOU SURVIVED!' : 'THE FOREST CLAIMS YOU', VIEW_W / 2, 240);
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText(
    won ? 'Five nights, and dawn still finds you standing.' : (world.deathCause || 'Your fire went out.'),
    VIEW_W / 2, 290,
  );
  ctx.font = '19px sans-serif';
  ctx.fillStyle = PALETTE.textDim;
  const s = world.stats;
  const lines = [
    'Days survived: ' + (dayOf(world.time) - (won ? 1 : 0)) + '      Score: ' + world.score,
    'Wolves slain: ' + s.kills + '      Trees felled: ' + s.chopped + '      Built: ' + s.built + '      Meals cooked: ' + s.cooked,
    'Gardens harvested: ' + s.harvested + '      Boars slain: ' + s.boars + '      Nights slept: ' + s.slept,
    'Fish caught: ' + s.fished + '      Rabbits hunted: ' + s.rabbits,
  ];
  lines.forEach((L, i) => ctx.fillText(L, VIEW_W / 2, 360 + i * 32));
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', VIEW_W / 2, 470);
  ctx.restore();
}
