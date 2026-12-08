// Road to Glory — every tuning number and colour in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 720 };

/** The fixed simulation step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** A match lasts two minutes of play, plus golden-goal overtime on a draw. */
export const MATCH_SECONDS = 120;
export const OVERTIME_SECONDS = 30;

export const PITCH = { x: 70, y: 110, width: 1140, height: 520 };
export const GOAL = { halfHeight: 78, depth: 26 };

export const BALL = { radius: 9, friction: 0.9, maxSpeed: 980 };

export const PLAYER = {
  radius: 14,
  baseSpeed: 205,
  sprintMultiplier: 1.45,
  accel: 1900,
  dribbleOffset: 20,
  tackleRange: 20,
  tackleCooldown: 1.4,
  passSpeed: 720,
  shotPower: 760,
};

export const STAMINA = { max: 100, sprintDrain: 30, regen: 13, lowAt: 25 };

/** The three cup rounds of the career, in order. */
export const ROUNDS = [
  {
    key: 'qf',
    label: 'PEREMPAT FINAL',
    story: 'Striker muda Raka Pratama baru dipanggil ke tim utama Nusantara Stars. Malam ini, di Stadion Cakrawala, perjalanan menuju trofi dimulai melawan Pelita Rovers.',
    opponent: 'Pelita Rovers',
    opponentShort: 'PEL',
    difficulty: 1.0,
  },
  {
    key: 'sf',
    label: 'SEMIFINAL',
    story: 'Satu kemenangan lagi menuju final. Harimau United datang dengan pertahanan paling rapat di liga — Raka harus lebih cepat, lebih tajam, lebih sabar.',
    opponent: 'Harimau United',
    opponentShort: 'HAR',
    difficulty: 1.08,
  },
  {
    key: 'final',
    label: 'FINAL PIALA CAKRAWALA',
    story: 'Ini dia. Sembilan puluh ribu penonton, satu trofi, satu malam. Rajawali FC juara bertahan berdiri di antara Raka dan sejarah. Menang, dan namanya abadi.',
    opponent: 'Rajawali FC',
    opponentShort: 'RAJ',
    difficulty: 1.16,
  },
];

export const HERO = { name: 'Raka Pratama', number: 9, team: 'Nusantara Stars', short: 'NUS' };

/** Skill points earned per match won, and what each upgrade does. */
export const SKILL_POINTS_PER_WIN = 3;
export const UPGRADES = [
  { key: 'speed', label: 'KECEPATAN', detail: '+8% lari & sprint', icon: '»' },
  { key: 'shot', label: 'TEMBAKAN', detail: '+10% kerasnya tembakan', icon: '◎' },
  { key: 'stamina', label: 'STAMINA', detail: '+20 stamina maks', icon: '♥' },
];

export const PALETTE = {
  grassA: '#2f9e4f',
  grassB: '#2a8f47',
  line: 'rgba(255,255,255,0.9)',
  stand: '#20242e',
  crowdA: '#f2c94c',
  crowdB: '#4fc3f7',
  crowdC: '#ef6c6c',
  crowdD: '#eef1f5',
  home: '#e63946',
  homeTrim: '#ffffff',
  away: '#2563eb',
  awayTrim: '#facc15',
  ball: '#ffffff',
  ballPanel: '#1d2733',
  hud: '#10141c',
  hudEdge: '#2c3442',
  text: '#f4f6f8',
  muted: '#aab3c0',
  gold: '#f2c94c',
  banner: '#10141c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the career best (furthest round reached) is kept between visits. */
export const BEST_KEY = 'road-to-glory.best-round';
