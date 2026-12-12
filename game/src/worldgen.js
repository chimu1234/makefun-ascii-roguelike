// worldgen.js — builds the seeded pass: nine connected regions, gates, gear, quest marks.
import { makeRng, hashSeed } from './rng.js';
import { REGION_NAMES, ENEMIES } from './data.js';

export const W = 58, H = 30;
const ENEMY_PLAN = [
  ['hound'], ['crow', 'hound'], ['hound', 'crow'], ['hound', 'hound', 'goat'],
  ['goat', 'crow'], ['wisp', 'goat', 'hound'], ['goat', 'wisp', 'keeper'],
  ['wisp', 'wisp', 'keeper'], ['keeper', 'wisp'],
];
const CACHE_PLAN = { 1: 'pick', 2: 'rope', 4: 'crampons', 5: 'lantern' }; // region 3 set by quest

function blankRegion(rng, idx) {
  const t = [];
  for (let y = 0; y < H; y++) {
    const row = [];
    for (let x = 0; x < W; x++) {
      const edge = x === 0 || y === 0 || x === W - 1 || y === H - 1;
      row.push(edge ? (rng.chance(0.6) ? '^' : '#') : (rng.chance(0.5) ? '^' : '#'));
    }
    t.push(row);
  }
  return t;
}
// Carve a wandering main path from entry to exit; returns the path tiles.
function carvePath(rng, t, x0, y0, x1, y1) {
  const path = []; let x = x0, y = y0, guard = 0;
  while ((x !== x1 || y !== y1) && guard++ < 4000) {
    if (t[y][x] === '^' || t[y][x] === '#') t[y][x] = '.';
    path.push([x, y]);
    const dx = Math.sign(x1 - x), dy = Math.sign(y1 - y);
    const r = rng.next();
    if (r < 0.74 && dx) x += dx;
    else if (r < 0.94 && dy) y += dy;
    else { // wander, but stay inside
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => x + a > 0 && x + a < W - 1 && y + b > 0 && y + b < H - 1);
      const [a, b] = rng.pick(dirs); x += a; y += b;
    }
    x = Math.max(1, Math.min(W - 2, x)); y = Math.max(1, Math.min(H - 2, y));
  }
  t[y1][x1] = '.'; path.push([x1, y1]);
  return path;
}
function widen(rng, t, path, p) { // clear pockets beside the path so fights have room
  for (const [x, y] of path) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]) {
    const nx = x + a, ny = y + b;
    if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && (t[ny][nx] === '^' || t[ny][nx] === '#') && rng.chance(p)) t[ny][nx] = '.';
  }
}
function scatter(rng, t, ch, n, onPathOk = false) {
  let placed = 0, guard = 0;
  while (placed < n && guard++ < 600) {
    const x = rng.int(1, W - 2), y = rng.int(1, H - 2), cur = t[y][x];
    if (onPathOk ? cur === '.' : (cur === '^' || cur === '#')) { t[y][x] = ch; placed++; }
  }
}
function freeTileNear(rng, t, path, minFrac = 0.3) {
  for (let i = 0; i < 200; i++) {
    const [x, y] = path[Math.floor(path.length * (minFrac + rng.next() * (1 - minFrac)))];
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, 2]]) {
      const nx = x + a, ny = y + b;
      if (nx > 0 && ny > 0 && nx < W - 1 && ny < H - 1 && t[ny][nx] === '.') return [nx, ny];
    }
  }
  return path[path.length - 1];
}

