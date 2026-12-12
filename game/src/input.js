// input.js — keyboard turns and click-to-step. One key, one turn: the pass moves when you do.
import { move, act } from './rules.js';

const DIRS = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0], k: [0, -1], j: [0, 1], h: [-1, 0], l: [1, 0],
};
export function bindInput(run, redraw, restart) {
  window.addEventListener('keydown', (ev) => {
    const key = ev.key.length === 1 ? ev.key.toLowerCase() : ev.key;
    if (key === 'r') return restart(true);
    if (key === 'n') return restart(false);
    if (run.over) return;
    if (DIRS[key]) { ev.preventDefault(); move(run, ...DIRS[key]); }
    else if (['1', '2', '3', '4', '5'].includes(key)) act(run, key);
    else if (key === '.' || key === ' ') { ev.preventDefault(); act(run, 'wait'); }
    else return;
    redraw();
  });
  // Click an adjacent tile to step (or strike) toward it.
  document.getElementById('map').addEventListener('click', (ev) => {
    if (run.over) return;
    const rect = ev.currentTarget.getBoundingClientRect();
    const cx = Math.floor(((ev.clientX - rect.left) / rect.width) * 58);
    const cy = Math.floor(((ev.clientY - rect.top) / rect.height) * 30);
    const dx = Math.sign(cx - run.x), dy = Math.sign(cy - run.y);
    if (dx || dy) { move(run, dx, Math.abs(cx - run.x) >= Math.abs(cy - run.y) ? 0 : dy); redraw(); }
  });
}
