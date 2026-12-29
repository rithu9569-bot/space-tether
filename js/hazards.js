import { clamp } from "./utils.js";

function createAsteroidShape(vertexCount, radius) {
  const points = [];
  for (let i = 0; i < vertexCount; i++) {
    const angle = (i / vertexCount) * Math.PI * 2;
    const jitter = 0.72 + Math.random() * 0.42;
    points.push({
      x: Math.cos(angle) * radius * jitter,
      y: Math.sin(angle) * radius * jitter,
    });
  }
  return points;
}

export class HazardManager {
  constructor() {
    this.hazards = [];
    this.sparks = [];
    this.animTime = 0;
  }

  init(width, height, safeZones = [], level = 1) {
    this.hazards = [];
    this.sparks = [];

    const baseSpecs = [
      { type: "asteroid", radius: 26, damage: 20, speed: 24 },
      { type: "asteroid", radius: 20, damage: 18, speed: 30 },
      { type: "asteroid", radius: 32, damage: 24, speed: 18 },
      { type: "debris", radius: 18, damage: 15, speed: 34 },
      { type: "debris", radius: 16, damage: 15, speed: 38 },
      { type: "plasma", radius: 22, damage: 30, speed: 16 },
      { type: "plasma", radius: 19, damage: 28, speed: 20 },
    ];

    const extraLevel2Specs =
      level >= 2
        ? [
            { type: "asteroid", radius: 28, damage: 24, speed: 32 },
            { type: "debris", radius: 17, damage: 18, speed: 46 },
            { type: "plasma", radius: 23, damage: 32, speed: 24 },
          ]
        : [];

    const specs = [...baseSpecs, ...extraLevel2Specs];

    for (const spec of specs) {
      const pos = this._findSafePosition(width, height, spec.radius + 50, safeZones);
      const dirAngle = Math.random() * Math.PI * 2;

      const hazard = {
        type: spec.type,
        x: pos.x,
        y: pos.y,
        vx: Math.cos(dirAngle) * spec.speed,
        vy: Math.sin(dirAngle) * spec.speed,
        radius: spec.radius,
        damage: spec.damage,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 1.6,
        phase: Math.random() * Math.PI * 2,
        vertices: spec.type === "asteroid" ? createAsteroidShape(9, spec.radius) : null,
      };

      this.hazards.push(hazard);
    }
  }

  _findSafePosition(width, height, margin, safeZones) {
    const pad = margin;
    const minX = pad;
    const maxX = Math.max(pad + 10, width - pad);
    const minY = pad;
    const maxY = Math.max(pad + 10, height - pad);

    for (let attempt = 0; attempt < 24; attempt++) {
      const x = minX + Math.random() * (maxX - minX);
      const y = minY + Math.random() * (maxY - minY);
      const tooClose = safeZones.some((zone) => Math.hypot(x - zone.x, y - zone.y) < 130);
      if (!tooClose) return { x, y };
    }
    return { x: minX + Math.random() * (maxX - minX), y: minY + Math.random() * (maxY - minY) };
  }

  clampToBounds(width, height) {
    for (const h of this.hazards) {
      const pad = h.radius + 12;
      h.x = clamp(h.x, pad, Math.max(pad, width - pad));
      h.y = clamp(h.y, pad, Math.max(pad, height - pad));
    }
  }

