// The match itself: 5v5 on one pitch, a ball with real momentum, stamina
// that rewards shaping a move, and a clock that can end the game. One team
// (the hero's Nusantara Stars) attacks the right-hand goal.

import {
  BALL, GOAL, MATCH_SECONDS, OVERTIME_SECONDS, PITCH, PLAYER, STAMINA,
} from './config.js';
import { heroBonuses } from './career.js';
import { range } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_FULLTIME = 4;
export const EVENT_SHOT = 8;
export const EVENT_PASS = 16;
export const EVENT_KICK = 32;

const CENTRE_Y = PITCH.y + PITCH.height / 2;
const GOAL_CY = CENTRE_Y;

/** Formation spots (fractions of the pitch) for a team attacking right. */
const SPOTS = [
  { role: 'gk', x: 0.04, y: 0.5 },
  { role: 'df', x: 0.22, y: 0.25 },
  { role: 'df', x: 0.22, y: 0.75 },
  { role: 'mf', x: 0.48, y: 0.5 },
  { role: 'fw', x: 0.72, y: 0.5 },
];

function makePlayer(team, index, round, career, random) {
  const spot = SPOTS[index];
  const attackingRight = team === 0;
  const fx = attackingRight ? spot.x : 1 - spot.x;
  const x = PITCH.x + fx * PITCH.width;
  const y = PITCH.y + spot.y * PITCH.height + range(random, -8, 8);
  const isHero = team === 0 && index === 4;
  const bonuses = heroBonuses(career);
  const difficulty = team === 1 ? round.difficulty : 1;
  return {
    team,
    index,
    role: spot.role,
    number: team === 0 ? [1, 4, 5, 8, 9][index] : [1, 2, 3, 7, 10][index],
    isHero,
    x,
    y,
    vx: 0,
    vy: 0,
    homeX: x,
    homeY: y,
    stamina: 100,
    staminaMax: isHero ? bonuses.staminaMax : 100,
    speed: PLAYER.baseSpeed * (isHero ? bonuses.speed : 1) * (team === 1 ? difficulty : 1),
    shotPower: PLAYER.shotPower * (isHero ? bonuses.shot : 1) * (team === 1 ? difficulty : 1),
    faceX: attackingRight ? 1 : -1,
    faceY: 0,
    tackleCd: 0,
    shotCd: 0,
    moveTarget: null,
  };
}

export function createMatch(round, career, random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let index = 0; index < 5; index += 1) players.push(makePlayer(team, index, round, career, random));
  }
  return {
    round,
    career,
    players,
    ball: { x: PITCH.x + PITCH.width / 2, y: CENTRE_Y, vx: 0, vy: 0, owner: null, receiver: null, noPickup: 0 },
    homeGoals: 0,
    awayGoals: 0,
    shots: 0,
    shotsHome: 0,
    shotsAway: 0,
    saves: 0,
    savesHome: 0,
    savesAway: 0,
    clock: MATCH_SECONDS,
    overtime: false,
    phase: 'play',
    phaseTimer: 0,
    lastGoalTeam: -1,
    crowd: 0.35,
    excitement: 0,
    controlled: players[4],
    controlTimer: 0,
    kickoffTeam: 0,
    goldenGoal: false,
    finished: false,
  };
}

function ownGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The home outfielder nearest the ball is the one the human controls. */
function pickControlled(match) {
  let best = null;
  let bestDistance = Infinity;
  for (const player of match.players) {
    if (player.team !== 0 || player.role === 'gk') continue;
    const d = distance(player.x, player.y, match.ball.x, match.ball.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = player;
    }
  }
  if (best) match.controlled = best;
}

function resetKickoff(match, teamWithBall) {
  const { players, ball } = match;
  for (const player of players) {
    player.x = player.homeX;
    player.y = player.homeY;
    player.vx = 0;
    player.vy = 0;
    player.tackleCd = 0;
    player.shotCd = 0;
    player.moveTarget = null;
  }
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = CENTRE_Y;
  ball.vx = 0;
  ball.vy = 0;
  ball.noPickup = 0;
  ball.receiver = null;
  const striker = players.find((p) => p.team === teamWithBall && p.role === 'fw');
  ball.owner = striker ?? null;
  match.kickoffTeam = teamWithBall;
  pickControlled(match);
}

