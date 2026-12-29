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
  }
}
