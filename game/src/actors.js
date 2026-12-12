// actors.js — one job: the gardener and the fox sentries as moving bodies.
// Positions are in cell units (floats); walls are the maze's edge walls, so
// nobody can cut a hedge corner. Sentries patrol between posts and chase
// along real corridors when the gardener comes close — a wrong turn into a
// patrolled lane costs a heart and a trip back to the last checkpoint.

import { shortestPath, wallBetween } from './maze.js';

export function makeHero(start) {
  return {
    x: start.x + 0.5, y: start.y + 0.5,
    cellX: start.x, cellY: start.y,
    facing: 1, walkPhase: 0, moving: false,
    dashEnergy: 1, invulnerableUntil: 0, route: null,
  };
}

export function makeSentry(post, index) {
  return {
    x: post.x + 0.5, y: post.y + 0.5,
    homeX: post.x, homeY: post.y,
    facing: index % 2 ? -1 : 1, walkPhase: index * 1.7,
    mode: 'patrol', route: null, routeIndex: 0,
    repathAt: 0, alert: 0, seed: index * 31 + 7,
  };
}

const RADIUS = 0.3;

// Slide a body by (dx, dy) cell-units, stopped by hedge walls. Each axis is
// resolved separately so the gardener slides along a hedge instead of
// sticking to it.
export function slideBody(maze, body, dx, dy) {
  const tryAxis = (nx, ny) => {
    const cx = Math.floor(nx), cy = Math.floor(ny);
    // Sample the body's leading corners against the walls of its cell.
    const corners = [
      [nx - RADIUS, ny - RADIUS], [nx + RADIUS, ny - RADIUS],
      [nx - RADIUS, ny + RADIUS], [nx + RADIUS, ny + RADIUS],
    ];
    for (const [px, py] of corners) {
      const pcx = Math.floor(px), pcy = Math.floor(py);
      if (pcx < 0 || pcy < 0 || pcx >= maze.w || pcy >= maze.h) return false;
      if (pcx !== cx && wallBetween(maze, cx, cy, Math.sign(pcx - cx), 0)) return false;
      if (pcy !== cy && wallBetween(maze, cx, cy, 0, Math.sign(pcy - cy))) return false;
      if (pcx !== cx && pcy !== cy) {
        // Diagonal corner: both hedges meeting at the corner block the cut.
        if (wallBetween(maze, pcx, cy, 0, Math.sign(pcy - cy))) return false;
        if (wallBetween(maze, cx, pcy, Math.sign(pcx - cx), 0)) return false;
      }
    }
    return true;
  };
  if (dx !== 0 && tryAxis(body.x + dx, body.y)) body.x += dx;
  if (dy !== 0 && tryAxis(body.x, body.y + dy)) body.y += dy;
}

export function stepHero(maze, hero, input, dt, now) {
  let vx = input.x, vy = input.y;
  const len = Math.hypot(vx, vy);
  hero.moving = len > 0.01;
  if (!hero.moving && hero.route && hero.route.length) {
    const target = hero.route[0];
    const tx = target.x + 0.5 - hero.x, ty = target.y + 0.5 - hero.y;
    if (Math.hypot(tx, ty) < 0.08) hero.route.shift();
    else { vx = tx; vy = ty; hero.moving = true; }
  }
  if (!hero.moving) return false;
  const norm = Math.hypot(vx, vy) || 1;
  vx /= norm; vy /= norm;
  let speed = 3.4; // cells per second
  if (input.dash && hero.dashEnergy > 0.02) {
    speed = 5.6;
    hero.dashEnergy = Math.max(0, hero.dashEnergy - dt * 0.55);
  } else {
    hero.dashEnergy = Math.min(1, hero.dashEnergy + dt * 0.3);
  }
  slideBody(maze, hero, vx * speed * dt, vy * speed * dt);
  if (Math.abs(vx) > 0.2) hero.facing = Math.sign(vx);
  hero.walkPhase += dt * speed * 2.6;
  const cx = Math.floor(hero.x), cy = Math.floor(hero.y);
  const enteredNewCell = cx !== hero.cellX || cy !== hero.cellY;
  hero.cellX = cx; hero.cellY = cy;
  return enteredNewCell;
}

function followRoute(maze, sentry, speed, dt) {
  if (!sentry.route || sentry.routeIndex >= sentry.route.length) return true;
  const target = sentry.route[sentry.routeIndex];
  const tx = target.x + 0.5 - sentry.x, ty = target.y + 0.5 - sentry.y;
  const dist = Math.hypot(tx, ty);
  if (dist < 0.09) { sentry.routeIndex++; return sentry.routeIndex >= sentry.route.length; }
  const step = Math.min(dist, speed * dt);
  slideBody(maze, sentry, (tx / dist) * step, (ty / dist) * step);
  if (Math.abs(tx) > 0.15) sentry.facing = Math.sign(tx);
  sentry.walkPhase += dt * speed * 3.1;
  return false;
}

// One sentry tick. Returns 'caught' when the fox reaches the gardener.
// Patrol targets are picked by a deterministic hash of time and seed so a
// garden plays the same way on every visit until the player disturbs it.
export function stepSentry(maze, sentry, hero, dt, now, rng) {
  const heroCell = { x: Math.floor(hero.x), y: Math.floor(hero.y) };
  const myCell = { x: Math.floor(sentry.x), y: Math.floor(sentry.y) };
  const cellGap = Math.abs(heroCell.x - myCell.x) + Math.abs(heroCell.y - myCell.y);
  const seesHero = cellGap <= 5 && now >= hero.invulnerableUntil;
  sentry.alert = seesHero ? Math.min(1, sentry.alert + dt * 3) : Math.max(0, sentry.alert - dt * 1.5);
  sentry.mode = sentry.alert > 0.45 ? 'chase' : 'patrol';

  if (sentry.mode === 'chase') {
    if (now >= sentry.repathAt) {
      sentry.route = shortestPath(maze, myCell.x, myCell.y, heroCell.x, heroCell.y);
      sentry.routeIndex = sentry.route && sentry.route.length > 1 ? 1 : 0;
      sentry.repathAt = now + 0.45;
    }
    followRoute(maze, sentry, 2.55, dt);
  } else if (followRoute(maze, sentry, 1.7, dt)) {
    const tx = Math.max(0, Math.min(maze.w - 1, sentry.homeX + Math.round((rng() - 0.5) * 9)));
    const ty = Math.max(0, Math.min(maze.h - 1, sentry.homeY + Math.round((rng() - 0.5) * 7)));
    sentry.route = shortestPath(maze, myCell.x, myCell.y, tx, ty);
    sentry.routeIndex = sentry.route && sentry.route.length > 1 ? 1 : 0;
  }

  const gap = Math.hypot(hero.x - sentry.x, hero.y - sentry.y);
  if (gap < 0.52 && now >= hero.invulnerableUntil) return 'caught';
  return null;
}
