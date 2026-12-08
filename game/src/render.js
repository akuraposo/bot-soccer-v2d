// Everything the eye sees: the pitch, the crowd, the players, the ball, the
// scoreboard and every career screen. All drawing is plain canvas 2D, in the
// fixed 1280x720 logical space from config.js.

import { FONT, GOAL, HERO, PALETTE, PITCH, ROUNDS, UPGRADES, VIEW } from './config.js';
import { createRandom } from './random.js';
import { clockText } from './match.js';
import { careerHeadline, currentRound } from './career.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_STORY = 'story';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_UPGRADE = 'upgrade';
export const SCREEN_FULLTIME = 'fulltime';
export const SCREEN_CHAMPION = 'champion';
export const SCREEN_ELIMINATED = 'eliminated';

const CENTRE_X = PITCH.x + PITCH.width / 2;
const CENTRE_Y = PITCH.y + PITCH.height / 2;

/** The crowd: fixed dots in the stands, bouncing harder when the game excites them. */
const crowdRandom = createRandom(20261207);
const CROWD = [];
for (let i = 0; i < 620; i += 1) {
  const top = crowdRandom() < 0.5;
  CROWD.push({
    x: 40 + crowdRandom() * 1200,
    y: top ? 8 + crowdRandom() * 78 : 668 + crowdRandom() * 40,
    color: [PALETTE.crowdA, PALETTE.crowdB, PALETTE.crowdC, PALETTE.crowdD][Math.floor(crowdRandom() * 4)],
    phase: crowdRandom() * Math.PI * 2,
    speed: 2 + crowdRandom() * 4,
  });
}

const CONFETTI = [];
{
  const confettiRandom = createRandom(777);
  for (let i = 0; i < 160; i += 1) {
    CONFETTI.push({
      x: confettiRandom() * VIEW.width,
      y: confettiRandom() * VIEW.height,
      color: [PALETTE.gold, PALETTE.home, PALETTE.crowdB, PALETTE.text][Math.floor(confettiRandom() * 4)],
      size: 4 + confettiRandom() * 6,
      fall: 30 + confettiRandom() * 60,
      sway: confettiRandom() * Math.PI * 2,
    });
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, value, x, y, size, color, align = 'center', weight = '700') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
}

function drawCrowd(ctx, time, excitement) {
  ctx.fillStyle = PALETTE.stand;
  ctx.fillRect(0, 0, VIEW.width, PITCH.y - 14);
  ctx.fillRect(0, PITCH.y + PITCH.height + 14, VIEW.width, VIEW.height - PITCH.y - PITCH.height - 14);
  for (const dot of CROWD) {
    const bounce = excitement * Math.abs(Math.sin(time * dot.speed + dot.phase)) * 7;
    ctx.fillStyle = dot.color;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - bounce, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  for (let stripe = 0; stripe < 10; stripe += 1) {
    ctx.fillStyle = stripe % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
    ctx.fillRect(PITCH.x + (stripe * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
  }
  ctx.strokeStyle = PALETTE.line;
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(CENTRE_X, PITCH.y);
  ctx.lineTo(CENTRE_X, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE_X, CENTRE_Y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath();
  ctx.arc(CENTRE_X, CENTRE_Y, 5, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(x0, x0 + dir * 150), CENTRE_Y - 150, 150, 300);
    ctx.strokeRect(Math.min(x0, x0 + dir * 62), CENTRE_Y - 92, 62, 184);
    ctx.beginPath();
    ctx.arc(x0 + dir * 108, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Goals: white frames jutting out past each end line.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? -1 : 1;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(Math.min(x0, x0 + dir * GOAL.depth), CENTRE_Y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.strokeRect(Math.min(x0, x0 + dir * GOAL.depth), CENTRE_Y - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      const gx = x0 + dir * (GOAL.depth * i) / 5;
      ctx.beginPath();
      ctx.moveTo(gx, CENTRE_Y - GOAL.halfHeight);
      ctx.lineTo(gx, CENTRE_Y + GOAL.halfHeight);
      ctx.stroke();
    }
  }
}

function drawPlayers(ctx, match) {
  for (const player of match.players) {
    const isControlled = match.controlled === player;
    const isBallOwner = match.ball.owner === player;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(player.x + 3, player.y + 12, 13, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Controlled-player ring.
    if (isControlled) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y - 30);
      ctx.lineTo(player.x - 7, player.y - 40);
      ctx.lineTo(player.x + 7, player.y - 40);
      ctx.closePath();
      ctx.fill();
    }
    // Body: a kit-coloured disc with a number.
    ctx.fillStyle = player.team === 0 ? PALETTE.home : PALETTE.away;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = player.team === 0 ? PALETTE.homeTrim : PALETTE.awayTrim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    text(ctx, String(player.number), player.x, player.y + 1, 13, '#ffffff');
    if (player.isHero) {
      text(ctx, '★', player.x, player.y - 26, 13, PALETTE.gold);
    }
    if (isBallOwner) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 24, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Stamina ring for the controlled player, fading as it drains.
    if (isControlled) {
      ctx.strokeStyle = player.stamina < 25 ? '#ff5a5a' : 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, 18, -Math.PI / 2, -Math.PI / 2 + (player.stamina / player.staminaMax) * Math.PI * 2);
      ctx.stroke();
    }
  }
}

function drawBall(ctx, match, time) {
  const { ball } = match;
  const speed = Math.hypot(ball.vx, ball.vy);
  const lift = Math.min(10, speed / 90);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 8, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.ball;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ballPanel;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ballPanel;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y - lift, 3, 0, Math.PI * 2);
  ctx.fill();
  if (speed > 500) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ball.x - (ball.vx / speed) * 26, ball.y - lift - (ball.vy / speed) * 26);
    ctx.lineTo(ball.x - (ball.vx / speed) * 8, ball.y - lift - (ball.vy / speed) * 8);
    ctx.stroke();
  }
}

