// Ember Derby — the match itself: phases (menu, play, goal, full time),
// the clock, the score, kick-offs, goals, confetti and the stats the
// full-time screen reports. It owns the state; render.js only draws it.

import { DIFFICULTY, MATCH_SECONDS, PITCH, PHYSICS, TEAMS } from './config.js';
import { createBall, passBall, resetBall, shootBall, tryTackles, updateBall } from './ball.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { createTeam, goalCentre, ownGoalCentre, pickControlled, resetPositions, updateAiPlayer } from './players.js';
import { mulberry32, clamp, distance } from './random.js';
import { render } from './render.js';

export const PLAYER_NAMES = {
  ember: ['R. Ash', 'K. Flint', 'D. Slate', 'M. Cinder', 'J. Blaze'],
  azure: ['A. Frost', 'B. Tide', 'C. Reef', 'D. Storm', 'E. Mist'],
};

const CROWD_COLORS = ['#e8492e', '#2b62e8', '#ffd23e', '#ffffff', '#37c978', '#ff8fb0', '#7fd4ff', '#ff9d45'];
const CONFETTI_COLORS = ['#ffd23e', '#e8492e', '#2b62e8', '#37c978', '#ffffff', '#ff8fb0'];

function makeCrowd(rng) {
  const crowd = [];
  for (let i = 0; i < 340; i++) {
    crowd.push({
      x: 8 + rng() * 1264,
      y: rng(),
      color: CROWD_COLORS[Math.floor(rng() * CROWD_COLORS.length)],
      jumpy: rng() < 0.6,
    });
  }
  return crowd;
}

export function createGame(canvas, options = {}) {
  const seed = options.seed ?? Math.floor(Math.random() * 1e9);
  const rng = mulberry32(seed);
  const players = [...createTeam('ember', PITCH), ...createTeam('azure', PITCH)];
  players.forEach((p, i) => {
    p.name = PLAYER_NAMES[p.team][i % 5];
  });
  const state = {
    canvas,
    ctx: canvas.getContext('2d'),
    input: new Input(canvas),
    sound: new SoundBank(),
    players,
    ball: createBall(),
    score: { ember: 0, azure: 0 },
    shots: { ember: 0, azure: 0 },
    onTarget: { ember: 0, azure: 0 },
    possession: { ember: 50, azure: 50 },
    possessionTime: { ember: 0, azure: 0 },
    clock: MATCH_SECONDS,
    phase: 'menu',
    prevPhase: 'menu',
    difficultyKey: 'pro',
    difficulty: DIFFICULTY.pro,
    difficultyLabel: DIFFICULTY.pro.label,
    controlled: null,
    crowd: makeCrowd(rng),
    confetti: [],
    celebrate: 0,
    goalTimer: 0,
    time: 0,
    feed: '',
    feedTimer: 0,
    lastScorerTeam: 'ember',
    lastScorerName: '',
    muted: false,
    pendingSave: null,
    rng,
  };
  state.controlled = pickControlled(players, state.ball, null);
  return state;
}

function setFeed(state, text, seconds = 3) {
  state.feed = text;
  state.feedTimer = seconds;
}

function burstConfetti(state, x, y) {
  for (let i = 0; i < 130; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 120 + Math.random() * 320;
    state.confetti.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 120,
      rot: Math.random() * Math.PI,
      rotSpeed: (Math.random() - 0.5) * 12,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
      life: 2.4,
    });
  }
}

function updateConfetti(state, dt) {
  for (const p of state.confetti) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    p.rot += p.rotSpeed * dt;
    p.life -= dt;
  }
  state.confetti = state.confetti.filter((p) => p.life > 0 && p.y < 740);
}

