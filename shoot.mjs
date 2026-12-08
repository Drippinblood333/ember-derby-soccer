// Ember Derby — screenshot + live play-test tool.
// Usage: node shoot.mjs <baseUrl> <outDir>
// Takes the four staged shots at 1280x720 through Chrome DevTools Protocol
// (waiting for window.__shotReady), then play-tests the real game: kicks
// off, moves, shoots, and reports the live state it reaches.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const [base, outDir] = process.argv.slice(2);
if (!base || !outDir) {
  console.error('usage: node shoot.mjs <baseUrl> <outDir>');
  process.exit(2);
}
const CHROME =
  process.env.HOME +
  '/workspace/tools/pptr/chrome-headless-shell/linux-158.0.8127.88/chrome-headless-shell-linux64/chrome-headless-shell';
const PORT = 9335;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(
  CHROME,
  ['--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', `--remote-debugging-port=${PORT}`, '--window-size=1280,720', 'about:blank'],
  { stdio: 'ignore' },
);

let msgId = 0;
const pending = new Map();
let ws;

function send(method, params = {}) {
  return new Promise((resolve, reject) => {
    const id = ++msgId;
    pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}

async function evalJs(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 500));
  return r.result.value;
}

async function keyEvent(type, key, code, keyCode) {
  await send('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: keyCode });
}

async function keyPress(key, code, keyCode) {
  await keyEvent('keyDown', key, code, keyCode);
  await keyEvent('keyUp', key, code, keyCode);
}

async function holdKey(key, code, keyCode, ms) {
  await keyEvent('keyDown', key, code, keyCode);
  await sleep(ms);
  await keyEvent('keyUp', key, code, keyCode);
}

async function waitReady() {
  for (let i = 0; i < 60; i++) {
    await sleep(150);
    try {
      if (await evalJs('window.__shotReady === true')) return true;
    } catch {
      /* page still loading */
    }
  }
  return false;
}

async function capture(file) {
  const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85, captureBeyondViewport: false });
  writeFileSync(file, Buffer.from(data, 'base64'));
  console.log(file);
}

async function wsUrl() {
  for (let i = 0; i < 50; i++) {
    try {
      let res = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' });
      if (!res.ok) res = await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`);
      const j = await res.json();
      if (j.webSocketDebuggerUrl) return j.webSocketDebuggerUrl;
    } catch {
      /* not up yet */
    }
    await sleep(200);
  }
  throw new Error('chrome devtools did not come up');
}

try {
  ws = new WebSocket(await wsUrl());
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) {
      const p = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) p.reject(new Error(JSON.stringify(m.error)));
      else p.resolve(m.result);
    }
  };
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  mkdirSync(outDir, { recursive: true });

  const shots = JSON.parse(readFileSync(new URL('./shots.json', import.meta.url), 'utf8'));
  for (const s of shots) {
    await send('Page.navigate', { url: `${base}/index.html${s.query}` });
    if (!(await waitReady())) throw new Error(`shot ${s.name} never became ready`);
    await sleep(250);
    await capture(`${outDir}/${s.name}`);
  }

  // Live play-test: kick off, run at the goal, shoot, and read the state.
  await send('Page.navigate', { url: `${base}/index.html?seed=7` });
  if (!(await waitReady())) throw new Error('live game never became ready');
  await sleep(600);
  await keyPress('Enter', 'Enter', 13);
  await sleep(400);
  const phaseAfterKickoff = await evalJs('window.__game.phase');
  const atKickoff = await evalJs(
    'JSON.stringify({ cx: Math.round(window.__game.controlled.x), cy: Math.round(window.__game.controlled.y), owner: window.__game.ball.owner ? window.__game.ball.owner.team + "-" + window.__game.ball.owner.role : null })',
  );
  // Dribble right for 0.4s — inside the 1.0s kick-off protection, so the
  // forward still has the ball — then shoot with Space.
  await holdKey('d', 'KeyD', 68, 400);
  const afterMove = await evalJs(
    'JSON.stringify({ cx: Math.round(window.__game.controlled.x), cy: Math.round(window.__game.controlled.y), owner: window.__game.ball.owner ? window.__game.ball.owner.team + "-" + window.__game.ball.owner.role : null, bx: Math.round(window.__game.ball.x), by: Math.round(window.__game.ball.y) })',
  );
  await keyPress(' ', 'Space', 32);
  await sleep(1200);
  const live = await evalJs(
    'JSON.stringify({ phase: window.__game.phase, score: window.__game.score, clock: Math.round(window.__game.clock), shots: window.__game.shots, ballOwner: window.__game.ball.owner ? window.__game.ball.owner.team + "-" + window.__game.ball.owner.role : null })',
  );
  await capture('/tmp/live-play.jpg');
  console.log(JSON.stringify({ phaseAfterKickoff, atKickoff: JSON.parse(atKickoff), afterMove: JSON.parse(afterMove), live: JSON.parse(live) }));
} finally {
  try {
    ws && ws.close();
  } catch {
    /* already closed */
  }
  chrome.kill('SIGTERM');
}
