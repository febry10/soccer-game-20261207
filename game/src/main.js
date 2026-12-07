// Garuda Strikers — game loop and glue.
// One job: own the frame loop, the screen state machine, and the human
// player's actions. Physics lives in physics.js, decisions in ai.js,
// the match in match.js, drawing in render.js, sound in audio.js.

import { BALL_R, GOAL_Y0, GOAL_Y1, MATCH_SECONDS, PITCH, PLAYER_R, SPRINT_SPEED, TEAMS, VIEW_H, VIEW_W, WALK_SPEED } from './config.js';
import { choosePassTarget, pickControlledPlayer, updateAiPlayer } from './ai.js';
import { createAudio } from './audio.js';
import { consumePresses, createInput, isSprinting, moveVector } from './input.js';
import { attackGoal, clampStamina, createMatch, placeForKickoff, registerGoal, tickClock } from './match.js';
import { clamp, dist, kickBall, playerBallContact, separatePlayers, stepBall, stepPlayerToward } from './physics.js';
import { drawFullTime, drawMatch, drawTitle } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const audio = createAudio();
const input = createInput(canvas);

const match = createMatch();
let controlled = pickControlledPlayer(match);
let lastTime = performance.now();
let elapsed = 0;
let demoMode = false; // attract mode: the AI plays both sides (screenshot helper)
let selfTestResult = null;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(VIEW_W * dpr);
  canvas.height = Math.round(VIEW_H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
resizeCanvas();
window.addEventListener('resize', resizeCanvas);

/** A shot from the controlled player toward the goal it attacks. */
function humanShoot() {
  if (!controlled.hasBall) return;
  const goal = attackGoal(0);
  const aimY = goal.y + (Math.random() < 0.5 ? -52 : 52);
  const dGoal = dist(controlled.x, controlled.y, goal.x, goal.y);
  const power = clamp(420 + dGoal * 0.9, 480, 780);
  kickBall(match.ball, controlled, goal.x, aimY, power, 150);
  controlled.hasBall = false;
  audio.kick(1);
}

/** A pass: toward the mouse click, else to the best teammate in space. */
function humanPass() {
  if (!controlled.hasBall) return;
  const ball = match.ball;
  if (input.mouse.clicked) {
    kickBall(ball, controlled, input.mouse.clickX, input.mouse.clickY, 430, 15);
  } else {
    const target = choosePassTarget(controlled, match.players);
    if (target) kickBall(ball, controlled, target.x, target.y, 430, 15);
    else kickBall(ball, controlled, controlled.x + 160, controlled.y, 430, 15);
  }
  controlled.hasBall = false;
  audio.pass();
}

function humanMove(dt) {
  const mv = moveVector(input);
  const sprinting = isSprinting(input) && controlled.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
  clampStamina(controlled, dt, sprinting);
  const speed = sprinting ? SPRINT_SPEED : WALK_SPEED;
  if (mv.x !== 0 || mv.y !== 0) {
    const target = { x: controlled.x + mv.x * 60, y: controlled.y + mv.y * 60 };
    stepPlayerToward(controlled, target.x, target.y, speed, dt);
  } else {
    controlled.vx *= 0.8;
    controlled.vy *= 0.8;
  }
  // The ball stays glued to its carrier in stealAndPossess.
}

function stealAndPossess(dt) {
  const ball = match.ball;
  for (const p of match.players) {
    if (p.hasBall) continue;
    const touch = playerBallContact(p, ball, dt);
    if (touch === 'loose') {
      for (const q of match.players) q.hasBall = false;
    } else if (touch === 'touch' && ball.z <= 26 && Math.hypot(ball.vx, ball.vy) < 320) {
      // A slow ball at a player's feet is theirs — unless a carrier has it.
      const carrier = match.players.find((q) => q.hasBall);
      if (!carrier) {
        p.hasBall = true;
        ball.vx = 0;
        ball.vy = 0;
      }
    }
  }
  // The carrier keeps the ball glued to their feet.
  const carrier = match.players.find((q) => q.hasBall);
  if (carrier) {
    ball.x = carrier.x + Math.sign(carrier.vx || 1) * 2;
    ball.y = carrier.y;
  }
}

function update(dt) {
  if (match.state === 'title') {
    if (input.startPressed || input.mouse.clicked) {
      match.state = 'playing';
      audio.unlock();
      audio.whistle('start');
      statusEl.textContent = 'Kick-off! Garuda FC against Komodo United.';
    }
    consumePresses(input);
    return;
  }
  if (match.state === 'fulltime') {
    if (input.restartPressed) restartMatch();
    consumePresses(input);
    return;
  }
  if (input.pausePressed) {
    if (match.state === 'playing') {
      match.prevState = 'playing';
      match.state = 'paused';
    } else if (match.state === 'paused') {
      match.state = 'playing';
    }
  }
  if (input.restartPressed) {
    restartMatch();
    consumePresses(input);
    return;
  }
  if (match.state === 'paused') {
    consumePresses(input);
    return;
  }
  if (match.state === 'playing' || match.state === 'goal') {
    const ended = tickClock(match, dt);
    if (ended === 'fulltime') {
      audio.whistle('fulltime');
      statusEl.textContent = 'Full time! Garuda FC ' + match.score[0] + ', Komodo United ' + match.score[1] + '.';
      consumePresses(input);
      return;
    }
  }
  // Human control (skipped in demo mode: the AI plays Garuda too).
  if (!demoMode) {
    controlled = pickControlledPlayer(match);
    humanMove(dt);
    if (input.passPressed) humanPass();
    if (input.shootPressed) humanShoot();
  }
  // Everyone else thinks.
  for (const p of match.players) {
    if (!demoMode && p === controlled) continue;
    updateAiPlayer(p, match, dt, demoMode ? null : controlled);
  }
  // Ball.
  const carrier = match.players.find((q) => q.hasBall);
  if (!carrier && match.state !== 'goal') {
    const goal = stepBall(match.ball, dt);
    if (goal) {
      const scorer = registerGoal(match, goal === 'goal-left' ? 'left' : 'right');
      audio.cheer();
      audio.whistle('goal');
      statusEl.textContent = 'GOAL! ' + TEAMS[scorer].name + ' score. ' + match.score[0] + ' - ' + match.score[1] + '.';
    }
  }
  if (match.state !== 'goal') stealAndPossess(dt);
  // Players cannot overlap.
  for (let i = 0; i < match.players.length; i++) {
    for (let j = i + 1; j < match.players.length; j++) {
      separatePlayers(match.players[i], match.players[j]);
    }
  }
  consumePresses(input);
}

function restartMatch() {
  const fresh = createMatch();
  match.score = fresh.score;
  match.clock = 0;
  match.state = 'playing';
  match.goalBanner = 0;
  match.lastScorer = -1;
  match.winner = -1;
  match.crowdExcite = 0;
  placeForKickoff(match, 0);
  controlled = pickControlledPlayer(match);
  audio.whistle('start');
}

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  elapsed += dt;
  update(dt);
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  if (match.state === 'title') {
    drawTitle(ctx, elapsed);
  } else if (match.state === 'fulltime') {
    drawMatch(ctx, match, controlled, elapsed);
    drawFullTime(ctx, match);
  } else {
    drawMatch(ctx, match, controlled, elapsed);
  }
  requestAnimationFrame(frame);
}

