export class GameLoop {
  constructor({ update, render, fixedDt = 1 / 60, maxDelta = 0.05 }) {
    this.update = update;
    this.render = render;
    this.fixedDt = fixedDt;
    this.maxDelta = maxDelta;

    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastTime = 0;
    this.accumulator = 0;
    this.fps = 60;

    this._tick = this._tick.bind(this);
    this._onVisibilityChange = this._onVisibilityChange.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.paused = false;
    this.lastTime = performance.now();
    this.accumulator = 0;
    document.addEventListener("visibilitychange", this._onVisibilityChange);
    this.rafId = requestAnimationFrame(this._tick);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    document.removeEventListener("visibilitychange", this._onVisibilityChange);
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  pause() {
    this.paused = true;
  }

  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.lastTime = performance.now();
    this.accumulator = 0;
  }

  _onVisibilityChange() {
    if (document.hidden) {
      this.accumulator = 0;
    } else {
      this.lastTime = performance.now();
    }
  }

  _tick(now) {
    if (!this.running) return;

    const rawDt = Math.max(0, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (rawDt > 0) {
      const instantFps = 1 / rawDt;
      this.fps = this.fps * 0.9 + Math.min(instantFps, 240) * 0.1;
    }

    if (!this.paused && !document.hidden) {
      const frameDt = Math.min(rawDt, this.maxDelta);
      this.accumulator += frameDt;

      while (this.accumulator >= this.fixedDt) {
        this.update(this.fixedDt);
        this.accumulator -= this.fixedDt;
      }

      const alpha = this.accumulator / this.fixedDt;
      this.render(alpha);
    }

    this.rafId = requestAnimationFrame(this._tick);
  }
}
