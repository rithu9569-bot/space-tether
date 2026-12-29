import { clamp, lerp, lerpAngle, vec2 } from "./utils.js";

export class Spaceship {
  constructor(x = 0, y = 0) {
    this.position = vec2(x, y);
    this.velocity = vec2(0, 0);
    this.angle = -Math.PI * 0.5; // Facing up
    this.targetAngle = this.angle;

    this.radius = 22;
    this.thrustPower = 620;
    this.maxSpeed = 420;
    this.damping = 0.985;
    this.turnSpeed = 10;

    this.thrustLevel = 0;
    this.animTime = 0;
  }

  setPosition(x, y) {
    this.position.x = x;
    this.position.y = y;
  }

  update(dt, input, bounds) {
    this.animTime += dt;

    let moveX = 0;
    let moveY = 0;

    if (input) {
      if (input.isPressed("KeyW") || input.isPressed("ArrowUp")) moveY -= 1;
      if (input.isPressed("KeyS") || input.isPressed("ArrowDown")) moveY += 1;
      if (input.isPressed("KeyA") || input.isPressed("ArrowLeft")) moveX -= 1;
      if (input.isPressed("KeyD") || input.isPressed("ArrowRight")) moveX += 1;

      if (moveX === 0 && moveY === 0 && input.pointer.down) {
        const dx = input.pointer.worldX - this.position.x;
        const dy = input.pointer.worldY - this.position.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
          moveX = dx / dist;
          moveY = dy / dist;
        }
      }
    }

    const inputMag = Math.hypot(moveX, moveY);
    const isThrusting = inputMag > 0.01;

    if (isThrusting) {
      const nx = moveX / inputMag;
      const ny = moveY / inputMag;
      this.velocity.x += nx * this.thrustPower * dt;
      this.velocity.y += ny * this.thrustPower * dt;
      this.targetAngle = Math.atan2(ny, nx);
    } else if (input && (input.pointer.worldX !== 0 || input.pointer.worldY !== 0)) {
      const dx = input.pointer.worldX - this.position.x;
      const dy = input.pointer.worldY - this.position.y;
      if (Math.hypot(dx, dy) > 8) {
        this.targetAngle = Math.atan2(dy, dx);
      }
    }

    // Clamp max speed and apply subtle space drag
    const speed = Math.hypot(this.velocity.x, this.velocity.y);
    if (speed > this.maxSpeed) {
      const scale = this.maxSpeed / speed;
      this.velocity.x *= scale;
      this.velocity.y *= scale;
    }

    const frameDamping = Math.pow(this.damping, dt * 60);
    this.velocity.x *= frameDamping;
    this.velocity.y *= frameDamping;

    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;

    // Keep ship within logical screen bounds
    if (bounds) {
      const pad = this.radius + 8;
      if (this.position.x < pad) {
        this.position.x = pad;
        this.velocity.x = Math.max(0, this.velocity.x * -0.3);
      } else if (this.position.x > bounds.width - pad) {
        this.position.x = bounds.width - pad;
        this.velocity.x = Math.min(0, this.velocity.x * -0.3);
      }

      if (this.position.y < pad) {
        this.position.y = pad;
        this.velocity.y = Math.max(0, this.velocity.y * -0.3);
      } else if (this.position.y > bounds.height - pad) {
        this.position.y = bounds.height - pad;
        this.velocity.y = Math.min(0, this.velocity.y * -0.3);
      }
    }

    // Smooth rotation and thrust animation state
    this.angle = lerpAngle(this.angle, this.targetAngle, clamp(this.turnSpeed * dt, 0, 1));
    const targetThrust = isThrusting ? 1 : 0.15;
    this.thrustLevel = lerp(this.thrustLevel, targetThrust, clamp(12 * dt, 0, 1));
  }

  render(ctx) {
    const hoverOffset = Math.sin(this.animTime * 3.2) * 1.5;

    ctx.save();
    ctx.translate(this.position.x, this.position.y + hoverOffset);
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
