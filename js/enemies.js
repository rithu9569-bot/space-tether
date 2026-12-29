import { clamp, lerpAngle, normalizeAngle } from "./utils.js";

export class EnemyManager {
  constructor() {
    this.enemies = [];
    this.sparks = [];
    this.respawnQueue = [];
    this.animTime = 0;
  }

  init(width, height, safeZones = [], level = 1) {
    this.enemies = [];
    this.sparks = [];
    this.respawnQueue = [];

    const specs =
      level >= 2
        ? [
            { kind: "stalker", radius: 21, maxHealth: 100, speed: 165, damage: 22, hasFrontShield: true },
            { kind: "orbiter", radius: 18, maxHealth: 75, speed: 155, damage: 18, hasFrontShield: false },
            { kind: "stalker", radius: 21, maxHealth: 100, speed: 160, damage: 22, hasFrontShield: true },
            { kind: "orbiter", radius: 18, maxHealth: 75, speed: 150, damage: 18, hasFrontShield: false },
          ]
        : [
            { kind: "stalker", radius: 21, maxHealth: 90, speed: 150, damage: 20, hasFrontShield: true },
            { kind: "orbiter", radius: 18, maxHealth: 65, speed: 140, damage: 16, hasFrontShield: false },
            { kind: "stalker", radius: 21, maxHealth: 90, speed: 145, damage: 20, hasFrontShield: true },
          ];

    for (const spec of specs) {
      this.enemies.push(this._createEnemy(spec, width, height, safeZones));
    }
  }

  _createEnemy(spec, width, height, safeZones = []) {
    const pos = this._findSafePosition(width, height, spec.radius + 45, safeZones);
    const angle = Math.random() * Math.PI * 2;
    return {
      kind: spec.kind,
      x: pos.x,
      y: pos.y,
      homeX: pos.x,
      homeY: pos.y,
      vx: Math.cos(angle) * 55,
      vy: Math.sin(angle) * 55,
      angle,
      radius: spec.radius,
      maxHealth: spec.maxHealth,
      health: spec.maxHealth,
      speed: spec.speed,
      damage: spec.damage,
      hasFrontShield: spec.hasFrontShield,
      state: "patrol", // patrol | pursue | stunned
      stunTimer: 0,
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
      const tooClose = safeZones.some((z) => Math.hypot(x - z.x, y - z.y) < 185);
      if (!tooClose) return { x, y };
    }
    return { x: minX + Math.random() * (maxX - minX), y: minY + Math.random() * (maxY - minY) };
  }

  clampToBounds(width, height) {
    for (const e of this.enemies) {
      const pad = e.radius + 12;
      e.x = clamp(e.x, pad, Math.max(pad, width - pad));
      e.y = clamp(e.y, pad, Math.max(pad, height - pad));
      e.homeX = clamp(e.homeX, pad + 40, Math.max(pad + 40, width - pad - 40));
      e.homeY = clamp(e.homeY, pad + 40, Math.max(pad + 40, height - pad - 40));
    }
  }

  update(dt, bounds, targetShip) {
    this.animTime += dt;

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

      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        e.state = "stunned";
        e.aggro = false;
        e.vx *= Math.exp(-2.2 * dt);
        e.vy *= Math.exp(-2.2 * dt);
        e.angle += 4.5 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        this._bounceBounds(e, bounds);
        continue;
      }

      let desiredVx = e.vx;
      let desiredVy = e.vy;

      if (targetShip) {
        const dx = targetShip.position.x - e.x;
        const dy = targetShip.position.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;

        const detectRange = e.kind === "stalker" ? 370 : 410;
        const loseRange = detectRange + 90;

        if (e.state === "patrol" && dist < detectRange) {
          e.state = "pursue";
        } else if (e.state === "pursue" && dist > loseRange) {
          e.state = "patrol";
        } else if (e.state === "stunned") {
          e.state = dist < detectRange ? "pursue" : "patrol";
        }

        e.aggro = e.state === "pursue";

        if (e.state === "patrol") {
          // Smooth figure-8 patrol around home anchor
          const t = this.animTime * 0.75 + e.phase;
          const targetX = e.homeX + Math.cos(t) * 95;
          const targetY = e.homeY + Math.sin(t * 2) * 55;
          const pdx = targetX - e.x;
          const pdy = targetY - e.y;
          const pdist = Math.hypot(pdx, pdy) || 1;
          desiredVx = (pdx / pdist) * (e.speed * 0.55);
          desiredVy = (pdy / pdist) * (e.speed * 0.55);
        } else if (e.kind === "stalker") {
          // Stalker follows player with slight flanking weave
          const weave = Math.sin(this.animTime * 2.8 + e.phase) * 0.25;
          desiredVx = (nx - ny * weave) * e.speed;
          desiredVy = (ny + nx * weave) * e.speed;
        } else {
          // Orbiter circles player at 185u, forcing player to swing or reel to break lock
          const orbitRadius = 185;
          const radialBias = clamp((dist - orbitRadius) / 130, -0.75, 0.75);
          const tx = -ny;
          const ty = nx;
          desiredVx = (tx + nx * radialBias) * e.speed;
          desiredVy = (ty + ny * radialBias) * e.speed;
        }
      }

