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
        role: "GATE",
        x: width * 0.24,
        y: height * 0.32,
        radius: 23,
        activated: false,
        charge: 0,
      },
      {
        id: "BETA",
        role: "POWER",
        x: width * 0.76,
        y: height * 0.68,
        radius: 23,
        activated: false,
        charge: 0,
      },
    ];

    this.barrier = {
      x: width * 0.5,
      gateTop: height * 0.36,
      gateBottom: height * 0.64,
      height,
      gateOpen: false,
      active: true,
      damage: 22,
    };
  }

  reset(width, height) {
    this.init(width, height);
  }

  clampToBounds(width, height) {
    if (this.switches.length >= 2) {
      this.switches[0].x = clamp(width * 0.24, 48, width * 0.44);
      this.switches[0].y = clamp(height * 0.32, 48, height - 48);
      this.switches[1].x = clamp(width * 0.76, width * 0.56, width - 48);
      this.switches[1].y = clamp(height * 0.68, 48, height - 48);
    }
    if (this.barrier) {
      this.barrier.x = width * 0.5;
      this.barrier.gateTop = height * 0.36;
      this.barrier.gateBottom = height * 0.64;
      this.barrier.height = height;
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
      if (sw.activated) continue;

      let touching = false;
      for (const ship of ships) {
        if (!ship) continue;
        const dist = Math.hypot(ship.position.x - sw.x, ship.position.y - sw.y);
        if (dist <= ship.radius + sw.radius + 4) {
          touching = true;
          break;
        }
      }

      if (touching) {
        sw.charge = Math.min(1, sw.charge + dt * 2.5);
        if (sw.charge >= 1) {
          sw.activated = true;
          newlyActivated.push(sw);
        }
      } else {
        sw.charge = Math.max(0, sw.charge - dt * 1.4);
      }
    }

    if (this.barrier) {
      this.barrier.gateOpen = Boolean(this.switches[0]?.activated);
      this.barrier.active = !this.allActivated;
    }

    return newlyActivated;
  }

  resolveBarrierCollision(ship) {
    if (!this.barrier || !this.barrier.active || !ship) return null;

    const { x, gateTop, gateBottom, height, gateOpen } = this.barrier;
    const segments = gateOpen
      ? [
          { y1: 0, y2: gateTop },
          { y1: gateBottom, y2: height },
        ]
      : [{ y1: 0, y2: height }];

    for (const seg of segments) {
      const closestY = clamp(ship.position.y, seg.y1, seg.y2);
      const dx = ship.position.x - x;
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
          contactX: x,
          contactY: closestY,
        };
      }
    }

    return null;
  }

  render(ctx) {
    if (this.barrier) {
      this._renderConduits(ctx);
      this._renderBarrier(ctx);
    }

    for (const sw of this.switches) {
      this._renderSwitch(ctx, sw);
    }
  }

  _renderConduits(ctx) {
    const { x, gateTop, gateBottom } = this.barrier;
    const gateMidY = (gateTop + gateBottom) * 0.5;
    const alphaSw = this.switches[0];
    const betaSw = this.switches[1];

    ctx.save();
    ctx.setLineDash([5, 7]);
    ctx.lineWidth = 1.5;

    if (alphaSw) {
      ctx.strokeStyle = alphaSw.activated
        ? "rgba(52, 211, 153, 0.45)"
        : "rgba(251, 191, 36, 0.25)";
      ctx.beginPath();
      ctx.moveTo(alphaSw.x, alphaSw.y);
      ctx.lineTo(x, gateMidY);
      ctx.stroke();
    }

    if (betaSw) {
      ctx.strokeStyle = betaSw.activated
        ? "rgba(52, 211, 153, 0.45)"
        : "rgba(244, 63, 94, 0.25)";
      ctx.beginPath();
      ctx.moveTo(betaSw.x, betaSw.y);
      ctx.lineTo(x, gateBottom);
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderBarrier(ctx) {
    const { x, gateTop, gateBottom, height, gateOpen, active } = this.barrier;
    ctx.save();

    const segments = gateOpen
      ? [
          { y1: 0, y2: gateTop },
          { y1: gateBottom, y2: height },
        ]
      : [{ y1: 0, y2: height }];

    if (active) {
      const flicker = 0.7 + 0.3 * Math.sin(this.animTime * 18);
      for (const seg of segments) {
        ctx.strokeStyle = `rgba(244, 63, 94, ${0.42 * flicker})`;
        ctx.lineWidth = 10;
        ctx.shadowColor = "#f43f5e";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.moveTo(x, seg.y1);
        ctx.lineTo(x, seg.y2);
        ctx.stroke();

        ctx.strokeStyle = "#ffe4e6";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(x, seg.y1);
        ctx.lineTo(x, seg.y2);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = "rgba(52, 211, 153, 0.2)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Gate pylons
    for (const py of [gateTop, gateBottom]) {
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = gateOpen ? "#34d399" : "#fb7185";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, py, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  _renderSwitch(ctx, sw) {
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

    // Charge progress arc when activating
    if (!sw.activated && sw.charge > 0) {
      ctx.strokeStyle = "#34d399";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, sw.radius + 5, -Math.PI * 0.5, -Math.PI * 0.5 + sw.charge * Math.PI * 2);
      ctx.stroke();
    }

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
    const label = sw.activated
      ? `${sw.id} ACTIVE`
      : sw.role === "GATE"
        ? `SWITCH ${sw.id} (OPEN GATE)`
        : `SWITCH ${sw.id} (SHUTDOWN)`;
    ctx.fillText(label, sw.x, sw.y + sw.radius + 15);
    ctx.restore();
  }
}
