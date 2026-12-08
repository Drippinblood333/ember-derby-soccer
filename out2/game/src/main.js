// Ember Derby — boot and the fixed-step loop. In normal play the loop
// runs off requestAnimationFrame; with ?shot=name&seed=N it stages one
// fixed scene, renders it once and sets window.__shotReady so the
// screenshot tool knows the frame is final.

import { VIEW } from './config.js';
import { createGame, drawGame, updateGame } from './game.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isFinite(seedParam) ? seedParam : Math.floor(Math.random() * 1e9);

const state = createGame(canvas, { seed });
window.__game = state;

if (shotName) {
  // Staged screenshot: one deterministic scene, one render.
  stageShot(state, shotName);
  drawGame(state);
  window.__shotReady = true;
} else {
  const STEP = 1 / 60;
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const elapsed = Math.min(0.25, (now - last) / 1000);
    last = now;
    accumulator += elapsed;
    while (accumulator >= STEP) {
      updateGame(state, STEP);
      accumulator -= STEP;
    }
    drawGame(state);
    requestAnimationFrame(frame);
  }
  drawGame(state);
  window.__shotReady = true;
  requestAnimationFrame(frame);
}
