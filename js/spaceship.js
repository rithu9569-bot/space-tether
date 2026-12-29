import { clamp, lerp, lerpAngle, vec2 } from "./utils.js";

export class Spaceship {
  constructor(x = 0, y = 0) {
    this.position = vec2(x, y);
    this.velocity = vec2(0, 0);
    this.angle = -Math.PI * 0.5; // Facing up
    this.targetAngle = this.angle;

    this.id = "INTERCEPTOR";
    this.label = "INTERCEPTOR";
    this.radius = 24;
    this.mass = 1.0;
    this.thrustPower = 1150;
    this.maxSpeed = 390;
    this.drag = 2.6;
    this.turnSpeed = 12;

    this.thrustLevel = 0;
    this.animTime = 0;
  }

  setPosition(x, y) {
    this.position.x = x;
    this.position.y = y;
  }

  update(dt, input, bounds) {
    this.animTime += dt;

    const move = input ? input.getMovementVector(this.position) : { x: 0, y: 0, active: false };
    const moveMag = Math.hypot(move.x, move.y);
    const isThrusting = move.active && moveMag > 0.01;

    if (isThrusting) {
      this.velocity.x += move.x * this.thrustPower * dt;
      this.velocity.y += move.y * this.thrustPower * dt;
      this.targetAngle = Math.atan2(move.y, move.x);
    } else if (
      input &&
      input.pointer.pointerType !== "touch" &&
      (input.pointer.worldX !== 0 || input.pointer.worldY !== 0)
    ) {
      const dx = input.pointer.worldX - this.position.x;
      const dy = input.pointer.worldY - this.position.y;
      if (Math.hypot(dx, dy) > 12) {
        this.targetAngle = Math.atan2(dy, dx);
      }
    }

    // Frame-rate independent exponential drag and speed clamping
    const dragFactor = Math.exp(-this.drag * dt);
    this.velocity.x *= dragFactor;
    this.velocity.y *= dragFactor;

    const speed = Math.hypot(this.velocity.x, this.velocity.y);
    if (speed > this.maxSpeed) {
      const scale = this.maxSpeed / speed;
      this.velocity.x *= scale;
      this.velocity.y *= scale;
    }

    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;

    // Smooth edge-sliding boundary enforcement
    this.clampToBounds(bounds);

    // Smooth rotation and thrust animation state
    this.angle = lerpAngle(this.angle, this.targetAngle, clamp(this.turnSpeed * dt, 0, 1));
    const targetThrust = isThrusting ? clamp(moveMag, 0.35, 1) : 0.14;
    this.thrustLevel = lerp(this.thrustLevel, targetThrust, clamp(14 * dt, 0, 1));
  }

  clampToBounds(bounds) {
    if (!bounds) return;
    const pad = this.radius + 10;
    const minX = pad;
    const maxX = Math.max(pad, bounds.width - pad);
    const minY = pad;
    const maxY = Math.max(pad, bounds.height - pad);

    if (this.position.x < minX) {
      this.position.x = minX;
      if (this.velocity.x < 0) this.velocity.x = 0;
    } else if (this.position.x > maxX) {
      this.position.x = maxX;
      if (this.velocity.x > 0) this.velocity.x = 0;
    }

    if (this.position.y < minY) {
      this.position.y = minY;
      if (this.velocity.y < 0) this.velocity.y = 0;
    } else if (this.position.y > maxY) {
      this.position.y = maxY;
      if (this.velocity.y > 0) this.velocity.y = 0;
    }
  }