function shootBall(match, player, aimY) {
  if (player.shotCd > 0) return EVENT_NONE;
  const { ball } = match;
  const goalX = attackGoalX(player.team);
  const goalY = GOAL_CY + aimY * GOAL.halfHeight * 0.8;
  const dx = goalX - ball.x;
  const dy = goalY - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  const staminaFactor = 0.7 + 0.3 * (player.stamina / player.staminaMax);
  const power = player.shotPower * staminaFactor;
  ball.vx = (dx / length) * power;
  ball.vy = (dy / length) * power;
  ball.owner = null;
  ball.receiver = null;
  player.stamina = Math.max(0, player.stamina - 12);
  player.shotCd = 0.9;
  match.excitement = Math.min(1, match.excitement + 0.35);
  match.shots += 1;
  if (player.team === 0) match.shotsHome += 1;
  else match.shotsAway += 1;
  return EVENT_SHOT;
}

function passBall(match, player, target) {
  const { ball } = match;
  const length0 = Math.hypot(target.x - ball.x, target.y - ball.y) || 1;
  const speed = Math.min(560, 380 + length0 * 0.55);
  // Lead the receiver: aim where he will be when the ball gets there.
  const flightTime = length0 / speed;
  const aimX = target.x + target.vx * flightTime;
  const aimY = target.y + target.vy * flightTime;
  const dx = aimX - ball.x;
  const dy = aimY - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / length) * speed;
  ball.vy = (dy / length) * speed;
  ball.owner = null;
  ball.receiver = target;
  player.stamina = Math.max(0, player.stamina - 3);
  return EVENT_PASS;
}

/** Where to aim a shot: the far corner from the opposing goalkeeper. */
function farCornerAim(match, team) {
  const keeper = match.players.find((p) => p.team !== team && p.role === 'gk');
  if (!keeper) return 0;
  return keeper.y < GOAL_CY ? 0.85 : -0.85;
}
function bestPassTarget(match, player, dirX, dirY) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of match.players) {
    if (mate.team !== player.team || mate === player) continue;
    const dx = mate.x - player.x;
    const dy = mate.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 520) continue;
    const forward = player.team === 0 ? dx : -dx;
    const alignment = dist > 0 ? (dx * dirX + dy * dirY) / dist : 0;
    const score = forward * 0.9 + alignment * 120 - dist * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function movePlayer(player, dirX, dirY, dt, sprinting, speedScale = 1) {
  const wantSprint = sprinting && player.stamina > STAMINA.lowAt;
  const speed = player.speed * speedScale * (wantSprint ? PLAYER.sprintMultiplier : 1);
  const targetVx = dirX * speed;
  const targetVy = dirY * speed;
  player.vx += (targetVx - player.vx) * Math.min(1, PLAYER.accel * dt / speed);
  player.vy += (targetVy - player.vy) * Math.min(1, PLAYER.accel * dt / speed);
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (dirX !== 0 || dirY !== 0) {
    const length = Math.hypot(dirX, dirY);
    player.faceX = dirX / length;
    player.faceY = dirY / length;
  }
  if (wantSprint) player.stamina = Math.max(0, player.stamina - STAMINA.sprintDrain * dt);
  else player.stamina = Math.min(player.staminaMax, player.stamina + STAMINA.regen * dt);
  player.x = Math.max(PITCH.x - 30, Math.min(PITCH.x + PITCH.width + 30, player.x));
  player.y = Math.max(PITCH.y - 20, Math.min(PITCH.y + PITCH.height + 20, player.y));
}