function drawScoreboard(ctx, match, career) {
  const round = match.round;
  const boardW = 520;
  const boardX = (VIEW.width - boardW) / 2;
  ctx.fillStyle = PALETTE.hud;
  roundRect(ctx, boardX, 14, boardW, 62, 12);
  ctx.fill();
  ctx.strokeStyle = PALETTE.hudEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'NUS', boardX + 62, 36, 22, '#ffffff', 'center', '800');
  text(ctx, `${match.homeGoals}`, boardX + 150, 36, 30, '#ffffff', 'center', '800');
  text(ctx, '-', boardX + boardW / 2, 36, 26, PALETTE.muted);
  text(ctx, `${match.awayGoals}`, boardX + boardW - 150, 36, 30, '#ffffff', 'center', '800');
  text(ctx, round.opponentShort, boardX + boardW - 62, 36, 22, '#ffffff', 'center', '800');
  text(ctx, clockText(match), boardX + boardW / 2, 60, 17, PALETTE.gold);
  text(ctx, round.label, boardX + 62, 60, 13, PALETTE.muted, 'center', '600');
  text(ctx, `SKILL ★ ${career.skillPoints}`, boardX + boardW - 62, 60, 13, PALETTE.muted, 'center', '600');
  // Match feed line under the board.
  const feed = match.overtime
    ? 'GOLDEN GOAL — gol berikutnya memenangkan pertandingan!'
    : match.phase === 'goal'
      ? (match.lastGoalTeam === 0 ? 'GOOOL! RAKA & NUSANTARA STARS!' : `Gol ${round.opponent}. Tetap fokus!`)
      : `Raka Pratama (#9) — ${career.team} vs ${round.opponent}`;
  text(ctx, feed, VIEW.width / 2, 92, 15, match.phase === 'goal' ? PALETTE.gold : PALETTE.muted, 'center', '600');
}

function drawGoalBanner(ctx, match) {
  if (match.phase !== 'goal') return;
  ctx.fillStyle = 'rgba(16,20,28,0.55)';
  ctx.fillRect(0, 250, VIEW.width, 150);
  const homeScored = match.lastGoalTeam === 0;
  text(ctx, 'GOOOL!', VIEW.width / 2, 300, 84, homeScored ? PALETTE.gold : '#ffffff', 'center', '900');
  text(ctx, homeScored ? 'NUSANTARA STARS' : match.round.opponent.toUpperCase(), VIEW.width / 2, 358, 26, '#ffffff');
  text(ctx, `${match.homeGoals} — ${match.awayGoals}`, VIEW.width / 2, 388, 22, PALETTE.muted);
}