  update(dt, bounds) {
    this.animTime += dt;

    for (const h of this.hazards) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.angle += h.spin * dt;

      if (bounds) {
        const pad = h.radius + 10;
        if (h.x < pad) {
          h.x = pad;
          h.vx = Math.abs(h.vx);
        } else if (h.x > bounds.width - pad) {
          h.x = bounds.width - pad;
          h.vx = -Math.abs(h.vx);
        }

        if (h.y < pad) {
          h.y = pad;
          h.vy = Math.abs(h.vy);
        } else if (h.y > bounds.height - pad) {
          h.y = bounds.height - pad;
          h.vy = -Math.abs(h.vy);
        }
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) {
        this.sparks.splice(i, 1);
      }
    }
  }

  resolveShipCollision(ship) {
    if (!ship) return null;
    const shipHitRadius = ship.radius * 0.85;

    for (const h of this.hazards) {
      const dx = ship.position.x - h.x;
      const dy = ship.position.y - h.y;
      const dist = Math.hypot(dx, dy) || 0.0001;
      const minDist = shipHitRadius + h.radius;

      if (dist < minDist) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = minDist - dist;

        // Separate ship and hazard
        ship.position.x += nx * overlap * 0.85;
        ship.position.y += ny * overlap * 0.85;
        h.x -= nx * overlap * 0.15;
        h.y -= ny * overlap * 0.15;

        // Knockback impulse
        const knockback = 240;
        ship.velocity.x = nx * knockback;
        ship.velocity.y = ny * knockback;
        h.vx -= nx * 35;
        h.vy -= ny * 35;

        const contactX = h.x + nx * h.radius;
        const contactY = h.y + ny * h.radius;
        this._spawnImpactSparks(contactX, contactY, h.type);

        return {
          hazard: h,
          damage: h.damage,
          contactX,
          contactY,
        };
      }
    }

    return null;
  }

  _spawnImpactSparks(x, y, type) {
    const color = type === "plasma" ? "#fb7185" : type === "debris" ? "#fbbf24" : "#38bdf8";
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 140;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.25 + Math.random() * 0.25,
        maxLife: 0.5,
        color,
      });
    }
  }

  render(ctx) {
    for (const h of this.hazards) {
      if (h.type === "asteroid") {
        this._renderAsteroid(ctx, h);
      } else if (h.type === "debris") {
        this._renderDebris(ctx, h);
      } else {
        this._renderPlasmaHazard(ctx, h);
      }
    }

    for (const s of this.sparks) {
      ctx.save();
      ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _renderAsteroid(ctx, h) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);

    const grad = ctx.createRadialGradient(-h.radius * 0.3, -h.radius * 0.3, 2, 0, 0, h.radius);
    grad.addColorStop(0, "#94a3b8");
    grad.addColorStop(0.55, "#475569");
    grad.addColorStop(1, "#1e293b");

    ctx.fillStyle = grad;
    ctx.strokeStyle = "#64748b";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    h.vertices.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle crater details
    ctx.fillStyle = "rgba(15, 23, 42, 0.45)";
    ctx.beginPath();
    ctx.arc(-h.radius * 0.25, h.radius * 0.15, h.radius * 0.2, 0, Math.PI * 2);
    ctx.arc(h.radius * 0.28, -h.radius * 0.2, h.radius * 0.14, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderDebris(ctx, h) {
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);

    const r = h.radius;
    // Broken metallic hull plate / girder
    ctx.fillStyle = "#334155";
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.45);
    ctx.lineTo(r * 0.85, -r * 0.65);
    ctx.lineTo(r, r * 0.35);
    ctx.lineTo(-r * 0.3, r * 0.7);
    ctx.lineTo(-r * 0.9, r * 0.1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Hazard warning stripe
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.45, -r * 0.25);
    ctx.lineTo(r * 0.35, r * 0.15);
    ctx.stroke();

    // Exposed sparking node
    const blink = 0.4 + 0.6 * Math.abs(Math.sin(this.animTime * 6 + h.phase));
    ctx.fillStyle = `rgba(251, 191, 36, ${blink})`;
    ctx.beginPath();
    ctx.arc(r * 0.45, -r * 0.2, 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _renderPlasmaHazard(ctx, h) {
    const pulse = 0.85 + 0.15 * Math.sin(this.animTime * 4.5 + h.phase);

    ctx.save();
    ctx.translate(h.x, h.y);

    // Outer danger aura
    const aura = ctx.createRadialGradient(0, 0, h.radius * 0.2, 0, 0, h.radius * 1.45 * pulse);
    aura.addColorStop(0, "rgba(244, 63, 94, 0.65)");
    aura.addColorStop(0.55, "rgba(225, 29, 72, 0.22)");
    aura.addColorStop(1, "rgba(225, 29, 72, 0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, h.radius * 1.45 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Rotating containment prongs
    ctx.rotate(h.angle * 1.4);
    ctx.strokeStyle = "#fb7185";
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.88, a - 0.3, a + 0.3);
      ctx.stroke();
    }

    // Core
    ctx.fillStyle = "#ffe4e6";
    ctx.beginPath();
    ctx.arc(0, 0, h.radius * 0.38 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
