export class InputHandler {
  constructor(target = window) {
    this.keys = new Set();
    this.pointer = { x: 0, y: 0, down: false };

    this._onKeyDown = (e) => this.keys.add(e.code);
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onPointerMove = (e) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
    };
    this._onPointerDown = (e) => {
      this.pointer.x = e.clientX;
      this.pointer.y = e.clientY;
      this.pointer.down = true;
    };
    this._onPointerUp = () => {
      this.pointer.down = false;
    };

    target.addEventListener("keydown", this._onKeyDown);
    target.addEventListener("keyup", this._onKeyUp);
    target.addEventListener("pointermove", this._onPointerMove);
    target.addEventListener("pointerdown", this._onPointerDown);
    target.addEventListener("pointerup", this._onPointerUp);
  }

  isPressed(code) {
    return this.keys.has(code);
  }
}
