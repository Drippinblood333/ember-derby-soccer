// Ember Derby — the two teams: formations, who the human controls, and
// the AI that runs everyone else. A player is a shirt, a number and a job;
// the AI only ever decides a desired velocity and, for the ball carrier,
// when to pass or shoot.

import { PITCH, PHYSICS, TEAMS } from './config.js';
import { angleTo, clamp, distance, moveTowards } from './random.js';

const ROLES = ['GK', 'DF', 'DF', 'MF', 'FW'];
const NUMBERS = { ember: [1, 4, 5, 8, 9], azure: [1, 3, 6, 7, 10] };

function formationSpot(teamKey, roleIndex, pitch) {
  const cx = (pitch.left + pitch.right) / 2;
  const cy = (pitch.top + pitch.bottom) / 2;
  const dir = TEAMS[teamKey].attackX; // +1 attacks right, -1 attacks left
  const spots = [
    // The goalkeeper guards its own goal: left for Ember (attacks right),
    // right for Azure (attacks left).
    { x: dir > 0 ? pitch.left + 34 : pitch.right - 34, y: cy }, // GK
    { x: cx - 300 * dir, y: cy - 120 },
    { x: cx - 300 * dir, y: cy + 120 },
    { x: cx - 130 * dir, y: cy },
    { x: cx + 10 * dir, y: cy },
  ];
  return spots[roleIndex];
}

export function createTeam(teamKey, pitch) {
  return ROLES.map((role, i) => {
    const spot = formationSpot(teamKey, i, pitch);
    return {
      id: `${teamKey}-${i}`,
      team: teamKey,
      role,
      number: NUMBERS[teamKey][i],
      x: spot.x,
      y: spot.y,
      homeX: spot.x,
      homeY: spot.y,
      vx: 0,
      vy: 0,
      facing: TEAMS[teamKey].attackX > 0 ? 0 : Math.PI,
      speed: PHYSICS.playerSpeed,
      tackleTimer: 0,
      holdTimer: 0,
      stumble: 0,
      protectTimer: 0, // fresh off a kick-off or a pick-up, cannot be tackled
      controlled: false,
    };
  });
}

export function resetPositions(players, kickingTeam) {
  for (const p of players) {
    const spot = formationSpot(p.team, ROLES.indexOf(p.role), PITCH);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.tackleTimer = 0;
    p.holdTimer = 0;
    p.stumble = 0;
    p.protectTimer = 0;
  }
  // The kicking team's forward takes the centre spot for kick-off; the
  // other forward waits in its own half, outside the centre circle, so
  // nobody is tackled before the whistle settles.
  const kicker = players.find((p) => p.team === kickingTeam && p.role === 'FW');
  if (kicker) {
    kicker.x = (PITCH.left + PITCH.right) / 2;
    kicker.y = (PITCH.top + PITCH.bottom) / 2;
  }
  const other = players.find((p) => p.team !== kickingTeam && p.role === 'FW');
  if (other) {
    const dir = TEAMS[other.team].attackX;
    other.x = (PITCH.left + PITCH.right) / 2 - 86 * dir;
    other.y = (PITCH.top + PITCH.bottom) / 2 + 46;
  }
}

export function goalCentre(teamKey) {
  // The goal the team attacks.
  const y = (PITCH.goalTop + PITCH.goalBottom) / 2;
  if (TEAMS[teamKey].attackX > 0) return { x: PITCH.right, y };
  return { x: PITCH.left, y };
}

export function ownGoalCentre(teamKey) {
  const y = (PITCH.goalTop + PITCH.goalBottom) / 2;
  if (TEAMS[teamKey].attackX > 0) return { x: PITCH.left, y };
  return { x: PITCH.right, y };
}

function nearestOpponent(player, players) {
  let best = null;
  let bestD = Infinity;
  for (const other of players) {
    if (other.team === player.team) continue;
    const d = distance(player.x, player.y, other.x, other.y);
    if (d < bestD) {
      bestD = d;
      best = other;
    }
  }
  return { player: best, distance: bestD };
}

