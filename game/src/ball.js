// Ember Derby — the ball: loose-ball physics, wall bounces, goal
// detection, and the glue that sticks it to a dribbling carrier's feet.
// The ball never leaves the pitch except through a goal mouth.

import { PITCH, PHYSICS } from './config.js';
import { clamp, distance } from './random.js';

export function createBall() {
  return {
    x: (PITCH.left + PITCH.right) / 2,
    y: (PITCH.top + PITCH.bottom) / 2,
    vx: 0,
    vy: 0,
    owner: null, // the player dribbling it, or null while loose
    lastTouch: 'ember',
    lastShooter: null, // who took the last shot, for the goal feed
    passLockPlayer: null, // the passer/shooter may not re-catch at once
    passLockTimer: 0,
    spin: 0,
    trail: [],
  };
}

export function resetBall(ball, kickingTeam) {
  ball.x = (PITCH.left + PITCH.right) / 2;
  ball.y = (PITCH.top + PITCH.bottom) / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.owner = null;
  ball.lastTouch = kickingTeam;
  ball.lastShooter = null;
  ball.passLockPlayer = null;
  ball.passLockTimer = 0;
  ball.trail = [];
}

function inGoalMouth(y) {
  return y > PITCH.goalTop + 4 && y < PITCH.goalBottom - 4;
}

// Returns 'ember' | 'azure' when a goal is scored, else null.
export function updateBall(ball, players, dt) {
  if (ball.passLockTimer > 0) ball.passLockTimer -= dt;
  if (ball.owner) {
    const carrier = ball.owner;
    ball.x = carrier.x + Math.cos(carrier.facing) * PHYSICS.dribbleOffset;
    ball.y = carrier.y + Math.sin(carrier.facing) * PHYSICS.dribbleOffset;
    ball.vx = 0;
    ball.vy = 0;
    ball.spin += dt * 2;
    ball.trail.push({ x: ball.x, y: ball.y });
    if (ball.trail.length > 14) ball.trail.shift();
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const damp = Math.exp(-PHYSICS.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();

  const r = PHYSICS.ballRadius;
  // Top and bottom walls always bounce.
  if (ball.y < PITCH.top + r) {
    ball.y = PITCH.top + r;
    ball.vy = Math.abs(ball.vy);
  }
  if (ball.y > PITCH.bottom - r) {
    ball.y = PITCH.bottom - r;
    ball.vy = -Math.abs(ball.vy);
  }
  // End walls bounce, except through a goal mouth — that is a goal.
  if (ball.x < PITCH.left + r) {
    if (inGoalMouth(ball.y)) return 'azure'; // Ember's goal is on the left
    ball.x = PITCH.left + r;
    ball.vx = Math.abs(ball.vx);
  }
  if (ball.x > PITCH.right - r) {
    if (inGoalMouth(ball.y)) return 'ember'; // Azure's goal is on the right
    ball.x = PITCH.right - r;
    ball.vx = -Math.abs(ball.vx);
  }

  // A loose ball is picked up by the first player who reaches it.
  for (const p of players) {
    if (p.stumble > 0) continue;
    if (p === ball.passLockPlayer && ball.passLockTimer > 0) continue;
    if (distance(p.x, p.y, ball.x, ball.y) < PHYSICS.pickupRadius + r) {
      ball.owner = p;
      ball.lastTouch = p.team;
      ball.vx = 0;
      ball.vy = 0;
      p.protectTimer = 0.8;
      return null;
    }
  }
  return null;
}

export function shootBall(ball, from, targetX, targetY, speed, spread = 0, rng = Math.random) {
  const angle = Math.atan2(targetY - from.y, targetX - from.x) + (rng() - 0.5) * spread;
  ball.owner = null;
  ball.vx = Math.cos(angle) * speed;
  ball.vy = Math.sin(angle) * speed;
  ball.lastTouch = from.team;
  ball.lastShooter = from;
  // The ball starts 20px from the passer, inside the 29px pick-up radius:
  // without this lock the passer would catch their own pass on the next
  // frame and the ball would never leave their feet.
  ball.passLockPlayer = from;
  ball.passLockTimer = 0.35;
  from.facing = angle;
}

export function passBall(ball, from, target, lead = 0.35) {
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  shootBall(ball, from, tx, ty, PHYSICS.passSpeed, 0.06);
}

// A tackle pops the ball loose. Returns the tackled player, or null.
export function tryTackles(ball, players, dt) {
  if (!ball.owner) return null;
  const carrier = ball.owner;
  if (carrier.protectTimer > 0) return null;
  for (const p of players) {
    if (p.team === carrier.team || p.tackleTimer > 0 || p.stumble > 0) continue;
    if (distance(p.x, p.y, carrier.x, carrier.y) < PHYSICS.tackleRange + PHYSICS.playerRadius) {
      p.tackleTimer = PHYSICS.tackleCooldown;
      carrier.stumble = 0.35;
      const angle = Math.atan2(carrier.y - p.y, carrier.x - p.x) + (Math.random() - 0.5) * 0.8;
      ball.owner = null;
      ball.vx = Math.cos(angle) * 260;
      ball.vy = Math.sin(angle) * 260;
      ball.lastTouch = p.team;
      return carrier;
    }
  }
  return null;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function clampBallToPitch(ball) {
  ball.x = clamp(ball.x, PITCH.left, PITCH.right);
  ball.y = clamp(ball.y, PITCH.top, PITCH.bottom);
}
