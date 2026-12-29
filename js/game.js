import { SpaceBackground } from "./background.js";
import { PartnerCraft } from "./partnerCraft.js";
import { Spaceship } from "./spaceship.js";
import { TetherSystem } from "./tether.js";
import { clamp } from "./utils.js";

export class Game {
  constructor(renderer, input) {
    this.renderer = renderer;
    this.input = input;
    this.background = new SpaceBackground();
    this.player = new Spaceship(0, 0);
    this.partner = new PartnerCraft(0, 0);
    this.tether = new TetherSystem();

    this.width = 0;
    this.height = 0;
    this._initialized = false;
  }

  resize(viewport) {
    this.width = viewport.logicalWidth;
    this.height = viewport.logicalHeight;
    this.background.resize(this.width, this.height);

    if (!this._initialized) {
      this.player.setPosition(this.width * 0.38, this.height * 0.58);
      this.partner.setPosition(this.width * 0.62, this.height * 0.44);
      this._initialized = true;
    } else {
      const playerPad = this.player.radius + 10;
      this.player.setPosition(
        clamp(this.player.position.x, playerPad, Math.max(playerPad, this.width - playerPad)),
        clamp(this.player.position.y, playerPad, Math.max(playerPad, this.height - playerPad))
      );

      const partnerPad = this.partner.radius + 14;
      this.partner.setPosition(
        clamp(this.partner.position.x, partnerPad, Math.max(partnerPad, this.width - partnerPad)),
        clamp(this.partner.position.y, partnerPad, Math.max(partnerPad, this.height - partnerPad))
      );
    }
  }

  toggleTether() {
    return this.tether.toggle(this.player, this.partner);
  }

  getTetherUiState() {
    if (this.tether.connected) {
      return { state: "connected", label: "DISCONNECT", disabled: false };
    }
    if (this.tether.canConnect(this.player, this.partner)) {
      return { state: "ready", label: "CONNECT TETHER [SPACE]", disabled: false };
    }
    return { state: "idle", label: "MOVE CLOSER TO TETHER", disabled: true };
  }

  update(dt) {
    const bounds = { width: this.width, height: this.height };

    if (this.input.consumeTetherAction()) {
      this.toggleTether();
    }

    this.background.update(dt);
    this.player.update(dt, this.input, bounds);
    this.tether.update(dt, this.player);
    this.partner.update(dt, bounds, this.tether.connected);
  }

  render() {
    const { renderer } = this;
    const ctx = renderer.ctx;

    renderer.beginFrame("#020308");
    this.background.render(ctx);
    this.tether.render(ctx, this.player, this.partner);
    this.partner.render(ctx, this.tether.connected);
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
