// Team AI for Garuda Strikers: pressing, marking, runs, shooting, goalkeeping.
// One job: given the match, decide where each non-human player runs and when
// it passes or shoots. It never draws and never touches the clock.

import { FORMATION, PITCH, SPRINT_SPEED, TEAMS, WALK_SPEED } from './config.js';
import { attackGoal, defendGoal } from './match.js';
import { clamp, dist, kickBall, stepPlayerToward } from './physics.js';

function nearestToBall(players, team, ball) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

function nearestTeammate(p, players) {
  let best = null;
  let bestD = Infinity;
  for (const q of players) {
    if (q.team !== p.team || q === p) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bestD) {
      bestD = d;
      best = q;
    }
  }
  return best;
}

/** Home spot for a player, shifted toward the ball so the shape stays alive. */
function anchorSpot(p, ball) {
  const dir = TEAMS[p.team].attacksRight ? 1 : -1;
  const fx = p.team === 0 ? p.homeX : 1 - p.homeX;
  const shift = ((ball.x - (PITCH.x + PITCH.w / 2)) / PITCH.w) * 0.28 * dir;
  const x = PITCH.x + clamp(fx + shift, 0.03, 0.97) * PITCH.w;
  const y = PITCH.y + clamp(p.homeY + ((ball.y - (PITCH.y + PITCH.h / 2)) / PITCH.h) * 0.16, 0.06, 0.94) * PITCH.h;
  return { x, y };
}

/** The goalkeeper shadows the ball and rushes out on close shots. */
export function updateGoalkeeper(gk, ball, dt, players = []) {
  const own = defendGoal(gk.team);
  const danger = dist(ball.x, ball.y, own.x, own.y);
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (danger < 260 && ballSpeed > 200) {
    // A shot is coming in: charge it down.
    stepPlayerToward(gk, ball.x, ball.y, SPRINT_SPEED, dt);
  } else {
    const gx = own.x + (TEAMS[gk.team].attacksRight ? 14 : -14);
    const gy = clamp(ball.y, own.y - 55, own.y + 55);
    stepPlayerToward(gk, gx, gy, WALK_SPEED + 0.6, dt);
  }
  if (gk.hasBall) {
    // A keeper with the ball clears it upfield after a beat.
    const mate = nearestTeammate(gk, players);
    const target = mate || { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
    kickBall(ball, gk, target.x, target.y, 420, 60);
    gk.hasBall = false;
  }
}

/** Decide one AI player's movement and ball actions for this tick. */
export function updateAiPlayer(p, match, dt, humanControlled) {
  if (humanControlled === p) return;
  const ball = match.ball;
  const players = match.players;
  const myTeamHasBall = players.some((q) => q.team === p.team && q.hasBall);
  const oppHasBall = players.some((q) => q.team !== p.team && q.hasBall);
  const carrier = players.find((q) => q.hasBall);

  if (p.role === 'GK') {
    updateGoalkeeper(p, ball, dt, players);
    return;
  }

  if (p.hasBall) {
    // Dribble at the goal; shoot in range, pass when pressed.
    const goal = attackGoal(p.team);
    const dGoal = dist(p.x, p.y, goal.x, goal.y);
    const presser = nearestToBall(players, 1 - p.team, ball);
    const pressed = presser && dist(presser.x, presser.y, p.x, p.y) < 70;
    if (dGoal < 380) {
      const aimY = goal.y + (Math.random() < 0.5 ? -46 : 46);
      kickBall(ball, p, goal.x, aimY, 640, 130);
      p.hasBall = false;
      return;
    }
    if (pressed && Math.random() < 0.03) {
      const mate = nearestTeammate(p, players);
      if (mate) {
        kickBall(ball, p, mate.x, mate.y, 430, 20);
        p.hasBall = false;
        return;
      }
    }
    stepPlayerToward(p, goal.x, goal.y, p.speed, dt);
    // Dribble the ball along: it stays glued to the carrier's feet.
    ball.x += p.vx * dt * 0.9;
    ball.y += p.vy * dt * 0.9;
    return;
  }

  if (myTeamHasBall) {
    // Make a run: push upfield into space, away from the carrier.
    const goal = attackGoal(p.team);
    const spot = anchorSpot(p, ball);
    const ahead = { x: clamp(spot.x + (TEAMS[p.team].attacksRight ? 90 : -90), PITCH.x + 30, PITCH.x + PITCH.w - 30), y: spot.y };
    if (carrier && dist(p.x, p.y, carrier.x, carrier.y) < 90) {
      stepPlayerToward(p, ahead.x, ahead.y, p.speed, dt);
    } else {
      stepPlayerToward(p, spot.x, spot.y, p.speed * 0.8, dt);
    }
    return;
  }

  if (oppHasBall || ball.vx !== 0 || ball.vy !== 0) {
    // Press: the nearest outfielder hunts the ball, the rest hold shape.
    const hunter = nearestToBall(players, p.team, ball);
    if (hunter === p) {
      stepPlayerToward(p, ball.x, ball.y, SPRINT_SPEED, dt);
    } else {
      const spot = anchorSpot(p, ball);
      stepPlayerToward(p, spot.x, spot.y, p.speed * 0.85, dt);
    }
    return;
  }

  // Loose ball: everyone drifts to their anchor.
  const spot = anchorSpot(p, ball);
  stepPlayerToward(p, spot.x, spot.y, p.speed * 0.8, dt);
}

/** Pick which outfielder the human controls: nearest to the ball on team 0. */
export function pickControlledPlayer(match) {
  const ball = match.ball;
  let best = null;
  let bestD = Infinity;
  for (const p of match.players) {
    if (p.team !== 0 || p.role === 'GK') continue;
    const d = dist(p.x, p.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  // Keep the current controller while they still have the ball.
  const carrier = match.players.find((p) => p.team === 0 && p.hasBall);
  return carrier || best;
}

/** Choose the best pass target: a teammate ahead of the carrier, in space. */
export function choosePassTarget(carrier, players) {
  const goal = attackGoal(carrier.team);
  let best = null;
  let bestScore = -Infinity;
  for (const q of players) {
    if (q.team !== carrier.team || q === carrier) continue;
    const ahead = (goal.x - carrier.x) * (q.x - carrier.x) > 0 ? 1 : 0;
    const space = Math.min(...players.filter((o) => o.team !== carrier.team).map((o) => dist(q.x, q.y, o.x, o.y)));
    const d = dist(carrier.x, carrier.y, q.x, q.y);
    const score = ahead * 120 + space - d * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}

export { FORMATION };
