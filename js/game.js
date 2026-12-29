import { SpaceBackground } from "./background.js";
import { Spaceship } from "./spaceship.js";
import { clamp } from "./utils.js";

export class Game {
  constructor(renderer, input) {
    this.renderer = renderer;
    this.input = input;
    this.background = new SpaceBackground();
    this.player = new Spaceship(0, 0);

    this.width = 0;
    this.height = 0;
    this._initialized = false;
  }

  resize(viewport) {
    this.width = viewport.logicalWidth;
    this.height = viewport.logicalHeight;
    this.background.resize(this.width, this.height);

    if (!this._initialized) {
      this.player.setPosition(this.width * 0.5, this.height * 0.58);
      this._initialized = true;
    } else {
      const pad = this.player.radius + 8;
      this.player.setPosition(
        clamp(this.player.position.x, pad, Math.max(pad, this.width - pad)),
        clamp(this.player.position.y, pad, Math.max(pad, this.height - pad))
      );
    }
  }

  update(dt) {
    this.background.update(dt);
    this.player.update(dt, this.input, { width: this.width, height: this.height });
  }

  render() {
    const { renderer } = this;
    const ctx = renderer.ctx;

    renderer.beginFrame("#020308");
    this.background.render(ctx);
    this.player.render(ctx);
    this._renderTouchJoystick(ctx);
  }

  _renderTouchJoystick(ctx) {
    const joy = this.input?.joystick;
    if (!joy || !joy.active) return;

    ctx.save();
    // Outer ring
    ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(joy.originX, joy.originY, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner thumb knob
    ctx.fillStyle = "rgba(56, 189, 248, 0.65)";
    ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(joy.currentX, joy.currentY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
