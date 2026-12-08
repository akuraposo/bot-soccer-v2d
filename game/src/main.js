// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps, and the renderer paints what is there. The career moves
// between eight screens: title, story, play, paused, upgrade, full-time,
// champion and eliminated.
//
// ?seed=N fixes the match randomness. ?shot=start|play|goal|career|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createCareer, currentRound, recordMatchResult, spendSkillPoint,
} from './career.js';
import { autopilotControl, createMatch, EVENT_FULLTIME, EVENT_GOAL_AWAY, EVENT_GOAL_HOME, EVENT_KICK, EVENT_PASS, EVENT_SHOT, stepMatch } from './match.js';
import {
  ACTION_CONFIRM, ACTION_PAUSE,
  ACTION_UPGRADE_SHOT, ACTION_UPGRADE_SPEED, ACTION_UPGRADE_STAMINA,
  createInput,
} from './input.js';
import { sound } from './sound.js';
import {
  createRenderer,
  eliminatedRestartRect, eliminatedRetryRect, fulltimeContinueRect,
  SCREEN_CHAMPION, SCREEN_ELIMINATED, SCREEN_FULLTIME, SCREEN_PAUSED,
  SCREEN_PLAY, SCREEN_STORY, SCREEN_TITLE, SCREEN_UPGRADE,
  storyContinueRect, titleStartRect, upgradeContinueRect, upgradeRects,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const autoplay = params.get('autoplay') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const random = createRandom(seed);

function readBestRound() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBestRound(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best round then lasts this visit only.
  }
}

