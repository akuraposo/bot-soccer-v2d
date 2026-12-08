// The career: one striker, one cup, three rounds. The career lives in memory
// for the session (localStorage only remembers the furthest round reached,
// and the game plays fully without it).

import { HERO, ROUNDS, SKILL_POINTS_PER_WIN, UPGRADES } from './config.js';

export function createCareer() {
  return {
    heroName: HERO.name,
    heroNumber: HERO.number,
    team: HERO.team,
    roundIndex: 0,
    skillPoints: 0,
    upgrades: { speed: 0, shot: 0, stamina: 0 },
    results: [],
    champion: false,
    eliminated: false,
  };
}

/** The round the hero is about to play (or null once the cup is over). */
export function currentRound(career) {
  return ROUNDS[career.roundIndex] ?? null;
}

/** Multipliers the hero's upgrades give to speed, shot power and stamina. */
export function heroBonuses(career) {
  return {
    speed: 1 + 0.08 * career.upgrades.speed,
    shot: 1 + 0.10 * career.upgrades.shot,
    staminaMax: 100 + 20 * career.upgrades.stamina,
  };
}

/** Record a finished match; a win banks skill points and moves the cup on. */
export function recordMatchResult(career, homeGoals, awayGoals) {
  const round = currentRound(career);
  const won = homeGoals > awayGoals;
  const drawn = homeGoals === awayGoals;
  career.results.push({
    round: round ? round.label : '—',
    opponent: round ? round.opponent : '—',
    home: homeGoals,
    away: awayGoals,
    won,
    drawn,
  });
  if (won) {
    career.skillPoints += SKILL_POINTS_PER_WIN;
    if (career.roundIndex >= ROUNDS.length - 1) {
      career.champion = true;
    } else {
      career.roundIndex += 1;
    }
  }
  return { won, drawn };
}

/** Spend one skill point on an upgrade; returns true when it was spent. */
export function spendSkillPoint(career, key) {
  if (career.skillPoints <= 0) return false;
  if (!UPGRADES.some((u) => u.key === key)) return false;
  career.upgrades[key] += 1;
  career.skillPoints -= 1;
  return true;
}

/** A short career headline for the screen after a match. */
export function careerHeadline(career) {
  if (career.champion) return 'JUARA PIALA CAKRAWALA!';
  const round = currentRound(career);
  if (!round) return 'KARIER SELESAI';
  return `LANJUT KE ${round.label}`;
}