function drawHints(ctx) {
  text(ctx, 'WASD / Panah: gerak   •   SPACE: tembak   •   X: umpan   •   SHIFT: sprint   •   Klik: umpan ke titik itu   •   P: jeda', VIEW.width / 2, 700, 14, PALETTE.muted, 'center', '500');
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(13,17,24,0.92)';
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function button(ctx, rect, label, accent = false) {
  ctx.fillStyle = accent ? PALETTE.gold : '#2c3442';
  roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 10);
  ctx.fill();
  ctx.strokeStyle = accent ? '#ffffff' : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 18, accent ? '#10141c' : '#ffffff', 'center', '800');
}

export function titleStartRect() {
  return { x: VIEW.width / 2 - 190, y: 560, w: 380, h: 56 };
}

export function storyContinueRect() {
  return { x: VIEW.width / 2 - 190, y: 545, w: 380, h: 56 };
}

export function upgradeRects() {
  return UPGRADES.map((upgrade, i) => ({
    key: upgrade.key,
    rect: { x: 240 + i * 280, y: 330, w: 240, h: 120 },
  }));
}

export function upgradeContinueRect() {
  return { x: VIEW.width / 2 - 190, y: 540, w: 380, h: 56 };
}

export function fulltimeContinueRect() {
  return { x: VIEW.width / 2 - 190, y: 545, w: 380, h: 56 };
}

export function eliminatedRetryRect() {
  return { x: VIEW.width / 2 - 310, y: 545, w: 290, h: 56 };
}

export function eliminatedRestartRect() {
  return { x: VIEW.width / 2 + 20, y: 545, w: 290, h: 56 };
}

function drawTitle(ctx, career, bestRound) {
  ctx.fillStyle = 'rgba(10,13,18,0.8)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  text(ctx, 'PIALA CAKRAWALA  •  MUSIM 2026', VIEW.width / 2, 150, 20, PALETTE.gold, 'center', '700');
  text(ctx, 'ROAD TO', VIEW.width / 2, 225, 52, '#ffffff', 'center', '900');
  text(ctx, 'GLORY', VIEW.width / 2, 295, 92, PALETTE.gold, 'center', '900');
  text(ctx, 'Mode karier sepak bola 5v5 — bawa Raka Pratama, striker muda Nusantara Stars,', VIEW.width / 2, 385, 19, '#ffffff');
  text(ctx, 'menang tiga pertandingan piala dan angkat trofinya.', VIEW.width / 2, 412, 19, '#ffffff');
  text(ctx, 'Menang = 3 skill point untuk upgrade kecepatan, tembakan & stamina.', VIEW.width / 2, 452, 17, PALETTE.muted);
  text(ctx, 'Kalah = turnamen berakhir. Seri = golden goal 30 detik.', VIEW.width / 2, 478, 17, PALETTE.muted);
  button(ctx, titleStartRect(), '▶  MULAI KARIER', true);
  if (bestRound > 0) text(ctx, `Karier terbaikmu sejauh ini: ${ROUNDS[bestRound - 1].label}`, VIEW.width / 2, 645, 15, PALETTE.muted);
  text(ctx, 'WASD / Panah gerak  •  SPACE tembak  •  X umpan  •  SHIFT sprint  •  Klik mouse umpan', VIEW.width / 2, 678, 15, PALETTE.muted);
}

function drawStory(ctx, career) {
  const round = currentRound(career);
  ctx.fillStyle = 'rgba(10,13,18,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 190, 130, 900, 400);
  text(ctx, round.label, VIEW.width / 2, 185, 20, PALETTE.gold, 'center', '800');
  text(ctx, `${career.team}  vs  ${round.opponent}`, VIEW.width / 2, 235, 34, '#ffffff', 'center', '800');
  text(ctx, 'Stadion Cakrawala  •  2:00 menit  •  5 lawan 5', VIEW.width / 2, 278, 16, PALETTE.muted);
  const words = round.story.split(' ');
  const lines = [''];
  for (const word of words) {
    if ((lines[lines.length - 1] + ' ' + word).trim().length > 62) lines.push(word);
    else lines[lines.length - 1] = `${lines[lines.length - 1]} ${word}`.trim();
  }
  lines.forEach((line, i) => text(ctx, line, VIEW.width / 2, 330 + i * 30, 19, '#e8ecf1', 'center', '500'));
  button(ctx, storyContinueRect(), 'KICK-OFF  ▶', true);
}

