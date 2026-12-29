import { clamp, distance } from "./utils.js";

export class TetherSystem {
  constructor() {
    this.connected = false;
    this.target = null;
    this.connectRange = 240;
    this.restLength = 125;
    this.maxLength = 270;
    this.stiffness = 6.5;
    this.damping = 2.2;
    this.tension = 0;
    this.animTime = 0;
  }

  canConnect(player, target) {
    if (!player || !target) return false;
    return distance(player.position, target.position) <= this.connectRange;
  }

  connect(target) {
    if (!target) return false;
    this.connected = true;
    this.target = target;
    this.tension = 0;
    return true;
  }

  disconnect() {
    this.connected = false;
    this.target = null;
    this.tension = 0;
  }

  toggle(player, target) {
    if (this.connected) {
      this.disconnect();
      return false;
    }
    if (this.canConnect(player, target)) {
      return this.connect(target);
    }
    return false;
  }

  update(dt, player) {
    this.animTime += dt;
    if (!this.connected || !this.target || !player) {
      this.tension = 0;
      return;
    }

    const dx = player.position.x - this.target.position.x;
    const dy = player.position.y - this.target.position.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 0.001) {
      this.tension = 0;
      return;
    }

    this.tension = clamp((dist - this.restLength) / (this.maxLength - this.restLength), 0, 1);

    // Apply spring-damper tether force when stretched beyond restLength
    if (dist > this.restLength) {
      const nx = dx / dist;
      const ny = dy / dist;
      const stretch = dist - this.restLength;

      const relVx = player.velocity.x - this.target.velocity.x;
      const relVy = player.velocity.y - this.target.velocity.y;
      const relVelAlongTether = relVx * nx + relVy * ny;

      const force = stretch * this.stiffness + relVelAlongTether * this.damping;

      // Pull target toward player, with lighter counter-pull on player
      this.target.velocity.x += nx * force * dt;
      this.target.velocity.y += ny * force * dt;

      player.velocity.x -= nx * force * 0.22 * dt;
      player.velocity.y -= ny * force * 0.22 * dt;
    }
  }

  render(ctx, player, candidateTarget) {
    if (this.connected && this.target && player) {
      this._renderConnection(ctx, player, this.target);
    } else if (candidateTarget && player && this.canConnect(player, candidateTarget)) {
      this._renderLockIndicator(ctx, candidateTarget);
    }
  }

  _renderLockIndicator(ctx, target) {
    const pulse = 0.55 + 0.35 * Math.sin(this.animTime * 6);
    ctx.save();
    ctx.translate(target.position.x, target.position.y);
    ctx.rotate(this.animTime * 0.9);
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([7, 7]);
    ctx.beginPath();
    ctx.arc(0, 0, target.radius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  _renderConnection(ctx, player, target) {
    const start = player.getTetherPoint();
    const end = target.getTetherPoint();

    const midX = (start.x + end.x) * 0.5;
    const midY = (start.y + end.y) * 0.5;

    // Slight sag when slack, straight beam when taut
    const slack = 1 - this.tension;
    const sag = slack * 14 * Math.sin(this.animTime * 4);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.max(1, Math.hypot(dx, dy));
    const perpX = -dy / len;
    const perpY = dx / len;
    const ctrlX = midX + perpX * sag;
    const ctrlY = midY + perpY * sag;

    // Color shifts from cyan -> emerald -> amber under high tension
    const beamColor =
      this.tension > 0.72
        ? "rgba(251, 191, 36, 0.9)"
        : this.tension > 0.35
          ? "rgba(52, 211, 153, 0.9)"
          : "rgba(56, 189, 248, 0.9)";

    ctx.save();

    // Outer energy glow
    ctx.strokeStyle = beamColor;
    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.28;
    ctx.shadowColor = beamColor;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, end.x, end.y);
    ctx.stroke();

    // Inner bright core
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(ctrlX, ctrlY, end.x, end.y);
    ctx.stroke();

    // Animated energy pulses traveling along the tether
    for (let i = 0; i < 3; i++) {
      const t = ((this.animTime * 0.85 + i / 3) % 1);
      const inv = 1 - t;
      const px = inv * inv * start.x + 2 * inv * t * ctrlX + t * t * end.x;
      const py = inv * inv * start.y + 2 * inv * t * ctrlY + t * t * end.y;

      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hardpoint anchor rings
    ctx.fillStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.arc(start.x, start.y, 3.5, 0, Math.PI * 2);
    ctx.arc(end.x, end.y, 3.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}
