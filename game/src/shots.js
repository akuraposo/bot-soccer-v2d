// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh career for a fixed number of steps, steered
// by the same autopilot a headless playtest uses, so the frame is what a real
// game looks like and the same seed always gives the same frame.

import { STEP } from './config.js';
import { createCareer, currentRound, recordMatchResult, spendSkillPoint } from './career.js';
import { autopilotControl, createMatch, stepMatch } from './match.js';
import { createRandom } from './random.js';
import {
  SCREEN_CHAMPION, SCREEN_FULLTIME, SCREEN_PLAY, SCREEN_TITLE, SCREEN_UPGRADE,
} from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 38;
const GOAL_SECONDS = 55;

/** Run `seconds` of autopilot football and return the match. */
function playForward(match, seconds, random) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepMatch(match, STEP, autopilotControl(match, random), random);
    if (match.finished) break;
  }
  return match;
}

function freshMatch(roundIndex, random) {
  const career = createCareer();
  career.roundIndex = roundIndex;
  return { career, match: createMatch(currentRound(career), career, random) };
}

/**
 * Build the staged state for a shot name: start (title), play (live match),
 * goal (a goal celebration) or end (champion screen). Any other name is start.
 */
export function stageShot(name, random) {
  if (name === 'play') {
    const { career, match } = freshMatch(0, random);
    playForward(match, PLAY_SECONDS, random);
    // A live-play frame, not a goal celebration: let any banner finish first.
    let guard = 0;
    while (match.phase === 'goal' && guard < 600) {
      stepMatch(match, STEP, autopilotControl(match, random), random);
      guard += 1;
    }
    return { screen: SCREEN_PLAY, career, match, bestRound: 0 };
  }
  if (name === 'goal') {
    const { career, match } = freshMatch(0, random);
    playForward(match, GOAL_SECONDS, random);
    if (match.phase !== 'goal') {
      // Force a home goal right in front of the camera for the celebration shot.
      match.homeGoals += 1;
      match.lastGoalTeam = 0;
      match.phase = 'goal';
      match.phaseTimer = 2.2;
      match.excitement = 1;
      match.ball.x = 70 + 1140 - 30;
      match.ball.y = 360;
    }
    return { screen: SCREEN_PLAY, career, match, bestRound: 0 };
  }
  if (name === 'end') {
    const career = createCareer();
    const match = createMatch(currentRound(career), career, random);
    // A cup already won: three wins on the board, trophy screen up.
    recordMatchResult(career, 2, 1);
    spendSkillPoint(career, 'speed');
    recordMatchResult(career, 3, 1);
    recordMatchResult(career, 2, 0);
    match.homeGoals = 2;
    match.awayGoals = 0;
    match.clock = 0;
    match.finished = true;
    return { screen: SCREEN_CHAMPION, career, match, bestRound: 3 };
  }
  if (name === 'career') {
    // The upgrade screen between rounds: a quarter-final won, points to spend.
    const career = createCareer();
    const match = createMatch(currentRound(career), career, random);
    recordMatchResult(career, 2, 1);
    return { screen: SCREEN_UPGRADE, career, match, bestRound: 1 };
  }
  const { career, match } = freshMatch(0, random);
  playForward(match, START_SECONDS, random);
  return { screen: SCREEN_TITLE, career, match, bestRound: 0 };
}

/** The screens a shot scene may paint, for the playtest harness. */
export const SHOT_SCREENS = {
  start: SCREEN_TITLE, play: SCREEN_PLAY, goal: SCREEN_PLAY, end: SCREEN_CHAMPION, career: SCREEN_UPGRADE,
};
