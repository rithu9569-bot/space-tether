import { SpaceBackground } from "./background.js";
import { vec2 } from "./utils.js";

export class Game {
  constructor(renderer, input) {
    this.renderer = renderer;
    this.input = input;
    this.background = new SpaceBackground();

    this.width = 0;
    this.height = 0;
    this.elapsed = 0;

    this.anchor = vec2(0, 0);
    this.pod = vec2(0, 0);
    this.tetherLength = 150;
  }

  resize(viewport) {
    this.width = viewport.logicalWidth;
    this.height = viewport.logicalHeight;
    this.anchor.x = this.width * 0.5;
    this.anchor.y = this.height * 0.5;
    this.background.resize(this.width, this.height);
  }

  update(dt) {
    this.elapsed += dt;
    this.background.update(dt);

    const angle = this.elapsed * 0.65;
    this.pod.x = this.anchor.x + Math.cos(angle) * this.tetherLength;
    this.pod.y = this.anchor.y + Math.sin(angle) * this.tetherLength;
  }

  render() {
    const { renderer } = this;
    const ctx = renderer.ctx;

    renderer.beginFrame("#020308");
    this.background.render(ctx);
    this._renderTetherScene(ctx);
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
