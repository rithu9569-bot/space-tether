import { AllyShip } from "./allyShip.js";
import { SpaceBackground } from "./background.js";
import { Spaceship } from "./spaceship.js";
import { TetherSystem } from "./tether.js";
import { clamp } from "./utils.js";

export class Game {
  constructor(renderer, input, ui = {}) {
    this.renderer = renderer;
    this.input = input;
    this.ui = ui;

    this.background = new SpaceBackground();
    this.player = new Spaceship(0, 0);
    this.ally = new AllyShip(0, 0);
    this.tether = new TetherSystem();

    this.activeShip = this.player;
    this.otherShip = this.ally;

    this.width = 0;
    this.height = 0;
    this._initialized = false;
    this._reelHold = 0;

    this._bindUi();
  }

  _bindUi() {
    const { tetherBtn, reelInBtn, reelOutBtn, transferBtn } = this.ui;

    if (tetherBtn) {
      tetherBtn.addEventListener("click", () => {
        this.tether.toggle(this.activeShip, this.otherShip);
        this._syncUi();
      });
    }

    if (reelInBtn) {
      reelInBtn.addEventListener("pointerdown", () => {
        this._reelHold = -1;
      });
      window.addEventListener("pointerup", () => {
        if (this._reelHold === -1) this._reelHold = 0;
      });
      window.addEventListener("pointercancel", () => {
        if (this._reelHold === -1) this._reelHold = 0;
      });
    }

    if (reelOutBtn) {
      reelOutBtn.addEventListener("pointerdown", () => {
        this._reelHold = 1;
      });
      window.addEventListener("pointerup", () => {
        if (this._reelHold === 1) this._reelHold = 0;
      });
      window.addEventListener("pointercancel", () => {
        if (this._reelHold === 1) this._reelHold = 0;
      });
    }

    if (transferBtn) {
      transferBtn.addEventListener("click", () => {
        this.tether.startTransfer(this.activeShip, this.otherShip);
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
      this.tether.toggle(this.activeShip, this.otherShip);
    }

    if (
      this.tether.connected &&
      (this.input.consumeJustPressed("Tab") || this.input.consumeJustPressed("KeyX"))
    ) {
      this.tether.startTransfer(this.activeShip, this.otherShip);
    }

    // Reel in (pull closer) or reel out (slack)
    let reelDir = this._reelHold;
    if (this.input.isPressed("KeyQ")) reelDir = -1;
    else if (this.input.isPressed("KeyF")) reelDir = 1;
    if (reelDir !== 0) {
      this.tether.reel(reelDir, dt);
    }

    this.background.update(dt);

    const activeInput = this.tether.transferring ? null : this.input;
    this.player.update(dt, this.activeShip === this.player ? activeInput : null, bounds);
    this.ally.update(
      dt,
      this.activeShip === this.ally ? activeInput : null,
      bounds,
      this.tether.connected
    );

    const tetherEvent = this.tether.update(dt);
    if (tetherEvent && tetherEvent.transferredTo) {
      this.activeShip = tetherEvent.transferredTo;
      this.otherShip = this.activeShip === this.player ? this.ally : this.player;
    }

    // Re-enforce viewport boundaries after tether position constraints
    this.player.clampToBounds(bounds);
    this.ally.clampToBounds(bounds, this.activeShip === this.ally);

    this.input.clearFrameState();
    this._syncUi();
  }

  _syncUi() {
    const { tetherBtn, tetherActions } = this.ui;
    if (tetherActions) {
      tetherActions.classList.toggle("hidden", !this.tether.connected);
    }

    if (!tetherBtn) return;
    if (this.tether.connected) {
      tetherBtn.disabled = false;
      tetherBtn.className = "connected";
      tetherBtn.textContent = "TETHERED \u2022 SPACE TO DETACH";
    } else if (this.tether.canAttach(this.activeShip, this.otherShip)) {
      tetherBtn.disabled = false;
      tetherBtn.className = "ready";
      tetherBtn.textContent = "TAP / SPACE TO TETHER";
    } else {
      tetherBtn.disabled = true;
      tetherBtn.className = "";
      tetherBtn.textContent = "APPROACH CRAFT TO TETHER";
    }
  }

  render() {
    const { renderer } = this;
    const ctx = renderer.ctx;
    const inRange = this.tether.canAttach(this.activeShip, this.otherShip);

    renderer.beginFrame("#020308");
    this.background.render(ctx);
    this.tether.render(ctx, this.activeShip, this.otherShip);
    this.ally.render(ctx, inRange, this.tether.connected, this.activeShip === this.ally);
    this.player.render(ctx, this.activeShip === this.player);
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
