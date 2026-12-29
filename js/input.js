import { clamp } from "./utils.js";

const MOVEMENT_KEYS = new Set([
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Space",
  "Tab",
]);

const JOYSTICK_DEADZONE = 8;
const JOYSTICK_MAX_RADIUS = 56;

export class InputHandler {
  constructor(canvas, renderer = null) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.keys = new Set();
    this.justPressed = new Set();

    this.pointer = {
      clientX: 0,
      clientY: 0,
      worldX: 0,
      worldY: 0,
      down: false,
      pointerId: null,
      pointerType: "mouse",
    };

    this.joystick = {
      active: false,
      pointerId: null,
      originX: 0,
      originY: 0,
      currentX: 0,
      currentY: 0,
      dx: 0,
      dy: 0,
      magnitude: 0,
    };

    this._onKeyDown = (e) => {
      if (MOVEMENT_KEYS.has(e.code)) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        this.justPressed.add(e.code);
      }
      this.keys.add(e.code);
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onBlur = () => {
      this.keys.clear();
      this.justPressed.clear();
      this._resetPointerAndJoystick();
    };

    this._onPointerDown = (e) => {
      const world = this._toWorld(e.clientX, e.clientY);
      this.pointer.clientX = e.clientX;
      this.pointer.clientY = e.clientY;
      this.pointer.worldX = world.x;
      this.pointer.worldY = world.y;
      this.pointer.pointerType = e.pointerType || "mouse";

      if (e.pointerType === "touch") {
        if (!this.joystick.active) {
          this.joystick.active = true;
          this.joystick.pointerId = e.pointerId;
          this.joystick.originX = world.x;
          this.joystick.originY = world.y;
          this.joystick.currentX = world.x;
          this.joystick.currentY = world.y;
          this.joystick.dx = 0;
          this.joystick.dy = 0;
          this.joystick.magnitude = 0;
        }
      } else {
        this.pointer.down = true;
        this.pointer.pointerId = e.pointerId;
      }
    };

    this._onPointerMove = (e) => {
      const world = this._toWorld(e.clientX, e.clientY);
      this.pointer.clientX = e.clientX;
      this.pointer.clientY = e.clientY;
      this.pointer.worldX = world.x;
      this.pointer.worldY = world.y;

      if (this.joystick.active && e.pointerId === this.joystick.pointerId) {
        this._updateJoystick(world.x, world.y);
      }
    };

    this._onPointerUp = (e) => {
      if (this.joystick.active && e.pointerId === this.joystick.pointerId) {
        this._resetJoystick();
      }
      if (this.pointer.pointerId === null || this.pointer.pointerId === e.pointerId) {
        this.pointer.down = false;
        this.pointer.pointerId = null;
      }
    };

    window.addEventListener("keydown", this._onKeyDown, { passive: false });
    window.addEventListener("keyup", this._onKeyUp);
    window.addEventListener("blur", this._onBlur);
    canvas.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointermove", this._onPointerMove);
    window.addEventListener("pointerup", this._onPointerUp);
    window.addEventListener("pointercancel", this._onPointerUp);
  }

  _toWorld(clientX, clientY) {
    if (this.renderer) {
      return this.renderer.screenToWorld(clientX, clientY);
    }
    return { x: clientX, y: clientY };
  }

  _updateJoystick(worldX, worldY) {
    const rawDx = worldX - this.joystick.originX;
    const rawDy = worldY - this.joystick.originY;
    const dist = Math.hypot(rawDx, rawDy);

    if (dist <= JOYSTICK_DEADZONE) {
      this.joystick.currentX = worldX;
      this.joystick.currentY = worldY;
      this.joystick.dx = 0;
      this.joystick.dy = 0;
      this.joystick.magnitude = 0;
      return;
    }

    const clampedDist = Math.min(dist, JOYSTICK_MAX_RADIUS);
    const nx = rawDx / dist;
    const ny = rawDy / dist;

    this.joystick.currentX = this.joystick.originX + nx * clampedDist;
    this.joystick.currentY = this.joystick.originY + ny * clampedDist;
    this.joystick.magnitude = clamp(
      (clampedDist - JOYSTICK_DEADZONE) / (JOYSTICK_MAX_RADIUS - JOYSTICK_DEADZONE),
      0,
      1
    );
    this.joystick.dx = nx * this.joystick.magnitude;
    this.joystick.dy = ny * this.joystick.magnitude;
  }

  _resetJoystick() {
    this.joystick.active = false;
    this.joystick.pointerId = null;
    this.joystick.dx = 0;
    this.joystick.dy = 0;
    this.joystick.magnitude = 0;
  }

  _resetPointerAndJoystick() {
    this.pointer.down = false;
    this.pointer.pointerId = null;
    this._resetJoystick();
  }

  isPressed(code) {
    return this.keys.has(code);
  }

  consumeJustPressed(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  clearFrameState() {
    this.justPressed.clear();
  }

  getMovementVector(shipPosition) {
    let kx = 0;
    let ky = 0;
    if (this.isPressed("KeyW") || this.isPressed("ArrowUp")) ky -= 1;
    if (this.isPressed("KeyS") || this.isPressed("ArrowDown")) ky += 1;
    if (this.isPressed("KeyA") || this.isPressed("ArrowLeft")) kx -= 1;
    if (this.isPressed("KeyD") || this.isPressed("ArrowRight")) kx += 1;

    if (kx !== 0 || ky !== 0) {
      const len = Math.hypot(kx, ky);
      return { x: kx / len, y: ky / len, active: true };
    }

    if (this.joystick.active && this.joystick.magnitude > 0) {
      return { x: this.joystick.dx, y: this.joystick.dy, active: true };
    }

    if (this.pointer.down && this.pointer.pointerType !== "touch" && shipPosition) {
      const dx = this.pointer.worldX - shipPosition.x;
      const dy = this.pointer.worldY - shipPosition.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 16) {
        const strength = clamp((dist - 16) / 64, 0.25, 1);
        return { x: (dx / dist) * strength, y: (dy / dist) * strength, active: true };
      }
    }

    return { x: 0, y: 0, active: false };
  }
}
