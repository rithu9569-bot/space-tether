import { clamp } from "./utils.js";

export class SwitchManager {
  constructor() {
    this.switches = [];
    this.barrier = null;
    this.animTime = 0;
  }

  init(width, height) {
    this.switches = [
      {
        id: "ALPHA",
        x: width * 0.22,
        y: height * 0.34,
        radius: 22,
        activated: false,
        pulse: 0,
      },
      {
        id: "BETA",
        x: width * 0.78,
        y: height * 0.66,
        radius: 22,
        activated: false,
        pulse: 0,
      },
    ];

    this.barrier = {
      x1: width * 0.5,
      y1: height * 0.22,
      x2: width * 0.5,
      y2: height * 0.78,
      active: true,
      damage: 22,
    };
  }

  reset(width, height) {
    this.init(width, height);
  }

  clampToBounds(width, height) {
    if (this.switches.length >= 2) {
      this.switches[0].x = clamp(width * 0.22, 48, width - 48);
      this.switches[0].y = clamp(height * 0.34, 48, height - 48);
      this.switches[1].x = clamp(width * 0.78, 48, width - 48);
      this.switches[1].y = clamp(height * 0.66, 48, height - 48);
    }
    if (this.barrier) {
      this.barrier.x1 = width * 0.5;
      this.barrier.y1 = height * 0.22;
      this.barrier.x2 = width * 0.5;
      this.barrier.y2 = height * 0.78;
    }
  }

  get activatedCount() {
    return this.switches.filter((s) => s.activated).length;
  }

  get allActivated() {
    return this.switches.length > 0 && this.switches.every((s) => s.activated);
  }

  update(dt, ships = []) {
    this.animTime += dt;
    const newlyActivated = [];

    for (const sw of this.switches) {
      if (sw.activated) {
        sw.pulse = Math.min(1, sw.pulse + dt * 3);
        continue;
      }

      for (const ship of ships) {
        if (!ship) continue;
        const dist = Math.hypot(ship.position.x - sw.x, ship.position.y - sw.y);
        if (dist <= ship.radius + sw.radius) {
          sw.activated = true;
          sw.pulse = 0.1;
          newlyActivated.push(sw);
          break;
        }
      }
    }

    if (this.barrier) {
      this.barrier.active = !this.allActivated;
    }

    return newlyActivated;
  }

  resolveBarrierCollision(ship) {
    if (!this.barrier || !this.barrier.active || !ship) return null;

    const { x1, y1, x2, y2 } = this.barrier;
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy || 1;
    const t = clamp(((ship.position.x - x1) * vx + (ship.position.y - y1) * vy) / lenSq, 0, 1);

    const closestX = x1 + t * vx;
    const closestY = y1 + t * vy;
    const dx = ship.position.x - closestX;
    const dy = ship.position.y - closestY;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const minDist = ship.radius + 7;

    if (dist < minDist) {
      const nx = dx / dist;
      const ny = dy / dist;
      const overlap = minDist - dist;
      ship.position.x += nx * overlap;
      ship.position.y += ny * overlap;
      ship.velocity.x = nx * 240;
      ship.velocity.y = ny * 240;

      return {
        damage: this.barrier.damage,
        contactX: closestX,
        contactY: closestY,
      };
    }

    return null;
  }

  render(ctx) {
    // Render laser barrier between pylons
    if (this.barrier) {
      const { x1, y1, x2, y2, active } = this.barrier;
      ctx.save();
      if (active) {
        const flicker = 0.7 + 0.3 * Math.sin(this.animTime * 18);
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.45 * flicker})`;
        ctx.lineWidth = 10;
        ctx.shadowColor = "#f43f5e";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        ctx.strokeStyle = "#ffe4e6";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      } else {
        ctx.strokeStyle = "rgba(52, 211, 153, 0.25)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Pylon endpoints
      for (const pt of [{ x: x1, y: y1 }, { x: x2, y: y2 }]) {
        ctx.fillStyle = "#1e293b";
        ctx.strokeStyle = active ? "#fb7185" : "#34d399";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Render Alpha / Beta environment switches
    for (const sw of this.switches) {
      const pulse = 0.75 + 0.25 * Math.sin(this.animTime * 4);
      const color = sw.activated ? "52, 211, 153" : "251, 191, 36";
      const hexColor = sw.activated ? "#34d399" : "#fbbf24";

      ctx.save();
      ctx.translate(sw.x, sw.y);

      ctx.strokeStyle = `rgba(${color}, ${0.65 * pulse})`;
      ctx.fillStyle = `rgba(${color}, ${sw.activated ? 0.22 : 0.1})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner rotating ring
      ctx.rotate(this.animTime * (sw.activated ? 2.2 : 0.9));
      ctx.strokeStyle = hexColor;
      ctx.lineWidth = 1.8;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius * 0.65, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.restore();

      ctx.save();
      ctx.fillStyle = hexColor;
      ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(
        sw.activated ? `${sw.id} ONLINE` : `SWITCH ${sw.id}`,
        sw.x,
        sw.y + sw.radius + 14
      );
      ctx.restore();
    }
  }
}
