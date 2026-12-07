// Garuda Strikers — pitch, teams and tuning constants.
// One job: every number the rest of the game agrees on lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// The playing field, inside the stands.
export const PITCH = { x: 96, y: 118, w: 1088, h: 484 };
export const GOAL_W = 26; // goal depth drawn outside the pitch line
export const GOAL_MOUTH = 150; // goal mouth height
export const GOAL_Y0 = PITCH.y + (PITCH.h - GOAL_MOUTH) / 2;
export const GOAL_Y1 = GOAL_Y0 + GOAL_MOUTH;

// Match length: 90 real seconds, shown as a 90-minute match clock.
export const MATCH_SECONDS = 90;
export const MATCH_MINUTES = 90;

export const BALL_R = 9;
export const PLAYER_R = 15;

export const TEAMS = [
  {
    id: 0,
    name: 'Garuda FC',
    short: 'GAR',
    shirt: '#7b2fbe', // purple
    shirt2: '#f2c14e', // gold trim
    shorts: '#ffffff',
    skin: ['#f2c89b', '#e8b07d', '#c98d5f', '#8d5a3b', '#f6d7b0'],
    attacksRight: true,
    home: true,
  },
  {
    id: 1,
    name: 'Komodo United',
    short: 'KMD',
    shirt: '#0e7c7b', // teal
    shirt2: '#e8f3f2',
    shorts: '#12343a',
    skin: ['#f2c89b', '#e8b07d', '#c98d5f', '#8d5a3b', '#f6d7b0'],
    attacksRight: false,
    home: false,
  },
];

// 5-a-side shapes: [goalkeeper, defender, defender, midfielder, forward]
// Each entry is a home position as a fraction of the pitch (0..1), measured
// from the team's own goal, so the same shape works for both teams.
export const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5, speed: 3.4 },
  { role: 'DF', x: 0.24, y: 0.28, speed: 3.1 },
  { role: 'DF', x: 0.24, y: 0.72, speed: 3.1 },
  { role: 'MF', x: 0.5, y: 0.5, speed: 3.5 },
  { role: 'FW', x: 0.72, y: 0.5, speed: 3.8 },
];

export const PLAYER_NAMES = [
  ['Bima', 'Raka', 'Dimas', 'Agus', 'Fajar'],
  ['Komang', 'Made', 'Putu', 'Gede', 'Nyoman'],
];

export const SPRINT_DRAIN = 34; // stamina per second while sprinting
export const SPRINT_REGEN = 16; // stamina per second while resting
export const WALK_SPEED = 3.2;
export const SPRINT_SPEED = 5.1;
