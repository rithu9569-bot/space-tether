import { clamp } from "./utils.js";

export class CollectibleManager {
  constructor() {
    this.items = [];
    this.particles = [];
    this.popups = [];
    this.respawnQueue = [];
    this.animTime = 0;
  }

  init(width, height, safeZones = []) {
    this.items = [];
    this.particles = [];
    this.popups = [];
    this.respawnQueue = [];

    const specs = [
      { kind: "cell", value: 10, radius: 12 },
      { kind: "cell", value: 10, radius: 12 },
      { kind: "cell", value: 10, radius: 12 },
      { kind: "cell", value: 10, radius: 12 },
      { kind: "core", value: 25, radius: 15 },
      { kind: "core", value: 25, radius: 15 },
    ];

    for (const spec of specs) {
      this.items.push(this._createItem(spec, width, height, safeZones));
    }
  }

  _createItem(spec, width, height, safeZones = []) {
    const pad = 48;
    const minX = pad;
    const maxX = Math.max(pad + 10, width - pad);
    const minY = pad;
    const maxY = Math.max(pad + 10, height - pad);

    let x = minX + Math.random() * (maxX - minX);
    let y = minY + Math.random() * (maxY - minY);

    for (let attempt = 0; attempt < 20; attempt++) {
      const cx = minX + Math.random() * (maxX - minX);
      const cy = minY + Math.random() * (maxY - minY);
      const tooClose = safeZones.some((z) => Math.hypot(cx - z.x, cy - z.y) < 90);
      if (!tooClose) {
        x = cx;
        y = cy;
        break;
      }
    }

    return {
      kind: spec.kind,
      value: spec.value,
      radius: spec.radius,
      x,
      y,
      phase: Math.random() * Math.PI * 2,
    };
  }

  clampToBounds(width, height) {
    for (const item of this.items) {
      const pad = item.radius + 16;
      item.x = clamp(item.x, pad, Math.max(pad, width - pad));
      item.y = clamp(item.y, pad, Math.max(pad, height - pad));
    }
  }

  update(dt, bounds, collectors = [], canCollect = true) {
    this.animTime += dt;
    let collectedValue = 0;

    // Respawn collected resources after delay
    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      const entry = this.respawnQueue[i];
      entry.timer -= dt;
      if (entry.timer <= 0) {
        const safe = collectors.map((c) => c.position);
        this.items.push(this._createItem(entry.spec, bounds.width, bounds.height, safe));
        this.respawnQueue.splice(i, 1);
      }
    }

    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];

      // Gentle magnetic pull & collection check against active/tethered craft
      let collectedBy = null;
      if (canCollect) {
        for (const ship of collectors) {
          if (!ship) continue;
          const dx = ship.position.x - item.x;
          const dy = ship.position.y - item.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          const collectDist = ship.radius + item.radius + 6;
          const magnetDist = 92;

          if (dist <= collectDist) {
            collectedBy = ship;
            break;
          } else if (dist < magnetDist) {
            const pull = (1 - dist / magnetDist) * 210 * dt;
            item.x += (dx / dist) * pull;
            item.y += (dy / dist) * pull;
          }
        }
      }

      if (collectedBy) {
        collectedValue += item.value;
        this._spawnCollectBurst(item);
        this.respawnQueue.push({
          timer: 4.5,
          spec: { kind: item.kind, value: item.value, radius: item.radius },
        });
        this.items.splice(i, 1);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.y += pop.vy * dt;
      pop.life -= dt;
      if (pop.life <= 0) this.popups.splice(i, 1);
    }

    return collectedValue;
  }

  _spawnCollectBurst(item) {
    const color = item.kind === "core" ? "#fde047" : "#34d399";
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.3;
      const speed = 55 + Math.random() * 95;
      this.particles.push({
        x: item.x,
        y: item.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.32 + Math.random() * 0.2,
        maxLife: 0.52,
        color,
      });
    }

    this.popups.push({
      x: item.x,
      y: item.y - 10,
      vy: -38,
      text: `+${item.value} EN`,
      color,
      life: 0.8,
      maxLife: 0.8,
    });
  }

  render(ctx) {
    for (const item of this.items) {
      const bob = Math.sin(this.animTime * 3.2 + item.phase) * 3;
      const pulse = 0.85 + 0.15 * Math.sin(this.animTime * 5 + item.phase);
      const isCore = item.kind === "core";
      const glowColor = isCore ? "250, 204, 21" : "52, 211, 153";
      const strokeColor = isCore ? "#fde047" : "#6ee7b7";

      ctx.save();
      ctx.translate(item.x, item.y + bob);

      // Outer aura
      const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, item.radius * 1.9 * pulse);
      aura.addColorStop(0, `rgba(${glowColor}, 0.45)`);
      aura.addColorStop(1, `rgba(${glowColor}, 0)`);
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, item.radius * 1.9 * pulse, 0, Math.PI * 2);
      ctx.fill();

      // Rotating crystal diamond
      ctx.rotate(this.animTime * (isCore ? 1.8 : 1.2) + item.phase);
      const r = item.radius * 0.85;
      ctx.fillStyle = isCore ? "rgba(250, 204, 21, 0.35)" : "rgba(52, 211, 153, 0.32)";
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.78, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bright inner core
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, isCore ? 3.2 : 2.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }

    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    for (const pop of this.popups) {
      ctx.save();
      ctx.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
      ctx.font = "700 13px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }
  }
}
