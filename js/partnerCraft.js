import { clamp, lerpAngle, vec2 } from "./utils.js";

export class PartnerCraft {
  constructor(x = 0, y = 0) {
    this.position = vec2(x, y);
    this.velocity = vec2(18, -12);
    this.angle = 0;
    this.targetAngle = 0;

    this.radius = 24;
    this.drag = 1.6;
    this.maxSpeed = 360;
    this.animTime = 0;
  }

  setPosition(x, y) {
    this.position.x = x;
    this.position.y = y;
  }

  getTetherPoint() {
    return {
      x: this.position.x + Math.cos(this.angle) * 16,
      y: this.position.y + Math.sin(this.angle) * 16,
    };
  }

  update(dt, bounds, isTethered) {
    this.animTime += dt;

    // Gentle autonomous station-keeping drift when untethered
    if (!isTethered) {
      this.velocity.x += Math.cos(this.animTime * 0.45) * 14 * dt;
      this.velocity.y += Math.sin(this.animTime * 0.6) * 14 * dt;
    }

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

    if (bounds) {
      const pad = this.radius + 14;
      const minX = pad;
      const maxX = Math.max(pad, bounds.width - pad);
      const minY = pad;
      const maxY = Math.max(pad, bounds.height - pad);

      if (this.position.x < minX) {
        this.position.x = minX;
        this.velocity.x = Math.abs(this.velocity.x) * 0.5;
      } else if (this.position.x > maxX) {
        this.position.x = maxX;
        this.velocity.x = -Math.abs(this.velocity.x) * 0.5;
      }

      if (this.position.y < minY) {
        this.position.y = minY;
        this.velocity.y = Math.abs(this.velocity.y) * 0.5;
      } else if (this.position.y > maxY) {
        this.position.y = maxY;
        this.velocity.y = -Math.abs(this.velocity.y) * 0.5;
      }
    }

    if (speed > 8) {
      this.targetAngle = Math.atan2(this.velocity.y, this.velocity.x);
    }
    this.angle = lerpAngle(this.angle, this.targetAngle, clamp(5 * dt, 0, 1));
  }

  render(ctx, isTethered) {
    const hoverOffset = Math.sin(this.animTime * 2.6 + 1.2) * 1.4;

    ctx.save();
    ctx.translate(this.position.x, this.position.y + hoverOffset);
    ctx.rotate(this.angle);

    this._renderHull(ctx, isTethered);
    this._renderBeacon(ctx, isTethered);

    ctx.restore();
  }

  _renderHull(ctx, isTethered) {
    // Cargo/utility pod silhouette with amber/emerald trim
    const bodyGrad = ctx.createLinearGradient(-18, -14, 18, 14);
    bodyGrad.addColorStop(0, "#475569");
    bodyGrad.addColorStop(0.5, "#334155");
    bodyGrad.addColorStop(1, "#1e293b");

    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = isTethered ? "#34d399" : "#94a3b8";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(18, -7);
    ctx.lineTo(18, 7);
    ctx.lineTo(6, 15);
    ctx.lineTo(-14, 15);
    ctx.lineTo(-20, 7);
    ctx.lineTo(-20, -7);
    ctx.lineTo(-14, -15);
    ctx.lineTo(6, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Solar/stabilizer fins
    ctx.fillStyle = "#0f172a";
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 1.2;
    ctx.fillRect(-10, -21, 14, 5);
    ctx.strokeRect(-10, -21, 14, 5);
    ctx.fillRect(-10, 16, 14, 5);
    ctx.strokeRect(-10, 16, 14, 5);

    // Viewport
    ctx.fillStyle = isTethered ? "#6ee7b7" : "#fbbf24";
    ctx.beginPath();
    ctx.ellipse(5, 0, 5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Front tether docking clamp
    ctx.fillStyle = isTethered ? "#34d399" : "#cbd5e1";
    ctx.beginPath();
    ctx.arc(16, 0, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  _renderBeacon(ctx, isTethered) {
    const pulse = 0.45 + 0.55 * Math.sin(this.animTime * (isTethered ? 7 : 3.5));
    ctx.fillStyle = isTethered
      ? `rgba(52, 211, 153, ${pulse})`
      : `rgba(251, 191, 36, ${pulse})`;
    ctx.beginPath();
    ctx.arc(-13, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
