// Rendering for Garuda Strikers: pitch, players, ball, crowd, HUD and screens.
// One job: draw the match state onto the canvas. It never changes the state.

import { BALL_R, GOAL_MOUTH, GOAL_W, GOAL_Y0, GOAL_Y1, PITCH, PLAYER_R, TEAMS, VIEW_H, VIEW_W } from './config.js';
import { clockText } from './match.js';

// Deterministic crowd: the same faces every frame, seeded once.
const CROWD = [];
{
  let seed = 20261207;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  const palette = ['#e8e8e8', '#f2c14e', '#7b2fbe', '#0e7c7b', '#d94f3d', '#3d7bd9', '#f2f2f2', '#ffd166'];
  for (let i = 0; i < 420; i++) {
    CROWD.push({
      x: rnd(),
      y: rnd(),
      top: rnd() < 0.5,
      color: palette[Math.floor(rnd() * palette.length)],
      phase: rnd() * Math.PI * 2,
    });
  }
}

let ballTrail = [];

export function drawMatch(ctx, match, controlled, time) {
  drawStands(ctx, match, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, match, controlled, time);
  drawBall(ctx, match, time);
  drawHud(ctx, match, controlled);
  if (match.state === 'goal' || match.goalBanner > 0) drawGoalBanner(ctx, match, time);
  if (match.state === 'paused') drawPaused(ctx);
}

