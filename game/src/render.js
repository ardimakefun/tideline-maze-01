// render.js — one job: draw the fold-garden as a raised diorama. Hedges
// are extruded blocks with a lit top and a shaded side, the gardener and
// the foxes are big storybook figures with shadows. The frame is split
// three ways and nothing overlaps: a slim HUD strip on top, the garden
// itself filling the left ~80% of the frame, and a dedicated right-hand
// rail holding the parchment garden chart, the objective, the legend and
// the controls. Canvas 2D only, no assets: every leaf, flower and
// firefly is drawn from a per-cell hash, so a garden looks identical on
// every visit.

import { hashCell } from './maze.js';
import { drawChart } from './minimap.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const HUD_H = 58;
// The garden board and the chart rail: fixed regions, no overlap, ever.
const BOARD = { x: 12, y: 66, w: 1022, h: 722 };
const RAIL = { x: 1042, y: 66, w: 226, h: 722 };

export function boardGeometry(maze) {
  return {
    cw: BOARD.w / maze.w, ch: BOARD.h / maze.h,
    x: BOARD.x, y: BOARD.y, w: BOARD.w, h: BOARD.h,
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSkyAndHills(ctx, spec, now) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, spec.sky[0]);
  grad.addColorStop(1, spec.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Distant garden hills and round trees peeking around the diorama.
  ctx.save();
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = spec.hedgeSide;
  for (let i = 0; i < 9; i++) {
    const hx = (i / 8) * VIEW_W + Math.sin(i * 7.3) * 40;
    const hr = 90 + hashCell(i, 3, spec.seed) * 110;
    ctx.beginPath();
    ctx.arc(hx, VIEW_H + hr * 0.35, hr, Math.PI, 0);
    ctx.fill();
  }
  ctx.restore();
  if (spec.decor === 'firefly' || spec.decor === 'ember') {
    for (let i = 0; i < 46; i++) {
      const fx = BOARD.x + hashCell(i, 11, spec.seed) * BOARD.w;
      const fy = BOARD.y + hashCell(i, 23, spec.seed) * BOARD.h;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(now * 1.4 + i * 2.1));
      ctx.save();
      ctx.globalAlpha = tw * 0.8;
      ctx.fillStyle = spec.accent;
      ctx.beginPath(); ctx.arc(fx, fy, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
}

function drawFloor(ctx, state, geo) {
  const { spec, maze, explored } = state;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 14;
  ctx.fillStyle = spec.floorB;
  roundRect(ctx, geo.x - 6, geo.y - 6, geo.w + 12, geo.h + 12, 18);
  ctx.fill();
  ctx.restore();
  for (let y = 0; y < maze.h; y++) {
    for (let x = 0; x < maze.w; x++) {
      const px = geo.x + x * geo.cw, py = geo.y + y * geo.ch;
      ctx.fillStyle = (x + y) % 2 ? spec.floorA : spec.floorB;
      ctx.fillRect(px, py, geo.cw + 1, geo.ch + 1);
      if (explored.has(y * maze.w + x)) {
        // The walked path is worn pale, so the map fills as you go both on
        // the ground and in the corner minimap.
        ctx.fillStyle = spec.path;
        ctx.globalAlpha = 0.2;
        ctx.beginPath();
        ctx.ellipse(px + geo.cw / 2, py + geo.ch / 2, geo.cw * 0.36, geo.ch * 0.32, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      drawFloorDecor(ctx, state, geo, x, y);
    }
  }
}

function drawFloorDecor(ctx, state, geo, x, y) {
  const { spec } = state;
  const roll = hashCell(x, y, spec.seed);
  // Rose Court stays calm: sparse blooms on a soft checker, not confetti.
  const density = spec.decor === 'rose' ? 0.06 : spec.decor === 'ember' ? 0.1 : 0.15;
  if (roll > density) return;
  const px = geo.x + (x + 0.18 + hashCell(x, y, spec.seed + 5) * 0.64) * geo.cw;
  const py = geo.y + (y + 0.2 + hashCell(x, y, spec.seed + 9) * 0.6) * geo.ch;
  const s = Math.min(geo.cw, geo.ch);
  ctx.save();
  if (spec.decor === 'flower' || spec.decor === 'rose') {
    ctx.strokeStyle = spec.hedgeSide; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, py + s * 0.12); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = spec.decor === 'rose' ? '#e91e63' : spec.accent;
    for (let p = 0; p < 5; p++) {
      const a = (p / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(px + Math.cos(a) * s * 0.07, py - s * 0.04 + Math.sin(a) * s * 0.07, s * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.arc(px, py - s * 0.04, s * 0.04, 0, Math.PI * 2); ctx.fill();
  } else if (spec.decor === 'apple') {
    ctx.fillStyle = spec.accent;
    ctx.beginPath(); ctx.arc(px, py, s * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath(); ctx.arc(px - s * 0.03, py - s * 0.03, s * 0.03, 0, Math.PI * 2); ctx.fill();
  } else if (spec.decor === 'cactus') {
    ctx.fillStyle = spec.hedgeTop;
    roundRect(ctx, px - s * 0.05, py - s * 0.22, s * 0.1, s * 0.3, s * 0.05); ctx.fill();
    roundRect(ctx, px + s * 0.05, py - s * 0.14, s * 0.09, s * 0.07, s * 0.035); ctx.fill();
  } else if (spec.decor === 'pine') {
    ctx.fillStyle = spec.hedgeTop;
    for (let t = 0; t < 3; t++) {
      const tw = s * (0.3 - t * 0.08), ty = py + s * 0.1 - t * s * 0.13;
      ctx.beginPath();
      ctx.moveTo(px - tw / 2, ty); ctx.lineTo(px + tw / 2, ty); ctx.lineTo(px, ty - s * 0.16);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(px, py - s * 0.3, s * 0.045, 0, Math.PI * 2); ctx.fill();
  } else if (spec.decor === 'bamboo') {
    ctx.strokeStyle = spec.hedgeTop; ctx.lineWidth = Math.max(2, s * 0.05);
    for (let b = -1; b <= 1; b++) {
      ctx.beginPath();
      ctx.moveTo(px + b * s * 0.09, py + s * 0.14);
      ctx.lineTo(px + b * s * 0.11, py - s * 0.26);
      ctx.stroke();
    }
  } else if (spec.decor === 'ember') {
    ctx.fillStyle = spec.accent;
    ctx.globalAlpha = 0.75;
    ctx.beginPath(); ctx.arc(px, py, s * 0.05, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

function drawFoldQuadrants(ctx, state, geo) {
  const { spec, quads, folded, now } = state;
  quads.forEach((quad, i) => {
    const qx = geo.x + quad.x0 * geo.cw, qy = geo.y + quad.y0 * geo.ch;
    const qw = quad.qw * geo.cw, qh = quad.qh * geo.ch;
    ctx.save();
    ctx.fillStyle = folded[i] ? 'rgba(255,170,0,0.24)' : 'rgba(33,150,243,0.12)';
    ctx.fillRect(qx, qy, qw, qh);
    ctx.strokeStyle = folded[i] ? '#ffb300' : 'rgba(21,101,192,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -now * 22;
    ctx.strokeRect(qx + 2, qy + 2, qw - 4, qh - 4);
    ctx.setLineDash([]);
    // Mirror arrows along the fold axis: the quadrant flips left-to-right.
    const axisX = qx + qw / 2;
    ctx.strokeStyle = folded[i] ? '#ff8f00' : '#1565c0';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(axisX, qy + 6); ctx.lineTo(axisX, qy + qh - 6); ctx.stroke();
    for (const frac of [0.22, 0.5, 0.78]) {
      const ay = qy + qh * frac;
      const dir = folded[i] ? -1 : 1;
      ctx.beginPath();
      ctx.moveTo(axisX - dir * geo.cw * 0.42, ay);
      ctx.quadraticCurveTo(axisX, ay - geo.ch * 0.3, axisX + dir * geo.cw * 0.42, ay);
      ctx.stroke();
      ctx.fillStyle = ctx.strokeStyle;
      ctx.beginPath();
      const tipX = axisX + dir * geo.cw * 0.42;
      ctx.moveTo(tipX, ay);
      ctx.lineTo(tipX - dir * 9, ay - 6);
      ctx.lineTo(tipX - dir * 9, ay + 6);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  });
}

// Fold tags are drawn in the top layer (after the hedges) straddling
// each quadrant's top border, so they are never buried under a hedge.
function drawFoldTags(ctx, state, geo) {
  state.quads.forEach((quad, i) => {
    const qx = geo.x + quad.x0 * geo.cw, qy = geo.y + quad.y0 * geo.ch;
    const tag = state.folded[i] ? 'FOLDED' : 'FOLD ZONE';
    ctx.save();
    ctx.font = 'bold 15px system-ui, sans-serif';
    const tw = ctx.measureText(tag).width + 18;
    ctx.fillStyle = state.folded[i] ? '#ff8f00' : '#1565c0';
    roundRect(ctx, qx + 10, qy - 12, tw, 24, 12); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(tag, qx + 10 + tw / 2, qy + 1);
    ctx.restore();
  });
}

function drawHedgeSegment(ctx, spec, x, y, w, h, depth, seedKey) {
  // Side face first (the shaded south face), then the lit leafy top.
  ctx.fillStyle = spec.hedgeSide;
  roundRect(ctx, x, y + depth * 0.45, w, h, Math.min(w, h) * 0.42);
  ctx.fill();
  ctx.fillStyle = spec.hedgeTop;
  roundRect(ctx, x, y - depth * 0.55, w, h, Math.min(w, h) * 0.42);
  ctx.fill();
  // Leaf speckles, fixed per segment so the hedge does not shimmer.
  ctx.fillStyle = spec.hedgeLeaf;
  const n = Math.max(2, Math.round((w + h) / 38));
  for (let i = 0; i < n; i++) {
    const lx = x + (0.12 + hashCell(seedKey, i, spec.seed) * 0.76) * w;
    const ly = y - depth * 0.55 + (0.2 + hashCell(i, seedKey, spec.seed + 3) * 0.6) * h;
    ctx.globalAlpha = 0.32 + hashCell(seedKey, i + 40, spec.seed) * 0.4;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 4.6, 3.1, hashCell(i, seedKey, 7) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWallsAndActors(ctx, state, geo) {
  const { spec, maze } = state;
  const thick = Math.min(geo.cw, geo.ch) * 0.3;
  const depth = Math.min(geo.cw, geo.ch) * 0.3;
  const jobs = [];
  for (let r = 0; r <= maze.h; r++) {
    for (let x = 0; x < maze.w; x++) {
      if (!maze.hWall[r][x]) continue;
      const px = geo.x + x * geo.cw, py = geo.y + r * geo.ch;
      jobs.push({
        sortY: py + thick / 2,
        draw: () => drawHedgeSegment(ctx, spec, px - thick * 0.32, py - thick / 2,
          geo.cw + thick * 0.64, thick, depth, r * 131 + x),
      });
    }
  }
  for (let y = 0; y < maze.h; y++) {
    for (let c = 0; c <= maze.w; c++) {
      if (!maze.vWall[y][c]) continue;
      const px = geo.x + c * geo.cw, py = geo.y + y * geo.ch;
      jobs.push({
        sortY: py + geo.ch,
        draw: () => drawHedgeSegment(ctx, spec, px - thick / 2, py - thick * 0.32,
          thick, geo.ch + thick * 0.64, depth, y * 197 + c + 5000),
      });
    }
  }
  jobs.sort((a, b) => a.sortY - b.sortY);
  for (const job of jobs) job.draw();
  // The exit fountain and the gold key sit ABOVE the hedges: they are
  // the two objects the whole garden is about, never half-buried.
  drawExitFountain(ctx, state, geo);
  if (!state.key.taken) drawGoldKey(ctx, state, geo);
  const actors = [];
  state.leverCells.forEach((lever, i) => {
    actors.push({ sortY: geo.y + lever.y * geo.ch + geo.ch * 0.85, draw: () => drawFoldLever(ctx, state, geo, lever, i) });
  });
  for (const sentry of state.sentries)
    actors.push({ sortY: geo.y + sentry.y * geo.ch, draw: () => drawFoxSentry(ctx, state, geo, sentry) });
  actors.push({ sortY: geo.y + state.hero.y * geo.ch + 1, draw: () => drawGardener(ctx, state, geo) });
  actors.sort((a, b) => a.sortY - b.sortY);
  for (const job of actors) job.draw();
}

// EXIT / KEY labels in the top layer, hanging below their objects.
function drawObjectLabels(ctx, state, geo) {
  const label = (cx, cy, text, fill, scale) => {
    const s = Math.min(geo.cw, geo.ch) * scale;
    ctx.save();
    ctx.font = `bold ${Math.max(15, s * 0.27)}px system-ui, sans-serif`;
    const tw = ctx.measureText(text).width + 22;
    const bx = Math.max(geo.x + tw / 2 + 4, Math.min(geo.x + geo.w - tw / 2 - 4, cx));
    const by = Math.min(geo.y + geo.h - s * 0.24, cy + s * 0.78);
    ctx.fillStyle = fill;
    roundRect(ctx, bx - tw / 2, by - s * 0.21, tw, s * 0.42, s * 0.2); ctx.fill();
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(text, bx, by + 1);
    ctx.restore();
  };
  const exitC = cellCenter(geo, state.exit.x, state.exit.y);
  label(exitC.x, exitC.y, state.keysHeld ? 'EXIT · OPEN' : 'EXIT · LOCKED',
    state.keysHeld ? '#1b7a2e' : '#37474f', 1.32);
  if (!state.key.taken) {
    const keyC = cellCenter(geo, state.key.x, state.key.y);
    label(keyC.x, keyC.y, 'KEY', '#e65100', 1.5);
  }
}

function cellCenter(geo, cx, cy) {
  return { x: geo.x + (cx + 0.5) * geo.cw, y: geo.y + (cy + 0.5) * geo.ch };
}

function drawExitFountain(ctx, state, geo) {
  const { exit, keysHeld, now } = state;
  const c = cellCenter(geo, exit.x, exit.y);
  // The fountain is drawn larger than its cell and haloed in gold: the
  // way out must read at thumbnail size, locked or open.
  const s = Math.min(geo.cw, geo.ch) * 1.32;
  const open = keysHeld > 0;
  ctx.save();
  const halo = ctx.createRadialGradient(c.x, c.y, 2, c.x, c.y, s * 1.05);
  halo.addColorStop(0, open ? 'rgba(255,213,79,0.75)' : 'rgba(255,183,0,0.5)');
  halo.addColorStop(1, 'rgba(255,183,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(c.x, c.y, s * 1.05, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = open ? '#ffd54f' : 'rgba(255,179,0,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + s * 0.36, s * (0.52 + 0.04 * Math.sin(now * 3)), s * 0.17, 0, 0, Math.PI * 2);
  ctx.stroke();
  // Light pillar so the way out is findable from anywhere in the garden.
  const pillar = ctx.createLinearGradient(0, c.y - s * 2.6, 0, c.y);
  pillar.addColorStop(0, 'rgba(255,241,160,0)');
  pillar.addColorStop(1, open ? 'rgba(255,213,79,0.55)' : 'rgba(255,213,79,0.34)');
  ctx.fillStyle = pillar;
  ctx.beginPath();
  ctx.moveTo(c.x - s * 0.34, c.y);
  ctx.lineTo(c.x - s * 0.1, c.y - s * 2.6);
  ctx.lineTo(c.x + s * 0.1, c.y - s * 2.6);
  ctx.lineTo(c.x + s * 0.34, c.y);
  ctx.closePath(); ctx.fill();
  // Basin and water.
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.34, s * 0.46, s * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = open ? '#a1887f' : '#8d9db5';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.22, s * 0.46, s * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffb300'; ctx.lineWidth = Math.max(2.5, s * 0.05); ctx.stroke();
  ctx.fillStyle = open ? '#29b6f6' : '#7fb3c8';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.16, s * 0.38, s * 0.15, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#78909c';
  roundRect(ctx, c.x - s * 0.07, c.y - s * 0.34, s * 0.14, s * 0.52, s * 0.05); ctx.fill();
  ctx.strokeStyle = open ? '#b3e5fc' : '#cfd8dc';
  ctx.lineWidth = Math.max(2, s * 0.045);
  for (const dir of [-1, 0, 1]) {
    const wob = Math.sin(now * 5 + dir * 2) * s * 0.02;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - s * 0.36);
    ctx.quadraticCurveTo(c.x + dir * s * 0.3, c.y - s * 0.62 + wob, c.x + dir * s * 0.36, c.y + s * 0.14);
    ctx.stroke();
  }
  if (!open) {
    // The padlocked gate: the key is not optional.
    ctx.strokeStyle = '#546e7a'; ctx.lineWidth = Math.max(3, s * 0.07);
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * s * 0.17, c.y - s * 0.72);
      ctx.lineTo(c.x + i * s * 0.17, c.y + s * 0.3);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffb300';
    roundRect(ctx, c.x - s * 0.15, c.y - s * 0.28, s * 0.3, s * 0.27, s * 0.05); ctx.fill();
    ctx.strokeStyle = '#8d6e00'; ctx.lineWidth = Math.max(2.5, s * 0.055);
    ctx.beginPath(); ctx.arc(c.x, c.y - s * 0.28, s * 0.11, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#5d4037';
    ctx.beginPath(); ctx.arc(c.x, c.y - s * 0.16, s * 0.045, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawGoldKey(ctx, state, geo) {
  const { key, now } = state;
  const c = cellCenter(geo, key.x, key.y);
  const s = Math.min(geo.cw, geo.ch) * 1.5;
  const bob = Math.sin(now * 2.6) * s * 0.06;
  ctx.save();
  const glow = ctx.createRadialGradient(c.x, c.y + bob, 2, c.x, c.y + bob, s * 0.75);
  glow.addColorStop(0, 'rgba(255,213,79,0.65)');
  glow.addColorStop(1, 'rgba(255,213,79,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(c.x, c.y + bob, s * 0.75, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,0,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + s * 0.34, s * (0.3 + 0.05 * Math.sin(now * 3)), s * 0.11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.translate(c.x, c.y + bob);
  ctx.rotate(-0.5 + Math.sin(now * 2) * 0.08);
  ctx.strokeStyle = '#ffb300';
  ctx.fillStyle = '#ffca28';
  ctx.lineWidth = s * 0.11;
  ctx.beginPath(); ctx.arc(-s * 0.2, 0, s * 0.17, 0, Math.PI * 2); ctx.stroke();
  ctx.fillRect(-s * 0.05, -s * 0.055, s * 0.52, s * 0.11);
  ctx.fillRect(s * 0.3, s * 0.05, s * 0.1, s * 0.18);
  ctx.fillRect(s * 0.44, s * 0.05, s * 0.1, s * 0.24);
  ctx.restore();
}

function drawFoldLever(ctx, state, geo, lever, index) {
  const { folded, nearLever, now } = state;
  const c = cellCenter(geo, lever.x, lever.y);
  const s = Math.min(geo.cw, geo.ch);
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(c.x, c.y + s * 0.36, s * 0.34, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#78909c';
  roundRect(ctx, c.x - s * 0.3, c.y + s * 0.08, s * 0.6, s * 0.28, s * 0.06); ctx.fill();
  ctx.fillStyle = '#90a4ae';
  roundRect(ctx, c.x - s * 0.3, c.y + s * 0.08, s * 0.6, s * 0.1, s * 0.05); ctx.fill();
  const tilt = folded[index] ? 0.62 : -0.62;
  const knobX = c.x + Math.sin(tilt) * s * 0.52;
  const knobY = c.y + s * 0.1 - Math.cos(tilt) * s * 0.52;
  ctx.strokeStyle = '#4e342e';
  ctx.lineWidth = Math.max(4, s * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(c.x, c.y + s * 0.12); ctx.lineTo(knobX, knobY); ctx.stroke();
  ctx.fillStyle = folded[index] ? '#ff8f00' : '#1e88e5';
  ctx.beginPath(); ctx.arc(knobX, knobY, s * 0.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.beginPath(); ctx.arc(knobX - s * 0.05, knobY - s * 0.05, s * 0.05, 0, Math.PI * 2); ctx.fill();
  if (nearLever === index) {
    const pulse = 1 + Math.sin(now * 6) * 0.06;
    ctx.font = `bold ${Math.max(14, s * 0.3)}px system-ui, sans-serif`;
    const label = 'SPACE · FOLD';
    const tw = ctx.measureText(label).width + 22;
    ctx.fillStyle = '#1565c0';
    roundRect(ctx, c.x - (tw * pulse) / 2, c.y - s * 1.05, tw * pulse, s * 0.44, s * 0.2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, c.x, c.y - s * 0.82);
  }
  ctx.restore();
}

function drawGardener(ctx, state, geo) {
  const { hero, now } = state;
  const px = geo.x + hero.x * geo.cw;
  const py = geo.y + hero.y * geo.ch;
  const s = Math.min(geo.cw, geo.ch);
  const bob = hero.moving ? Math.abs(Math.sin(hero.walkPhase)) * s * 0.07 : Math.sin(now * 2.2) * s * 0.02;
  const blink = now < hero.invulnerableUntil && Math.floor(now * 10) % 2 === 0;
  ctx.save();
  if (blink) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(px, py + s * 0.42, s * 0.34, s * 0.13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(px, py - bob);
  ctx.scale(hero.facing, 1);
  // Boots and legs.
  const swing = hero.moving ? Math.sin(hero.walkPhase) * s * 0.14 : 0;
  ctx.fillStyle = '#4e342e';
  roundRect(ctx, -s * 0.17 + swing, s * 0.24, s * 0.15, s * 0.2, s * 0.05); ctx.fill();
  roundRect(ctx, s * 0.03 - swing, s * 0.24, s * 0.15, s * 0.2, s * 0.05); ctx.fill();
  // Coat.
  ctx.fillStyle = '#00897b';
  ctx.beginPath();
  ctx.moveTo(-s * 0.26, s * 0.3);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.22, -s * 0.13, -s * 0.34);
  ctx.lineTo(s * 0.16, -s * 0.34);
  ctx.quadraticCurveTo(s * 0.3, -s * 0.2, s * 0.26, s * 0.3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#00695c';
  ctx.fillRect(-s * 0.26, s * 0.2, s * 0.52, s * 0.1);
  // Scarf in the biome accent colour, trailing behind.
  ctx.fillStyle = state.spec.accent;
  ctx.beginPath();
  ctx.moveTo(-s * 0.05, -s * 0.34);
  ctx.quadraticCurveTo(-s * 0.48, -s * 0.3 + Math.sin(now * 5) * s * 0.05, -s * 0.52, -s * 0.08);
  ctx.quadraticCurveTo(-s * 0.3, -s * 0.14, -s * 0.02, -s * 0.2);
  ctx.closePath(); ctx.fill();
  roundRect(ctx, -s * 0.14, -s * 0.4, s * 0.3, s * 0.13, s * 0.06); ctx.fill();
  // Arm and watering can.
  ctx.strokeStyle = '#00897b'; ctx.lineWidth = s * 0.13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(s * 0.14, -s * 0.22); ctx.lineTo(s * 0.36, s * 0.02); ctx.stroke();
  ctx.fillStyle = '#ffb300';
  roundRect(ctx, s * 0.3, -s * 0.02, s * 0.26, s * 0.24, s * 0.05); ctx.fill();
  ctx.strokeStyle = '#ff8f00'; ctx.lineWidth = s * 0.06;
  ctx.beginPath(); ctx.moveTo(s * 0.56, s * 0.04); ctx.lineTo(s * 0.72, -s * 0.08); ctx.stroke();
  ctx.beginPath(); ctx.arc(s * 0.43, -s * 0.04, s * 0.11, Math.PI, 0); ctx.stroke();
  // Head and wide garden hat.
  ctx.fillStyle = '#ffcc9e';
  ctx.beginPath(); ctx.arc(s * 0.02, -s * 0.52, s * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(s * 0.1, -s * 0.54, s * 0.035, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b26a3b'; ctx.lineWidth = Math.max(1.6, s * 0.03);
  ctx.beginPath(); ctx.arc(s * 0.09, -s * 0.44, s * 0.07, 0.15 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#f4c542';
  ctx.beginPath(); ctx.ellipse(0, -s * 0.66, s * 0.38, s * 0.11, -0.06, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-s * 0.01, -s * 0.74, s * 0.21, s * 0.15, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#e4572e';
  ctx.fillRect(-s * 0.22, -s * 0.7, s * 0.42, s * 0.06);
  ctx.restore();
}

function drawFoxSentry(ctx, state, geo, sentry) {
  const px = geo.x + sentry.x * geo.cw;
  const py = geo.y + sentry.y * geo.ch;
  const s = Math.min(geo.cw, geo.ch);
  const bob = Math.abs(Math.sin(sentry.walkPhase)) * s * 0.05;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.26)';
  ctx.beginPath(); ctx.ellipse(px, py + s * 0.36, s * 0.36, s * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.translate(px, py - bob);
  ctx.scale(sentry.facing, 1);
  // Bushy tail with a white tip.
  ctx.fillStyle = '#e65100';
  ctx.beginPath();
  ctx.moveTo(-s * 0.3, s * 0.05);
  ctx.quadraticCurveTo(-s * 0.78, -s * 0.18 + Math.sin(sentry.walkPhase * 0.7) * s * 0.06, -s * 0.72, s * 0.24);
  ctx.quadraticCurveTo(-s * 0.45, s * 0.34, -s * 0.26, s * 0.22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath(); ctx.ellipse(-s * 0.68, s * 0.2, s * 0.13, s * 0.11, 0.5, 0, Math.PI * 2); ctx.fill();
  // Legs.
  const swing = Math.sin(sentry.walkPhase) * s * 0.1;
  ctx.fillStyle = '#bf360c';
  roundRect(ctx, -s * 0.26 + swing, s * 0.16, s * 0.11, s * 0.22, s * 0.04); ctx.fill();
  roundRect(ctx, s * 0.14 - swing, s * 0.16, s * 0.11, s * 0.22, s * 0.04); ctx.fill();
  // Body and white chest.
  ctx.fillStyle = '#f57c00';
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.4, s * 0.27, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath(); ctx.ellipse(s * 0.22, s * 0.1, s * 0.2, s * 0.17, 0, 0, Math.PI * 2); ctx.fill();
  // Head, ears, snout.
  ctx.fillStyle = '#f57c00';
  ctx.beginPath(); ctx.arc(s * 0.38, -s * 0.26, s * 0.24, 0, Math.PI * 2); ctx.fill();
  for (const earX of [s * 0.24, s * 0.46]) {
    ctx.beginPath();
    ctx.moveTo(earX - s * 0.09, -s * 0.42);
    ctx.lineTo(earX, -s * 0.72);
    ctx.lineTo(earX + s * 0.1, -s * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#4e2600';
    ctx.beginPath();
    ctx.moveTo(earX - s * 0.04, -s * 0.46);
    ctx.lineTo(earX, -s * 0.64);
    ctx.lineTo(earX + s * 0.05, -s * 0.45);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f57c00';
  }
  ctx.fillStyle = '#fff3e0';
  ctx.beginPath(); ctx.ellipse(s * 0.56, -s * 0.18, s * 0.15, s * 0.11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#263238';
  ctx.beginPath(); ctx.arc(s * 0.69, -s * 0.22, s * 0.045, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(s * 0.44, -s * 0.32, s * 0.04, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (sentry.mode === 'chase') {
    ctx.save();
    ctx.fillStyle = '#d32f2f';
    ctx.beginPath(); ctx.arc(px, py - s * 0.95, s * 0.17, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${s * 0.3}px system-ui, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', px, py - s * 0.94);
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.fillStyle = p.colour;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.age * p.spin);
    ctx.beginPath();
    ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return m + ':' + String(s).padStart(2, '0');
}

function drawHud(ctx, state) {
  const { spec } = state;
  ctx.save();
  ctx.fillStyle = spec.panel;
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = spec.accent;
  ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 27px Georgia, serif';
  ctx.fillText('FOLDWARD', 20, 24);
  ctx.font = 'italic 13.5px Georgia, serif';
  ctx.globalAlpha = 0.85;
  ctx.fillText('the maze that folds', 22, 46);
  ctx.globalAlpha = 1;

  const stat = (x, label, value, colour = '#ffffff') => {
    ctx.textAlign = 'left';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillText(label, x, 14);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = colour;
    ctx.fillText(value, x, 39);
  };
  stat(278, 'GARDEN ' + (state.levelIndex + 1) + ' / 8', spec.name);
  stat(578, 'TIME', formatTime(state.time));
  stat(682, 'STEPS', String(state.steps));
  stat(782, 'SCORE', String(state.score));
  stat(892, 'FOX SENTRY', '×' + state.sentries.length, '#ffb74d');

  // Key indicator: gold when held, hollow while it waits in the garden.
  ctx.save();
  ctx.translate(1002, 36);
  ctx.rotate(-0.5);
  ctx.strokeStyle = state.keysHeld ? '#ffca28' : 'rgba(255,255,255,0.35)';
  ctx.fillStyle = state.keysHeld ? '#ffca28' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(-12, 0, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.fillRect(-4, -3, 30, 6);
  ctx.fillRect(16, 3, 6, 10);
  ctx.fillRect(24, 3, 6, 13);
  ctx.restore();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.textAlign = 'left';
  ctx.fillText('KEY', 972, 14);

  // Hearts.
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('HEARTS', 1046, 14);
  for (let i = 0; i < 3; i++) {
    const hx = 1060 + i * 36, hy = 40;
    ctx.fillStyle = i < state.hearts ? '#ef5350' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.moveTo(hx, hy + 12);
    ctx.bezierCurveTo(hx - 17, hy - 4, hx - 8, hy - 17, hx, hy - 7);
    ctx.bezierCurveTo(hx + 8, hy - 17, hx + 17, hy - 4, hx, hy + 12);
    ctx.fill();
  }
  // Dash meter.
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  roundRect(ctx, 1184, 30, 76, 10, 5); ctx.fill();
  ctx.fillStyle = '#4fc3f7';
  roundRect(ctx, 1184, 30, 76 * state.hero.dashEnergy, 10, 5); ctx.fill();
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText('DASH', 1184, 14);
  ctx.restore();
}

// The dotted click-route: hover previews the true shortest path cell by
// cell, click walks it. Gold dots with a dark rim read on every biome,
// and the target gets a pulsing ring.
function drawRoutePreview(ctx, state, geo) {
  const route = state.previewRoute || state.hero.route;
  if (!route || !route.length || state.phase !== 'playing') return;
  const s = Math.min(geo.cw, geo.ch);
  ctx.save();
  route.forEach((step, i) => {
    if (i % 1 !== 0) return;
    const c = cellCenter(geo, step.x, step.y);
    ctx.fillStyle = 'rgba(40,26,0,0.55)';
    ctx.beginPath(); ctx.arc(c.x, c.y, s * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath(); ctx.arc(c.x, c.y, s * 0.095, 0, Math.PI * 2); ctx.fill();
  });
  const target = route[route.length - 1];
  const tc = cellCenter(geo, target.x, target.y);
  const pulse = 1 + Math.sin(state.now * 5) * 0.12;
  ctx.strokeStyle = '#ff8f00';
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(tc.x, tc.y, s * 0.34 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(tc.x, tc.y, s * 0.42 * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = word; yy += lineH;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, yy);
  return yy;
}

// The right-hand rail: parchment chart, objective, status chips, legend
// and controls — a designed part of the diorama, never an overlay.
function drawRail(ctx, state) {
  const { spec } = state;
  const x = RAIL.x, y = RAIL.y, w = RAIL.w, h = RAIL.h;
  const ix = x + 14, iw = w - 28;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.35)';
  ctx.shadowBlur = 18; ctx.shadowOffsetY = 8;
  ctx.fillStyle = spec.panel;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = spec.accent; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.textBaseline = 'middle';

  // Chart header + parchment plan.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px Georgia, serif';
  ctx.fillText('GARDEN CHART', ix, y + 24);
  const pct = Math.round((state.explored.size / (state.maze.w * state.maze.h)) * 100);
  ctx.textAlign = 'right';
  ctx.fillStyle = spec.accent;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(pct + '%', x + w - 14, y + 24);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = 'italic 12.5px Georgia, serif';
  ctx.fillText('the plan inks gold as you walk', ix, y + 44);
  drawChart(ctx, state, ix, y + 56, iw, 152);

  // Objective.
  let cy = y + 232;
  ctx.fillStyle = spec.accent;
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.fillText('OBJECTIVE', ix, cy);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 15px system-ui, sans-serif';
  const objective = state.phase === 'clear'
    ? (state.clearInfo && state.clearInfo.last
      ? 'Every garden folded. The foxes bow.'
      : 'Garden clear — on to the next hedge.')
    : state.keysHeld
      ? 'Key in hand — reach the EXIT fountain!'
      : 'Find the gold key. The EXIT stays locked without it.';
  cy = wrapText(ctx, objective, ix, cy + 22, iw, 20);

  // Status chips: foxes and fold zones, the escalation made legible.
  cy += 26;
  const chip = (cx, cw2, label, fill) => {
    ctx.fillStyle = fill;
    roundRect(ctx, cx, cy - 15, cw2, 30, 15); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx + cw2 / 2, cy + 1);
    ctx.textAlign = 'left';
  };
  chip(ix, 94, 'FOX ×' + state.sentries.length, '#c75b12');
  chip(ix + 102, 96, 'FOLD ×' + state.quads.length, '#1565c0');

  // Legend: the same icons the chart and the garden use.
  cy += 42;
  ctx.fillStyle = spec.accent;
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.fillText('LEGEND', ix, cy);
  cy += 22;
  const legendRow = (drawIcon, text) => {
    drawIcon(ix + 11, cy);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '13.5px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(text, ix + 30, cy + 1);
    cy += 27;
  };
  legendRow((px, py) => { // fold lever
    ctx.strokeStyle = '#d7a86a'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, py + 7); ctx.lineTo(px + 6, py - 6); ctx.stroke();
    ctx.fillStyle = '#ff8f00';
    ctx.beginPath(); ctx.arc(px + 7, py - 7, 5, 0, Math.PI * 2); ctx.fill();
  }, 'lever folds a quadrant');
  legendRow((px, py) => { // gold key
    ctx.save(); ctx.translate(px, py); ctx.rotate(-0.5);
    ctx.strokeStyle = '#ffca28'; ctx.fillStyle = '#ffca28'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(-6, 0, 5.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillRect(-1, -1.8, 15, 3.6); ctx.fillRect(9, 1.8, 3.4, 6);
    ctx.restore();
  }, 'gold key opens the EXIT');
  legendRow((px, py) => { // fox
    ctx.fillStyle = '#f57c00';
    ctx.beginPath(); ctx.ellipse(px, py + 2, 10, 6.5, 0, 0, Math.PI * 2); ctx.fill();
    for (const ex of [-4, 5]) {
      ctx.beginPath();
      ctx.moveTo(px + ex - 3.4, py - 3); ctx.lineTo(px + ex, py - 11); ctx.lineTo(px + ex + 3.4, py - 3);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#fff3e0';
    ctx.beginPath(); ctx.ellipse(px - 10, py + 4, 4.5, 3.4, 0.5, 0, Math.PI * 2); ctx.fill();
  }, 'fox sentry costs a heart');
  legendRow((px, py) => { // exit fountain diamond
    ctx.fillStyle = state.keysHeld ? '#00a152' : '#90a4ae';
    ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(px, py - 10); ctx.lineTo(px + 9, py); ctx.lineTo(px, py + 10); ctx.lineTo(px - 9, py);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }, 'EXIT fountain — the way out');
  legendRow((px, py) => { // dotted route
    ctx.fillStyle = '#ffd54f';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath(); ctx.arc(px - 9 + i * 6.5, py, 2.6, 0, Math.PI * 2); ctx.fill();
    }
  }, 'hover previews · click walks');

  // Controls, two lines.
  cy += 8;
  ctx.fillStyle = spec.accent;
  ctx.font = 'bold 11.5px system-ui, sans-serif';
  ctx.fillText('CONTROLS', ix, cy);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.font = '12.5px system-ui, sans-serif';
  ctx.fillText('WASD walk · Shift dash · Space fold', ix, cy + 21);
  ctx.fillText('Click route · P pause · R restart', ix, cy + 41);

  // Live hint pill at the foot of the rail.
  const hint = state.phase === 'clear'
    ? 'Enter — walk on'
    : state.nearLever >= 0
      ? 'SPACE — FOLD this quadrant!'
      : state.keysHeld
        ? 'EXIT OPEN — follow the gold glow'
        : state.folded.some(Boolean)
          ? 'Folded! Openings moved — re-plan'
          : 'A fold mirrors hedge openings';
  const hy = y + h - 58;
  ctx.fillStyle = 'rgba(255,213,79,0.16)';
  roundRect(ctx, ix, hy, iw, 44, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,213,79,0.65)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#ffe082';
  ctx.font = 'bold 13.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  wrapText(ctx, hint, x + w / 2, hy + 16, iw - 16, 17);
  ctx.restore();
}

export function drawGame(ctx, state) {
  const geo = boardGeometry(state.maze);
  drawSkyAndHills(ctx, state.spec, state.now);
  drawFloor(ctx, state, geo);
  drawFoldQuadrants(ctx, state, geo);
  drawWallsAndActors(ctx, state, geo);
  drawFoldTags(ctx, state, geo);
  drawObjectLabels(ctx, state, geo);
  drawRoutePreview(ctx, state, geo);
  drawParticles(ctx, state);
  drawHud(ctx, state);
  drawRail(ctx, state);
  if (state.flash > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.3, state.flash);
    ctx.fillStyle = state.flashColour;
    ctx.fillRect(BOARD.x, BOARD.y, BOARD.w, BOARD.h);
    ctx.restore();
  }
  return geo;
}

export { formatTime };