/** Deterministic scene presets for screenshots (?shot=start|play|goal|end). */
function applyShotPreset() {
  const shot = params.get('shot');
  if (!shot) return;
  demoMode = true;
  if (shot === 'start') {
    match.state = 'title';
  } else if (shot === 'play') {
    match.state = 'playing';
    match.score = [1, 0];
    match.clock = 34; // 34th minute
    // A Garuda attack: forward dribbling into the box, ball travelling.
    const fw = match.players.find((p) => p.team === 0 && p.role === 'FW');
    const mf = match.players.find((p) => p.team === 0 && p.role === 'MF');
    fw.x = PITCH.x + PITCH.w * 0.78;
    fw.y = PITCH.y + PITCH.h * 0.42;
    fw.hasBall = true;
    match.ball.x = fw.x + 18;
    match.ball.y = fw.y;
    match.ball.vx = 120;
    mf.x = PITCH.x + PITCH.w * 0.6;
    mf.y = PITCH.y + PITCH.h * 0.62;
    const opp = match.players.find((p) => p.team === 1 && p.role === 'DF');
    opp.x = PITCH.x + PITCH.w * 0.86;
    opp.y = PITCH.y + PITCH.h * 0.45;
    const gk = match.players.find((p) => p.team === 1 && p.role === 'GK');
    gk.x = PITCH.x + PITCH.w - 18;
    gk.y = PITCH.y + PITCH.h * 0.44;
    controlled = fw;
  } else if (shot === 'goal') {
    match.state = 'goal';
    match.score = [2, 1];
    match.clock = 67;
    match.lastScorer = 0;
    match.scorerName = 'Garuda 9';
    match.goalBanner = 99; // hold the banner for the screenshot
    match.crowdExcite = 1;
    match.ball.x = PITCH.x + PITCH.w - 8;
    match.ball.y = (GOAL_Y0 + GOAL_Y1) / 2;
    const fw = match.players.find((p) => p.team === 0 && p.role === 'FW');
    fw.x = PITCH.x + PITCH.w * 0.8;
    fw.y = PITCH.y + PITCH.h * 0.4;
    controlled = fw;
  } else if (shot === 'end') {
    match.state = 'fulltime';
    match.score = [2, 1];
    match.clock = MATCH_SECONDS;
    match.winner = 0;
    controlled = pickControlledPlayer(match);
  }
}