  render(ctx, isControlled = true) {
    const hoverOffset = Math.sin(this.animTime * 3.2) * 1.5;

    ctx.save();
    ctx.translate(this.position.x, this.position.y + hoverOffset);

    if (isControlled) {
      const pulse = 0.5 + 0.3 * Math.sin(this.animTime * 4);
      ctx.strokeStyle = `rgba(125, 211, 252, ${pulse * 0.45})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.rotate(this.angle);

    this._renderThruster(ctx);
    this._renderHull(ctx);
    this._renderCockpit(ctx);
    this._renderWingLights(ctx);

    ctx.restore();
  }

  _renderThruster(ctx) {
    const flicker = 0.85 + 0.15 * Math.sin(this.animTime * 42) + 0.08 * Math.cos(this.animTime * 27);
    const flameLength = (12 + 26 * this.thrustLevel) * flicker;
    const flameWidth = 6 + 4 * this.thrustLevel;

    // Outer plasma glow
    const outerGrad = ctx.createLinearGradient(-14, 0, -14 - flameLength, 0);
    outerGrad.addColorStop(0, "rgba(56, 189, 248, 0.95)");
    outerGrad.addColorStop(0.5, "rgba(14, 165, 233, 0.55)");
    outerGrad.addColorStop(1, "rgba(56, 189, 248, 0)");

    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(-13, -flameWidth);
    ctx.quadraticCurveTo(-14 - flameLength * 0.65, 0, -14 - flameLength, 0);
    ctx.quadraticCurveTo(-14 - flameLength * 0.65, 0, -13, flameWidth);
    ctx.closePath();
    ctx.fill();

    // Inner white-hot core
    const coreLength = flameLength * 0.55;
    ctx.fillStyle = "rgba(224, 242, 254, 0.92)";
    ctx.beginPath();
    ctx.moveTo(-13, -flameWidth * 0.42);
    ctx.lineTo(-13 - coreLength, 0);
    ctx.lineTo(-13, flameWidth * 0.42);
    ctx.closePath();
    ctx.fill();
  }

  _renderHull(ctx) {
    // Thruster nozzle
    ctx.fillStyle = "#334155";
    ctx.fillRect(-16, -6, 5, 12);

    // Swept main wings
    const wingGrad = ctx.createLinearGradient(-16, -22, 16, 22);
    wingGrad.addColorStop(0, "#475569");
    wingGrad.addColorStop(0.5, "#1e293b");
    wingGrad.addColorStop(1, "#0f172a");

    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(4, -7);
    ctx.lineTo(-14, -22);
    ctx.lineTo(-19, -18);
    ctx.lineTo(-12, -6);
    ctx.lineTo(-14, 0);
    ctx.lineTo(-12, 6);
    ctx.lineTo(-19, 18);
    ctx.lineTo(-14, 22);
    ctx.lineTo(4, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central fuselage spine
    const bodyGrad = ctx.createLinearGradient(-12, -7, 24, 7);
    bodyGrad.addColorStop(0, "#94a3b8");
    bodyGrad.addColorStop(0.5, "#cbd5e1");
    bodyGrad.addColorStop(1, "#64748b");

    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(26, 0);
    ctx.lineTo(6, -6);
    ctx.lineTo(-11, -5);
    ctx.lineTo(-13, 0);
    ctx.lineTo(-11, 5);
    ctx.lineTo(6, 6);
    ctx.closePath();
    ctx.fill();

    // Cyan trim accents
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-6, -13);
    ctx.lineTo(3, -7);
    ctx.moveTo(-6, 13);
    ctx.lineTo(3, 7);
    ctx.stroke();
  }

  _renderCockpit(ctx) {
    const canopyGrad = ctx.createLinearGradient(0, -4, 14, 4);
    canopyGrad.addColorStop(0, "#0284c7");
    canopyGrad.addColorStop(0.5, "#7dd3fc");
    canopyGrad.addColorStop(1, "#0369a1");

    ctx.fillStyle = canopyGrad;
    ctx.beginPath();
    ctx.ellipse(6, 0, 7.5, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Specular highlight
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.beginPath();
    ctx.ellipse(8, -1, 3, 1, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  _renderWingLights(ctx) {
    const pulse = 0.45 + 0.55 * Math.sin(this.animTime * 5);

    ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.beginPath();
    ctx.arc(-15, -19.5, 2, 0, Math.PI * 2);
    ctx.arc(-15, 19.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}
