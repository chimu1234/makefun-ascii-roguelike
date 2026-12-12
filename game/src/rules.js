// rules.js — the run itself: turns, telegraphed combat, gear gates, the changing pass, permadeath.
import { makeRng, hashSeed } from './rng.js';
import { genPass, W, H } from './worldgen.js';
import { ENEMIES, GEAR, QUESTS, EPITAPHS } from './data.js';

const WALK = new Set(['.', ',', ':', ';', '=', '~', '?', '&', '!', 'O', '+', '<']);
export const tileAt = (run, x, y) => run.regions[run.region].tiles[y]?.[x] ?? '#';
export const regionOf = (run) => run.regions[run.region];
export const enemyAt = (run, x, y) => regionOf(run).enemies.find((e) => e.alive && e.x === x && e.y === y);
export const adjacentEnemies = (run) => regionOf(run).enemies.filter((e) => e.alive && Math.abs(e.x - run.x) + Math.abs(e.y - run.y) === 1);
export const focusEnemy = (run) => adjacentEnemies(run).sort((a, b) => (b.state === 'windup') - (a.state === 'windup'))[0] || null;

export function newRun(seedText) {
  const pass = genPass(seedText);
  const run = {
    seedText, questKind: pass.questKind, regions: pass.regions,
    rng: makeRng(hashSeed(seedText) ^ 0x51ab),
    region: 0, x: pass.regions[0].entry[0], y: pass.regions[0].entry[1],
    hp: 24, maxHp: 24, focus: 1, rations: 3, warmth: 10,
    gear: new Set(), turns: 0, kills: 0, maxRegion: 0,
    relicTaken: false, stonesBroken: 0, beastDown: false,
    braced: false, over: false, won: false, cause: '', banner: '',
    log: [], flash: null,
  };
  pass.regions[0].visited = true;
  log(run, `The mountain calls. Quest: ${QUESTS[run.questKind].title}.`);
  log(run, QUESTS[run.questKind].clue());
  return run;
}
export function log(run, msg, kind = '') { run.log.push({ msg, kind }); if (run.log.length > 60) run.log.shift(); }
export function questProgress(run) {
  if (run.questKind === 'relic') return run.relicTaken ? 'Relic in hand — get back down to the village gate (region 1).' : 'Relic still in the Summit Crown (region 9).';
  if (run.questKind === 'curse') return `Curse-stones shattered: ${run.stonesBroken} / 3, then the summit gate.`;
  return run.beastDown ? 'The Beast is driven out — reach the summit gate.' : 'The Beast still dens in region 9.';
}
export function intentOf(run, e) {
  const d = ENEMIES[e.kind];
  if (e.distracted > 0) return `distracted by your ration (${e.distracted} turns)`;
  if (e.state === 'windup') return `WINDS UP: ${e.kind === 'goat' ? 'CHARGE' : 'LUNGE'} ${d.lunge} next turn — brace, step aside, or interrupt it`;
  const dist = Math.abs(e.x - run.x) + Math.abs(e.y - run.y);
  if (dist === 1) return `will strike for ${d.dmg}, or wind up a ${d.lunge}-damage lunge`;
  return `closing in (strikes ${d.dmg}, lunge ${d.lunge})`;
}
// The priced options an ordinary encounter offers — the heart of the game.
export function encounterOptions(run) {
  const e = focusEnemy(run); if (!e) return [];
  const d = ENEMIES[e.kind], pick = run.gear.has('pick');
  const opts = [
    { key: '1', label: `Strike ${d.name}`, detail: `${4 + (pick ? 2 : 0)}–${7 + (pick ? 2 : 0)} dmg${pick ? ', interrupts wind-up' : ', 6+ interrupts wind-up'}` },
    { key: '2', label: 'Brace', detail: 'halve the next hit, +1 Focus' },
    { key: '3', label: 'Focus Sweep', detail: run.focus > 0 ? 'spend 1 Focus: 3 dmg to every adjacent foe' : 'needs 1 Focus (brace to gain it)', disabled: run.focus < 1 },
  ];
  if (e.kind === 'beast' && run.gear.has('salt')) opts.push({ key: '4', label: 'Throw Blessed Salt', detail: 'the Beast flinches: half damage for 3 turns' });
  else if (run.gear.has('rope') && e.state === 'windup') opts.push({ key: '4', label: 'Rope Yank', detail: 'cancel its wind-up, pull it off balance' });
  else opts.push({ key: '4', label: 'Throw a Ration', detail: run.rations > 0 ? 'distract it for 2 turns (costs 1 ration)' : 'no rations left', disabled: run.rations < 1 });
  opts.push({ key: '5', label: 'Eat a Ration', detail: run.rations > 0 ? '+8 HP, +4 warmth (it still gets its turn)' : 'no rations left', disabled: run.rations < 1 });
  return opts;
}

