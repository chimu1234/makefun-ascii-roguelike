// shots.js — screenshot scenes (?shot=cover|encounter|changed|death): an autopilot plays the real
// rules forward from a fresh run, so every frame is a state real play reaches, never a mock-up.
import { W, H } from './worldgen.js';
import { ENEMIES } from './data.js';
import { move, act, focusEnemy, regionOf, tileAt, enemyAt } from './rules.js';

const WALK = new Set(['.', ',', ':', ';', '=', '~', '?', '&', '!', 'O', '+', '<']);
function passable(run, x, y) {
  const t = tileAt(run, x, y);
  if (t === ' ') return run.gear.has('rope');
  if (regionOf(run).idx === 6 && x === 30 && !run.gear.has('crampons')) return false;
  return WALK.has(t);
}
// BFS next step toward any tile matching `goal(x,y,tile)`; enemies are walls unless goal.
function stepToward(run, goal, throughFoes = false) {
  const start = run.x + ',' + run.y, prev = new Map([[start, null]]), q = [[run.x, run.y]];
  let found = null;
  while (q.length && !found) {
    const [x, y] = q.shift();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + a, ny = y + b, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || prev.has(k)) continue;
      if (goal(nx, ny, tileAt(run, nx, ny))) { prev.set(k, x + ',' + y); found = k; break; }
      const nt = tileAt(run, nx, ny);
      if (nt === '+' || nt === '<') continue; // gates are destinations, never corridors
      if (!passable(run, nx, ny) || (!throughFoes && enemyAt(run, nx, ny))) continue;
      prev.set(k, x + ',' + y); q.push([nx, ny]);
    }
  }
  if (!found) return throughFoes ? false : stepToward(run, goal, true); // a foe in a corridor: bump through
  let cur = found;
  while (prev.get(cur) !== start && prev.get(cur)) cur = prev.get(cur);
  const [nx, ny] = cur.split(',').map(Number);
  move(run, nx - run.x, ny - run.y);
  return true;
}
const toTile = (ch) => (x, y, t) => t === ch;
// One autopilot decision: fight smart (read the telegraph), heal, fetch gear, follow the quest.
export function pilotStep(run, reckless = false) {
  if (run.over) return;
  // Anti-stuck: if the pilot keeps revisiting one tile, take a random step to break the loop.
  const here = run.region + ':' + run.x + ',' + run.y;
  run._hist = run._hist || [];
  run._hist.push(here); if (run._hist.length > 40) run._hist.shift();
  if (run._hist.filter((h) => h === here).length >= 6 && !focusEnemy(run)) {
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => passable(run, run.x + a, run.y + b));
    if (dirs.length) { const [a, b] = dirs[Math.floor(run.rng.next() * dirs.length)]; run._hist = []; move(run, a, b); return; }
  }
  const foe = focusEnemy(run);
  if (foe) {
    const d = ENEMIES[foe.kind];
    if (!reckless && foe.kind === 'beast' && run.gear.has('salt') && foe.salted === 0 && foe.state === 'windup') return act(run, '4');
    if (!reckless && foe.state === 'windup' && run.hp <= d.lunge + 2) return act(run, '2'); // brace the lethal lunge
    if (!reckless && run.hp <= 7 && run.rations > 0 && foe.state !== 'windup') return act(run, '5');
    return act(run, '1');
  }
  if (!reckless && run.hp <= 8 && run.rations > 0) return act(run, '5');
  const region = regionOf(run);
  if (reckless) { // death scene: seek the nearest foe and never back down
    const foes = region.enemies.filter((e) => e.alive);
    if (foes.length && stepToward(run, (x, y) => !!enemyAt(run, x, y))) return;
    if (stepToward(run, toTile('+'))) return;
    return act(run, 'wait');
  }
  if (run.hp <= 11 && !region.shrineUsed && stepToward(run, toTile('&'))) return;
  const cache = region.caches.find((c) => !c.taken);
  if (cache && stepToward(run, (x, y) => x === cache.x && y === cache.y)) return;
  if (run.questKind === 'relic' && run.relicTaken) { // the long way down
    if (run.region === 0) { if (stepToward(run, toTile('<'))) return; }
    else if (stepToward(run, toTile('<'))) return;
  }
  if (region.objective && !region.objective.done && run.questKind !== 'beast') {
    if (stepToward(run, (x, y) => x === region.objective.x && y === region.objective.y)) return;
  }
  if (run.questKind === 'beast' && run.region === 8 && !run.beastDown) {
    if (stepToward(run, (x, y) => !!enemyAt(run, x, y))) return;
  }
  if (run.region === 8 && ((run.questKind === 'curse' && run.stonesBroken < 3) || (run.questKind === 'beast' && !run.beastDown))) {
    if (stepToward(run, toTile('<'))) return; // quest unfinished: go back down for it
  }
  if (stepToward(run, toTile('+'))) return;
  act(run, 'wait');
}
export function stageShot(name, run) {
  if (name === 'cover') { for (let i = 0; i < 7 && !run.over; i++) pilotStep(run); return; }
  if (name === 'encounter') {
    for (let i = 0; i < 900 && !run.over; i++) {
      const foe = focusEnemy(run);
      if (run.region >= 2 && foe && foe.state === 'windup') return; // telegraph on screen, choices priced
      pilotStep(run);
    }
    return;
  }
  if (name === 'changed') {
    for (let i = 0; i < 4000 && !run.over; i++) {
      if (run.banner.includes('THE PASS HAS CHANGED') && run.region <= 4) return;
      pilotStep(run);
    }
    return;
  }
  if (name === 'death') { for (let i = 0; i < 4000 && !run.over; i++) pilotStep(run, true); }
}