export function genPass(seedText) {
  const seed = hashSeed(seedText);
  const rng = makeRng(seed);
  const questKind = rng.pick(['relic', 'curse', 'beast']);
  const regions = [];
  for (let idx = 0; idx < 9; idx++) {
    const r = makeRng(seed ^ (0x9e37 * (idx + 1)));
    const t = blankRegion(r, idx);
    const entryY = r.int(6, H - 7), exitY = r.int(6, H - 7);
    const path = carvePath(r, t, 1, entryY, W - 2, exitY);
    widen(r, t, path, 0.8);
    // Region character: terrain that teaches one idea each.
    if (idx <= 3) scatter(r, t, 'T', 26 - idx * 4);
    if (idx === 1) scatter(r, t, ',', 46, true);
    if (idx >= 5) scatter(r, t, ':', 40, true);
    if (idx === 6) scatter(r, t, ';', 30, true);
    if (idx === 2) { // meltwater stream with two fords
      const sx = 28;
      for (let y = 1; y < H - 1; y++) if (t[y][sx] !== '^') t[y][sx] = '~';
      const fordRows = path.filter(([x]) => x === sx).map(([, y]) => y);
      for (const y of [...new Set(fordRows)].slice(0, 2)) t[y][sx] = '=';
      if (!fordRows.length) t[entryY][sx] = '=';
    }
    if (idx === 4) { // the Broken Span: a chasm column, crossed only with rope
      const cx = 30;
      for (let y = 1; y < H - 1; y++) t[y][cx] = ' ';
      const cross = path.find(([x]) => x === cx) || [cx, entryY];
      t[cross[1]][cx] = ' '; // stays void until the rope is thrown
    }
    if (idx === 6) { // ice teeth: a wall of ice, passable only with crampons
      const ix = 30;
      for (let y = 1; y < H - 1; y++) if (t[y][ix] !== '^') t[y][ix] = ';';
    }
    // Clear a landing around both gates so entry/exit can never spawn in a rock pocket.
    for (let y = entryY - 1; y <= entryY + 1; y++) for (let x = 1; x <= 3; x++) if (y > 0 && y < H - 1) t[y][x] = '.';
    for (let y = exitY - 1; y <= exitY + 1; y++) for (let x = W - 4; x <= W - 2; x++) if (y > 0 && y < H - 1) t[y][x] = '.';
    t[entryY][1] = '<'; // region 0: the village gate, where a relic run ends
    t[exitY][W - 2] = '+';
    const region = {
      idx, name: REGION_NAMES[idx], tiles: t, entry: [2, entryY], exit: [W - 3, exitY],
      entryY, exitY, enemies: [], caches: [], visited: false, changed: false, shrineUsed: false,
    };
    const cacheGear = idx === 3 ? (questKind === 'beast' ? 'salt' : 'cloak') : CACHE_PLAN[idx];
    if (cacheGear) { const [x, y] = freeTileNear(r, t, path, 0.25); t[y][x] = '?'; region.caches.push({ gear: cacheGear, x, y, taken: false }); }
    if (idx === 0) { const [x, y] = freeTileNear(r, t, path, 0.12); t[y][x] = '!'; }
    if ([2, 5, 7].includes(idx)) { const [x, y] = freeTileNear(r, t, path, 0.45); t[y][x] = '&'; }
    if (questKind === 'curse' && [5, 6, 7].includes(idx)) { const [x, y] = freeTileNear(r, t, path, 0.6); t[y][x] = 'O'; region.objective = { x, y, done: false }; }
    if (idx === 8 && questKind === 'relic') { const [x, y] = freeTileNear(r, t, path, 0.55); t[y][x] = 'O'; region.objective = { x, y, done: false }; }
    for (const kind of ENEMY_PLAN[idx]) {
      const [x, y] = freeTileNear(r, t, path, 0.45);
      region.enemies.push({ kind, x, y, hp: ENEMIES[kind].hp, maxHp: ENEMIES[kind].hp, state: 'stalk', salted: 0, distracted: 0, alive: true });
    }
    if (idx === 8 && questKind === 'beast') {
      const [x, y] = freeTileNear(r, t, path, 0.6);
      region.enemies.push({ kind: 'beast', x, y, hp: ENEMIES.beast.hp, maxHp: ENEMIES.beast.hp, state: 'stalk', salted: 0, distracted: 0, alive: true });
      region.objective = { x, y, done: false };
    }
    regions.push(region);
  }
  return { seedText, questKind, regions };
}