function drawUpgrade(ctx, career) {
  const round = currentRound(career);
  ctx.fillStyle = 'rgba(10,13,18,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 150, 110, 980, 460);
  text(ctx, careerHeadline(career), VIEW.width / 2, 165, 30, PALETTE.gold, 'center', '900');
  const last = career.results[career.results.length - 1];
  if (last) text(ctx, `${last.round}: ${career.team} ${last.home} — ${last.away} ${last.opponent}`, VIEW.width / 2, 205, 19, '#ffffff');
  text(ctx, `Kamu dapat ${career.skillPoints} skill point. Klik kartu (atau tekan 1 / 2 / 3) untuk upgrade Raka.`, VIEW.width / 2, 245, 17, PALETTE.muted);
  text(ctx, `Skill point tersisa: ${career.skillPoints}`, VIEW.width / 2, 290, 22, career.skillPoints > 0 ? '#ffffff' : PALETTE.muted, 'center', '800');
  for (const { key, rect } of upgradeRects()) {
    const upgrade = UPGRADES.find((u) => u.key === key);
    ctx.fillStyle = '#232b38';
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, upgrade.icon, rect.x + rect.w / 2, rect.y + 26, 26, PALETTE.gold);
    text(ctx, upgrade.label, rect.x + rect.w / 2, rect.y + 58, 19, '#ffffff', 'center', '800');
    text(ctx, upgrade.detail, rect.x + rect.w / 2, rect.y + 84, 14, PALETTE.muted, 'center', '500');
    text(ctx, `Level ${career.upgrades[key]}`, rect.x + rect.w / 2, rect.y + 106, 14, PALETTE.gold, 'center', '700');
  }
  button(ctx, upgradeContinueRect(), round ? `LANJUT: ${round.label}  ▶` : 'LIHAT TROFI  ▶', true);
}

function drawFulltime(ctx, career, match) {
  const last = career.results[career.results.length - 1];
  ctx.fillStyle = 'rgba(10,13,18,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 240, 120, 800, 460);
  text(ctx, 'FULL-TIME', VIEW.width / 2, 175, 26, PALETTE.gold, 'center', '900');
  if (last) {
    text(ctx, `${career.team}  ${last.home} — ${last.away}  ${last.opponent}`, VIEW.width / 2, 235, 32, '#ffffff', 'center', '800');
    text(ctx, last.round, VIEW.width / 2, 278, 17, PALETTE.muted);
    const verdict = last.won ? 'MENANG! Raka melaju ke babak berikutnya.' : last.drawn ? 'Seri — golden goal tak berbuah gol. Main ulang pertandingan ini.' : 'Kalah. Perjalanan Raka berakhir di sini.';
    text(ctx, verdict, VIEW.width / 2, 330, 19, last.won ? PALETTE.gold : '#ffffff', 'center', '600');
  }
  text(ctx, `Hasil karier sejauh ini: ${career.results.filter((r) => r.won).length} menang dari ${career.results.length} laga`, VIEW.width / 2, 380, 16, PALETTE.muted);
  button(ctx, fulltimeContinueRect(), last && last.won ? 'LANJUT  ▶' : last && last.drawn ? 'MAIN ULANG  ▶' : 'LIHAT HASIL  ▶', true);
}