function die(run, cause) {
  run.over = true; run.won = false; run.cause = cause;
  run.epitaph = EPITAPHS[run.rng.int(0, EPITAPHS.length - 1)];
  log(run, `You die in ${regionOf(run).name}. ${run.epitaph}`, 'bad');
}
function win(run, how) {
  run.over = true; run.won = true; run.cause = how;
  log(run, how, 'good');
}
function hurt(run, dmg, source) {
  if (run.braced) { dmg = Math.ceil(dmg / 2); log(run, `Braced: ${source} lands for only ${dmg}.`); }
  run.hp -= dmg; run.flash = { x: run.x, y: run.y, kind: 'hurt' };
  if (run.hp <= 0) { run.hp = 0; die(run, `Killed by ${source} in ${regionOf(run).name} (region ${run.region + 1}/9).`); }
}
function strike(run, e, bonus = 0) {
  const pick = run.gear.has('pick');
  let dmg = run.rng.int(4, 7) + (pick ? 2 : 0) + bonus;
  if (tileAt(run, run.x, run.y) === ';' && run.gear.has('crampons')) { dmg += 3; log(run, 'Crampon kick on ice: +3.'); }
  e.hp -= dmg; run.flash = { x: e.x, y: e.y, kind: 'hit' };
  const interrupted = e.state === 'windup' && (pick || dmg >= 6);
  if (interrupted) { e.state = 'stalk'; log(run, `You strike ${ENEMIES[e.kind].name} for ${dmg} — wind-up INTERRUPTED.`, 'good'); }
  else log(run, `You strike ${ENEMIES[e.kind].name} for ${dmg} (${Math.max(0, e.hp)}/${e.maxHp} HP).`);
  if (e.hp <= 0) {
    e.alive = false; run.kills++;
    log(run, `${ENEMIES[e.kind].name} is down.`, 'good');
    if (e.kind === 'beast') { run.beastDown = true; log(run, 'THE BEAST breaks and flees the Crown. Reach the summit gate!', 'good'); }
    if (run.rng.chance(0.35)) { run.rations++; log(run, 'It was guarding a ration. +1 ration.'); }
  }
}
function enemyTurn(run) {
  if (run.over) return;
  for (const e of regionOf(run).enemies) {
    if (!e.alive || run.over) continue;
    const d = ENEMIES[e.kind];
    if (e.distracted > 0) { e.distracted--; continue; }
    if (e.salted > 0) e.salted--;
    const dist = Math.abs(e.x - run.x) + Math.abs(e.y - run.y);
    if (e.state === 'windup') {
      e.state = 'stalk';
      if (dist === 1) {
        let dmg = d.lunge; if (e.salted > 0) dmg = Math.ceil(dmg / 2);
        log(run, `${d.name} ${e.kind === 'goat' ? 'CHARGES' : 'LUNGES'} for ${dmg}!`, 'bad');
        hurt(run, dmg, d.name);
      } else log(run, `${d.name}'s lunge tears empty air — you stepped aside.`, 'good');
      continue;
    }
    if (dist === 1) {
      const aligned = e.x === run.x || e.y === run.y;
      if (run.rng.chance(0.45)) { e.state = 'windup'; log(run, `${d.name} winds up — ${d.lunge} damage next turn unless you act.`, 'warn'); }
      else {
        let dmg = d.dmg; if (e.salted > 0) dmg = Math.ceil(dmg / 2);
        if (e.kind === 'crow' && nearPine(run)) { dmg = Math.max(1, dmg - 1); log(run, 'Pine cover blunts the crow.'); }
        log(run, `${d.name} hits you for ${dmg}.`, 'bad'); hurt(run, dmg, d.name);
        if (e.kind === 'wisp' && !run.over) { run.warmth = Math.max(0, run.warmth - 2); log(run, 'The wisp drinks your warmth (-2).', 'warn'); }
      }
    } else if (dist <= 8) {
      // Ibex telegraphs a charge down a clear line; others close in greedily.
      if (e.kind === 'goat' && (e.x === run.x || e.y === run.y) && dist <= 4 && clearLine(run, e)) {
        e.state = 'windup'; log(run, `Mad Ibex paws the scree — CHARGE ${d.lunge} down the line next turn!`, 'warn'); continue;
      }
      const steps = [[Math.sign(run.x - e.x), 0], [0, Math.sign(run.y - e.y)], [Math.sign(run.x - e.x), Math.sign(run.y - e.y)]];
      for (const [dx, dy] of steps) {
        if (!dx && !dy) continue;
        const nx = e.x + dx, ny = e.y + dy;
        if (WALK.has(tileAt(run, nx, ny)) && !enemyAt(run, nx, ny) && !(nx === run.x && ny === run.y)) { e.x = nx; e.y = ny; break; }
      }
    }
  }
  run.braced = false;
}
function nearPine(run) {
  return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => tileAt(run, run.x + a, run.y + b) === 'T');
}
function clearLine(run, e) {
  const dx = Math.sign(run.x - e.x), dy = Math.sign(run.y - e.y);
  let x = e.x + dx, y = e.y + dy;
  while (x !== run.x || y !== run.y) { if (!WALK.has(tileAt(run, x, y))) return false; x += dx; y += dy; }
  return true;
}
function endTurn(run) {
  run.turns++;
  // Cold: high regions drain warmth; an empty warmth bar bites.
  if (run.region >= 5 && run.turns % 6 === 0 && !run.gear.has('cloak')) {
    run.warmth = Math.max(0, run.warmth - 1);
    if (run.warmth === 0 && !run.over) { log(run, 'The cold is in your bones (-1 HP). Eat, or find the Ash Cloak.', 'warn'); hurt(run, 1, 'the cold'); }
  }
  enemyTurn(run);
}
// The pass changes behind you: rockfall, risen water, new snow, new teeth.
function applyChanges(run, region) {
  if (region.changed) return;
  region.changed = true;
  const changes = [];
  const t = region.tiles;
  if (region.idx === 2) {
    for (let y = 1; y < H - 1; y++) if (t[y][28] === '=') { t[y][28] = '~'; }
    changes.push('the ford has drowned — meltwater runs over the old crossing');
  }
  let falls = 0;
  for (let i = 0; i < 40 && falls < 7; i++) {
    const x = run.rng.int(3, W - 4), y = run.rng.int(2, H - 3);
    if (t[y][x] === '.' && !(x === run.x && y === run.y) && connectedAfter(region, x, y)) { t[y][x] = '%'; falls++; }
  }
  if (falls) changes.push(`rockfall has buried ${falls} stretches of the old path (%)`);
  if (region.idx >= 3) {
    let snow = 0;
    for (let i = 0; i < 30 && snow < 14; i++) {
      const x = run.rng.int(2, W - 3), y = run.rng.int(2, H - 3);
      if (t[y][x] === '.') { t[y][x] = ':'; snow++; }
    }
    if (snow) changes.push('new snow lies where you walked before');
  }
  const kind = region.idx >= 5 ? 'wisp' : 'hound';
  const spot = findOpen(run, region);
  if (spot) { region.enemies.push({ kind, x: spot[0], y: spot[1], hp: ENEMIES[kind].hp, maxHp: ENEMIES[kind].hp, state: 'stalk', salted: 0, distracted: 0, alive: true }); changes.push(`a ${ENEMIES[kind].name} hunts here now`); }
  run.banner = `THE PASS HAS CHANGED — ${region.name}: ${changes.join('; ')}.`;
  log(run, run.banner, 'warn');
}
function connectedAfter(region, bx, by) { // BFS entry->exit with (bx,by) blocked
  const t = region.tiles, seen = new Set(), q = [region.entry];
  seen.add(region.entry.join(','));
  while (q.length) {
    const [x, y] = q.pop();
    if (x === region.exit[0] && y === region.exit[1]) return true;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + a, ny = y + b, k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen.has(k) || (nx === bx && ny === by)) continue;
      if (!WALK.has(t[ny][nx]) && t[ny][nx] !== ' ') continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  return false;
}
function findOpen(run, region) {
  for (let i = 0; i < 200; i++) {
    const x = run.rng.int(4, W - 5), y = run.rng.int(2, H - 3);
    if (region.tiles[y][x] === '.' && Math.abs(x - run.x) + Math.abs(y - run.y) > 6) return [x, y];
  }
  return null;
}
function enterRegion(run, idx, fromAbove) {
  const returning = idx < run.maxRegion;
  run.region = idx;
  const region = regionOf(run);
  run.x = fromAbove ? region.exit[0] : region.entry[0];
  run.y = fromAbove ? region.exit[1] : region.entry[1];
  run.maxRegion = Math.max(run.maxRegion, idx);
  const questMoved = run.relicTaken || run.stonesBroken > 0 || run.beastDown;
  if (region.visited && (returning || questMoved)) applyChanges(run, region);
  else if (!run.banner) run.banner = '';
  region.visited = true;
  log(run, `Region ${idx + 1}/9 — ${region.name}.`);
}
function onTile(run) {
  const region = regionOf(run), t = tileAt(run, run.x, run.y);
  if (t === '?') {
    const cache = region.caches.find((c) => !c.taken && c.x === run.x && c.y === run.y);
    if (cache) {
      cache.taken = true; region.tiles[run.y][run.x] = '.';
      run.gear.add(cache.gear);
      log(run, `GEAR: ${GEAR[cache.gear].name} — ${GEAR[cache.gear].blurb}`, 'good');
      run.banner = `Found: ${GEAR[cache.gear].name}. ${GEAR[cache.gear].blurb}`;
    }
  } else if (t === '!') log(run, QUESTS[run.questKind].clue());
  else if (t === '&' && !region.shrineUsed) {
    region.shrineUsed = true; run.hp = Math.min(run.maxHp, run.hp + 10); run.warmth = 10;
    log(run, 'The shrine still holds a little mercy: +10 HP, warmth restored.', 'good');
  } else if (t === 'O' && region.objective && !region.objective.done) {
    if (run.questKind === 'relic') {
      region.objective.done = true; region.tiles[run.y][run.x] = '.';
      run.relicTaken = true;
      run.banner = 'THE SUN RELIC IS YOURS. Now the long way down — and the pass knows it.';
      log(run, run.banner, 'good');
    } else if (run.questKind === 'curse') {
      if (run.gear.has('lantern')) {
        region.objective.done = true; region.tiles[run.y][run.x] = '%';
        run.stonesBroken++;
        run.banner = `CURSE-STONE SHATTERED (${run.stonesBroken}/3). The pass shudders and rearranges itself.`;
        log(run, run.banner, 'good');
        for (const r of run.regions) if (r.visited && r.idx !== run.region) r.changed = false; // it changes again
      } else log(run, 'A curse-stone. Without lantern-light you cannot find its seam.', 'warn');
    }
  } else if (t === '~') { run.warmth = Math.max(0, run.warmth - 2); log(run, 'Meltwater to the knees: warmth -2.', 'warn'); }
}
export function move(run, dx, dy) {
  if (run.over) return;
  run.banner = '';
  const nx = run.x + dx, ny = run.y + dy;
  const foe = enemyAt(run, nx, ny);
  if (foe) { strike(run, foe); endTurn(run); return; }
  const region = regionOf(run), t = tileAt(run, nx, ny);
  if (t === ' ') { // the chasm
    if (run.gear.has('rope')) {
      region.tiles[ny][nx] = '='; run.x = nx; run.y = ny;
      log(run, 'You throw the Pilgrim Rope and cross the Broken Span.', 'good');
      onTile(run); endTurn(run);
    } else log(run, 'A chasm. No rope, no crossing. (Gear gates this pass.)', 'warn');
    return;
  }
  if (region.idx === 6 && nx === 30 && !run.gear.has('crampons')) {
    log(run, 'A wall of ice teeth. Without Iron Crampons the pass says no.', 'warn'); return;
  }
  if (!WALK.has(t)) { if (t === 'T') log(run, 'Pine. Stand beside it: cover blunts crows.'); return; }
  if (t === '+') {
    if (run.region === 8) {
      if (run.questKind === 'curse' && run.stonesBroken >= 3) win(run, 'The curse breaks like ice on a lake. You walk out over the summit gate.');
      else if (run.questKind === 'beast' && run.beastDown) win(run, 'The pass is quiet behind you. You walk out over the summit gate.');
      else if (run.questKind === 'relic') log(run, 'The summit gate. Your quest leads DOWN, relic in hand, to the village gate.', 'warn');
      else log(run, 'The summit gate will not open until the quest is settled.', 'warn');
      if (run.over) return;
      run.x = nx; run.y = ny; endTurn(run); return;
    }
    enterRegion(run, run.region + 1, false); endTurn(run); return;
  }
  if (t === '<') {
    if (run.region === 0) {
      if (run.questKind === 'relic' && run.relicTaken) win(run, 'You carry the Sun Relic down through the village gate. The bell rings itself.');
      else log(run, 'The village gate. Not yet — the mountain still holds your quest.', 'warn');
      return;
    }
    enterRegion(run, run.region - 1, true); endTurn(run); return;
  }
  run.x = nx; run.y = ny;
  const here = tileAt(run, nx, ny);
  if ((here === ',' || here === ';') && !run.gear.has('crampons') && run.rng.chance(0.3)) {
    log(run, here === ',' ? 'Scree slips underfoot — you lose your footing (turn lost).' : 'Ice! You slide and scramble (turn lost).', 'warn');
    endTurn(run); endTurn(run); return;
  }
  onTile(run);
  endTurn(run);
}
export function act(run, key) {
  if (run.over) return;
  run.banner = '';
  const e = focusEnemy(run);
  if (key === 'wait') { log(run, 'You wait, listening to the pass.'); endTurn(run); return; }
  if (key === '5' && !focusEnemy(run)) {
    if (run.rations < 1) { log(run, 'No rations left.'); return; }
    run.rations--; run.hp = Math.min(run.maxHp, run.hp + 8); run.warmth = Math.min(10, run.warmth + 4);
    log(run, `You eat: +8 HP, warmth up. (${run.rations} rations left)`); endTurn(run); return;
  }
  if (!e) { log(run, 'No foe beside you. Move with arrows / WASD; bump a foe to strike.'); return; }
  const opts = encounterOptions(run);
  const opt = opts.find((o) => o.key === key);
  if (!opt || opt.disabled) { log(run, opt ? `${opt.label}: ${opt.detail}.` : 'No such choice.'); return; }
  if (key === '1') strike(run, e);
  else if (key === '2') { run.braced = true; run.focus = Math.min(3, run.focus + 1); log(run, `You brace behind your pack. Next hit halved. Focus ${run.focus}/3.`); }
  else if (key === '3') {
    run.focus--;
    for (const foe of adjacentEnemies(run)) { foe.hp -= 3; run.flash = { x: foe.x, y: foe.y, kind: 'hit' }; log(run, `Focus Sweep: ${ENEMIES[foe.kind].name} takes 3 (${Math.max(0, foe.hp)}/${foe.maxHp}).`); if (foe.hp <= 0 && foe.alive) { foe.alive = false; run.kills++; if (foe.kind === 'beast') run.beastDown = true; } }
  } else if (key === '4') {
    if (e.kind === 'beast' && run.gear.has('salt')) { e.salted = 3; e.state = 'stalk'; log(run, 'Blessed salt in its eyes — THE BEAST flinches, half damage for 3 turns.', 'good'); }
    else if (run.gear.has('rope') && e.state === 'windup') { e.state = 'stalk'; log(run, `Rope Yank: ${ENEMIES[e.kind].name} is pulled off its wind-up.`, 'good'); }
    else { run.rations--; e.distracted = 2; e.state = 'stalk'; log(run, `You throw a ration. ${ENEMIES[e.kind].name} goes for it instead of you.`); }
  } else if (key === '5') {
    run.rations--; run.hp = Math.min(run.maxHp, run.hp + 8); run.warmth = Math.min(10, run.warmth + 4);
    log(run, `You eat on your feet: +8 HP, warmth up. (${run.rations} rations left)`);
  }
  endTurn(run);
}
export function runSummary(run) {
  return {
    seed: run.seedText, quest: QUESTS[run.questKind].title, won: run.won,
    regions: run.maxRegion + 1, turns: run.turns, kills: run.kills,
    gear: [...run.gear].map((g) => GEAR[g].name), cause: run.cause,
  };
}
