// Ball and player physics for Garuda Strikers.
// One job: move things, collide them, and report what happened — no drawing,
// no decisions, no sound. Pure functions so the logic can be tested in Node.

import { BALL_R, GOAL_W, GOAL_Y0, GOAL_Y1, PITCH, PLAYER_R } from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Move the ball one tick: friction, walls, goal mouths, height arc. */
export function stepBall(ball, dt) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Rolling friction.
  const f = Math.pow(0.42, dt);
  ball.vx *= f;
  ball.vy *= f;
  if (Math.abs(ball.vx) < 2) ball.vx = 0;
  if (Math.abs(ball.vy) < 2) ball.vy = 0;
  // Height arc (shots rise, then fall back to the grass).
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 260 * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = 0;
    }
  }
  // Top / bottom touchlines.
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  // Goal lines: the mouth is open — a ball in the mouth travels into the net
  // and only counts once it crosses the back of the net. Anywhere else the
  // goal frame bounces the ball back like a wall.
  const inMouth = ball.y > GOAL_Y0 + 2 && ball.y < GOAL_Y1 - 2;
  if (ball.x < PITCH.x + BALL_R) {
    if (inMouth) {
      if (ball.x < PITCH.x - GOAL_W) return 'goal-left';
    } else {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.5;
    }
  }
  if (ball.x > PITCH.x + PITCH.w - BALL_R) {
    if (inMouth) {
      if (ball.x > PITCH.x + PITCH.w + GOAL_W) return 'goal-right';
    } else {
      ball.x = PITCH.x + PITCH.w - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.5;
    }
  }
  return null;
}

/** Push a player toward (tx, ty) at `speed`, with simple acceleration. */
export function stepPlayerToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) {
    p.vx *= 0.8;
    p.vy *= 0.8;
  } else {
    p.vx += (dx / d) * speed * 9 * dt;
    p.vy += (dy / d) * speed * 9 * dt;
  }
  const sp = Math.hypot(p.vx, p.vy);
  const max = speed * 60;
  if (sp > max) {
    p.vx = (p.vx / sp) * max;
    p.vy = (p.vy / sp) * max;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= Math.pow(0.12, dt);
  p.vy *= Math.pow(0.12, dt);
  keepPlayerOnPitch(p);
}

export function keepPlayerOnPitch(p) {
  p.x = clamp(p.x, PITCH.x - 6, PITCH.x + PITCH.w + 6);
  p.y = clamp(p.y, PITCH.y + PLAYER_R, PITCH.y + PITCH.h - PLAYER_R);
}

/** A player running into the ball nudges it; a fast run-in wins it. */
export function playerBallContact(p, ball, dt) {
  const d = dist(p.x, p.y, ball.x, ball.y);
  if (d > PLAYER_R + BALL_R + 2 || ball.z > 26) return false;
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > 90) {
    // A firm challenge knocks the ball loose ahead of the runner.
    const a = Math.atan2(ball.y - p.y, ball.x - p.x);
    ball.vx = Math.cos(a) * 260;
    ball.vy = Math.sin(a) * 260;
    ball.x = p.x + Math.cos(a) * (PLAYER_R + BALL_R + 1);
    ball.y = p.y + Math.sin(a) * (PLAYER_R + BALL_R + 1);
    return 'loose';
  }
  // Gentle touch: the ball sticks close, ready to be dribbled.
  ball.x = p.x + ((ball.x - p.x) / (d || 1)) * (PLAYER_R + BALL_R);
  ball.y = p.y + ((ball.y - p.y) / (d || 1)) * (PLAYER_R + BALL_R);
  return 'touch';
}

/** Kick the ball from `from` toward (tx, ty) with power and optional lift. */
export function kickBall(ball, from, tx, ty, power, lift = 0) {
  const a = Math.atan2(ty - from.y, tx - from.x);
  ball.vx = Math.cos(a) * power;
  ball.vy = Math.sin(a) * power;
  ball.vz = lift;
  ball.x = from.x + Math.cos(a) * (PLAYER_R + BALL_R + 2);
  ball.y = from.y + Math.sin(a) * (PLAYER_R + BALL_R + 2);
  ball.lastTouch = from.team;
}

/** Keep two players from standing inside each other. */
export function separatePlayers(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = PLAYER_R * 2 - 2;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const nx = dx / d;
  const ny = dy / d;
  a.x -= nx * push;
  a.y -= ny * push;
  b.x += nx * push;
  b.y += ny * push;
}
