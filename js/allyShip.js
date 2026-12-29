import { clamp, lerp, lerpAngle, vec2 } from "./utils.js";

export class AllyShip {
  constructor(x = 0, y = 0, options = {}) {
    this.position = vec2(x, y);
    this.velocity = vec2(options.vx ?? 14, options.vy ?? -10);
    this.angle = options.angle ?? 0;
    this.targetAngle = this.angle;

    this.id = options.id ?? "SHUTTLE";
    this.label = options.label ?? this.id;
    this.accentColor = options.accentColor ?? "#fbbf24";
    this.glowRgb = options.glowRgb ?? "251, 191, 36";

    this.radius = options.radius ?? 22;
    this.mass = options.mass ?? 1.35;
    this.thrustPower = 980;
    this.drag = 2.4;
    this.ambientDrag = 0.35;
    this.maxSpeed = 380;
    this.turnSpeed = 10;

    this.thrustLevel = 0;
    this.animTime = 0;
  }

  setPosition(x, y) {
    this.position.x = x;
    this.position.y = y;
  }

  update(dt, input, bounds, isTethered = false) {
    this.animTime += dt;

    const move = input ? input.getMovementVector(this.position) : { x: 0, y: 0, active: false };
    const moveMag = Math.hypot(move.x, move.y);
    const isThrusting = move.active && moveMag > 0.01;

    if (isThrusting) {
      this.velocity.x += move.x * this.thrustPower * dt;
      this.velocity.y += move.y * this.thrustPower * dt;
      this.targetAngle = Math.atan2(move.y, move.x);
    } else if (!input && !isTethered) {
      this.velocity.x += Math.cos(this.animTime * 0.6) * 8 * dt;
      this.velocity.y += Math.sin(this.animTime * 0.45) * 8 * dt;
    }

    const activeDrag = input || isTethered ? this.drag : this.ambientDrag;
    const dragFactor = Math.exp(-activeDrag * dt);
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

    if (isThrusting) {
      this.angle = lerpAngle(this.angle, this.targetAngle, clamp(this.turnSpeed * dt, 0, 1));
    } else if (speed > 10) {
      const velAngle = Math.atan2(this.velocity.y, this.velocity.x);
      this.angle = lerpAngle(this.angle, velAngle, clamp(5 * dt, 0, 1));
    } else if (!input) {
      this.angle += 0.15 * dt;
    }

    const targetThrust = isThrusting ? clamp(moveMag, 0.35, 1) : 0.1;
    this.thrustLevel = lerp(this.thrustLevel, targetThrust, clamp(12 * dt, 0, 1));

    this.clampToBounds(bounds, Boolean(input));
  }

  clampToBounds(bounds, rigid = false) {
    if (!bounds) return;
    const pad = this.radius + 12;
    const minX = pad;
    const maxX = Math.max(pad, bounds.width - pad);
    const minY = pad;
    const maxY = Math.max(pad, bounds.height - pad);

    if (this.position.x < minX) {
      this.position.x = minX;
      if (this.velocity.x < 0) this.velocity.x = rigid ? 0 : Math.abs(this.velocity.x) * 0.7;
    } else if (this.position.x > maxX) {
      this.position.x = maxX;
      if (this.velocity.x > 0) this.velocity.x = rigid ? 0 : -Math.abs(this.velocity.x) * 0.7;
    }

    if (this.position.y < minY) {
      this.position.y = minY;
      if (this.velocity.y < 0) this.velocity.y = rigid ? 0 : Math.abs(this.velocity.y) * 0.7;
    } else if (this.position.y > maxY) {
      this.position.y = maxY;
      if (this.velocity.y > 0) this.velocity.y = rigid ? 0 : -Math.abs(this.velocity.y) * 0.7;
    }
  }

  render(ctx, inRange, isTethered, isControlled = false, isHighlighted = false) {
    ctx.save();
    ctx.translate(this.position.x, this.position.y);

    // Active pilot or tether/range lock ring
    if (isControlled || isTethered || inRange) {
      const pulse = 0.65 + 0.35 * Math.sin(this.animTime * 5);
      ctx.save();
      if (isControlled) {
        ctx.strokeStyle = `rgba(125, 211, 252, ${0.8 * pulse})`;
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = isTethered
          ? `rgba(56, 189, 248, ${0.75 * pulse})`
          : `rgba(${this.glowRgb}, ${(isHighlighted ? 0.85 : 0.45) * pulse})`;
        ctx.lineWidth = isHighlighted || isTethered ? 1.8 : 1.2;
        ctx.setLineDash([6, 5]);
      }
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 11, this.animTime * 0.8, this.animTime * 0.8 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(this.angle);

    // Ion exhaust glow scales with thrust when piloted
    const flameLen = 8 + 18 * this.thrustLevel;
    const exhaustGrad = ctx.createLinearGradient(-14, 0, -14 - flameLen, 0);
    exhaustGrad.addColorStop(0, `rgba(${this.glowRgb}, 0.9)`);
    exhaustGrad.addColorStop(1, `rgba(${this.glowRgb}, 0)`);
    ctx.fillStyle = exhaustGrad;
    ctx.beginPath();
    ctx.moveTo(-13, -4.5);
    ctx.lineTo(-14 - flameLen, 0);
    ctx.lineTo(-13, 4.5);
    ctx.closePath();
    ctx.fill();

    // Hull / cargo pod wings
    const hullGrad = ctx.createLinearGradient(-16, -18, 18, 18);
    hullGrad.addColorStop(0, "#78716c");
    hullGrad.addColorStop(0.5, "#334155");
    hullGrad.addColorStop(1, "#1e293b");

    ctx.fillStyle = hullGrad;
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(10, -10);
    ctx.lineTo(-10, -17);
    ctx.lineTo(-16, -12);
    ctx.lineTo(-13, -5);
    ctx.lineTo(-13, 5);
    ctx.lineTo(-16, 12);
    ctx.lineTo(-10, 17);
    ctx.lineTo(10, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent stripes
    ctx.strokeStyle = this.accentColor;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -11);
    ctx.lineTo(4, -7);
    ctx.moveTo(-6, 11);
    ctx.lineTo(4, 7);
    ctx.stroke();

    // Cockpit / sensor dome
    const domeGrad = ctx.createLinearGradient(0, -4, 12, 4);
    domeGrad.addColorStop(0, this.accentColor);
    domeGrad.addColorStop(0.5, "#f8fafc");
    domeGrad.addColorStop(1, "#334155");

    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.ellipse(5, 0, 6.5, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tether docking port indicator
    ctx.fillStyle = isTethered ? "#38bdf8" : this.accentColor;
    ctx.beginPath();
    ctx.arc(-4, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Subtle craft callsign label
    ctx.save();
    ctx.fillStyle = isTethered ? "#7dd3fc" : isHighlighted ? "#fde68a" : "rgba(148, 163, 184, 0.7)";
    ctx.font = "600 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(this.label, this.position.x, this.position.y + this.radius + 22);
    ctx.restore();
  }
}