function drawChampion(ctx, career, time) {
  ctx.fillStyle = 'rgba(10,13,18,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  for (const piece of CONFETTI) {
    const y = (piece.y + time * piece.fall) % VIEW.height;
    const x = piece.x + Math.sin(time * 1.5 + piece.sway) * 18;
    ctx.fillStyle = piece.color;
    ctx.fillRect(x, y, piece.size, piece.size * 0.6);
  }
  // The trophy: a gold cup drawn from simple shapes.
  ctx.fillStyle = PALETTE.gold;
  ctx.beginPath();
  ctx.moveTo(590, 210);
  ctx.lineTo(690, 210);
  ctx.lineTo(680, 300);
  ctx.quadraticCurveTo(675, 340, 640, 340);
  ctx.quadraticCurveTo(605, 340, 600, 300);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(585, 255, 26, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(695, 255, 26, Math.PI * 1.5, Math.PI * 0.5);
  ctx.stroke();
  ctx.fillRect(628, 340, 24, 26);
  ctx.fillRect(600, 366, 80, 14);
  text(ctx, '★', VIEW.width / 2, 262, 44, '#10141c');
  text(ctx, 'JUARA PIALA CAKRAWALA!', VIEW.width / 2, 430, 44, PALETTE.gold, 'center', '900');
  text(ctx, 'Raka Pratama mengangkat trofi. Nusantara Stars juara —', VIEW.width / 2, 482, 20, '#ffffff');
  text(ctx, 'dari debutan perempat final menjadi legenda Stadion Cakrawala.', VIEW.width / 2, 510, 20, '#ffffff');
  const results = career.results.map((r) => `${r.round.split(' ')[0]} ${r.home}-${r.away}`).join('   •   ');
  text(ctx, results, VIEW.width / 2, 556, 16, PALETTE.muted);
  button(ctx, fulltimeContinueRect(), 'MAIN LAGI DARI AWAL', true);
}

function drawEliminated(ctx, career) {
  ctx.fillStyle = 'rgba(10,13,18,0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 240, 130, 800, 450);
  text(ctx, 'TURNAMEN BERAKHIR', VIEW.width / 2, 185, 30, '#ff7a7a', 'center', '900');
  const last = career.results[career.results.length - 1];
  if (last) text(ctx, `${last.round}: ${career.team} ${last.home} — ${last.away} ${last.opponent}`, VIEW.width / 2, 240, 22, '#ffffff');
  text(ctx, 'Raka tersingkir. Tapi karier tidak berhenti di satu kekalahan —', VIEW.width / 2, 300, 19, '#e8ecf1');
  text(ctx, 'coba lagi dengan strategi baru, atau mulai karier dari awal.', VIEW.width / 2, 330, 19, '#e8ecf1');
  text(ctx, `Kamu mencapai ${currentRound(career) ? currentRound(career).label : 'FINAL'} — ${career.results.filter((r) => r.won).length} kemenangan.`, VIEW.width / 2, 390, 16, PALETTE.muted);
  button(ctx, eliminatedRetryRect(), '↻  COBA LAGI RONDE INI', true);
  button(ctx, eliminatedRestartRect(), 'KARIER BARU', false);
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');

  return {
    draw(state, time) {
      const { screen, match, career, bestRound } = state;
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      ctx.fillStyle = PALETTE.stand;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawCrowd(ctx, time, match ? match.crowd : 0.35);
      drawPitch(ctx);
      if (match) {
        drawPlayers(ctx, match);
        drawBall(ctx, match, time);
      }
      if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
        drawScoreboard(ctx, match, career);
        drawGoalBanner(ctx, match);
        drawHints(ctx);
        if (screen === SCREEN_PAUSED) {
          ctx.fillStyle = 'rgba(10,13,18,0.6)';
          ctx.fillRect(0, 0, VIEW.width, VIEW.height);
          text(ctx, 'JEDA', VIEW.width / 2, 330, 64, '#ffffff', 'center', '900');
          text(ctx, 'Tekan P atau klik untuk lanjut', VIEW.width / 2, 400, 18, PALETTE.muted);
        }
      } else if (screen === SCREEN_TITLE) {
        drawTitle(ctx, career, bestRound);
      } else if (screen === SCREEN_STORY) {
        drawScoreboard(ctx, match, career);
        drawStory(ctx, career);
      } else if (screen === SCREEN_UPGRADE) {
        drawUpgrade(ctx, career);
      } else if (screen === SCREEN_FULLTIME) {
        drawFulltime(ctx, career, match);
      } else if (screen === SCREEN_CHAMPION) {
        drawChampion(ctx, career, time);
      } else if (screen === SCREEN_ELIMINATED) {
        drawEliminated(ctx, career);
      }
    },
  };
}