function drawStands(ctx, match, time) {
  ctx.fillStyle = '#1d2b45';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Stands above and below the pitch.
  for (const top of [true, false]) {
    const y0 = top ? 8 : PITCH.y + PITCH.h + 8;
    const h = top ? PITCH.y - 16 : VIEW_H - (PITCH.y + PITCH.h) - 16;
    ctx.fillStyle = '#2a3a5c';
    ctx.fillRect(40, y0, VIEW_W - 80, h);
    ctx.fillStyle = '#33456b';
    for (let r = 0; r < 3; r++) {
      ctx.fillRect(40, y0 + 8 + r * ((h - 16) / 3), VIEW_W - 80, 3);
    }
  }
  // The crowd: dots that bounce when the stadium erupts.
  const excite = match.crowdExcite;
  for (const fan of CROWD) {
    const y0 = fan.top ? 12 : PITCH.y + PITCH.h + 12;
    const h = fan.top ? PITCH.y - 24 : VIEW_H - (PITCH.y + PITCH.h) - 24;
    const bounce = excite > 0.05 ? Math.abs(Math.sin(time * 9 + fan.phase)) * 7 * excite : 0;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(48 + fan.x * (VIEW_W - 96), y0 + fan.y * h - bounce, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Floodlight glow in the corners.
  ctx.fillStyle = 'rgba(255,244,200,0.10)';
  ctx.beginPath();
  ctx.arc(60, 60, 130, 0, Math.PI * 2);
  ctx.arc(VIEW_W - 60, 60, 130, 0, Math.PI * 2);
  ctx.fill();
}

function drawPitch(ctx) {
  // Mowed stripes.
  const stripes = 11;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2a8f3c';
    ctx.fillRect(PITCH.x + (i * PITCH.w) / stripes, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // Halfway line and centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.x + PITCH.w / 2, PITCH.y);
  ctx.lineTo(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PITCH.x + PITCH.w / 2, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and penalty spots, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 130), PITCH.y + 84, 130, PITCH.h - 168);
    ctx.strokeRect(Math.min(x0, x0 + dir * 52), PITCH.y + 152, 52, PITCH.h - 304);
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, PITCH.y + PITCH.h / 2, 52, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(x0 + dir * 92, PITCH.y + PITCH.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    ctx.beginPath();
    ctx.arc(x0, side === 0 ? PITCH.y : PITCH.y, 12, 0, Math.PI / 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x0, side === 0 ? PITCH.y + PITCH.h : PITCH.y + PITCH.h, 12, -Math.PI / 2, 0);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  for (const side of [0, 1]) {
    const x = side === 0 ? PITCH.x - GOAL_W : PITCH.x + PITCH.w;
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(x, GOAL_Y0, GOAL_W, GOAL_MOUTH);
    // Net mesh.
    ctx.strokeStyle = 'rgba(90,90,90,0.7)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x + (i * GOAL_W) / 4, GOAL_Y0);
      ctx.lineTo(x + (i * GOAL_W) / 4, GOAL_Y1);
      ctx.stroke();
    }
    for (let i = 1; i < 9; i++) {
      ctx.beginPath();
      ctx.moveTo(x, GOAL_Y0 + (i * GOAL_MOUTH) / 9);
      ctx.lineTo(x + GOAL_W, GOAL_Y0 + (i * GOAL_MOUTH) / 9);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 4;
    ctx.strokeRect(x, GOAL_Y0, GOAL_W, GOAL_MOUTH);
  }
}

function drawPlayers(ctx, match, controlled, time) {
  const sorted = [...match.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) {
    const team = TEAMS[p.team];
    const isControlled = controlled === p;
    // Controlled-player ring + arrow.
    if (isControlled) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER_R + 6, 0, Math.PI * 2);
      ctx.stroke();
      const bob = Math.sin(time * 5) * 3;
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - PLAYER_R - 16 + bob);
      ctx.lineTo(p.x - 7, p.y - PLAYER_R - 26 + bob);
      ctx.lineTo(p.x + 7, p.y - PLAYER_R - 26 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + PLAYER_R - 2, PLAYER_R * 0.9, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body: shirt circle with trim ring, shorts, head.
    ctx.fillStyle = team.shorts;
    ctx.beginPath();
    ctx.arc(p.x, p.y + 6, PLAYER_R * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = team.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, PLAYER_R * 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = team.shirt2;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 2, PLAYER_R * 0.85, 0, Math.PI * 2);
    ctx.stroke();
    // Head.
    ctx.fillStyle = team.skin[p.index % team.skin.length];
    ctx.beginPath();
    ctx.arc(p.x, p.y - 6, 7, 0, Math.PI * 2);
    ctx.fill();
    // Shirt number.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.index + 1), p.x, p.y + 1);
    // Stamina tick under a tired player.
    if (p.stamina < 35) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(p.x - 14, p.y + PLAYER_R + 5, 28, 4);
      ctx.fillStyle = p.stamina < 18 ? '#ff5a4e' : '#ffb02e';
      ctx.fillRect(p.x - 14, p.y + PLAYER_R + 5, 28 * (p.stamina / 100), 4);
    }
  }
}

function drawBall(ctx, match, time) {
  const ball = match.ball;
  // Trail so the ball reads at speed.
  ballTrail.push({ x: ball.x, y: ball.y - ball.z, life: 1 });
  if (ballTrail.length > 14) ballTrail.shift();
  for (const t of ballTrail) t.life -= 0.09;
  ballTrail = ballTrail.filter((t) => t.life > 0);
  for (const t of ballTrail) {
    ctx.fillStyle = `rgba(255,255,255,${(t.life * 0.28).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y, BALL_R * (0.4 + t.life * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  // Shadow on the grass (stays put while the ball rises).
  const shadowScale = 1 - Math.min(ball.z / 260, 0.55);
  ctx.fillStyle = `rgba(0,0,0,${(0.3 * shadowScale).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y, BALL_R * shadowScale + 2, (BALL_R * shadowScale + 2) * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  // The ball itself, lifted by its height.
  const by = ball.y - ball.z;
  const spin = time * 6;
  ctx.fillStyle = '#fdfdfd';
  ctx.beginPath();
  ctx.arc(ball.x, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(spin) * 3.4, by + Math.sin(spin) * 3.4, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - Math.cos(spin + 1.2) * 4.5, by - Math.sin(spin + 1.2) * 4.5, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawHud(ctx, match, controlled) {
  // Scoreboard pill, top centre: GAR 2 — 1 KMD · 34' · Stadion Garuda.
  const cx = VIEW_W / 2;
  ctx.fillStyle = 'rgba(10,14,24,0.88)';
  roundRect(ctx, cx - 250, 12, 500, 58, 12);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 250, 12, 500, 58, 12);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('GAR', cx - 168, 34);
  ctx.fillStyle = '#7be0d3';
  ctx.fillText('KMD', cx + 168, 34);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText(match.score[0] + '  —  ' + match.score[1], cx, 34);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(clockText(match), cx, 58);
  ctx.fillStyle = 'rgba(10,14,24,0.8)';
  roundRect(ctx, cx - 215, 74, 430, 22, 8);
  ctx.fill();
  ctx.fillStyle = '#c8d2e0';
  ctx.font = '13px sans-serif';
  ctx.fillText('STADION GARUDA  ·  GARUDA FC vs KOMODO UNITED', cx, 85);
  // Stamina bar for the controlled player, bottom left.
  if (controlled) {
    ctx.fillStyle = 'rgba(10,14,24,0.8)';
    roundRect(ctx, 16, VIEW_H - 52, 220, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#c8d2e0';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('STAMINA  #' + (controlled.index + 1) + ' ' + controlled.role, 28, VIEW_H - 40);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(28, VIEW_H - 32, 196, 8);
    ctx.fillStyle = controlled.stamina > 35 ? '#7be36b' : controlled.stamina > 18 ? '#ffb02e' : '#ff5a4e';
    ctx.fillRect(28, VIEW_H - 32, 196 * (controlled.stamina / 100), 8);
    // Controls reminder, bottom right.
    ctx.fillStyle = 'rgba(10,14,24,0.8)';
    roundRect(ctx, VIEW_W - 420, VIEW_H - 52, 404, 38, 8);
    ctx.fill();
    ctx.fillStyle = '#c8d2e0';
    ctx.font = '12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WASD move  ·  SPACE pass  ·  X shoot  ·  SHIFT sprint  ·  P pause', VIEW_W - 218, VIEW_H - 33);
  }
}

function drawGoalBanner(ctx, match, time) {
  const pop = 1 + Math.sin(Math.min(time * 8, Math.PI)) * 0.06;
  ctx.save();
  ctx.translate(VIEW_W / 2, 300);
  ctx.scale(pop, pop);
  ctx.fillStyle = 'rgba(10,14,24,0.82)';
  roundRect(ctx, -260, -52, 520, 104, 18);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 3;
  roundRect(ctx, -260, -52, 520, 104, 18);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 56px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GOAL!', 0, -12);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(match.scorerName + '  ·  ' + TEAMS[match.lastScorer].name, 0, 30);
  ctx.restore();
  drawConfetti(ctx, time);
}

let confetti = [];
function drawConfetti(ctx, time) {
  if (confetti.length === 0) {
    let seed = 99;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    };
    const colors = ['#f2c14e', '#7b2fbe', '#0e7c7b', '#ff5a4e', '#7be36b', '#fff'];
    for (let i = 0; i < 160; i++) {
      confetti.push({ x: 240 + rnd() * 800, y: -20 - rnd() * 200, vy: 60 + rnd() * 120, vx: (rnd() - 0.5) * 40, c: colors[i % colors.length], s: 4 + rnd() * 5, r: rnd() * Math.PI });
    }
  }
  for (const p of confetti) {
    p.y += p.vy * 0.016;
    p.x += p.vx * 0.016 + Math.sin(time * 3 + p.r) * 0.6;
    if (p.y > VIEW_H + 10) p.y = -10;
    ctx.fillStyle = p.c;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.r + time);
    ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
    ctx.restore();
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(8,10,18,0.66)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 20);
  ctx.font = '18px sans-serif';
  ctx.fillStyle = '#c8d2e0';
  ctx.fillText('Press P to resume  ·  R to restart the match', VIEW_W / 2, VIEW_H / 2 + 24);
}

export function drawTitle(ctx, time) {
  // Night sky over the stadium, then the title card.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#101a33');
  g.addColorStop(0.55, '#1d2b45');
  g.addColorStop(1, '#0c1424');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Floodlit pitch silhouette.
  ctx.fillStyle = '#2f9e44';
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2, 560, 520, 130, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2, 560, 520, 130, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, 560, 46, 0, Math.PI * 2);
  ctx.stroke();
  // Ball bouncing on the title.
  const by = 520 - Math.abs(Math.sin(time * 2.2)) * 70;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(VIEW_W / 2 + 330, 556, 26, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fdfdfd';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2 + 330, by, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(VIEW_W / 2 + 330, by, 7, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 84px sans-serif';
  ctx.fillText('GARUDA STRIKERS', VIEW_W / 2, 170);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('Garuda FC  vs  Komodo United', VIEW_W / 2, 240);
  ctx.fillStyle = '#c8d2e0';
  ctx.font = '19px sans-serif';
  ctx.fillText('A 90-minute 5-a-side derby at Stadion Garuda — pass, press, sprint and shoot.', VIEW_W / 2, 286);
  ctx.fillText('First to the final whistle wins. Draws go to nobody.', VIEW_W / 2, 314);

  // Controls card.
  ctx.fillStyle = 'rgba(10,14,24,0.85)';
  roundRect(ctx, VIEW_W / 2 - 330, 350, 660, 110, 14);
  ctx.fill();
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 2;
  roundRect(ctx, VIEW_W / 2 - 330, 350, 660, 110, 14);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('WASD / ARROWS — move     SPACE — pass     X — shoot', VIEW_W / 2, 386);
  ctx.fillStyle = '#c8d2e0';
  ctx.font = '17px sans-serif';
  ctx.fillText('SHIFT — sprint (uses stamina)     CLICK — pass toward the mouse     P — pause', VIEW_W / 2, 420);
  const pulse = 0.65 + Math.sin(time * 4) * 0.35;
  ctx.fillStyle = `rgba(255,209,102,${pulse.toFixed(2)})`;
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('Press ENTER or CLICK to kick off', VIEW_W / 2, 500);
  ctx.fillStyle = '#8fa0b8';
  ctx.font = '14px sans-serif';
  ctx.fillText('An original game — no real clubs, no borrowed art, no network. Sound: M to mute.', VIEW_W / 2, 660);
}

export function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(8,10,18,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f2c14e';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, 190);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('GARUDA FC  ' + match.score[0] + ' — ' + match.score[1] + '  KOMODO UNITED', VIEW_W / 2, 280);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(fullTimeLine(match), VIEW_W / 2, 340);
  ctx.fillStyle = '#c8d2e0';
  ctx.font = '18px sans-serif';
  ctx.fillText('90 minutes at Stadion Garuda. The crowd is still singing.', VIEW_W / 2, 392);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Press R to play again', VIEW_W / 2, 470);
}

function fullTimeLine(match) {
  if (match.winner === -1) return 'DRAW — honours even at Stadion Garuda!';
  return TEAMS[match.winner].name + ' wins the derby!';
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
