import { Game } from "./game.js";
import { InputHandler } from "./input.js";
import { GameLoop } from "./loop.js";
import { Renderer } from "./renderer.js";

const container = document.getElementById("game-container");
const canvas = document.getElementById("game-canvas");
const hudStatus = document.getElementById("hud-status");
const tetherBtn = document.getElementById("tether-btn");

const renderer = new Renderer(canvas, container);
const input = new InputHandler(canvas, renderer);
const game = new Game(renderer, input);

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

if (tetherBtn) {
  tetherBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
  tetherBtn.addEventListener("click", () => {
    game.toggleTether();
  });
}

let hudTimer = 0;
function updateHud(dt, fps) {
  if (tetherBtn) {
    const ui = game.getTetherUiState();
    tetherBtn.textContent = ui.label;
    tetherBtn.disabled = ui.disabled;
    tetherBtn.classList.toggle("ready", ui.state === "ready");
    tetherBtn.classList.toggle("connected", ui.state === "connected");
  }

  if (!hudStatus) return;
  hudTimer += dt;
  if (hudTimer < 0.25) return;
  hudTimer = 0;

  const { cssWidth, cssHeight, dpr, scale } = currentViewport;
  const tetherTag = game.tether.connected ? "Tethered" : "Standby";
  hudStatus.textContent = `Phase 6 \u2022 ${tetherTag} \u2022 ${cssWidth}\u00d7${cssHeight} @${dpr}x (${scale.toFixed(2)}x) \u2022 ${Math.round(fps)} FPS`;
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
