import { clamp, lerpAngle, vec2 } from "./utils.js";

export class AllyShip {
  constructor(x = 0, y = 0) {
    this.position = vec2(x, y);
    this.velocity = vec2(18, -12);
    this.angle = 0;

    this.radius = 22;
    this.drag = 1.6;
    this.maxSpeed = 420;
    this.animTime = 0;
  }

  setPosition(x, y) {
    this.position.x = x;
    this.position.y = y;
  }

  update(dt, bounds, isTethered) {
    this.animTime += dt;

    // Gentle orbital drift when untethered; damped inertial motion when tethered
    const activeDrag = isTethered ? this.drag : 0.35;
    const dragFactor = Math.exp(-activeDrag * dt);
    this.velocity.x *= dragFactor;
    this.velocity.y *= dragFactor;

    if (!isTethered) {
      // Subtle ambient drift so the craft feels alive in space
      this.velocity.x += Math.cos(this.animTime * 0.6) * 8 * dt;
      this.velocity.y += Math.sin(this.animTime * 0.45) * 8 * dt;
    }

    const speed = Math.hypot(this.velocity.x, this.velocity.y);
    if (speed > this.maxSpeed) {
      const scale = this.maxSpeed / speed;
      this.velocity.x *= scale;
      this.velocity.y *= scale;
    }

    this.position.x += this.velocity.x * dt;
    this.position.y += this.velocity.y * dt;

    if (speed > 8) {
      const targetAngle = Math.atan2(this.velocity.y, this.velocity.x);
      this.angle = lerpAngle(this.angle, targetAngle, clamp(5 * dt, 0, 1));
    } else {
      this.angle += 0.15 * dt;
    }

    if (bounds) {
      const pad = this.radius + 14;
      const minX = pad;
      const maxX = Math.max(pad, bounds.width - pad);
      const minY = pad;
      const maxY = Math.max(pad, bounds.height - pad);

      if (this.position.x < minX) {
        this.position.x = minX;
        this.velocity.x = Math.abs(this.velocity.x) * 0.7;
      } else if (this.position.x > maxX) {
        this.position.x = maxX;
        this.velocity.x = -Math.abs(this.velocity.x) * 0.7;
      }

      if (this.position.y < minY) {
        this.position.y = minY;
        this.velocity.y = Math.abs(this.velocity.y) * 0.7;
      } else if (this.position.y > maxY) {
        this.position.y = maxY;
        this.velocity.y = -Math.abs(this.velocity.y) * 0.7;
      }
    }
  }

  render(ctx, inRange, isTethered) {
    ctx.save();
    ctx.translate(this.position.x, this.position.y);

    // Proximity or tethered lock ring
    if (isTethered || inRange) {
      const pulse = 0.65 + 0.35 * Math.sin(this.animTime * 5);
      ctx.save();
      ctx.strokeStyle = isTethered
        ? `rgba(56, 189, 248, ${0.75 * pulse})`
        : `rgba(251, 191, 36, ${0.7 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 11, this.animTime * 0.8, this.animTime * 0.8 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.rotate(this.angle);

    // Subtle ion glow at rear
    const glowAlpha = 0.35 + 0.2 * Math.sin(this.animTime * 6);
    ctx.fillStyle = `rgba(251, 191, 36, ${glowAlpha})`;
    ctx.beginPath();
    ctx.arc(-15, 0, 5, 0, Math.PI * 2);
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

    // Amber accent stripes
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-6, -11);
    ctx.lineTo(4, -7);
    ctx.moveTo(-6, 11);
    ctx.lineTo(4, 7);
    ctx.stroke();

    // Cockpit / sensor dome
    const domeGrad = ctx.createLinearGradient(0, -4, 12, 4);
    domeGrad.addColorStop(0, "#d97706");
    domeGrad.addColorStop(0.5, "#fde68a");
    domeGrad.addColorStop(1, "#b45309");

    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.ellipse(5, 0, 6.5, 3.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tether docking port indicator
    ctx.fillStyle = isTethered ? "#38bdf8" : "#fbbf24";
    ctx.beginPath();
    ctx.arc(-4, 0, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
