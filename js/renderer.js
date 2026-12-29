import { clamp } from "./utils.js";

const REFERENCE_SHORT_SIDE = 800;
const MIN_SCALE = 0.4;
const MAX_SCALE = 2.5;
const MAX_DPR = 2;

export class Renderer {
  constructor(canvas, container = canvas.parentElement) {
    this.canvas = canvas;
    this.container = container;
    this.ctx = canvas.getContext("2d", { alpha: false });

    this.cssWidth = 0;
    this.cssHeight = 0;
    this.dpr = 1;
    this.scale = 1;
    this.logicalWidth = 0;
    this.logicalHeight = 0;
    this.rect = { left: 0, top: 0, width: 0, height: 0 };
  }

  resize() {
    const bounds = this.container
      ? this.container.getBoundingClientRect()
      : { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };

    const cssWidth = Math.max(1, Math.round(bounds.width));
    const cssHeight = Math.max(1, Math.round(bounds.height));
    const dpr = clamp(window.devicePixelRatio || 1, 1, MAX_DPR);

    const pixelWidth = Math.round(cssWidth * dpr);
    const pixelHeight = Math.round(cssHeight * dpr);

    if (this.canvas.width !== pixelWidth || this.canvas.height !== pixelHeight) {
      this.canvas.width = pixelWidth;
      this.canvas.height = pixelHeight;
    }

    const shortSide = Math.min(cssWidth, cssHeight);
    this.scale = clamp(shortSide / REFERENCE_SHORT_SIDE, MIN_SCALE, MAX_SCALE);
    this.cssWidth = cssWidth;
    this.cssHeight = cssHeight;
    this.dpr = dpr;
    this.logicalWidth = cssWidth / this.scale;
    this.logicalHeight = cssHeight / this.scale;
    this.rect = bounds;

    return {
      cssWidth: this.cssWidth,
      cssHeight: this.cssHeight,
      logicalWidth: this.logicalWidth,
      logicalHeight: this.logicalHeight,
      dpr: this.dpr,
      scale: this.scale,
    };
  }

  beginFrame(clearColor = "#05070d") {
    const { ctx, dpr, scale, logicalWidth, logicalHeight } = this;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    ctx.fillStyle = clearColor;
    ctx.fillRect(0, 0, logicalWidth, logicalHeight);
  }

  screenToWorld(clientX, clientY) {
    return {
      x: (clientX - this.rect.left) / this.scale,
      y: (clientY - this.rect.top) / this.scale,
    };
  }

  worldToScreen(worldX, worldY) {
    return {
      x: worldX * this.scale + this.rect.left,
      y: worldY * this.scale + this.rect.top,
    };
  }
}