/** One AI decision for a non-controlled player, run every step. */
function aiMove(match, player, dt, random) {
  const { ball } = match;
  const attackingRight = player.team === 0;
  const goalX = attackGoalX(player.team);
  const myGoalX = ownGoalX(player.team);

  if (player.role === 'gk') {
    const ballComing = (player.team === 0 ? ball.vx < -260 : ball.vx > 260)
      && Math.abs(ball.y - GOAL_CY) < 200;
    const targetX = myGoalX + (attackingRight ? 26 : -26);
    // Track where the ball will cross the goal line, not where it is now:
    // a diagonal shot's line-crossing point is what a keeper must cover.
    let targetY = GOAL_CY + (ball.y - GOAL_CY) * 0.25;
    if (ballComing && Math.abs(ball.vx) > 1) {
      // The keeper reads the shot late, so he covers only part of the
      // ball's diagonal drift: near-post shots still beat him sometimes.
      const timeToLine = Math.abs((myGoalX - ball.x) / ball.vx) * 0.7;
      const projectedY = ball.y + ball.vy * timeToLine;
      targetY = Math.max(GOAL_CY - 95, Math.min(GOAL_CY + 95, projectedY));
    }
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const length = Math.hypot(dx, dy) || 1;
    // A shot on target gets a reaction burst, so keepers actually save some.
    if (length > 6) movePlayer(player, dx / length, dy / length, dt, length > 120, ballComing ? 1.7 : 1);
    return;
  }

  if (ball.owner === player) {
    // Carry the ball at goal; shoot close in, pass when crowded.
    const distGoal = distance(ball.x, ball.y, goalX, GOAL_CY);
    const nearestFoe = nearestOpponent(match, player);
    if (distGoal < 260) {
      shootBall(match, player, farCornerAim(match, player.team));
      return;
    }
    if (nearestFoe < 46 && random() < 0.7) {
      const target = bestPassTarget(match, player, player.faceX, player.faceY);
      if (target) {
        passBall(match, player, target);
        return;
      }
    }
    const dx = goalX - player.x;
    const dy = (GOAL_CY + (player.y < GOAL_CY ? -30 : 30)) - player.y;
    const length = Math.hypot(dx, dy) || 1;
    movePlayer(player, dx / length, dy / length, dt, distGoal > 380);
    return;
  }

  if (ball.owner && ball.owner.team === player.team) {
    // Support the carrier: spread out toward open space upfield.
    const supportX = player.homeX + (attackingRight ? 90 : -90);
    const supportY = player.homeY;
    const dx = supportX - player.x;
    const dy = supportY - player.y;
    const length = Math.hypot(dx, dy) || 1;
    if (length > 24) movePlayer(player, dx / length, dy / length, dt, false);
    return;
  }

  // The ball is loose or with the other team: the nearest two press it.
  const myDist = distance(player.x, player.y, ball.x, ball.y);
  const isChaser = isAmongNearest(match, player, 2);
  if (isChaser || myDist < 130) {
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const length = Math.hypot(dx, dy) || 1;
    movePlayer(player, dx / length, dy / length, dt, myDist > 90);
  } else {
    const dx = player.homeX - player.x;
    const dy = player.homeY - player.y;
    const length = Math.hypot(dx, dy) || 1;
    if (length > 26) movePlayer(player, dx / length, dy / length, dt, false);
  }
}

function nearestOpponent(match, player) {
  let best = Infinity;
  for (const other of match.players) {
    if (other.team === player.team) continue;
    best = Math.min(best, distance(player.x, player.y, other.x, other.y));
  }
  return best;
}

function isAmongNearest(match, player, count) {
  const mates = match.players
    .filter((p) => p.team === player.team && p.role !== 'gk')
    .sort((a, b) => distance(a.x, a.y, match.ball.x, match.ball.y)
      - distance(b.x, b.y, match.ball.x, match.ball.y));
  return mates.slice(0, count).includes(player);
}