function inside(point, rect) {
  return point && point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function runShot(name) {
  const staged = stageShot(name, random);
  let painted = 0;
  function paint() {
    renderer.draw(staged, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let career = createCareer();
  let match = createMatch(currentRound(career), career, random);
  let screen = SCREEN_TITLE;
  let bestRound = readBestRound();
  let accumulator = 0;
  let last = performance.now();
  let chargeTime = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startRound() {
    match = createMatch(currentRound(career), career, random);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(`${currentRound(career).label}: ${career.team} lawan ${currentRound(career).opponent}.`);
  }

  function showStory() {
    screen = SCREEN_STORY;
    announce(`${currentRound(career).label}. ${currentRound(career).opponent}.`);
  }

  function endMatch() {
    const { won, drawn } = recordMatchResult(career, match.homeGoals, match.awayGoals);
    bestRound = Math.max(bestRound, career.roundIndex + (won ? 1 : 0));
    saveBestRound(bestRound);
    sound.whistle(true);
    if (career.champion) {
      screen = SCREEN_CHAMPION;
      sound.goalCheer();
      announce('Juara! Nusantara Stars memenangkan Piala Cakrawala.');
    } else if (won) {
      screen = SCREEN_FULLTIME;
      announce(`Menang ${match.homeGoals}-${match.awayGoals}. Lanjut ke babak berikutnya.`);
    } else if (drawn) {
      screen = SCREEN_FULLTIME;
      announce(`Seri ${match.homeGoals}-${match.awayGoals}. Main ulang pertandingan ini.`);
    } else {
      career.eliminated = true;
      screen = SCREEN_ELIMINATED;
      announce(`Kalah ${match.homeGoals}-${match.awayGoals}. Turnamen berakhir.`);
    }
  }

  function handleMatchEvents(events) {
    if (events & EVENT_GOAL_HOME) {
      sound.goalCheer();
      announce(`GOOOL! ${career.team} ${match.homeGoals}-${match.awayGoals}.`);
    } else if (events & EVENT_GOAL_AWAY) {
      sound.whistle();
      announce(`Gol ${currentRound(career).opponent}. ${match.homeGoals}-${match.awayGoals}.`);
    }
    if (events & EVENT_SHOT) sound.kick();
    else if (events & EVENT_PASS) sound.pass();
    else if (events & EVENT_KICK) sound.kick();
    if (events & EVENT_FULLTIME) endMatch();
  }

  function step() {
    const dir = input.direction();
    const click = input.takeClick();
    const control = {
      dir,
      sprint: input.sprinting(),
      shoot: false,
      pass: false,
      click,
    };
    if (input.shootHeld() && match.ball.owner === match.controlled) {
      chargeTime += STEP;
    } else if (chargeTime > 0) {
      control.shoot = true;
      chargeTime = 0;
    }
    if (click && click.button === 2) control.shoot = true;
    const events = stepMatch(match, STEP, control, random);
    handleMatchEvents(events);
  }

  function handleActions() {
    const actions = input.takeActions();
    // During play the click belongs to the match (pass toward the click point),
    // so only menu screens consume it here.
    const click = screen === SCREEN_PLAY ? null : input.takeClick();
    if (actions & ACTION_CONFIRM) sound.unlock();
    if (screen === SCREEN_TITLE) {
      if ((actions & ACTION_CONFIRM) || inside(click, titleStartRect())) {
        sound.click();
        showStory();
      }
      return;
    }
    if (screen === SCREEN_STORY) {
      if ((actions & ACTION_CONFIRM) || inside(click, storyContinueRect())) {
        sound.click();
        startRound();
      }
      return;
    }
    if (screen === SCREEN_PLAY) {
      if (actions & ACTION_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Jeda.');
      }
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if ((actions & (ACTION_PAUSE | ACTION_CONFIRM)) || click) {
        screen = SCREEN_PLAY;
        announce('Lanjut main.');
      }
      return;
    }
    if (screen === SCREEN_UPGRADE) {
      let spent = false;
      if (actions & ACTION_UPGRADE_SPEED) spent = spendSkillPoint(career, 'speed');
      if (actions & ACTION_UPGRADE_SHOT) spent = spendSkillPoint(career, 'shot');
      if (actions & ACTION_UPGRADE_STAMINA) spent = spendSkillPoint(career, 'stamina');
      if (click) {
        for (const { key, rect } of upgradeRects()) {
          if (inside(click, rect)) spent = spendSkillPoint(career, key);
        }
      }
      if (spent) sound.click();
      if ((actions & ACTION_CONFIRM) || inside(click, upgradeContinueRect())) {
        sound.click();
        if (career.champion) screen = SCREEN_CHAMPION;
        else showStory();
      }
      return;
    }
    if (screen === SCREEN_FULLTIME) {
      if ((actions & ACTION_CONFIRM) || inside(click, fulltimeContinueRect())) {
        sound.click();
        const last = career.results[career.results.length - 1];
        if (!last) return;
        if (last.won && career.champion) screen = SCREEN_CHAMPION;
        else if (last.won) screen = SCREEN_UPGRADE;
        else if (last.drawn) startRound();
        else screen = SCREEN_ELIMINATED;
      }
      return;
    }
    if (screen === SCREEN_CHAMPION) {
      if ((actions & ACTION_CONFIRM) || inside(click, fulltimeContinueRect())) {
        sound.click();
        career = createCareer();
        showStory();
      }
      return;
    }
    if (screen === SCREEN_ELIMINATED) {
      if (inside(click, eliminatedRetryRect()) || (actions & ACTION_CONFIRM)) {
        sound.click();
        career.results.pop();
        career.eliminated = false;
        startRound();
      } else if (inside(click, eliminatedRestartRect())) {
        sound.click();
        career = createCareer();
        showStory();
      }
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      if (autoplay) {
        while (accumulator >= STEP && screen === SCREEN_PLAY) {
          const events = stepMatch(match, STEP, autopilotControl(match, random), random);
          handleMatchEvents(events);
          accumulator -= STEP;
        }
      } else {
        while (accumulator >= STEP && screen === SCREEN_PLAY) {
          step();
          accumulator -= STEP;
        }
      }
    } else {
      accumulator = 0;
    }
    renderer.draw({ screen, match, career, bestRound }, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });
  document.addEventListener('contextmenu', (event) => {
    if (screen === SCREEN_PLAY) event.preventDefault();
  });

  announce('Road to Glory. Tekan Space atau klik untuk mulai karier.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
