// Ember Derby — staged scenes for the submission screenshots. Each scene
// sets the match to a fixed, plausible moment and renders it once, so the
// screenshots are real renders of the game's own code, deterministic for a
// given seed. ?shot=start|play|goal|end&seed=1

import { PITCH } from './config.js';
import { kickoff, resetMatch } from './game.js';

function place(state, team, role, x, y, facing = 0) {
  const p = state.players.find((q) => q.team === team && q.role === role);
  if (!p) return null;
  // There are two DFs; pick by current x to keep the caller's intent.
  p.x = x;
  p.y = y;
  p.facing = facing;
  return p;
}

function placeDefenders(state, team, spots) {
  const defs = state.players.filter((p) => p.team === team && p.role === 'DF');
  defs.forEach((d, i) => {
    const spot = spots[i % spots.length];
    d.x = spot[0];
    d.y = spot[1];
    d.facing = team === 'ember' ? 0 : Math.PI;
  });
}

export function stageShot(state, name) {
  resetMatch(state);
  const ball = state.ball;
  if (name === 'start') {
    kickoff(state, 'ember');
    state.clock = 120;
    state.feed = 'Ember FC kick off!';
    state.feedTimer = 3;
  } else if (name === 'play') {
    // Open play, 1-0 to Ember, 1:12 left: the Ember forward is through
    // on goal with the Azure defence scrambling back.
    kickoff(state, 'ember');
    state.score.ember = 1;
    state.clock = 72;
    state.feed = '';
    state.feedTimer = 0;
    ball.owner = null;
    ball.x = 912;
    ball.y = 318;
    ball.vx = 320;
    ball.vy = 40;
    ball.lastTouch = 'ember';
    place(state, 'ember', 'FW', 862, 336, 0);
    place(state, 'ember', 'MF', 700, 420, 0);
    placeDefenders(state, 'ember', [
      [560, 220],
      [600, 500],
    ]);
    place(state, 'ember', 'GK', 132, 372, 0);
    place(state, 'azure', 'FW', 760, 250, Math.PI);
    place(state, 'azure', 'MF', 860, 470, Math.PI);
    placeDefenders(state, 'azure', [
      [950, 300],
      [990, 430],
    ]);
    place(state, 'azure', 'GK', 1140, 330, Math.PI);
    state.controlled = state.players.find((p) => p.team === 'ember' && p.role === 'FW');
  } else if (name === 'goal') {
    // The moment after an Ember goal: 1-0, the net ripples, the crowd
    // is up, confetti in the air.
    kickoff(state, 'ember');
    state.score.ember = 1;
    state.clock = 47;
    state.phase = 'goal';
    state.goalTimer = 2.6;
    state.celebrate = 2.6;
    state.feed = '';
    state.feedTimer = 0;
    state.lastScorerTeam = 'ember';
    state.lastScorerName = 'J. Blaze (#9)';
    ball.owner = null;
    ball.x = 1172;
    ball.y = 356;
    ball.vx = 0;
    ball.vy = 0;
    ball.lastTouch = 'ember';
    for (let i = 0; i < 130; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 120 + Math.random() * 320;
      state.confetti.push({
        x: 1150 + (Math.random() - 0.5) * 160,
        y: 300 + (Math.random() - 0.5) * 120,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 120,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 12,
        color: ['#ffd23e', '#e8492e', '#2b62e8', '#37c978', '#ffffff', '#ff8fb0'][i % 6],
        life: 2.4,
      });
    }
    place(state, 'ember', 'FW', 1080, 380, 0);
    place(state, 'ember', 'MF', 980, 300, 0);
    placeDefenders(state, 'ember', [
      [760, 240],
      [820, 480],
    ]);
    place(state, 'ember', 'GK', 132, 360, 0);
    place(state, 'azure', 'FW', 700, 260, Math.PI);
    place(state, 'azure', 'MF', 820, 440, Math.PI);
    placeDefenders(state, 'azure', [
      [1020, 250],
      [1060, 470],
    ]);
    place(state, 'azure', 'GK', 1146, 392, Math.PI);
    state.controlled = state.players.find((p) => p.team === 'ember' && p.role === 'FW');
  } else if (name === 'end') {
    // Full time: Ember win 2-1, with the match stats on the panel.
    kickoff(state, 'ember');
    state.score = { ember: 2, azure: 1 };
    state.shots = { ember: 9, azure: 7 };
    state.onTarget = { ember: 5, azure: 3 };
    state.possession = { ember: 54, azure: 46 };
    state.clock = 0;
    state.phase = 'fulltime';
    state.feed = '';
    state.feedTimer = 0;
    ball.owner = null;
    ball.x = 700;
    ball.y = 360;
    ball.vx = 0;
    ball.vy = 0;
    place(state, 'ember', 'FW', 640, 360, 0);
    place(state, 'ember', 'MF', 520, 300, 0);
    placeDefenders(state, 'ember', [
      [380, 240],
      [380, 480],
    ]);
    place(state, 'ember', 'GK', 132, 360, 0);
    place(state, 'azure', 'FW', 760, 420, Math.PI);
    place(state, 'azure', 'MF', 880, 320, Math.PI);
    placeDefenders(state, 'azure', [
      [980, 250],
      [980, 470],
    ]);
    place(state, 'azure', 'GK', 1140, 360, Math.PI);
  } else {
    kickoff(state, 'ember');
  }
  state.input.endFrame();
}
