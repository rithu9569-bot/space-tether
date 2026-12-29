export class InputHandler {
  constructor(canvas, renderer = null) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.keys = new Set();
    this.pointer = {
      clientX: 0,
      clientY: 0,
      worldX: 0,
      worldY: 0,
      down: false,
      pointerId: null,
    };

    this._onKeyDown = (e) => this.keys.add(e.code);
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onPointerMove = (e) => this._updatePointer(e);
    this._onPointerDown = (e) => {
      this.pointer.down = true;
      this.pointer.pointerId = e.pointerId;
      this._updatePointer(e);
    };
    this._onPointerUp = (e) => {
      if (this.pointer.pointerId === null || this.pointer.pointerId === e.pointerId) {
        this.pointer.down = false;
        this.pointer.pointerId = null;
      }
    };

    window.addEventListener("keydown", this._onKeyDown);
    window.addEventListener("keyup", this._onKeyUp);
    canvas.addEventListener("pointermove", this._onPointerMove);
    canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointerup", this._onPointerUp);
    window.addEventListener("pointercancel", this._onPointerUp);
  }

  _updatePointer(e) {
    this.pointer.clientX = e.clientX;
    this.pointer.clientY = e.clientY;
    if (this.renderer) {
      const world = this.renderer.screenToWorld(e.clientX, e.clientY);
      this.pointer.worldX = world.x;
      this.pointer.worldY = world.y;
    }
  }

  isPressed(code) {
    return this.keys.has(code);
  }
}