export function kickoff(state, kickingTeam) {
  resetPositions(state.players, kickingTeam);
  resetBall(state.ball, kickingTeam);
  state.ball.owner = state.players.find((p) => p.team === kickingTeam && p.role === 'FW') ?? null;
  if (state.ball.owner) state.ball.owner.protectTimer = 1.0;
  state.controlled = pickControlled(state.players, state.ball, null);
  state.phase = 'play';
  state.celebrate = 0;
  setFeed(state, `${TEAMS[kickingTeam].fullName} kick off!`, 2.5);
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam]++;
  const shooter = state.ball.lastShooter;
  state.lastScorerTeam = scoringTeam;
  state.lastScorerName =
    shooter && shooter.team === scoringTeam
      ? `${shooter.name} (#${shooter.number})`
      : `${TEAMS[scoringTeam].fullName} #9`;
  state.pendingSave = null;
  state.onTarget[scoringTeam]++;
  state.phase = 'goal';
  state.goalTimer = 2.6;
  state.celebrate = 2.6;
  const goal = goalCentre(scoringTeam);
  burstConfetti(state, goal.x, (PITCH.goalTop + PITCH.goalBottom) / 2);
  state.sound.goalCheer();
  setFeed(state, `GOAL! ${state.lastScorerName} — ${TEAMS.ember.name} ${state.score.ember} - ${state.score.azure} ${TEAMS.azure.name}`, 2.6);
}

function endMatch(state) {
  state.phase = 'fulltime';
  state.sound.whistle(3);
  state.sound.stopCrowd();
  const total = state.possessionTime.ember + state.possessionTime.azure;
  if (total > 0) {
    state.possession.ember = Math.round((state.possessionTime.ember / total) * 100);
    state.possession.azure = 100 - state.possession.ember;
  }
}

function humanShoot(state) {
  const player = state.controlled;
  if (!player || state.ball.owner !== player) return;
  const goal = goalCentre('ember');
  const aimY = goal.y + (Math.random() - 0.5) * 110;
  state.shots.ember++;
  state.pendingSave = { team: 'ember' };
  state.sound.kick(1);
  shootBall(state.ball, player, goal.x, aimY, PHYSICS.shotSpeed, 0.1);
}