function tryPickupAndTackle(match, dt) {
  const { ball } = match;
  ball.noPickup = Math.max(0, ball.noPickup - dt);
  for (const player of match.players) {
    player.tackleCd = Math.max(0, player.tackleCd - dt);
    player.shotCd = Math.max(0, player.shotCd - dt);
  }
  if (ball.owner) {
    // A nearby opponent can win the ball back with a tackle.
    for (const foe of match.players) {
      if (foe.team === ball.owner.team || foe.tackleCd > 0) continue;
      if (distance(foe.x, foe.y, ball.x, ball.y) < PLAYER.tackleRange) {
        ball.owner = foe;
        foe.tackleCd = PLAYER.tackleCooldown;
        ball.receiver = null;
        return EVENT_KICK;
      }
    }
    return EVENT_NONE;
  }
  // Loose ball: the closest player inside the pickup ring takes it, once the
  // ball has slowed enough to control (a parried shot stays loose briefly).
  // The intended receiver traps a faster ball than anyone else.
  if (ball.noPickup > 0) return EVENT_NONE;
  let best = null;
  let bestDistance = Infinity;
  for (const player of match.players) {
    const pickup = player === ball.receiver ? 34 : 19;
    const speedLimit = player === ball.receiver ? 620 : 560;
    const d = distance(player.x, player.y, ball.x, ball.y);
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (d < pickup && ballSpeed < speedLimit && d < bestDistance) {
      best = player;
      bestDistance = d;
    }
  }
  if (best) {
    ball.owner = best;
    ball.vx = 0;
    ball.vy = 0;
    ball.receiver = null;
    return EVENT_KICK;
  }
  return EVENT_NONE;
}

