// render.js — all drawing for Tideline: the drowning maze board, the
// chart that fills in as you walk, the HUD counters, and the end cards.
// The maze fills most of the frame; the chart and legend sit in one rail.

export const VIEW = { w: 1280, h: 800, hudH: 66, boardX: 26, boardY: 86, boardW: 876, boardH: 688, railX: 926, railW: 328 };

export function boardGeometry(maze) {
  const cell = Math.min(VIEW.boardW / maze.cols, VIEW.boardH / maze.rows);
  const w = cell * maze.cols, h = cell * maze.rows;
  return { cell, x: VIEW.boardX + (VIEW.boardW - w) / 2, y: VIEW.boardY + (VIEW.boardH - h) / 2, w, h };
}

export function cellCenter(geo, cell) {
  return { x: geo.x + (cell.x + 0.5) * geo.cell, y: geo.y + (cell.y + 0.5) * geo.cell };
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

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

function drawBackdrop(ctx, state, t) {
  const pal = state.level.palette;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, pal.sky);
  grad.addColorStop(1, "#06141f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Distant swell lines behind the board, drifting with the tide phase.
  ctx.strokeStyle = "rgba(140,200,210,0.10)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    for (let x = 0; x <= VIEW.w; x += 16) {
      const y = 740 + i * 14 + Math.sin(x / 90 + t * 0.7 + i * 1.7) * 5;
      if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

function drawHud(ctx, state) {
  const pal = state.level.palette;
  ctx.fillStyle = "rgba(4,18,27,0.88)";
  ctx.fillRect(0, 0, VIEW.w, VIEW.hudH);
  ctx.fillStyle = pal.wallTop;
  ctx.fillRect(0, VIEW.hudH - 3, VIEW.w, 3);
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#f3e5c3";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("TIDELINE", 26, 34);
  ctx.font = "italic 15px Georgia, serif";
  ctx.fillStyle = "#9fc6bd";
  ctx.fillText("the drowning maze", 196, 38);

  const stats = [
    ["TIDE", `${state.levelIndex + 1} / 6 · ${state.level.name}`],
    ["TIME", formatTime(state.time)],
    ["STEPS", String(state.steps)],
    ["SHARDS", `${state.shardsGot} / ${state.level.shards}`],
    ["SCORE", String(state.score)],
  ];
  let x = 386;
  for (const [label, value] of stats) {
    ctx.font = "bold 11px Verdana, sans-serif";
    ctx.fillStyle = "#7fa8a0";
    ctx.fillText(label, x, 20);
    ctx.font = "bold 21px Georgia, serif";
    ctx.fillStyle = "#f7efda";
    ctx.fillText(value, x, 45);
    x += label === "TIDE" ? 252 : 118;
  }
  // Breath and tide gauges at the right end of the bar.
  drawGauge(ctx, 1086, 14, 168, 15, state.breath.value,
    state.breath.value < 0.4 ? "#e8542e" : state.breath.value < 0.7 ? "#e8a04c" : "#7fd4c1",
    state.breath.value < 0.4 ? "BREATH!" : "BREATH");
  drawGauge(ctx, 1086, 40, 168, 15, state.tide.level / 0.8, state.tide.rising ? "#e8a04c" : "#4ca8e8",
    state.tide.rising ? "TIDE RISING ▲" : "TIDE EBBING ▼");
}

function drawGauge(ctx, x, y, w, h, frac, color, label) {
  ctx.font = "bold 11.5px Verdana, sans-serif";
  ctx.fillStyle = "#9fc6bd";
  ctx.fillText(label, x, y + h / 2 + 1);
  const barX = x + 86, barW = w - 86;
  ctx.fillStyle = "rgba(255,255,255,0.14)";
  roundRect(ctx, barX, y, barW, h, 7); ctx.fill();
  ctx.fillStyle = color;
  roundRect(ctx, barX, y, Math.max(8, barW * Math.max(0, Math.min(1, frac))), h, 7); ctx.fill();
}

function drawBoard(ctx, state, t) {
  const { maze, level } = state;
  const pal = level.palette;
  const geo = boardGeometry(maze);
  state.geo = geo;
  // Board plinth.
  ctx.fillStyle = "rgba(3,14,22,0.55)";
  roundRect(ctx, geo.x - 14, geo.y - 14, geo.w + 28, geo.h + 28, 16); ctx.fill();
  ctx.strokeStyle = "rgba(180,220,205,0.35)";
  ctx.lineWidth = 2;
  roundRect(ctx, geo.x - 14, geo.y - 14, geo.w + 28, geo.h + 28, 16); ctx.stroke();

  // Floors: pale sand on the ridge, darker in the basins, ink where walked.
  for (const cell of maze.cells) {
    const cx = geo.x + cell.x * geo.cell, cy = geo.y + cell.y * geo.cell;
    const lift = Math.round((cell.height - 0.45) * 70);
    ctx.fillStyle = shade(cell.inked ? "#8fb8a4" : pal.floor, lift - (cell.inked ? 18 : 0));
    ctx.fillRect(cx, cy, geo.cell + 1, geo.cell + 1);
    if (!cell.explored) {
      ctx.fillStyle = "rgba(7,22,36,0.36)";
      ctx.fillRect(cx, cy, geo.cell + 1, geo.cell + 1);
    }
  }
  // Flood water over every drowned cell, animated surface sparkle.
  for (const cell of maze.cells) {
    const depth = state.tide.level - cell.height;
    if (depth <= 0) continue;
    const cx = geo.x + cell.x * geo.cell, cy = geo.y + cell.y * geo.cell;
    const alpha = Math.min(0.94, 0.55 + depth * 1.6);
    ctx.fillStyle = pal.water;
    ctx.globalAlpha = alpha;
    ctx.fillRect(cx, cy, geo.cell + 1, geo.cell + 1);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = "rgba(230,250,255,0.5)";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const wy = cy + geo.cell * (0.35 + 0.18 * Math.sin(t * 2.2 + cell.x * 1.3 + cell.y));
    ctx.moveTo(cx + 3, wy);
    ctx.quadraticCurveTo(cx + geo.cell / 2, wy - 3, cx + geo.cell - 3, wy);
    ctx.stroke();
    // Shoreline foam where water meets dry sand: one sea, not blue tiles.
    ctx.strokeStyle = "rgba(240,255,252,0.85)";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    const dry = (nx, ny) => {
      if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) return true;
      return state.tide.level - maze.cells[ny * maze.cols + nx].height <= 0;
    };
    if (dry(cell.x, cell.y - 1)) { ctx.moveTo(cx, cy + 1.5); ctx.lineTo(cx + geo.cell, cy + 1.5); }
    if (dry(cell.x, cell.y + 1)) { ctx.moveTo(cx, cy + geo.cell - 1.5); ctx.lineTo(cx + geo.cell, cy + geo.cell - 1.5); }
    if (dry(cell.x - 1, cell.y)) { ctx.moveTo(cx + 1.5, cy); ctx.lineTo(cx + 1.5, cy + geo.cell); }
    if (dry(cell.x + 1, cell.y)) { ctx.moveTo(cx + geo.cell - 1.5, cy); ctx.lineTo(cx + geo.cell - 1.5, cy + geo.cell); }
    ctx.stroke();
  }
  drawRoute(ctx, state, geo);
  drawPickups(ctx, state, geo, t);
  drawWallsAndGates(ctx, state, geo);
  drawBeacon(ctx, state, geo, t);
  drawKeeper(ctx, state, geo, t);
  drawParticles(ctx, state);
  if (state.hoverCell && state.phase === "play") {
    const c = cellCenter(geo, state.hoverCell);
    ctx.strokeStyle = "rgba(255,240,200,0.85)";
    ctx.lineWidth = 2;
    roundRect(ctx, c.x - geo.cell / 2 + 2, c.y - geo.cell / 2 + 2, geo.cell - 4, geo.cell - 4, 6);
    ctx.stroke();
  }
}

function drawRoute(ctx, state, geo) {
  if (!state.route || state.route.length < 2) return;
  ctx.strokeStyle = "rgba(255,214,120,0.9)";
  ctx.lineWidth = 3.5;
  ctx.setLineDash([2, 7]);
  ctx.lineCap = "round";
  ctx.beginPath();
  const start = { x: geo.x + state.player.x * geo.cell, y: geo.y + state.player.y * geo.cell };
  ctx.moveTo(start.x, start.y);
  // The charted line stops at the edge of what you have explored: beyond
  // the lantern's chart you navigate by the beacon light, not by GPS.
  let lastCharted = state.route[0];
  for (const cell of state.route.slice(1)) {
    if (!cell.explored) break;
    const c = cellCenter(geo, cell);
    ctx.lineTo(c.x, c.y);
    lastCharted = cell;
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const end = cellCenter(geo, lastCharted);
  ctx.fillStyle = "#ffd678";
  ctx.beginPath(); ctx.arc(end.x, end.y, 5, 0, Math.PI * 2); ctx.fill();
}

function drawPickups(ctx, state, geo, t) {
  for (const shard of state.shards) {
    if (shard.got) continue;
    const c = cellCenter(geo, shard.cell);
    const bob = Math.sin(t * 3 + shard.cell.x) * 2.5;
    ctx.save();
    ctx.translate(c.x, c.y + bob);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = "#ffd24c";
    ctx.strokeStyle = "#8a5a12";
    ctx.lineWidth = 2;
    const r = geo.cell * 0.24;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.fillStyle = "#fff3c4";
    ctx.fillRect(-r * 0.45, -r * 0.45, r * 0.9, r * 0.9);
    ctx.restore();
  }
  for (const pot of state.inkPots) {
    if (pot.got) continue;
    const c = cellCenter(geo, pot.cell);
    ctx.fillStyle = "#20303e";
    ctx.beginPath(); ctx.arc(c.x, c.y + 2, geo.cell * 0.22, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#57c8b4";
    ctx.beginPath(); ctx.arc(c.x, c.y - geo.cell * 0.1, geo.cell * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = "#eafff8";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, c.y + 2, geo.cell * 0.22, 0, Math.PI * 2); ctx.stroke();
  }
  for (const lamp of state.lanterns) {
    const c = cellCenter(geo, lamp.cell);
    ctx.strokeStyle = "#5a4632";
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(c.x, c.y + geo.cell * 0.34); ctx.lineTo(c.x, c.y - geo.cell * 0.3); ctx.stroke();
    const glow = lamp.lit ? 0.55 + 0.12 * Math.sin(t * 4 + lamp.cell.x) : 0.12;
    const grad = ctx.createRadialGradient(c.x, c.y - geo.cell * 0.34, 2, c.x, c.y - geo.cell * 0.34, geo.cell * 1.15);
    grad.addColorStop(0, `rgba(255,205,110,${glow})`);
    grad.addColorStop(1, "rgba(255,205,110,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(c.x, c.y - geo.cell * 0.34, geo.cell * 1.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = lamp.lit ? "#ffcf6e" : "#6d7a80";
    roundRect(ctx, c.x - 6, c.y - geo.cell * 0.34 - 7, 12, 14, 3); ctx.fill();
    ctx.strokeStyle = "#3c2c1c"; ctx.lineWidth = 1.6; ctx.stroke();
  }
  for (const wheel of state.wheels) {
    const c = cellCenter(geo, wheel.cell);
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(state.wheelSpin);
    ctx.strokeStyle = "#e88f3c";
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, geo.cell * 0.3, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(geo.cell * 0.38, 0); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#fff1d6";
    ctx.beginPath(); ctx.arc(c.x, c.y, 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

function strokeAllWalls(ctx, state, geo) {
  for (const cell of state.maze.cells) {
    const x = geo.x + cell.x * geo.cell, y = geo.y + cell.y * geo.cell;
    if (cell.walls.n) { ctx.moveTo(x, y); ctx.lineTo(x + geo.cell, y); }
    if (cell.walls.w) { ctx.moveTo(x, y); ctx.lineTo(x, y + geo.cell); }
    if (cell.x === state.maze.cols - 1 && cell.walls.e) { ctx.moveTo(x + geo.cell, y); ctx.lineTo(x + geo.cell, y + geo.cell); }
    if (cell.y === state.maze.rows - 1 && cell.walls.s) { ctx.moveTo(x, y + geo.cell); ctx.lineTo(x + geo.cell, y + geo.cell); }
  }
}

function drawWallsAndGates(ctx, state, geo) {
  const pal = state.level.palette;
  const thick = Math.max(6, geo.cell * 0.22);
  ctx.lineCap = "round";
  // Drop shadow pass so walls stand off the sand and the water.
  ctx.save();
  ctx.translate(4, 5);
  ctx.strokeStyle = "rgba(3,12,20,0.42)";
  ctx.lineWidth = thick * 1.05;
  ctx.beginPath();
  strokeAllWalls(ctx, state, geo);
  ctx.stroke();
  ctx.restore();
  for (const pass of [0, 1]) {
    ctx.strokeStyle = pass === 0 ? pal.wall : pal.wallTop;
    ctx.lineWidth = pass === 0 ? thick : thick * 0.45;
    const off = pass === 0 ? 0 : -thick * 0.22;
    ctx.beginPath();
    for (const cell of state.maze.cells) {
      const x = geo.x + cell.x * geo.cell, y = geo.y + cell.y * geo.cell;
      if (cell.walls.n) { ctx.moveTo(x, y + off); ctx.lineTo(x + geo.cell, y + off); }
      if (cell.walls.w) { ctx.moveTo(x + off, y); ctx.lineTo(x + off, y + geo.cell); }
      if (cell.x === state.maze.cols - 1 && cell.walls.e) { ctx.moveTo(x + geo.cell + off, y); ctx.lineTo(x + geo.cell + off, y + geo.cell); }
      if (cell.y === state.maze.rows - 1 && cell.walls.s) { ctx.moveTo(x, y + geo.cell + off); ctx.lineTo(x + geo.cell, y + geo.cell + off); }
    }
    ctx.stroke();
  }
  // Sluice gates: orange barred doors with their pair letter, shut or slid open.
  for (const gate of state.gates) {
    const cell = gate.cell;
    const x = geo.x + cell.x * geo.cell, y = geo.y + cell.y * geo.cell;
    const open = state.gatesOpen[gate.id];
    ctx.save();
    ctx.translate(x + geo.cell / 2, y + geo.cell / 2);
    if (gate.dir === "s") ctx.rotate(Math.PI / 2);
    const slide = open ? geo.cell * 0.62 : 0;
    ctx.globalAlpha = open ? 0.45 : 1;
    ctx.fillStyle = "#c96a24";
    const gw = geo.cell * 0.2, gh = geo.cell * 0.98;
    roundRect(ctx, geo.cell / 2 - gw / 2, -gh / 2 + slide, gw, gh - slide, 4); ctx.fill();
    ctx.fillStyle = "#8a4416";
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(geo.cell / 2 - gw / 2, -gh / 2 + slide + (i + 0.5) * (gh - slide) / 4 - 2, gw, 4);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    // Pair-letter badge drawn unrotated at the gate's edge midpoint.
    const bx = gate.dir === "e" ? x + geo.cell : x + geo.cell / 2;
    const by = gate.dir === "e" ? y + geo.cell / 2 : y + geo.cell;
    // Shut gates: solid orange badge. Open gates: pale green, route passes.
    ctx.fillStyle = open ? "#dff5e2" : "#e8762a";
    ctx.beginPath(); ctx.arc(bx, by, Math.max(9, geo.cell * 0.26), 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = open ? "#2e7d4f" : "#8a4416"; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = open ? "#1e5c38" : "#ffffff";
    ctx.font = `bold ${Math.max(11, geo.cell * 0.34)}px Verdana, sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(gate.label, bx, by + 1);
    ctx.textAlign = "left";
  }
}

function drawBeacon(ctx, state, geo, t) {
  const c = cellCenter(geo, state.exit);
  const open = state.shardsGot >= state.level.shards;
  // Rotating light sweep once the beacon is lit; a dim ring while locked.
  if (open) {
    const ang = t * 0.9;
    const grad = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, geo.cell * 3.4);
    grad.addColorStop(0, "rgba(255,226,140,0.75)");
    grad.addColorStop(1, "rgba(255,226,140,0)");
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(c.x, c.y, geo.cell * 3.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,236,170,0.30)";
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.arc(c.x, c.y, geo.cell * 3.1, ang - 0.16, ang + 0.16);
    ctx.closePath(); ctx.fill();
  }
  // Striped beacon tower on its rock.
  ctx.fillStyle = "#5d6d72";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + geo.cell * 0.34, geo.cell * 0.4, geo.cell * 0.16, 0, 0, Math.PI * 2); ctx.fill();
  const tw = geo.cell * 0.34, th = geo.cell * 0.78;
  ctx.fillStyle = "#f2ead8";
  ctx.fillRect(c.x - tw / 2, c.y - th / 2, tw, th);
  ctx.fillStyle = "#c94f3d";
  ctx.fillRect(c.x - tw / 2, c.y - th / 2 + th * 0.3, tw, th * 0.2);
  ctx.fillRect(c.x - tw / 2, c.y - th / 2 + th * 0.68, tw, th * 0.2);
  ctx.fillStyle = open ? "#ffd24c" : "#7b8a90";
  ctx.beginPath(); ctx.arc(c.x, c.y - th / 2 - 4, geo.cell * 0.17, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#33424a"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = "#10222e";
  ctx.font = `bold ${Math.max(11, geo.cell * 0.34)}px Verdana, sans-serif`;
  ctx.textAlign = "center";
  const remaining = state.level.shards - state.shardsGot;
  const label = open ? "EXIT · LIT" : `EXIT · ${remaining} ${remaining === 1 ? "SHARD" : "SHARDS"}`;
  const w = ctx.measureText(label).width + 18;
  // Clamp the badge inside the board, above the tower on the last row.
  const labelY = state.exit.y >= state.maze.rows - 1
    ? c.y - geo.cell * 0.52 - 24 : c.y + geo.cell * 0.52;
  const labelX = Math.max(geo.x + w / 2, Math.min(geo.x + geo.w - w / 2, c.x));
  ctx.strokeStyle = "rgba(20,34,44,0.9)";
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(c.x, c.y, geo.cell * 0.52, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = open ? "rgba(255,210,76,0.97)" : "rgba(16,34,46,0.92)";
  roundRect(ctx, labelX - w / 2, labelY, w, 24, 8); ctx.fill();
  ctx.strokeStyle = open ? "#8a5a12" : "#7fd4c1"; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = open ? "#4a3205" : "#eafff8";
  ctx.fillText(label, labelX, labelY + 13);
  ctx.textAlign = "left";
}

function drawKeeper(ctx, state, geo, t) {
  const px = geo.x + state.player.x * geo.cell;
  const py = geo.y + state.player.y * geo.cell;
  const r = geo.cell * 0.36;
  // Lantern light pool — the radius your chart can draw from.
  const lightR = geo.cell * state.sightRadius;
  const grad = ctx.createRadialGradient(px, py, r, px, py, lightR);
  grad.addColorStop(0, "rgba(255,214,140,0.34)");
  grad.addColorStop(1, "rgba(255,214,140,0)");
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.arc(px, py, lightR, 0, Math.PI * 2); ctx.fill();
  // Oilskin keeper: coat, hood, scarf, swinging lantern.
  const bob = state.player.moving ? Math.sin(t * 11) * 1.6 : 0;
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.beginPath(); ctx.ellipse(px, py + r * 0.95, r * 0.9, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d8542e";
  ctx.beginPath();
  ctx.moveTo(px - r * 0.78, py + r * 1.0);
  ctx.quadraticCurveTo(px - r * 0.7, py - r * 0.5 + bob, px, py - r * 0.62 + bob);
  ctx.quadraticCurveTo(px + r * 0.7, py - r * 0.5 + bob, px + r * 0.78, py + r * 1.0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(255,244,220,0.9)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(px, py - r * 0.78 + bob, r * 0.52, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#8a3b1e";
  ctx.beginPath(); ctx.arc(px, py - r * 0.92 + bob, r * 0.56, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(px - r * 0.62, py - r * 0.98 + bob, r * 1.24, r * 0.2);
  ctx.fillStyle = "#2e6f6a";
  ctx.fillRect(px - r * 0.5, py - r * 0.34 + bob, r, r * 0.26);
  const lx = px + state.player.facing * r * 1.05;
  const ly = py + r * 0.25 + Math.sin(t * 5) * 2;
  ctx.strokeStyle = "#3c2c1c"; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(px + state.player.facing * r * 0.6, py + bob); ctx.lineTo(lx, ly - 8); ctx.stroke();
  ctx.fillStyle = "#ffcf6e";
  roundRect(ctx, lx - 6, ly - 8, 12, 15, 3); ctx.fill();
  ctx.strokeStyle = "#3c2c1c"; ctx.lineWidth = 1.6; ctx.stroke();
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawRail(ctx, state, t) {
  const x = VIEW.railX, w = VIEW.railW;
  ctx.fillStyle = "rgba(5,20,30,0.86)";
  roundRect(ctx, x, VIEW.boardY, w, VIEW.boardH, 14); ctx.fill();
  ctx.strokeStyle = "rgba(160,210,195,0.35)"; ctx.lineWidth = 2;
  roundRect(ctx, x, VIEW.boardY, w, VIEW.boardH, 14); ctx.stroke();

  ctx.fillStyle = "#f3e5c3";
  ctx.font = "bold 19px Georgia, serif";
  ctx.fillText("THE CHART", x + 18, VIEW.boardY + 30);
  ctx.textAlign = "right";
  ctx.fillStyle = "#7fd4c1";
  ctx.fillText(`${state.chartedPct}% charted`, x + w - 18, VIEW.boardY + 30);
  ctx.textAlign = "left";
  ctx.font = "italic 13.5px Georgia, serif";
  ctx.fillStyle = "#9fc6bd";
  ctx.fillText("your lantern draws it as you walk", x + 18, VIEW.boardY + 52);

  // Minimap: only explored cells are charted; water and gates stay live.
  const mapX = x + 18, mapY = VIEW.boardY + 66, mapW = w - 36;
  const cell = Math.min(mapW / state.maze.cols, 300 / state.maze.rows);
  const mapH = cell * state.maze.rows;
  const ox = mapX + (mapW - cell * state.maze.cols) / 2;
  ctx.fillStyle = "#0a2436";
  roundRect(ctx, mapX - 6, mapY - 6, mapW + 12, mapH + 12, 10); ctx.fill();
  for (const c of state.maze.cells) {
    const cx = ox + c.x * cell, cy = mapY + c.y * cell;
    if (!c.explored) {
      ctx.fillStyle = "rgba(120,160,175,0.10)";
      ctx.fillRect(cx, cy, cell - 0.5, cell - 0.5);
      continue;
    }
    const depth = state.tide.level - c.height;
    ctx.fillStyle = depth > 0 ? state.level.palette.water : (c.inked ? "#9cc4ae" : "#d8c49a");
    ctx.fillRect(cx, cy, cell - 0.5, cell - 0.5);
    ctx.strokeStyle = "rgba(20,48,58,0.85)";
    ctx.lineWidth = Math.max(1, cell * 0.16);
    ctx.beginPath();
    if (c.walls.n) { ctx.moveTo(cx, cy); ctx.lineTo(cx + cell, cy); }
    if (c.walls.w) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + cell); }
    if (c.x === state.maze.cols - 1 && c.walls.e) { ctx.moveTo(cx + cell, cy); ctx.lineTo(cx + cell, cy + cell); }
    if (c.y === state.maze.rows - 1 && c.walls.s) { ctx.moveTo(cx, cy + cell); ctx.lineTo(cx + cell, cy + cell); }
    ctx.stroke();
  }
  // Chart markers: beacon always (you can see its light), shards once seen.
  const exitC = { x: ox + (state.exit.x + 0.5) * cell, y: mapY + (state.exit.y + 0.5) * cell };
  ctx.fillStyle = "#ffd24c";
  ctx.beginPath(); ctx.arc(exitC.x, exitC.y, 6 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#8a5a12"; ctx.lineWidth = 2; ctx.stroke();
  for (const shard of state.shards) {
    if (shard.got || !shard.cell.explored) continue;
    ctx.fillStyle = "#ffe27a";
    const sx = ox + (shard.cell.x + 0.5) * cell, sy = mapY + (shard.cell.y + 0.5) * cell;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.PI / 4);
    ctx.fillRect(-4, -4, 8, 8); ctx.restore();
  }
  const px = ox + state.player.x * cell, py = mapY + state.player.y * cell;
  ctx.fillStyle = "#ff5a36";
  ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.stroke();

  let y = mapY + mapH + 34;
  ctx.fillStyle = "#f3e5c3";
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(state.objective, x + 18, y, w - 36);
  y += 24;
  ctx.font = "14px Georgia, serif";
  ctx.fillStyle = "#c4dccf";
  for (const line of wrapText(ctx, state.level.lesson, w - 36)) {
    ctx.fillText(line, x + 18, y); y += 20;
  }
  y += 8;
  const legend = [
    ["#ffd24c", "beacon shard — lights the exit"],
    ["#e88f3c", "sluice gate A/B — wheel swaps them"],
    ["#57c8b4", "ink pot — wider charting light"],
    [state.level.palette.water, "flooded — deep water drains breath"],
    ["#ffcf6e", "lantern — your wash-out checkpoint"],
  ];
  ctx.font = "13.5px Verdana, sans-serif";
  for (const [color, text] of legend) {
    ctx.fillStyle = color;
    roundRect(ctx, x + 18, y - 8, 16, 16, 4); ctx.fill();
    ctx.fillStyle = "#d9e8dd";
    ctx.fillText(text, x + 44, y + 1, w - 62);
    y += 27;
  }
  y += 6;
  ctx.font = "13px Verdana, sans-serif";
  ctx.fillStyle = "#8fb3a8";
  const controls = [
    "WASD / arrows — walk    Shift — dash",
    "Mouse click — chart a route & follow it",
    "Space — turn sluice wheel    R — restart",
    "P — pause    M — mute    1–6 — tide select",
  ];
  for (const line of controls) { ctx.fillText(line, x + 18, y); y += 21; }
  if (state.toast && state.toast.until > performance.now()) {
    ctx.fillStyle = "rgba(10,30,44,0.94)";
    roundRect(ctx, x + 18, VIEW.boardY + VIEW.boardH - 52, w - 36, 36, 9); ctx.fill();
    ctx.strokeStyle = "rgba(255,210,76,0.8)"; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = "#ffe9b0";
    ctx.font = "bold 14.5px Verdana, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(state.toast.text, x + w / 2, VIEW.boardY + VIEW.boardH - 33, w - 52);
    ctx.textAlign = "left";
  }
}

function wrapText(ctx, text, maxWidth) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function drawCard(ctx, title, lines, accent) {
  ctx.fillStyle = "rgba(4,16,25,0.55)";
  ctx.fillRect(0, VIEW.hudH, VIEW.w, VIEW.h - VIEW.hudH);
  const w = 620, h = 120 + lines.length * 34;
  // Centre cards over the board only, never over the chart rail.
  const centreX = VIEW.boardX + VIEW.boardW / 2;
  const x = centreX - w / 2, y = (VIEW.h - h) / 2 + 30;
  ctx.fillStyle = "#0d2a3a";
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f7efda";
  ctx.font = "bold 40px Georgia, serif";
  ctx.fillText(title, centreX, y + 58);
  ctx.font = "19px Georgia, serif";
  ctx.fillStyle = "#cfe4da";
  lines.forEach((line, i) => ctx.fillText(line, centreX, y + 104 + i * 34));
  ctx.textAlign = "left";
}

export function drawGame(ctx, state, t) {
  drawBackdrop(ctx, state, t);
  drawBoard(ctx, state, t);
  drawRail(ctx, state, t);
  drawHud(ctx, state);
  if (state.phase === "title") {
    drawCard(ctx, "TIDELINE", [
      "Six mazes. One rising sea. Keep the beacon lit.",
      "Gather the shards in the dead ends, turn the sluice",
      "wheels to swap the gates, and outrun the flood.",
      "",
      "Click or press Enter to step onto the flats",
    ], "#ffd24c");
  } else if (state.phase === "levelDone") {
    drawCard(ctx, `${state.level.name} — crossed!`, [
      `Time ${formatTime(state.time)}   ·   Steps ${state.steps}   ·   Shards ${state.shardsGot}/${state.level.shards}`,
      `Charted ${state.chartedPct}% of the maze   ·   Score ${state.score}`,
      state.levelIndex + 1 < 6 ? `Next tide: ${state.nextLevelName}` : "The last beacon is lit.",
      "",
      "Click or press Enter to continue",
    ], "#7fd4c1");
  } else if (state.phase === "won") {
    drawCard(ctx, "ALL SIX BEACONS LIT", [
      `Total time ${formatTime(state.totalTime)}   ·   Total steps ${state.totalSteps}`,
      `Final score ${state.score} — the sea keeps the rest.`,
      "",
      "Click or press Enter to sail again",
    ], "#ffd24c");
  } else if (state.phase === "paused") {
    drawCard(ctx, "Paused", ["The tide waits for no keeper — except now.", "", "Press P to resume"], "#9fc6bd");
  }
}