function humanPass(state) {
  const player = state.controlled;
  if (!player || state.ball.owner !== player) return;
  const mates = state.players.filter((p) => p.team === 'ember' && p !== player);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of mates) {
    const forward = mate.x - player.x;
    let nearest = Infinity;
    for (const foe of state.players) {
      if (foe.team === 'ember') continue;
      nearest = Math.min(nearest, distance(mate.x, mate.y, foe.x, foe.y));
    }
    const score = forward * 0.9 + nearest * 1.6 - distance(player.x, player.y, mate.x, mate.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return;
  state.sound.kick(0.7);
  passBall(state.ball, player, best);
}

function humanClick(state, point) {
  const player = state.controlled;
  if (!player || state.ball.owner !== player) return;
  // A click deep in the attacking half is a shot; anywhere else, a pass
  // toward that spot (a team-mate near it takes it first).
  if (point.x > 940) {
    state.shots.ember++;
    state.pendingSave = { team: 'ember' };
    state.sound.kick(1);
    shootBall(state.ball, player, point.x, point.y, PHYSICS.shotSpeed, 0.05);
    return;
  }
  state.sound.kick(0.7);
  shootBall(state.ball, player, point.x, point.y, PHYSICS.passSpeed, 0.04);
}

function updatePlay(state, dt) {
  state.clock -= dt;
  if (state.clock <= 0) {
    state.clock = 0;
    // Let the ball settle for a beat, then blow full time.
    if (!state.ball.owner && Math.hypot(state.ball.vx, state.ball.vy) < 40) {
      endMatch(state);
      return;
    }
    if (state.ball.owner) {
      // Freeze play at the whistle if someone holds the ball.
      endMatch(state);
      return;
    }
  }

  // Player timers tick here, for every player including the human's —
  // the AI tick alone would leave the controlled player stumbled forever.
  for (const p of state.players) {
    if (p.stumble > 0) p.stumble -= dt;
    if (p.tackleTimer > 0) p.tackleTimer -= dt;
    if (p.protectTimer > 0) p.protectTimer -= dt;
  }

  // Possession clock.
  const holder = state.ball.owner ? state.ball.owner.team : state.ball.lastTouch;
  state.possessionTime[holder] += dt;

  // The human's player.
  state.controlled = pickControlled(state.players, state.ball, state.controlled);
  const controlled = state.controlled;
  const move = state.input.moveVector();
  if (move.x !== 0 || move.y !== 0) {
    const speed = state.ball.owner === controlled ? PHYSICS.playerSpeed * 0.92 : PHYSICS.playerSpeed;
    controlled.x = clamp(controlled.x + move.x * speed * dt, PITCH.left - 8, PITCH.right + 8);
    controlled.y = clamp(controlled.y + move.y * speed * dt, PITCH.top - 8, PITCH.bottom + 8);
    controlled.facing = Math.atan2(move.y, move.x);
  }
  if (state.input.wasPressed(' ')) humanShoot(state);
  if (state.input.wasPressed('x')) humanPass(state);
  const click = state.input.consumeClick();
  if (click) humanClick(state, click);

  // Everyone else thinks.
  const world = { ball: state.ball, players: state.players, difficulty: state.difficulty };
  for (const p of state.players) {
    if (p === controlled) continue;
    const action = updateAiPlayer(p, world, dt);
    if (!action) continue;
    if (action.type === 'shoot') {
      state.shots[p.team]++;
      state.pendingSave = { team: p.team };
      state.sound.kick(1);
      const spread = 0.12 + (state.difficulty.aiError / 300);
      shootBall(state.ball, p, action.target.x, action.target.y, PHYSICS.shotSpeed, spread);
    } else if (action.type === 'pass') {
      state.sound.kick(0.7);
      passBall(state.ball, p, action.target);
    }
  }

  // Tackles and the ball itself.
  const tackled = tryTackles(state.ball, state.players, dt);
  if (tackled) state.sound.bounce();
  const goalTeam = updateBall(state.ball, state.players, dt);
  if (goalTeam) {
    onGoal(state, goalTeam);
    return;
  }
  // A goalkeeper smothering a fast ball is a save.
  if (state.ball.owner && state.ball.owner.role === 'GK') {
    const saver = state.ball.owner;
    if (state.pendingSave && state.pendingSave.team !== saver.team) {
      state.onTarget[state.pendingSave.team]++;
      state.pendingSave = null;
      state.sound.saveCheer();
      setFeed(state, `What a save by ${saver.name}!`, 2);
    }
  }
  if (state.input.wasPressed('p')) {
    state.prevPhase = 'play';
    state.phase = 'paused';
    state.sound.stopCrowd();
  }
  if (state.input.wasPressed('m')) {
    state.muted = !state.muted;
    state.sound.setMuted(state.muted);
  }
}

export function updateGame(state, dt) {
  state.time += dt;
  if (state.feedTimer > 0) state.feedTimer -= dt;
  if (state.celebrate > 0) state.celebrate -= dt;
  updateConfetti(state, dt);

  if (state.phase === 'menu') {
    if (state.input.wasPressed('1')) setDifficulty(state, 'amateur');
    if (state.input.wasPressed('2')) setDifficulty(state, 'pro');
    if (state.input.wasPressed('3')) setDifficulty(state, 'world');
    if (state.input.wasPressed('Enter') || state.input.consumeClick()) {
      state.sound.ensure();
      state.sound.startCrowd();
      state.sound.whistle(1);
      kickoff(state, 'ember');
    }
    if (state.input.wasPressed('m')) {
      state.muted = !state.muted;
      state.sound.setMuted(state.muted);
    }
  } else if (state.phase === 'play') {
    updatePlay(state, dt);
  } else if (state.phase === 'goal') {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      if (state.clock <= 0) endMatch(state);
      else kickoff(state, state.lastScorerTeam === 'ember' ? 'azure' : 'ember');
    }
  } else if (state.phase === 'paused') {
    if (state.input.wasPressed('p')) {
      state.phase = state.prevPhase;
      state.sound.startCrowd();
    }
  } else if (state.phase === 'fulltime') {
    if (state.input.wasPressed('r')) {
      resetMatch(state);
      state.sound.ensure();
      state.sound.startCrowd();
      state.sound.whistle(1);
      kickoff(state, 'ember');
    }
  }
  state.input.endFrame();
}

function setDifficulty(state, key) {
  state.difficultyKey = key;
  state.difficulty = DIFFICULTY[key];
  state.difficultyLabel = DIFFICULTY[key].label;
  state.sound.click();
}

export function resetMatch(state) {
  state.score = { ember: 0, azure: 0 };
  state.shots = { ember: 0, azure: 0 };
  state.onTarget = { ember: 0, azure: 0 };
  state.possession = { ember: 50, azure: 50 };
  state.possessionTime = { ember: 0, azure: 0 };
  state.clock = MATCH_SECONDS;
  state.confetti = [];
  state.feed = '';
  state.feedTimer = 0;
}

export function drawGame(state) {
  render(state.ctx, state);
}
