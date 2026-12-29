import { clamp, lerpAngle } from "./utils.js";

export class EnemyManager {
  constructor() {
    this.enemies = [];
    this.sparks = [];
    this.respawnQueue = [];
    this.animTime = 0;
  }

  init(width, height, safeZones = []) {
    this.enemies = [];
    this.sparks = [];
    this.respawnQueue = [];

    const specs = [
      { kind: "stalker", radius: 20, maxHealth: 80, speed: 155, damage: 20 },
      { kind: "orbiter", radius: 18, maxHealth: 60, speed: 135, damage: 16 },
      { kind: "stalker", radius: 20, maxHealth: 80, speed: 150, damage: 20 },
    ];

    for (const spec of specs) {
      this.enemies.push(this._createEnemy(spec, width, height, safeZones));
    }
  }

  _createEnemy(spec, width, height, safeZones = []) {
    const pos = this._findSafePosition(width, height, spec.radius + 40, safeZones);
    const angle = Math.random() * Math.PI * 2;
    return {
      kind: spec.kind,
      x: pos.x,
      y: pos.y,
      vx: Math.cos(angle) * 60,
      vy: Math.sin(angle) * 60,
      angle,
      radius: spec.radius,
      maxHealth: spec.maxHealth,
      health: spec.maxHealth,
      speed: spec.speed,
      damage: spec.damage,
      phase: Math.random() * Math.PI * 2,
      hitFlash: 0,
      aggro: false,
    };
  }

  _findSafePosition(width, height, margin, safeZones) {
    const minX = margin;
    const maxX = Math.max(margin + 10, width - margin);
    const minY = margin;
    const maxY = Math.max(margin + 10, height - margin);

    for (let attempt = 0; attempt < 24; attempt++) {
      const x = minX + Math.random() * (maxX - minX);
      const y = minY + Math.random() * (maxY - minY);
      const tooClose = safeZones.some((z) => Math.hypot(x - z.x, y - z.y) < 180);
      if (!tooClose) return { x, y };
    }
    return { x: minX + Math.random() * (maxX - minX), y: minY + Math.random() * (maxY - minY) };
  }

  clampToBounds(width, height) {
    for (const e of this.enemies) {
      const pad = e.radius + 12;
      e.x = clamp(e.x, pad, Math.max(pad, width - pad));
      e.y = clamp(e.y, pad, Math.max(pad, height - pad));
    }
  }

  update(dt, bounds, targetShip) {
    this.animTime += dt;

    // Handle respawns
    for (let i = this.respawnQueue.length - 1; i >= 0; i--) {
      const item = this.respawnQueue[i];
      item.timer -= dt;
      if (item.timer <= 0) {
        const safe = targetShip ? [targetShip.position] : [];
        this.enemies.push(this._createEnemy(item.spec, bounds.width, bounds.height, safe));
        this.respawnQueue.splice(i, 1);
      }
    }

    for (const e of this.enemies) {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);

      let desiredVx = e.vx;
      let desiredVy = e.vy;

      if (targetShip) {
        const dx = targetShip.position.x - e.x;
        const dy = targetShip.position.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;

        if (e.kind === "stalker") {
          e.aggro = dist < 380;
          if (e.aggro) {
            // Pursue player with slight sinusoidal weave
            const weave = Math.sin(this.animTime * 3.2 + e.phase) * 0.28;
            desiredVx = (nx - ny * weave) * e.speed;
            desiredVy = (ny + nx * weave) * e.speed;
          } else {
            const patrolAngle = this.animTime * 0.65 + e.phase;
            desiredVx = Math.cos(patrolAngle) * (e.speed * 0.55);
            desiredVy = Math.sin(patrolAngle) * (e.speed * 0.55);
          }
        } else {
          // Orbiter: circles around the player at ~190 units
          e.aggro = dist < 420;
          const orbitRadius = 190;
          const radialBias = clamp((dist - orbitRadius) / 140, -0.7, 0.7);
          const tx = -ny;
          const ty = nx;
          desiredVx = (tx + nx * radialBias) * e.speed;
          desiredVy = (ty + ny * radialBias) * e.speed;
        }
      }

      const steer = clamp(3.5 * dt, 0, 1);
      e.vx += (desiredVx - e.vx) * steer;
      e.vy += (desiredVy - e.vy) * steer;

      e.x += e.vx * dt;
      e.y += e.vy * dt;

      const speed = Math.hypot(e.vx, e.vy);
      if (speed > 8) {
        const targetAngle = Math.atan2(e.vy, e.vx);
        e.angle = lerpAngle(e.angle, targetAngle, clamp(8 * dt, 0, 1));
      }

      if (bounds) {
        const pad = e.radius + 10;
        if (e.x < pad) {
          e.x = pad;
          e.vx = Math.abs(e.vx);
        } else if (e.x > bounds.width - pad) {
          e.x = bounds.width - pad;
          e.vx = -Math.abs(e.vx);
        }
        if (e.y < pad) {
          e.y = pad;
          e.vy = Math.abs(e.vy);
        } else if (e.y > bounds.height - pad) {
          e.y = bounds.height - pad;
          e.vy = -Math.abs(e.vy);
        }
      }
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
  }

