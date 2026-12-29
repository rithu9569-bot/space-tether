import { clamp, distance } from "./utils.js";

export class TetherSystem {
  constructor() {
    this.connected = false;
    this.shipA = null;
    this.shipB = null;

    this.maxAttachRange = 280;
    this.minRestLength = 68;
    this.maxRestLength = 240;
    this.restLength = 135;
    this.minSeparation = 52;

    this.stiffness = 22;
    this.damping = 6.5;
    this.reelSpeed = 120;

    this.tension = 0;
    this.animTime = 0;

    // Smooth transfer between tethered spacecraft
    this.transferring = false;
    this.transferProgress = 0;
    this.transferDuration = 0.36;
    this.transferFrom = null;
    this.transferTo = null;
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
    this.restLength = clamp(currentDist, 90, 175);
    this.tension = 0;
    this.transferring = false;
    this.transferProgress = 0;
    return true;
  }

  detach() {
    this.connected = false;
    this.shipA = null;
    this.shipB = null;
    this.tension = 0;
    this.transferring = false;
    this.transferProgress = 0;
  }

  toggle(shipA, shipB) {
    if (this.connected) {
      this.detach();
      return false;
    }
    return this.attach(shipA, shipB);
  }

  reel(direction, dt) {
    if (!this.connected) return;
    this.restLength = clamp(
      this.restLength + direction * this.reelSpeed * dt,
      this.minRestLength,
      this.maxRestLength
    );
  }

  startTransfer(fromShip, toShip) {
    if (!this.connected || this.transferring || !fromShip || !toShip) return false;
    this.transferring = true;
    this.transferProgress = 0;
    this.transferFrom = fromShip;
    this.transferTo = toShip;
    return true;
  }

  update(dt) {
    this.animTime += dt;

    if (this.transferring) {
      this.transferProgress += dt / this.transferDuration;
      if (this.transferProgress >= 1) {
        this.transferProgress = 1;
        this.transferring = false;
        const arrivedShip = this.transferTo;
        // Swap tether anchor order so shipA is always the newly piloted craft
        this.shipA = arrivedShip;
        this.shipB = this.transferFrom;
        this.transferFrom = null;
        this.transferTo = null;
        return { transferredTo: arrivedShip };
      }
    }

    if (!this.connected || !this.shipA || !this.shipB) {
      this.tension = 0;
      return null;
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

      // Centripetal / pendulum swing constraint:
      // Dampen outward radial velocity so tangential momentum converts smoothly into swinging arcs
      if (relVelAlong > 0) {
        const radialCorrection = relVelAlong * clamp(8.5 * dt, 0, 0.85);
        this.shipB.velocity.x -= nx * radialCorrection * 0.65;
        this.shipB.velocity.y -= ny * radialCorrection * 0.65;
        this.shipA.velocity.x += nx * radialCorrection * 0.35;
        this.shipA.velocity.y += ny * radialCorrection * 0.35;
      }

      // Spring-damper restoring force (handles pulling / reeling smoothly)
      const force = stretch * this.stiffness + relVelAlong * this.damping;
      this.shipB.velocity.x -= nx * force * 0.68 * dt;
      this.shipB.velocity.y -= ny * force * 0.68 * dt;

      this.shipA.velocity.x += nx * force * 0.32 * dt;
      this.shipA.velocity.y += ny * force * 0.32 * dt;

      this.tension = clamp(stretch / 110, 0, 1);
    } else if (dist < this.minSeparation) {
      const push = (this.minSeparation - dist) * 20;
      this.shipB.velocity.x += nx * push * 0.5 * dt;
      this.shipB.velocity.y += ny * push * 0.5 * dt;
      this.shipA.velocity.x -= nx * push * 0.5 * dt;
      this.shipA.velocity.y -= ny * push * 0.5 * dt;
      this.tension = 0;
    } else {
      this.tension = 0;
    }

    return null;
  }

  render(ctx, candidateA, candidateB) {
    if (!this.connected) {
      if (candidateA && candidateB && this.canAttach(candidateA, candidateB)) {
        this._renderRangeGuide(ctx, candidateA.position, candidateB.position);
      }
      return;
    }

    const start = this._getAttachPoint(this.shipA);
    const end = this._getAttachPoint(this.shipB);

    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    // Slight sag when slack, taut straight beam under tension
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
    ctx.lineWidth = 5 + this.tension * 2.5;
    ctx.globalAlpha = 0.34;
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
      const pos = this._evalQuadratic(start, { x: midX, y: midY }, end, t);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Pilot transfer pod zipping between spacecraft
    if (this.transferring && this.transferFrom && this.transferTo) {
      const eased = this._smoothstep(this.transferProgress);
      const fromPt = this._getAttachPoint(this.transferFrom);
      const toPt = this._getAttachPoint(this.transferTo);
      const ctrl = { x: midX, y: midY };
      const zipPos = this._evalQuadratic(fromPt, ctrl, toPt, eased);

      ctx.fillStyle = "#38bdf8";
      ctx.shadowColor = "#7dd3fc";
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(zipPos.x, zipPos.y, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(zipPos.x, zipPos.y, 3.2, 0, Math.PI * 2);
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

  _evalQuadratic(p0, p1, p2, t) {
    const inv = 1 - t;
    return {
      x: inv * inv * p0.x + 2 * inv * t * p1.x + t * t * p2.x,
      y: inv * inv * p0.y + 2 * inv * t * p1.y + t * t * p2.y,
    };
  }

  _smoothstep(t) {
    const c = clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  }

  _getAttachPoint(ship) {
    return {
      x: ship.position.x - Math.cos(ship.angle) * 8,
      y: ship.position.y - Math.sin(ship.angle) * 8,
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
