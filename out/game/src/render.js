// Ember Derby — everything the eye sees: the striped pitch, the stands,
// the goals, the players, the ball, the scoreboard and every overlay.
// Rendering never mutates game state; it only draws it.

import { BOARDS, PITCH, TEAMS, VIEW } from './config.js';
import { clamp } from './random.js';

const GK_SHIRT = { ember: '#ffd23e', azure: '#37c978' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mow stripes.
  const stripeW = (PITCH.right - PITCH.left) / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3da33d' : '#359235';
    ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = PITCH.lineWidth;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  const cx = (PITCH.left + PITCH.right) / 2;
  const cy = (PITCH.top + PITCH.bottom) / 2;
  ctx.beginPath();
  ctx.moveTo(cx, PITCH.top);
  ctx.lineTo(cx, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and arcs, both ends.
  for (const side of [1, -1]) {
    const x0 = side > 0 ? PITCH.left : PITCH.right;
    const w = 128;
    const top = cy - 132;
    ctx.strokeRect(Math.min(x0, x0 + side * w), top, w, 264);
    ctx.beginPath();
    ctx.arc(x0 + side * 96, cy, 60, side > 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side > 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
    // Corner arcs.
    for (const cornerY of [PITCH.top, PITCH.bottom]) {
      ctx.beginPath();
      ctx.arc(x0, cornerY, 14, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawGoals(ctx) {
  const cy = (PITCH.top + PITCH.bottom) / 2;
  const mouthH = PITCH.goalBottom - PITCH.goalTop;
  for (const side of [1, -1]) {
    const x0 = side > 0 ? PITCH.left : PITCH.right;
    const gx = side > 0 ? x0 - PITCH.goalDepth : x0;
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(gx, PITCH.goalTop, PITCH.goalDepth, mouthH);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath();
      ctx.moveTo(gx, PITCH.goalTop + (mouthH / 4) * i);
      ctx.lineTo(gx + PITCH.goalDepth, PITCH.goalTop + (mouthH / 4) * i);
      ctx.stroke();
    }
    for (let i = 0; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (PITCH.goalDepth / 2) * i, PITCH.goalTop);
      ctx.lineTo(gx + (PITCH.goalDepth / 2) * i, PITCH.goalBottom);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(x0, PITCH.goalTop);
    ctx.lineTo(gx, PITCH.goalTop);
    ctx.lineTo(gx, PITCH.goalBottom);
    ctx.lineTo(x0, PITCH.goalBottom);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x0, PITCH.goalTop, 5, 0, Math.PI * 2);
    ctx.arc(x0, PITCH.goalBottom, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  void cy;
}

function drawStands(ctx, state) {
  // Two stands packed with supporters; they bounce when a goal goes in.
  const jump = state.celebrate > 0 ? Math.sin(state.time * 22) * 3 : 0;
  for (const [top, height] of [
    [10, 66],
    [634, 66],
  ]) {
    ctx.fillStyle = '#20242e';
    ctx.fillRect(0, top, VIEW.width, height);
    for (const fan of state.crowd) {
      const y = top + fan.y * height + (fan.jumpy ? jump : 0);
      ctx.fillStyle = fan.color;
      ctx.beginPath();
      ctx.arc(fan.x, y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Advertising boards between the stands and the pitch.
  const boardW = VIEW.width / BOARDS.length;
  for (const [i, board] of BOARDS.entries()) {
    for (const y of [78, 618]) {
      ctx.fillStyle = board.bg;
      ctx.fillRect(i * boardW + 2, y, boardW - 4, 22);
      ctx.fillStyle = board.fg;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(board.text, i * boardW + boardW / 2, y + 11);
    }
  }
}

function drawPlayer(ctx, player, state) {
  const team = TEAMS[player.team];
  const shirt = player.role === 'GK' ? GK_SHIRT[player.team] : team.shirt;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + 6, 15, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (state.controlled === player) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('YOU', player.x, player.y - 30);
  }
  // Body: shirt circle, trim ring, facing tick, number.
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + Math.cos(player.facing) * 15, player.y + Math.sin(player.facing) * 15);
  ctx.stroke();
  ctx.fillStyle = player.role === 'GK' ? '#1d1d1d' : '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 0.5);
}

function drawBall(ctx, ball) {
  for (const [i, point] of ball.trail.entries()) {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / ball.trail.length) * 0.16})`;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 9 - (i / ball.trail.length) * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 5, 9, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Pentagon dots that spin with the ball.
  ctx.fillStyle = '#222222';
  for (let i = 0; i < 5; i++) {
    const a = ball.spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * 5, ball.y + Math.sin(a) * 5, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

function clockText(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, state) {
  const cx = VIEW.width / 2;
  const w = 430;
  const h = 46;
  const x = cx - w / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(12,14,20,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.ember.shirt;
  ctx.fillText('EMBER', x + 78, y + 17);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${state.score.ember} - ${state.score.azure}`, cx, y + 17);
  ctx.fillStyle = TEAMS.azure.shirt;
  ctx.fillText('AZURE', x + w - 78, y + 17);
  // Shots and difficulty, small inside the bar.
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillText(`Shots ${state.shots.ember} - ${state.shots.azure}   •   ${state.difficultyLabel}   •   M: mute`, cx, y + 36);
  // Clock chip.
  ctx.fillStyle = state.phase === 'play' || state.phase === 'goal' ? '#ffd23e' : '#9aa3b2';
  roundRect(ctx, cx - 46, y + h + 4, 92, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#1d1d1d';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(clockText(state.clock), cx, y + h + 17);
  // Goal feed, fading.
  if (state.feed && state.feedTimer > 0) {
    ctx.globalAlpha = clamp(state.feedTimer, 0, 1);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(state.feed, cx, 118);
    ctx.globalAlpha = 1;
  }
}

function drawConfetti(ctx, particles) {
  for (const p of particles) {
    ctx.fillStyle = p.color;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
}

function drawMenu(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,16,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('EMBER DERBY', VIEW.width / 2, 218);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('5 v 5 arcade soccer  •  two minutes, winner takes the derby', VIEW.width / 2, 262);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#c8d0dc';
  ctx.fillText('You play Ember FC (orange) against Azure FC (blue).', VIEW.width / 2, 296);
  // Difficulty buttons.
  const options = [
    { key: 'amateur', label: '1  AMATEUR', x: VIEW.width / 2 - 260 },
    { key: 'pro', label: '2  PRO', x: VIEW.width / 2 },
    { key: 'world', label: '3  WORLD CLASS', x: VIEW.width / 2 + 260 },
  ];
  for (const opt of options) {
    const selected = state.difficultyKey === opt.key;
    ctx.fillStyle = selected ? '#ffd23e' : 'rgba(255,255,255,0.14)';
    roundRect(ctx, opt.x - 118, 330, 236, 46, 10);
    ctx.fill();
    ctx.fillStyle = selected ? '#1d1d1d' : '#ffffff';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(opt.label, opt.x, 354);
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('Move: WASD / arrows    Shoot: SPACE    Pass: X    Pass or shoot toward a mouse click', VIEW.width / 2, 420);
  ctx.fillText('Pause: P    Mute: M    The nearest Ember player to the ball is yours — look for the white ring.', VIEW.width / 2, 448);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 512);
}

function drawGoalBanner(ctx, state) {
  const team = TEAMS[state.lastScorerTeam];
  ctx.fillStyle = 'rgba(8,10,16,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = team.shirt;
  ctx.font = 'bold 92px system-ui, sans-serif';
  ctx.strokeStyle = 'rgba(0,0,0,0.6)';
  ctx.lineWidth = 10;
  ctx.strokeText('GOAL!', VIEW.width / 2, 330);
  ctx.fillText('GOAL!', VIEW.width / 2, 330);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${state.lastScorerName} scores for ${team.fullName}`, VIEW.width / 2, 396);
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`EMBER ${state.score.ember}  -  ${state.score.azure} AZURE`, VIEW.width / 2, 448);
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(8,10,16,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const result =
    state.score.ember > state.score.azure
      ? { text: 'EMBER WIN THE DERBY!', color: '#ffd23e' }
      : state.score.ember < state.score.azure
        ? { text: 'AZURE TAKE IT THIS TIME', color: '#7fd4ff' }
        : { text: 'A DERBY DRAW', color: '#ffffff' };
  ctx.textAlign = 'center';
  ctx.fillStyle = result.color;
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW.width / 2, 238);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(result.text, VIEW.width / 2, 296);
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`EMBER ${state.score.ember}  -  ${state.score.azure} AZURE`, VIEW.width / 2, 360);
  ctx.fillStyle = '#c8d0dc';
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText(
    `Shots ${state.shots.ember} - ${state.shots.azure}   •   On target ${state.onTarget.ember} - ${state.onTarget.azure}   •   Possession ${state.possession.ember}% - ${state.possession.azure}%`,
    VIEW.width / 2,
    414,
  );
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to play again', VIEW.width / 2, 478);
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#1d2b1d';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawStands(ctx, state);
  drawPitch(ctx);
  drawGoals(ctx);
  // Players, sorted so the ball carrier draws on top.
  const ordered = [...state.players].sort((a, b) => (state.ball.owner === a ? 1 : 0) - (state.ball.owner === b ? 1 : 0));
  for (const p of ordered) drawPlayer(ctx, p, state);
  drawBall(ctx, state.ball);
  drawConfetti(ctx, state.confetti);
  drawScoreboard(ctx, state);
  if (state.phase === 'menu') drawMenu(ctx, state);
  if (state.phase === 'goal') drawGoalBanner(ctx, state);
  if (state.phase === 'fulltime') drawFullTime(ctx, state);
  if (state.phase === 'paused') {
    ctx.fillStyle = 'rgba(8,10,16,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, 360);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Press P to resume', VIEW.width / 2, 404);
  }
  // Bottom hint during play.
  if (state.phase === 'play') {
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD move  •  SPACE shoot  •  X pass  •  click to pass/shoot  •  P pause', 14, 706);
    ctx.textAlign = 'right';
    ctx.fillText('Ember Derby — an original game', VIEW.width - 14, 706);
  }
}
