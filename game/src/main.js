// main.js — boot: read the seed, start the run, wire input to render. Offline, no network.
import { newRun } from './rules.js';
import { render } from './render.js';
import { bindInput } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = params.get('seed') || 'mountain-calls-1';
const els = {
  title: document.getElementById('title'), meta: document.getElementById('meta'),
  banner: document.getElementById('banner'), map: document.getElementById('map'),
  end: document.getElementById('end'), side: document.getElementById('side'),
  legend: document.getElementById('legend'),
};
let run = newRun(seed);
const shot = params.get('shot');
if (shot) stageShot(shot, run);
const redraw = () => render(run, els);
bindInput(run, redraw, (fresh) => {
  const next = fresh ? 'seed-' + Math.floor(Math.random() * 1e9).toString(36) : seed;
  location.search = '?seed=' + encodeURIComponent(next);
});
redraw();
window.render_game_to_text = () => JSON.stringify({
  seed: run.seedText, quest: run.questKind, region: run.region + 1, hp: run.hp,
  turns: run.turns, over: run.over, won: run.won, gear: [...run.gear],
});