function stepBall(match, dt) {
  const { ball } = match;
  if (ball.owner) {
    ball.x = ball.owner.x + ball.owner.faceX * PLAYER.dribbleOffset;
    ball.y = ball.owner.y + ball.owner.faceY * PLAYER.dribbleOffset;
    ball.vx = 0;
    ball.vy = 0;
    return EVENT_NONE;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  const drag = Math.max(0, 1 - BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;

  // A goalkeeper inside his six-yard box parries a fast shot at his goal.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  if (!ball.owner && ballSpeed > 300) {
    for (const keeper of match.players) {
      if (keeper.role !== 'gk') continue;
      const towardGoal = keeper.team === 0 ? ball.vx < 0 : ball.vx > 0;
      if (!towardGoal) continue;
      const nearGoal = keeper.team === 0
        ? ball.x < PITCH.x + 70
        : ball.x > PITCH.x + PITCH.width - 70;
      if (nearGoal && distance(keeper.x, keeper.y, ball.x, ball.y) < 28) {
        ball.vx = -ball.vx * 0.45;
        ball.vy = (ball.vy + (ball.y < GOAL_CY ? -260 : 260)) * 0.6;
        ball.noPickup = 0.5;
        ball.x += ball.vx * dt * 2;
        match.excitement = Math.min(1, match.excitement + 0.3);
        match.saves += 1;
        if (keeper.team === 0) match.savesHome += 1;
        else match.savesAway += 1;
        break;
      }
    }
  }

  // Goal mouths: the ball crosses the line between the posts.
  if (ball.x < PITCH.x && Math.abs(ball.y - GOAL_CY) < GOAL.halfHeight) {
    match.awayGoals += 1;
    match.lastGoalTeam = 1;
    return EVENT_GOAL_AWAY;
  }
  if (ball.x > PITCH.x + PITCH.width && Math.abs(ball.y - GOAL_CY) < GOAL.halfHeight) {
    match.homeGoals += 1;
    match.lastGoalTeam = 0;
    return EVENT_GOAL_HOME;
  }
  // Walls everywhere else, plus the goal frame's posts.
  if (ball.x < PITCH.x - 4) {
    ball.x = PITCH.x - 4;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x > PITCH.x + PITCH.width + 4) {
    ball.x = PITCH.x + PITCH.width + 4;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y < PITCH.y) {
    ball.y = PITCH.y;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.height) {
    ball.y = PITCH.y + PITCH.height;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  return EVENT_NONE;
}

function finishMatch(match) {
  match.phase = 'done';
  match.finished = true;
  return EVENT_FULLTIME;
}

/**
 * Advance the match one fixed step. `control` carries the human's input for
 * this step ({ dir, sprint, shoot, pass, click }); the return value is an
 * event bitmask for sounds and announcements.
 */
export function stepMatch(match, dt, control, random) {
  let events = EVENT_NONE;
  if (match.finished) return events;

  if (match.phase === 'goal') {
    match.phaseTimer -= dt;
    match.excitement = Math.max(0.5, match.excitement - dt * 0.2);
    if (match.phaseTimer <= 0) {
      resetKickoff(match, match.lastGoalTeam === 0 ? 1 : 0);
      match.phase = 'play';
      if (match.goldenGoal) {
        // Golden goal: the next goal wins at once.
        match.clock = Math.min(match.clock, 0.01);
      }
    }
    return events;
  }

  match.clock -= dt;
  if (match.clock <= 0) {
    if (match.homeGoals === match.awayGoals && !match.overtime) {
      match.overtime = true;
      match.goldenGoal = true;
      match.clock = OVERTIME_SECONDS;
    } else {
      return finishMatch(match);
    }
  }
  if (match.goldenGoal && match.phase === 'play' && match.homeGoals !== match.awayGoals) {
    return finishMatch(match);
  }

  match.controlTimer -= dt;
  if (match.controlTimer <= 0) {
    pickControlled(match);
    match.controlTimer = 0.5;
  }

  const controlled = match.controlled;
  const { ball } = match;

  // The human's player.
  if (controlled) {
    let dirX = control.dir[0];
    let dirY = control.dir[1];
    if (control.click && ball.owner !== controlled) {
      const dx = control.click.x - controlled.x;
      const dy = control.click.y - controlled.y;
      const length = Math.hypot(dx, dy);
      if (length > 12) {
        dirX = dx / length;
        dirY = dy / length;
      }
    }
    movePlayer(controlled, dirX, dirY, dt, control.sprint);
    if (ball.owner === controlled) {
      if (control.click && control.click.button === 0) {
        const target = bestPassTarget(match, controlled, controlled.faceX, controlled.faceY);
        if (target) events |= passBall(match, controlled, target);
      } else if (control.pass) {
        const target = bestPassTarget(match, controlled, controlled.faceX, controlled.faceY);
        if (target) events |= passBall(match, controlled, target);
      } else if (control.shoot) {
        events |= shootBall(match, controlled, control.dir[1]);
      }
    }
  }

  // Everyone else plays their own game.
  for (const player of match.players) {
    if (player === controlled) continue;
    aiMove(match, player, dt, random);
  }

  events |= tryPickupAndTackle(match, dt);
  const ballEvent = stepBall(match, dt);
  events |= ballEvent;
  if (ballEvent & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) {
    match.phase = 'goal';
    match.phaseTimer = 2.6;
    match.excitement = 1;
    if (match.goldenGoal) {
      match.clock = 0;
    }
  }

  match.crowd += (0.35 + match.excitement * 0.6 - match.crowd) * Math.min(1, dt * 2);
  match.excitement = Math.max(0, match.excitement - dt * 0.12);
  return events;
}

/** A simple autopilot for staged screenshots and headless playtests. */
export function autopilotControl(match, random) {
  const controlled = match.controlled;
  const { ball } = match;
  if (!controlled) return { dir: [0, 0], sprint: false, shoot: false, pass: false, click: null };
  if (ball.owner === controlled) {
    const goalX = attackGoalX(0);
    const distGoal = distance(ball.x, ball.y, goalX, GOAL_CY);
    if (distGoal < 260) {
      const keeper = match.players.find((p) => p.team === 1 && p.role === 'gk');
      const aimY = keeper && keeper.y < GOAL_CY ? 0.85 : -0.85;
      const len = Math.hypot(1, aimY);
      return { dir: [1 / len, aimY / len], sprint: false, shoot: true, pass: false, click: null };
    }
    const nearestFoe = nearestOpponent(match, controlled);
    const dx = goalX - controlled.x;
    const dy = GOAL_CY - controlled.y;
    const length = Math.hypot(dx, dy) || 1;
    if (nearestFoe < 50 && random() < 0.75) return { dir: [dx / length, dy / length], sprint: false, shoot: false, pass: true, click: null };
    return { dir: [dx / length, dy / length], sprint: distGoal > 420, shoot: false, pass: false, click: null };
  }
  const dx = ball.x - controlled.x;
  const dy = ball.y - controlled.y;
  const length = Math.hypot(dx, dy) || 1;
  return { dir: [dx / length, dy / length], sprint: length > 220, shoot: false, pass: false, click: null };
}

/** Clock text: 2:00 counts down to 0:00, overtime shows +GG. */
export function clockText(match) {
  const seconds = Math.max(0, Math.ceil(match.clock));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  const base = `${minutes}:${String(rest).padStart(2, '0')}`;
  return match.overtime ? `${base} GG` : base;
}
