import { AllyShip } from "./allyShip.js";
import { SpaceBackground } from "./background.js";
import { Spaceship } from "./spaceship.js";
import { TetherSystem } from "./tether.js";
import { clamp } from "./utils.js";

export class Game {
  constructor(renderer, input, tetherBtn = null) {
    this.renderer = renderer;
    this.input = input;
    this.tetherBtn = tetherBtn;

    this.background = new SpaceBackground();
    this.player = new Spaceship(0, 0);
    this.ally = new AllyShip(0, 0);
    this.tether = new TetherSystem();

    this.width = 0;
    this.height = 0;
    this._initialized = false;

    if (this.tetherBtn) {
      this.tetherBtn.addEventListener("click", () => {
        this.tether.toggle(this.player, this.ally);
        this._syncTetherButton();
      });
    }
  }

  resize(viewport) {
    this.width = viewport.logicalWidth;
    this.height = viewport.logicalHeight;
    this.background.resize(this.width, this.height);

    if (!this._initialized) {
      this.player.setPosition(this.width * 0.42, this.height * 0.58);
      this.ally.setPosition(this.width * 0.62, this.height * 0.42);
      this._initialized = true;
    } else {
      const pad = this.player.radius + 10;
      this.player.setPosition(
        clamp(this.player.position.x, pad, Math.max(pad, this.width - pad)),
        clamp(this.player.position.y, pad, Math.max(pad, this.height - pad))
      );
      this.ally.setPosition(
        clamp(this.ally.position.x, pad, Math.max(pad, this.width - pad)),
        clamp(this.ally.position.y, pad, Math.max(pad, this.height - pad))
      );
    }
  }

  update(dt) {
    const bounds = { width: this.width, height: this.height };

    if (this.input.consumeJustPressed("Space") || this.input.consumeJustPressed("KeyE")) {
      this.tether.toggle(this.player, this.ally);
    }

    this.background.update(dt);
    this.player.update(dt, this.input, bounds);
    this.tether.update(dt);
    this.ally.update(dt, bounds, this.tether.connected);

    this.input.clearFrameState();
    this._syncTetherButton();
  }

  _syncTetherButton() {
    if (!this.tetherBtn) return;

    if (this.tether.connected) {
      this.tetherBtn.disabled = false;
      this.tetherBtn.className = "connected";
      this.tetherBtn.textContent = "TETHERED \u2022 TAP / SPACE TO DETACH";
    } else if (this.tether.canAttach(this.player, this.ally)) {
      this.tetherBtn.disabled = false;
      this.tetherBtn.className = "ready";
      this.tetherBtn.textContent = "TAP / SPACE TO TETHER";
    } else {
      this.tetherBtn.disabled = true;
      this.tetherBtn.className = "";
      this.tetherBtn.textContent = "APPROACH CRAFT TO TETHER";
    }
  }

  render() {
    const { renderer } = this;
    const ctx = renderer.ctx;
    const inRange = this.tether.canAttach(this.player, this.ally);

    renderer.beginFrame("#020308");
    this.background.render(ctx);
    this.tether.render(ctx, this.player, this.ally);
    this.ally.render(ctx, inRange, this.tether.connected);
    this.player.render(ctx);
    this._renderTouchJoystick(ctx);
  }

  _renderTouchJoystick(ctx) {
    const joy = this.input?.joystick;
    if (!joy || !joy.active) return;

    ctx.save();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(joy.originX, joy.originY, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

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
