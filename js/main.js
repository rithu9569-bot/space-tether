import { Game } from "./game.js";
import { InputHandler } from "./input.js";
import { GameLoop } from "./loop.js";
import { Renderer } from "./renderer.js";

const container = document.getElementById("game-container");
const canvas = document.getElementById("game-canvas");
const hudStatus = document.getElementById("hud-status");
const ui = {
  tetherControls: document.getElementById("tether-controls"),
  tetherBtn: document.getElementById("tether-btn"),
  tetherActions: document.getElementById("tether-actions"),
  tetherHud: document.getElementById("tether-hud"),
  reelInBtn: document.getElementById("reel-in-btn"),
  reelOutBtn: document.getElementById("reel-out-btn"),
  transferBtn: document.getElementById("transfer-btn"),
  healthBarFill: document.getElementById("health-bar-fill"),
  healthLabel: document.getElementById("health-label"),
  resourceLabel: document.getElementById("resource-label"),
  objectiveHud: document.getElementById("objective-hud"),
  timerHud: document.getElementById("timer-hud"),
  timerValue: document.getElementById("timer-value"),
  guideBanner: document.getElementById("guide-banner"),
  guideTitle: document.getElementById("guide-title"),
  guideHint: document.getElementById("guide-hint"),
  scoreValue: document.getElementById("score-value"),
  highScoreValue: document.getElementById("highscore-value"),
  levelBtn: document.getElementById("level-btn"),
  pauseBtn: document.getElementById("pause-btn"),
  musicBtn: document.getElementById("music-btn"),
  sfxBtn: document.getElementById("sfx-btn"),
  menuOverlay: document.getElementById("menu-overlay"),
  menuProgression: document.getElementById("menu-progression"),
  playL1Btn: document.getElementById("play-l1-btn"),
  playL2Btn: document.getElementById("play-l2-btn"),
  howToPlayBtn: document.getElementById("how-to-play-btn"),
  pauseOverlay: document.getElementById("pause-overlay"),
  resumeBtn: document.getElementById("resume-btn"),
  pauseHelpBtn: document.getElementById("pause-help-btn"),
  pauseRestartBtn: document.getElementById("pause-restart-btn"),
  pauseMenuBtn: document.getElementById("pause-menu-btn"),
  instructionsOverlay: document.getElementById("instructions-overlay"),
  closeHelpBtn: document.getElementById("close-help-btn"),
  gameOverCard: document.querySelector(".gameover-card"),
  gameOverTitle: document.getElementById("gameover-title"),
  gameOverSubtitle: document.getElementById("gameover-subtitle"),
  gameOverScore: document.getElementById("gameover-score"),
  progressionSummary: document.getElementById("progression-summary"),
  transitionOverlay: document.getElementById("transition-overlay"),
  transitionTitle: document.getElementById("transition-title"),
  transitionSubtitle: document.getElementById("transition-subtitle"),
  nextLevelBtn: document.getElementById("next-level-btn"),
  continueBtn: document.getElementById("continue-btn"),
  gameOverOverlay: document.getElementById("gameover-overlay"),
  restartBtn: document.getElementById("restart-btn"),
  menuBtn: document.getElementById("menu-btn"),
};

const renderer = new Renderer(canvas, container);
const input = new InputHandler(canvas, renderer);
const game = new Game(renderer, input, ui);

let currentViewport = renderer.resize();
game.resize(currentViewport);

function handleResize() {
  currentViewport = renderer.resize();
  game.resize(currentViewport);
}

if (typeof ResizeObserver !== "undefined") {
  const observer = new ResizeObserver(handleResize);
  observer.observe(container);
}
window.addEventListener("resize", handleResize);
window.addEventListener("orientationchange", handleResize);
if (window.visualViewport) {
  window.visualViewport.addEventListener("resize", handleResize);
}

let hudTimer = 0;
function updateHud(dt, fps) {
  if (!hudStatus) return;
  hudTimer += dt;
  if (hudTimer < 0.25) return;
  hudTimer = 0;

  const { cssWidth, cssHeight } = currentViewport;
  const craftLabel = game.activeShip.label;
  const metrics = game.tether.getMetrics();
  const tetherState = metrics.connected
    ? `LEN ${Math.round(metrics.currentLength)}/${Math.round(metrics.maxLength)}m \u2022 TENSION ${Math.round(metrics.tension * 100)}%`
    : "FREE FLIGHT";
  const stateTag =
    game.gameState === "menu"
      ? "MENU"
      : game.gameState === "paused"
        ? "PAUSED"
        : `LEVEL ${game.currentLevel}`;
  hudStatus.textContent = `v1.0 \u2022 ${stateTag} \u2022 ${craftLabel} \u2022 ${cssWidth}\u00d7${cssHeight} (${Math.round(fps)} FPS)`;
}

const loop = new GameLoop({
  update(dt) {
    game.update(dt);
    updateHud(dt, loop.fps);
  },
  render() {
    game.render();
  },
});

loop.start();