/** Headless self-test (?selftest=1): exercise the logic and report in title. */
function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push(name + ':' + (ok ? 'PASS' : 'FAIL'));
  // Clock runs to full time.
  const m = createMatch();
  m.state = 'playing';
  for (let i = 0; i < 200; i++) tickClock(m, 0.5);
  check('clock-ends', m.state === 'fulltime' && m.clock === MATCH_SECONDS);
  // A ball kicked into the right goal registers for Garuda.
  const m2 = createMatch();
  m2.state = 'playing';
  m2.ball.x = PITCH.x + PITCH.w - 5;
  m2.ball.y = (GOAL_Y0 + GOAL_Y1) / 2;
  m2.ball.vx = 400;
  let goal = null;
  for (let i = 0; i < 60 && !goal; i++) goal = stepBall(m2.ball, 1 / 60);
  check('goal-detects', goal === 'goal-right');
  if (goal) {
    const scorer = registerGoal(m2, 'right');
    check('goal-scores', scorer === 0 && m2.score[0] === 1 && m2.state === 'goal');
  } else {
    check('goal-scores', false);
  }
  // Passing finds a teammate and the ball travels.
  const carrier = m2.players.find((p) => p.team === 0 && p.role === 'FW');
  const target = choosePassTarget(carrier, m2.players);
  check('pass-target', !!target && target.team === 0 && target !== carrier);
  // AI picks a controller.
  check('pick-controller', !!pickControlledPlayer(m2));
  // Kick moves the ball.
  const b = { x: 100, y: 100, z: 0, vx: 0, vy: 0, vz: 0, lastTouch: 0 };
  kickBall(b, { x: 100, y: 100, team: 0 }, 300, 100, 500, 120);
  check('kick-moves', b.vx > 400 && b.vz === 120);
  check('kick-rises', (() => {
    stepBall(b, 0.2);
    return b.z > 0;
  })());
  const passed = results.every((r) => r.endsWith('PASS'));
  selfTestResult = (passed ? 'SELFTEST PASS ' : 'SELFTEST FAIL ') + results.join(' ');
  document.title = selfTestResult;
  const div = document.createElement('div');
  div.id = 'selftest';
  div.textContent = selfTestResult;
  document.body.appendChild(div);
}

applyShotPreset();
if (params.get('selftest') === '1') runSelfTest();
window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') audio.toggleMute();
  if ((e.key === 'Enter' || e.key === ' ') && match.state === 'title') audio.unlock();
});
canvas.addEventListener('pointerdown', () => audio.unlock());
requestAnimationFrame(frame);
