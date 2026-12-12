// minimap.js — one job: the garden chart that lives in the right-hand
// rail. It is a parchment plan of the whole garden: every hedge is drawn
// faintly, the ground the gardener has walked is inked in gold with bold
// hedge lines, and the key, exit fountain, fold levers, foxes and the
// gardener are marked with the same icons the legend beside it explains.
// Nothing here ever sits on top of the maze itself.

export function drawChart(ctx, state, x, y, w, h) {
  const { maze, explored, spec } = state;
  const cell = Math.min((w - 14) / maze.w, (h - 14) / maze.h);
  const mapW = cell * maze.w, mapH = cell * maze.h;
  const mx = x + (w - mapW) / 2, my = y + (h - mapH) / 2;
  const pct = Math.round((explored.size / (maze.w * maze.h)) * 100);

  ctx.save();
  // Parchment sheet with a double ink rule, like a gardener's plan.
  ctx.fillStyle = '#f3e5c3';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(101,67,33,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(101,67,33,0.3)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, h - 8, 7); ctx.stroke();

  // Ground: pale where unwalked, warm gold where the gardener has been.
  for (let cy = 0; cy < maze.h; cy++) {
    for (let cx = 0; cx < maze.w; cx++) {
      const walked = explored.has(cy * maze.w + cx);
      ctx.fillStyle = walked ? '#ffe9a8' : ((cx + cy) % 2 ? '#ecdcb6' : '#e4d2a8');
      ctx.fillRect(mx + cx * cell, my + cy * cell, cell + 0.5, cell + 0.5);
    }
  }
  // Fold quadrants tinted so a fold's reach is visible on the plan too.
  state.quads.forEach((quad, i) => {
    ctx.fillStyle = state.folded[i] ? 'rgba(255,143,0,0.38)' : 'rgba(33,150,243,0.3)';
    ctx.fillRect(mx + quad.x0 * cell, my + quad.y0 * cell, quad.qw * cell, quad.qh * cell);
    ctx.strokeStyle = state.folded[i] ? '#e65100' : '#1565c0';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 3]);
    ctx.strokeRect(mx + quad.x0 * cell, my + quad.y0 * cell, quad.qw * cell, quad.qh * cell);
    ctx.setLineDash([]);
  });
  // Hedges: the full plan in faint ink, bold where walked.
  for (const walkedPass of [false, true]) {
    ctx.strokeStyle = walkedPass ? spec.hedgeSide : 'rgba(101,67,33,0.42)';
    ctx.lineWidth = walkedPass ? Math.max(1.8, cell * 0.24) : 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let cy = 0; cy < maze.h; cy++) {
      for (let cx = 0; cx < maze.w; cx++) {
        if (explored.has(cy * maze.w + cx) !== walkedPass) continue;
        const px = mx + cx * cell, py = my + cy * cell;
        if (maze.hWall[cy][cx]) { ctx.moveTo(px, py); ctx.lineTo(px + cell, py); }
        if (maze.vWall[cy][cx]) { ctx.moveTo(px, py); ctx.lineTo(px, py + cell); }
        if (maze.hWall[cy + 1][cx]) { ctx.moveTo(px, py + cell); ctx.lineTo(px + cell, py + cell); }
        if (maze.vWall[cy][cx + 1]) { ctx.moveTo(px + cell, py); ctx.lineTo(px + cell, py + cell); }
      }
    }
    ctx.stroke();
  }
  // The dotted click-route, inked on the plan as well as the ground.
  const route = state.previewRoute || state.hero.route;
  if (route && route.length) {
    ctx.fillStyle = '#b26a00';
    for (const step of route) {
      ctx.beginPath();
      ctx.arc(mx + (step.x + 0.5) * cell, my + (step.y + 0.5) * cell,
        Math.max(1.3, cell * 0.13), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const marker = (cx, cy, draw) => draw(mx + (cx + 0.5) * cell, my + (cy + 0.5) * cell);
  // Fold levers: blue before the fold, orange once folded.
  state.leverCells.forEach((lever, i) => marker(lever.x, lever.y, (px, py) => {
    ctx.fillStyle = state.folded[i] ? '#ff8f00' : '#1e88e5';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(px - cell * 0.34, py - cell * 0.34, cell * 0.68, cell * 0.68, 2);
    ctx.fill(); ctx.stroke();
  }));
  // Exit fountain: a diamond, grey while locked, green and ringed gold open.
  marker(state.exit.x, state.exit.y, (px, py) => {
    const r = Math.max(4.5, cell * 0.52);
    ctx.fillStyle = state.keysHeld ? '#00a152' : '#78909c';
    ctx.strokeStyle = '#ffb300'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py - r); ctx.lineTo(px + r, py); ctx.lineTo(px, py + r); ctx.lineTo(px - r, py);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  });
  // Gold key.
  if (!state.key.taken) marker(state.key.x, state.key.y, (px, py) => {
    ctx.fillStyle = '#ffb300';
    ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(px, py, Math.max(3.6, cell * 0.4), 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff8e1';
    ctx.beginPath(); ctx.arc(px - cell * 0.12, py - cell * 0.12, Math.max(1.2, cell * 0.13), 0, Math.PI * 2);
    ctx.fill();
  });
  // Fox sentries as orange triangles.
  for (const sentry of state.sentries) {
    marker(Math.floor(sentry.x), Math.floor(sentry.y), (px, py) => {
      const r = Math.max(3.4, cell * 0.42);
      ctx.fillStyle = '#f57c00';
      ctx.strokeStyle = 'rgba(80,35,0,0.6)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, py - r); ctx.lineTo(px + r * 0.9, py + r * 0.8); ctx.lineTo(px - r * 0.9, py + r * 0.8);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    });
  }
  // The gardener: red dot, white ring.
  marker(Math.floor(state.hero.x), Math.floor(state.hero.y), (px, py) => {
    ctx.fillStyle = '#d32f2f';
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, Math.max(4, cell * 0.44), 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
  });
  ctx.restore();
  return pct;
}
