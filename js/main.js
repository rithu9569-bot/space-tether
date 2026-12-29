import { Game } from "./game.js";
import { InputHandler } from "./input.js";

const canvas = document.getElementById("game-canvas");
const input = new InputHandler(window);
const game = new Game(canvas, input);

function handleResize() {
  const dpr = window.devicePixelRatio || 1;
  const width = window.innerWidth;
  const height = window.innerHeight;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  game.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  game.resize(width, height);
}

window.addEventListener("resize", handleResize);
handleResize();

let lastTime = performance.now();

function loop(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  game.update(dt);
  game.render();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
