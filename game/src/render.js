// render.js — draws the pass and panels. Legibility first: colour means something, always.
import { W, H } from './worldgen.js';
import { ENEMIES, GEAR, QUESTS, REGION_FLAVOR, LEGEND } from './data.js';
import { regionOf, focusEnemy, encounterOptions, intentOf, questProgress, runSummary } from './rules.js';

const TILE_CLASS = {
  '^': 'peak', '#': 'rock', 'T': 'pine', '.': 'path', ',': 'scree', '~': 'water', '=': 'bridge',
  '%': 'rubble', ':': 'snow', ';': 'ice', ' ': 'chasm', '+': 'gate', '<': 'gate',
  '?': 'cache', '&': 'shrine', '!': 'clue', 'O': 'objective',
};
const esc = (c) => (c === '<' ? '&lt;' : c === '&' ? '&amp;' : c);
const bar = (v, max, ch = '█') => ch.repeat(Math.max(0, Math.round((v / max) * 12))).padEnd(12, '░');

function mapHtml(run) {
  const region = regionOf(run);
  const dark = region.idx === 7 && !run.gear.has('lantern');
  const foeAt = new Map(region.enemies.filter((e) => e.alive).map((e) => [e.x + ',' + e.y, e]));
  let html = '';
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const dist = Math.max(Math.abs(x - run.x), Math.abs(y - run.y));
      if (dark && dist > 5) { html += '<span class="fog"> </span>'; continue; }
      if (x === run.x && y === run.y) { html += `<span class="player${run.flash?.kind === 'hurt' ? ' hurt' : ''}">@</span>`; continue; }
      const foe = foeAt.get(x + ',' + y);
      if (foe) {
        const cls = foe.kind === 'beast' ? 'beast' : 'foe';
        html += `<span class="${cls}${foe.state === 'windup' ? ' windup' : ''}">${ENEMIES[foe.kind].glyph}</span>`;
        continue;
      }
      const t = region.tiles[y][x];
      html += `<span class="${TILE_CLASS[t] || 'path'}">${esc(t)}</span>`;
    }
    html += '\n';
  }
  return html;
}
function encounterHtml(run) {
  const e = focusEnemy(run);
  if (!e) return `<div class="panel dim-panel"><h3>ENCOUNTER</h3><p class="dim">No foe beside you. Bump a foe to strike; when one is adjacent, your choices appear here — priced, with its intent shown.</p></div>`;
  const d = ENEMIES[e.kind];
  const opts = encounterOptions(run).map((o) =>
    `<div class="opt${o.disabled ? ' off' : ''}"><b>[${o.key}]</b> ${o.label} <span class="dim">— ${o.detail}</span></div>`).join('');
  return `<div class="panel encounter"><h3>⚔ ${d.name} <span class="dim">${e.hp}/${e.maxHp} HP</span></h3>
    <div class="hpbar foe-bar">${bar(e.hp, e.maxHp)}</div>
    <p class="intent">${intentOf(run, e)}</p><p class="dim small">${d.note}</p>${opts}
    <div class="opt"><b>[move]</b> Step aside <span class="dim">— a lunge into empty air misses</span></div></div>`;
}
function endHtml(run) {
  if (!run.over) return '';
  const s = runSummary(run);
  const title = run.won ? '✦ THE PASS LETS YOU GO ✦' : '† PERMADEATH †';
  return `<div class="endcard"><h2 class="${run.won ? 'win' : 'dead'}">${title}</h2>
    <p>${s.cause}</p>${run.epitaph ? `<p class="epitaph">“${run.epitaph}”</p>` : ''}
    <table>
      <tr><td>Seed</td><td>${s.seed}</td><td>Quest</td><td>${s.quest}</td></tr>
      <tr><td>Regions reached</td><td>${s.regions} / 9</td><td>Turns</td><td>${s.turns}</td></tr>
      <tr><td>Foes down</td><td>${s.kills}</td><td>Gear carried</td><td>${s.gear.join(', ') || 'none'}</td></tr>
    </table>
    <p class="dim">Death ends the run. Press <b>R</b> for a new seed, <b>N</b> to retry this seed.</p></div>`;
}
export function render(run, els) {
  const region = regionOf(run);
  els.title.innerHTML = `WHEN THE MOUNTAIN CALLS <span class="dim">— an ASCII roguelike</span>`;
  els.meta.innerHTML = `seed <b>${run.seedText}</b> · region <b>${run.region + 1}/9 ${region.name}</b> · turn ${run.turns}`;
  els.banner.innerHTML = run.banner ? `<div class="banner">${run.banner}</div>` : '';
  els.map.innerHTML = mapHtml(run);
  els.end.innerHTML = endHtml(run);
  const gearList = [...run.gear].map((g) => `<div><b class="gear-glyph">${GEAR[g].glyph}</b> ${GEAR[g].name} <span class="dim">— ${GEAR[g].blurb}</span></div>`).join('')
    || '<p class="dim">No gear yet. Caches (?) hold what gates this pass.</p>';
  els.side.innerHTML = `
    <div class="panel quest"><h3>QUEST — ${QUESTS[run.questKind].title}</h3>
      <p>${QUESTS[run.questKind].goal}</p><p class="clue">${QUESTS[run.questKind].clue()}</p>
      <p class="progress">${questProgress(run)}</p>
      <p class="dim small">${REGION_FLAVOR[region.idx]}</p></div>
    <div class="panel"><h3>YOU — @</h3>
      <div>HP <span class="hpbar">${bar(run.hp, run.maxHp)}</span> ${run.hp}/${run.maxHp}</div>
      <div>Focus <span class="focus">${'◆'.repeat(run.focus)}${'◇'.repeat(3 - run.focus)}</span> · Rations <b>${run.rations}</b> · Warmth <span class="warmbar">${bar(run.warmth, 10)}</span> ${run.warmth}/10</div>
      <div class="gear">${gearList}</div></div>
    ${encounterHtml(run)}
    <div class="panel log"><h3>THE PASS SPEAKS</h3>${run.log.slice(-5).map((l) => `<div class="logline ${l.kind}">${l.msg}</div>`).join('')}</div>`;
  els.legend.innerHTML = LEGEND.map(([g, name]) => `<span><b>${esc(g)}</b> ${name}</span>`).join(' · ')
    + `<br>Move: arrows / WASD / click a tile · Choices: 1–5 · Wait: . · New seed: R · ASCII drawn in code; no asset packs — an original game.`;
  run.flash = null;
}