function bestPassTarget(carrier, players) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== carrier.team || mate === carrier) continue;
    const forward = (mate.x - carrier.x) * TEAMS[carrier.team].attackX;
    const { distance: nearest } = nearestOpponent(mate, players);
    const score = forward * 0.9 + nearest * 1.6 - distance(carrier.x, carrier.y, mate.x, mate.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function movePlayer(player, tx, ty, dt, speedScale = 1) {
  const step = player.speed * speedScale * dt;
  const moved = moveTowards(player.x, player.y, tx, ty, step);
  player.x = moved.x;
  player.y = moved.y;
  if (!moved.arrived) player.facing = angleTo(player.x, player.y, tx, ty);
  player.x = clamp(player.x, PITCH.left - 8, PITCH.right + 8);
  player.y = clamp(player.y, PITCH.top - 8, PITCH.bottom + 8);
}

// One AI tick for a single outfield player. Returns an action the caller
// (the game) should carry out: { type: 'shoot' | 'pass', target } or null.
export function updateAiPlayer(player, world, dt) {
  const { ball, players, difficulty } = world;
  const diff = difficulty;

  const speedScale = player.stumble > 0 ? 0.45 : 1;
  const myGoal = ownGoalCentre(player.team);
  const theirGoal = goalCentre(player.team);
  const ballOwnedByMe = ball.owner === player;
  const ballOwnedByMate = ball.owner && ball.owner.team === player.team;
  const ballOwnedByFoe = ball.owner && ball.owner.team !== player.team;

  // --- goalkeeper: hold the line, rush only a loose ball in the box ---
  if (player.role === 'GK') {
    const boxX = myGoal.x + (TEAMS[player.team].attackX > 0 ? 46 : -46);
    let tx = boxX;
    let ty = clamp(ball.y, PITCH.goalTop - 46, PITCH.goalBottom + 46);
    if (!ball.owner && distance(player.x, player.y, ball.x, ball.y) < 120) {
      tx = ball.x;
      ty = ball.y;
    }
    movePlayer(player, tx, ty, dt, 0.82 * diff.gkReach);
    if (ballOwnedByMe) {
      player.holdTimer += dt;
      if (player.holdTimer > 0.7) {
        player.holdTimer = 0;
        const target = bestPassTarget(player, players);
        if (target) return { type: 'pass', target };
      }
    }
    return null;
  }

  // --- ball carrier (AI): dribble up, pass under pressure, shoot in range ---
  if (ballOwnedByMe) {
    const goalDist = distance(player.x, player.y, theirGoal.x, theirGoal.y);
    const { distance: pressure } = nearestOpponent(player, players);
    if (goalDist < 300) {
      const aimY = theirGoal.y + (Math.random() - 0.5) * 90;
      if (Math.random() < diff.aiReact * dt * 2.4) {
        return { type: 'shoot', target: { x: theirGoal.x, y: aimY } };
      }
    }
    if (pressure < 34 && Math.random() < diff.aiReact * dt * 3) {
      const target = bestPassTarget(player, players);
      if (target) return { type: 'pass', target };
    }
    // Dribble: push toward goal, drifting away from the nearest opponent.
    const foe = nearestOpponent(player, players).player;
    let tx = theirGoal.x;
    let ty = theirGoal.y + (player.y - theirGoal.y) * 0.35;
    if (foe) {
      const away = angleTo(foe.x, foe.y, player.x, player.y);
      tx += Math.cos(away) * 40;
      ty += Math.sin(away) * 40;
    }
    movePlayer(player, tx, ty, dt, 0.92 * speedScale);
    return null;
  }

  // --- loose ball: nearest player on each side chases it ---
  if (!ball.owner) {
    const mySide = players.filter((p) => p.team === player.team && p.role !== 'GK');
    const closest = mySide.reduce((a, b) =>
      distance(a.x, a.y, ball.x, ball.y) < distance(b.x, b.y, ball.x, ball.y) ? a : b,
    );
    if (closest === player) {
      movePlayer(player, ball.x, ball.y, dt, 1.02 * speedScale);
    } else {
      const shift = 0.3;
      movePlayer(
        player,
        player.homeX + (ball.x - player.homeX) * shift,
        player.homeY + (ball.y - player.homeY) * shift,
        dt,
        0.85 * speedScale,
      );
    }
    return null;
  }

  // --- defending: nearest presses the carrier, the rest stay goal-side ---
  if (ballOwnedByFoe) {
    const mySide = players.filter((p) => p.team === player.team && p.role !== 'GK');
    const closest = mySide.reduce((a, b) =>
      distance(a.x, a.y, ball.x, ball.y) < distance(b.x, b.y, ball.x, ball.y) ? a : b,
    );
    if (closest === player) {
      const carrier = ball.owner;
      const step = carrier.speed * dt * 1.04;
      const moved = moveTowards(player.x, player.y, carrier.x, carrier.y, step);
      player.x = moved.x;
      player.y = moved.y;
      player.facing = angleTo(player.x, player.y, carrier.x, carrier.y);
    } else {
      // Goal-side: between the ball and our goal, near our shape.
      const gx = myGoal.x + (myGoal.x < 640 ? 120 : -120);
      const tx = player.homeX * 0.55 + gx * 0.2 + ball.x * 0.25;
      const ty = player.homeY * 0.55 + myGoal.y * 0.15 + ball.y * 0.3;
      movePlayer(player, tx, ty, dt, 0.9 * speedScale);
    }
    return null;
  }

  // --- our team has it: spread out, offer a passing lane ---
  if (ballOwnedByMate) {
    const shift = 0.42;
    const tx = player.homeX + (ball.x - player.homeX) * shift + TEAMS[player.team].attackX * 60;
    const ty = player.homeY + (ball.y - player.homeY) * shift;
    movePlayer(player, tx, ty, dt, 0.9 * speedScale);
    return null;
  }
  return null;
}

// The human's player: whoever on Ember is closest to the ball, with a
// little stickiness so control does not flicker between two players.
export function pickControlled(players, ball, current) {
  const ember = players.filter((p) => p.team === 'ember' && p.role !== 'GK');
  let best = ember[0];
  let bestD = Infinity;
  for (const p of ember) {
    const d = distance(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (current && current.team === 'ember' && current.role !== 'GK') {
    const currentD = distance(current.x, current.y, ball.x, ball.y);
    if (currentD < bestD + 46) return current;
  }
  return best;
}
