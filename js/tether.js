import { clamp, distance } from "./utils.js";

export class TetherSystem {
  constructor() {
    this.connected = false;
    this.shipA = null;
    this.shipB = null;

    this.maxAttachRange = 280;
    this.restLength = 135;
    this.minSeparation = 54;
    this.stiffness = 14;
    this.damping = 4.2;

    this.tension = 0;
    this.animTime = 0;
  }

  canAttach(shipA, shipB) {
    if (!shipA || !shipB) return false;
    return distance(shipA.position, shipB.position) <= this.maxAttachRange;
  }

  attach(shipA, shipB) {
    if (!this.canAttach(shipA, shipB)) return false;
    this.shipA = shipA;
    this.shipB = shipB;
    this.connected = true;

    const currentDist = distance(shipA.position, shipB.position);
    this.restLength = clamp(currentDist, 95, 175);
    this.tension = 0;
    return true;
  }

  detach() {
    this.connected = false;
    this.shipA = null;
    this.shipB = null;
    this.tension = 0;
  }

  toggle(shipA, shipB) {
    if (this.connected) {
      this.detach();
      return false;
    }
    return this.attach(shipA, shipB);
  }

  update(dt) {
    this.animTime += dt;
    if (!this.connected || !this.shipA || !this.shipB) {
      this.tension = 0;
      return;
    }

    const ax = this.shipA.position.x;
    const ay = this.shipA.position.y;
    const bx = this.shipB.position.x;
    const by = this.shipB.position.y;

    const dx = bx - ax;
    const dy = by - ay;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const nx = dx / dist;
    const ny = dy / dist;

    // Relative velocity along the tether axis
    const rvx = this.shipB.velocity.x - this.shipA.velocity.x;
    const rvy = this.shipB.velocity.y - this.shipA.velocity.y;
    const relVelAlong = rvx * nx + rvy * ny;

    if (dist > this.restLength) {
      const stretch = dist - this.restLength;
      const force = stretch * this.stiffness + relVelAlong * this.damping;

      // Apply stronger pull to towed craft, subtle feedback pull to player
      this.shipB.velocity.x -= nx * force * dt;
      this.shipB.velocity.y -= ny * force * dt;

      this.shipA.velocity.x += nx * force * 0.25 * dt;
      this.shipA.velocity.y += ny * force * 0.25 * dt;

      this.tension = clamp(stretch / 120, 0, 1);
    } else if (dist < this.minSeparation) {
      // Soft repulsion so ships don't overlap
      const push = (this.minSeparation - dist) * 18;
      this.shipB.velocity.x += nx * push * dt;
      this.shipB.velocity.y += ny * push * dt;
      this.tension = 0;
    } else {
      this.tension = 0;
    }
  }

  render(ctx, candidateA, candidateB) {
    if (!this.connected) {
      if (candidateA && candidateB && this.canAttach(candidateA, candidateB)) {
        this._renderRangeGuide(ctx, candidateA.position, candidateB.position);
      }
      return;
    }

    const start = this._getAttachPointA();
    const end = this.shipB.position;

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    // Slight sag when slack, taut straight line under tension
    const slack = Math.max(0, 1 - dist / this.restLength);
    const sagAmount = slack * 18;
    const midX = (start.x + end.x) * 0.5 - ny * sagAmount;
    const midY = (start.y + end.y) * 0.5 + nx * sagAmount;

    const r = Math.round(56 + 195 * this.tension);
    const g = Math.round(189 - 70 * this.tension);
    const b = Math.round(248 - 160 * this.tension);
    const glowColor = `rgb(${r}, ${g}, ${b})`;

    ctx.save();

    // Outer energy glow
    ctx.strokeStyle = glowColor;
    ctx.lineWidth = 5 + this.tension * 2;
    ctx.globalAlpha = 0.32;
    ctx.shadowColor = glowColor;
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(midX, midY, end.x, end.y);
    ctx.stroke();

    // Core tether cable
    ctx.globalAlpha = 0.95;
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = "#e0f2fe";
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(midX, midY, end.x, end.y);
    ctx.stroke();

    // Traveling energy pulses along the quadratic curve
    ctx.shadowBlur = 8;
    ctx.fillStyle = "#ffffff";
    for (let i = 0; i < 3; i++) {
      const t = ((this.animTime * 0.9 + i / 3) % 1 + 1) % 1;
      const inv = 1 - t;
      const px = inv * inv * start.x + 2 * inv * t * midX + t * t * end.x;
      const py = inv * inv * start.y + 2 * inv * t * midY + t * t * end.y;

      ctx.beginPath();
      ctx.arc(px, py, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Endpoint anchor nodes
    ctx.fillStyle = glowColor;
    ctx.beginPath();
    ctx.arc(start.x, start.y, 4, 0, Math.PI * 2);
    ctx.arc(end.x, end.y, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _getAttachPointA() {
    const angle = this.shipA.angle;
    return {
      x: this.shipA.position.x - Math.cos(angle) * 12,
      y: this.shipA.position.y - Math.sin(angle) * 12,
    };
  }

  _renderRangeGuide(ctx, posA, posB) {
    ctx.save();
    ctx.strokeStyle = "rgba(251, 191, 36, 0.28)";
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(posA.x, posA.y);
    ctx.lineTo(posB.x, posB.y);
    ctx.stroke();
    ctx.restore();
  }
}
