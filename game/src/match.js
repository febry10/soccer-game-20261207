// Match state for Garuda Strikers: clock, score, kick-offs, goals, full time.
// One job: own the match. It never draws and never decides how players move.

import { FORMATION, GOAL_Y0, GOAL_Y1, MATCH_MINUTES, MATCH_SECONDS, PITCH, TEAMS } from './config.js';
import { clamp } from './physics.js';

export function makePlayer(team, index) {
  const shape = FORMATION[index];
  return {
    team,
    index,
    role: shape.role,
    name: TEAMS[team].name.split(' ')[0] + ' ' + (index + 1),
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    speed: shape.speed,
    stamina: 100,
    hasBall: false,
    homeX: shape.x,
    homeY: shape.y,
  };
}

export function createMatch() {
  const players = [];
  for (let t = 0; t < 2; t++) {
    for (let i = 0; i < 5; i++) players.push(makePlayer(t, i));
  }
  const match = {
    state: 'title', // title | playing | goal | paused | fulltime
    prevState: 'playing',
    score: [0, 0],
    clock: 0, // real seconds played
    ball: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, lastTouch: 0 },
    players,
    goalBanner: 0, // seconds left showing GOAL!
    lastScorer: -1,
    scorerName: '',
    message: '',
    messageTimer: 0,
    crowdExcite: 0, // 0..1 crowd energy, spikes on goals
    winner: -1,
    kickoffTeam: 0,
  };
  placeForKickoff(match, 0);
  return match;
}

/** Put every player on their formation spot; the kick-off team takes the ball. */
export function placeForKickoff(match, teamWithBall) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;
  for (const p of match.players) {
    const dir = TEAMS[p.team].attacksRight ? 1 : -1;
    const fx = p.team === 0 ? p.homeX : 1 - p.homeX;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + p.homeY * PITCH.h;
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.stamina = Math.max(p.stamina, 60);
  }
  // Kick-off taker stands on the ball at the centre spot.
  const taker = match.players.find((p) => p.team === teamWithBall && p.role === 'FW');
  taker.x = cx - (TEAMS[teamWithBall].attacksRight ? 24 : -24);
  taker.y = cy;
  taker.hasBall = true;
  const ball = match.ball;
  ball.x = cx;
  ball.y = cy;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.lastTouch = teamWithBall;
  match.kickoffTeam = teamWithBall;
}

export function matchMinute(match) {
  return Math.min(MATCH_MINUTES, Math.floor((match.clock / MATCH_SECONDS) * MATCH_MINUTES));
}

export function clockText(match) {
  const m = matchMinute(match);
  return String(m).padStart(2, '0') + "'";
}

/** Advance the clock; returns 'fulltime' when the match ends. */
export function tickClock(match, dt) {
  if (match.state === 'goal') {
    // Celebration time: the clock waits while the crowd roars.
    if (match.crowdExcite > 0) match.crowdExcite = Math.max(0, match.crowdExcite - dt * 0.25);
    if (match.goalBanner > 0) {
      match.goalBanner -= dt;
      if (match.goalBanner <= 0) {
        match.state = 'playing';
        placeForKickoff(match, 1 - match.lastScorer);
      }
    }
    return null;
  }
  if (match.state !== 'playing') return null;
  match.clock += dt;
  if (match.crowdExcite > 0) match.crowdExcite = Math.max(0, match.crowdExcite - dt * 0.25);
  if (match.messageTimer > 0) match.messageTimer -= dt;
  if (match.clock >= MATCH_SECONDS) {
    match.clock = MATCH_SECONDS;
    match.state = 'fulltime';
    match.winner =
      match.score[0] === match.score[1] ? -1 : match.score[0] > match.score[1] ? 0 : 1;
    return 'fulltime';
  }
  return null;
}

/** A goal was scored in the goal at `side` ('left' | 'right'). */
export function registerGoal(match, side) {
  // Left goal belongs to team 0 (Garuda defend it), right goal to team 1.
  const scorer = side === 'left' ? 1 : 0;
  match.score[scorer] += 1;
  match.lastScorer = scorer;
  const carrier = match.players.find((p) => p.hasBall);
  match.scorerName = carrier ? carrier.name : TEAMS[scorer].name;
  match.goalBanner = 2.6;
  match.crowdExcite = 1;
  match.state = 'goal';
  match.message = 'GOAL! ' + TEAMS[scorer].name + ' scores!';
  match.messageTimer = 2.6;
  for (const p of match.players) p.hasBall = false;
  return scorer;
}

export function goalMouthCenter(side) {
  return {
    x: side === 'left' ? PITCH.x : PITCH.x + PITCH.w,
    y: (GOAL_Y0 + GOAL_Y1) / 2,
  };
}

/** Where a team shoots: the centre of the goal it attacks. */
export function attackGoal(team) {
  return goalMouthCenter(TEAMS[team].attacksRight ? 'right' : 'left');
}

/** Where a team defends: the centre of its own goal. */
export function defendGoal(team) {
  return goalMouthCenter(TEAMS[team].attacksRight ? 'left' : 'right');
}

export function resultText(match) {
  if (match.winner === -1) return 'DRAW — honours even at Stadion Garuda!';
  return TEAMS[match.winner].name + ' WINS THE MATCH!';
}

export function clampStamina(p, dt, sprinting) {
  if (sprinting) p.stamina = clamp(p.stamina - 34 * dt, 0, 100);
  else p.stamina = clamp(p.stamina + 16 * dt, 0, 100);
}