      const steer = clamp(3.6 * dt, 0, 1);
      e.vx += (desiredVx - e.vx) * steer;
      e.vy += (desiredVy - e.vy) * steer;

      e.x += e.vx * dt;
      e.y += e.vy * dt;

      const speed = Math.hypot(e.vx, e.vy);
      if (speed > 8) {
        const targetAngle = Math.atan2(e.vy, e.vx);
        e.angle = lerpAngle(e.angle, targetAngle, clamp(7.5 * dt, 0, 1));
      }

      this._bounceBounds(e, bounds);
    }

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) this.sparks.splice(i, 1);
    }
  }

  _bounceBounds(e, bounds) {
    if (!bounds) return;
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

  _isHitOnFrontShield(e, hitNormalX, hitNormalY) {
    if (!e.hasFrontShield || e.stunTimer > 0) return false;
    const hitAngle = Math.atan2(hitNormalY, hitNormalX);
    const diff = Math.abs(normalizeAngle(hitAngle - e.angle));
    return diff < Math.PI * 0.42;
  }

  resolveCollisions(activeShip, tetheredShip) {
    let playerHit = null;
    let defeatedCount = 0;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];

      // 1. Tethered spacecraft whip: breaks shields, stuns enemy, and deals heavy damage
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
          const flankBonus = this._isHitOnFrontShield(e, nx, ny) ? 1.0 : 1.35;
          const whipDamage = Math.round(clamp((24 + relSpeed * 0.14) * flankBonus, 26, 60));

          e.vx -= nx * 230;
          e.vy -= ny * 230;
          e.health -= whipDamage;
          e.hitFlash = 0.28;
          e.stunTimer = 1.6;
          this._spawnSparks(e.x + nx * e.radius, e.y + ny * e.radius, "#38bdf8", 14);

          if (e.health <= 0) {
            this._destroyEnemy(i);
            defeatedCount += 1;
            continue;
          }
        }
      }

      // 2. Active player spacecraft collision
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

          activeShip.velocity.x = nx * 240;
          activeShip.velocity.y = ny * 240;
          e.vx = -nx * 185;
          e.vy = -ny * 185;

          // Front shield blocks direct player ram unless stunned or flanked
          const blockedByShield = this._isHitOnFrontShield(e, nx, ny);
          if (!blockedByShield) {
            e.health -= e.stunTimer > 0 ? 35 : 18;
          }
          e.hitFlash = 0.25;

          const contactX = e.x + nx * e.radius;
          const contactY = e.y + ny * e.radius;
          this._spawnSparks(contactX, contactY, blockedByShield ? "#f43f5e" : "#fb7185", 12);

          if (!playerHit && e.stunTimer <= 0) {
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
        hasFrontShield: e.hasFrontShield,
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

    if (e.state === "stunned") {
      const stunPulse = 0.5 + 0.5 * Math.sin(this.animTime * 20);
      ctx.strokeStyle = `rgba(56, 189, 248, ${stunPulse})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (e.aggro) {
      const pulse = 0.4 + 0.4 * Math.sin(this.animTime * 8 + e.phase);
      ctx.strokeStyle = `rgba(244, 63, 94, ${pulse})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.save();
    ctx.rotate(e.angle);

    // Subtle patrol scanner cone
    if (e.state === "patrol") {
      ctx.fillStyle = "rgba(251, 146, 60, 0.06)";
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.arc(10, 0, 75, -0.35, 0.35);
      ctx.closePath();
      ctx.fill();
    }

    // Forward armor shield arc (encourages tether-whipping or flanking)
    if (e.hasFrontShield && e.stunTimer <= 0) {
      ctx.strokeStyle = "rgba(244, 63, 94, 0.78)";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(2, 0, e.radius + 4, -Math.PI * 0.38, Math.PI * 0.38);
      ctx.stroke();
    }

    // Animated crimson thruster flame
    const flicker = 0.8 + 0.25 * Math.sin(this.animTime * 36 + e.phase);
    const flameLen = (e.state === "stunned" ? 4 : e.aggro ? 22 : 13) * flicker;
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
    ctx.fillStyle = e.state === "stunned" ? "#38bdf8" : e.kind === "stalker" ? "#fb7185" : "#fdba74";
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
