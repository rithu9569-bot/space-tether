import { vec2 } from "./utils.js";

const STAR_COUNT = 160;

export class Game {
  constructor(renderer, input) {
    this.renderer = renderer;
    this.input = input;

    this.width = 0;
    this.height = 0;
    this.elapsed = 0;
    this.stars = [];

    this.anchor = vec2(0, 0);
    this.pod = vec2(0, 0);
    this.tetherLength = 150;

    this._initStars();
  }

  resize(viewport) {
    this.width = viewport.logicalWidth;
    this.height = viewport.logicalHeight;
    this.anchor.x = this.width * 0.5;
    this.anchor.y = this.height * 0.5;
  }

  _initStars() {
    this.stars = Array.from({ length: STAR_COUNT }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.7 + Math.random() * 1.6,
      alpha: 0.35 + Math.random() * 0.65,
      twinkleSpeed: 0.8 + Math.random() * 1.8,
    }));
  }

  update(dt) {
    this.elapsed += dt;

    const angle = this.elapsed * 0.65;
    this.pod.x = this.anchor.x + Math.cos(angle) * this.tetherLength;
    this.pod.y = this.anchor.y + Math.sin(angle) * this.tetherLength;
  }

  render() {
    const { renderer, width, height } = this;
    const ctx = renderer.ctx;

    renderer.beginFrame("#05070d");

    this._renderStars(ctx, width, height);
    this._renderSubtleGrid(ctx, width, height);
    this._renderTetherScene(ctx);
  }

  _renderStars(ctx, width, height) {
    for (const star of this.stars) {
      const twinkle = 0.65 + 0.35 * Math.sin(this.elapsed * star.twinkleSpeed + star.x * 10);
      ctx.fillStyle = `rgba(226, 232, 240, ${star.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(star.x * width, star.y * height, star.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _renderSubtleGrid(ctx, width, height) {
    const step = 100;
    const offsetX = (width * 0.5) % step;
    const offsetY = (height * 0.5) % step;

    ctx.strokeStyle = "rgba(56, 189, 248, 0.05)";
    ctx.lineWidth = 1;
    ctx.beginPath();

    for (let x = offsetX; x < width; x += step) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = offsetY; y < height; y += step) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();
  }

  _renderTetherScene(ctx) {
    // Tether line
    ctx.save();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.75)";
    ctx.lineWidth = 2.5;
    ctx.shadowColor = "#38bdf8";
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.moveTo(this.anchor.x, this.anchor.y);
    ctx.lineTo(this.pod.x, this.pod.y);
    ctx.stroke();
    ctx.restore();

    // Central anchor node
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.arc(this.anchor.x, this.anchor.y, 11, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(this.anchor.x, this.anchor.y, 18, 0, Math.PI * 2);
    ctx.stroke();

    // Orbiting tethered pod
    ctx.fillStyle = "#7dd3fc";
    ctx.beginPath();
    ctx.arc(this.pod.x, this.pod.y, 7, 0, Math.PI * 2);
    ctx.fill();
  }
}