  resolveCollisions(activeShip, tetheredShip) {
    let playerHit = null;
    let defeatedCount = 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      // 1. Check tethered partner craft ramming/whipping the enemy (deals heavy damage to enemy)
      if (tetheredShip) {
        const dx = tetheredShip.position.x - e.x;
        const dy = tetheredShip.position.y - e.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const minDist = tetheredShip.radius * 0.85 + e.radius;

        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          e.x -= nx * overlap * 0.7;
          e.y -= ny * overlap * 0.7;
          tetheredShip.position.x += nx * overlap * 0.3;
          tetheredShip.position.y += ny * overlap * 0.3;

          const relSpeed = Math.hypot(tetheredShip.velocity.x - e.vx, tetheredShip.velocity.y - e.vy);
          const whipDamage = Math.round(clamp(20 + relSpeed * 0.14, 25, 50));
          e.vx -= nx * 220;
          e.vy -= ny * 220;
          e.health -= whipDamage;
          e.hitFlash = 0.25;
          this._spawnSparks(e.x + nx * e.radius, e.y + ny * e.radius, "#38bdf8", 10);

          if (e.health <= 0) {
            this._destroyEnemy(i);
            defeatedCount += 1;
            continue;
          }
        }
      }

      // 2. Check active player spacecraft collision
      if (activeShip) {
        const dx = activeShip.position.x - e.x;
        const dy = activeShip.position.y - e.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const minDist = activeShip.radius * 0.85 + e.radius;

        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          activeShip.position.x += nx * overlap * 0.65;
          activeShip.position.y += ny * overlap * 0.65;
          e.x -= nx * overlap * 0.35;
          e.y -= ny * overlap * 0.35;

          activeShip.velocity.x = nx * 230;
          activeShip.velocity.y = ny * 230;
          e.vx = -nx * 190;
          e.vy = -ny * 190;

          // Enemy also takes minor impact damage on collision
          e.health -= 20;
          e.hitFlash = 0.25;

          const contactX = e.x + nx * e.radius;
          const contactY = e.y + ny * e.radius;
          this._spawnSparks(contactX, contactY, "#fb7185", 12);

          if (!playerHit) {
            playerHit = { damage: e.damage, contactX, contactY };
          }

          if (e.health <= 0) {
            this._destroyEnemy(i);
            defeatedCount += 1;
          }
        }
      }
    }

    return { playerHit, defeatedCount };
  }

  _destroyEnemy(index) {
    const e = this.enemies[index];
    this._spawnSparks(e.x, e.y, "#f97316", 22);
    this.respawnQueue.push({
      timer: 3.5,
      spec: {
        kind: e.kind,
        radius: e.radius,
        maxHealth: e.maxHealth,
        speed: e.speed,
        damage: e.damage,
      },
    });
    this.enemies.splice(index, 1);
  }

  _spawnSparks(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 170;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.3 + Math.random() * 0.3,
        maxLife: 0.6,
        color,
      });
    }
  }

  render(ctx) {
    for (const e of this.enemies) {
      this._renderEnemy(ctx, e);
    }

    for (const s of this.sparks) {
      ctx.save();
      ctx.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  _renderEnemy(ctx, e) {
    ctx.save();
    ctx.translate(e.x, e.y);

    // Aggro warning ring
    if (e.aggro) {
      const pulse = 0.4 + 0.4 * Math.sin(this.animTime * 8 + e.phase);
      ctx.strokeStyle = `rgba(244, 63, 94, ${pulse})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.rotate(e.angle);

    // Animated crimson thruster flame
    const flicker = 0.8 + 0.25 * Math.sin(this.animTime * 36 + e.phase);
    const flameLen = (e.aggro ? 22 : 13) * flicker;
    const flameGrad = ctx.createLinearGradient(-12, 0, -12 - flameLen, 0);
    flameGrad.addColorStop(0, "rgba(251, 113, 133, 0.95)");
    flameGrad.addColorStop(1, "rgba(225, 29, 72, 0)");
    ctx.fillStyle = flameGrad;
    ctx.beginPath();
    ctx.moveTo(-11, -5);
    ctx.lineTo(-12 - flameLen, 0);
    ctx.lineTo(-11, 5);
    ctx.closePath();
    ctx.fill();

    // Forward-swept predator hull
    ctx.fillStyle = e.hitFlash > 0 ? "#fda4af" : "#1e1b2e";
    ctx.strokeStyle = e.kind === "stalker" ? "#f43f5e" : "#fb923c";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(20, -9);
    ctx.lineTo(10, -4);
    ctx.lineTo(-8, -16);
    ctx.lineTo(-14, -11);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-14, 11);
    ctx.lineTo(-8, 16);
    ctx.lineTo(10, 4);
    ctx.lineTo(20, 9);
    ctx.lineTo(12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing enemy core
    ctx.fillStyle = e.kind === "stalker" ? "#fb7185" : "#fdba74";
    ctx.beginPath();
    ctx.ellipse(2, 0, 5, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Compact health bar when damaged
    if (e.health < e.maxHealth) {
      const barW = 30;
      const barH = 4;
      const ratio = clamp(e.health / e.maxHealth, 0, 1);
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.fillRect(-barW * 0.5, -e.radius - 12, barW, barH);
      ctx.fillStyle = "#fb7185";
      ctx.fillRect(-barW * 0.5, -e.radius - 12, barW * ratio, barH);
    }

    ctx.restore();
  }
}
