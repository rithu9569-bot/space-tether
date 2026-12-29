import { clamp, distance } from "./utils.js";

export class TetherSystem {
  constructor() {
    this.connected = false;
    this.shipA = null;
    this.shipB = null;

    this.maxAttachRange = 280;
    this.minRestLength = 68;
    this.maxRestLength = 240;
    this.maxStretchAllowance = 36;
    this.maxHardLength = 276;
    this.restLength = 135;
    this.minSeparation = 52;

    this.stiffness = 24;
    this.damping = 7.0;
    this.reelSpeed = 120;

    this.currentLength = 0;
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
    this.currentLength = currentDist;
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
    this.currentLength = 0;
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

  getMaxAllowedLength() {
    return Math.min(this.restLength + this.maxStretchAllowance, this.maxHardLength);
  }

  getMetrics() {
    return {
      connected: this.connected,
      currentLength: this.currentLength,
      restLength: this.restLength,
      maxLength: this.getMaxAllowedLength(),
      tension: this.tension,
      maxAttachRange: this.maxAttachRange,
    };
  }

  update(dt) {
    this.animTime += dt;

    if (this.transferring) {
      this.transferProgress += dt / this.transferDuration;
      if (this.transferProgress >= 1) {
        this.transferProgress = 1;
        this.transferring = false;
        const arrivedShip = this.transferTo;
        this.shipA = arrivedShip;
        this.shipB = this.transferFrom;
        this.transferFrom = null;
        this.transferTo = null;
        return { transferredTo: arrivedShip };
      }
    }

    if (!this.connected || !this.shipA || !this.shipB) {
      this.currentLength = 0;
      this.tension = 0;
      return null;
    }

    const invMassA = 1 / (this.shipA.mass || 1);
    const invMassB = 1 / (this.shipB.mass || 1);
    const totalInvMass = invMassA + invMassB;
    const weightA = invMassA / totalInvMass;
    const weightB = invMassB / totalInvMass;

    let dx = this.shipB.position.x - this.shipA.position.x;
    let dy = this.shipB.position.y - this.shipA.position.y;
    let dist = Math.hypot(dx, dy) || 0.0001;
    let nx = dx / dist;
    let ny = dy / dist;

    // Relative velocity along the tether axis
    const rvx = this.shipB.velocity.x - this.shipA.velocity.x;
    const rvy = this.shipB.velocity.y - this.shipA.velocity.y;
    const relVelAlong = rvx * nx + rvy * ny;

    const maxAllowed = this.getMaxAllowedLength();

    if (dist > this.restLength) {
      const stretch = dist - this.restLength;

      // Pendulum / swing radial damping
      if (relVelAlong > 0) {
        const radialCorrection = relVelAlong * clamp(9.0 * dt, 0, 0.9);
        this.shipB.velocity.x -= nx * radialCorrection * weightB;
        this.shipB.velocity.y -= ny * radialCorrection * weightB;
        this.shipA.velocity.x += nx * radialCorrection * weightA;
        this.shipA.velocity.y += ny * radialCorrection * weightA;
      }

      // Spring-damper restoring force
      const force = stretch * this.stiffness + relVelAlong * this.damping;
      this.shipB.velocity.x -= nx * force * weightB * dt;
      this.shipB.velocity.y -= ny * force * weightB * dt;
      this.shipA.velocity.x += nx * force * weightA * dt;
      this.shipA.velocity.y += ny * force * weightA * dt;

      // Hard movement restriction: prevent exceeding maxAllowed tether length
      if (dist > maxAllowed) {
        const excess = dist - maxAllowed;
        this.shipB.position.x -= nx * excess * weightB;
        this.shipB.position.y -= ny * excess * weightB;
        this.shipA.position.x += nx * excess * weightA;
        this.shipA.position.y += ny * excess * weightA;

        // Strip any remaining outward velocity at the hard limit
        const postRvx = this.shipB.velocity.x - this.shipA.velocity.x;
        const postRvy = this.shipB.velocity.y - this.shipA.velocity.y;
        const postOutward = postRvx * nx + postRvy * ny;
        if (postOutward > 0) {
          this.shipB.velocity.x -= nx * postOutward * weightB;
          this.shipB.velocity.y -= ny * postOutward * weightB;
          this.shipA.velocity.x += nx * postOutward * weightA;
          this.shipA.velocity.y += ny * postOutward * weightA;
        }
        dist = maxAllowed;
      }

      this.tension = clamp((dist - this.restLength) / this.maxStretchAllowance, 0, 1);
    } else if (dist < this.minSeparation) {
      // Soft collision / separation constraint so spacecraft don't overlap
      const overlap = this.minSeparation - dist;
      this.shipB.position.x += nx * overlap * 0.35 * weightB;
      this.shipB.position.y += ny * overlap * 0.35 * weightB;
      this.shipA.position.x -= nx * overlap * 0.35 * weightA;
      this.shipA.position.y -= ny * overlap * 0.35 * weightA;

      const push = overlap * 20;
      this.shipB.velocity.x += nx * push * weightB * dt;
      this.shipB.velocity.y += ny * push * weightB * dt;
      this.shipA.velocity.x -= nx * push * weightA * dt;
      this.shipA.velocity.y -= ny * push * weightA * dt;
      this.tension = 0;
    } else {
      this.tension = 0;
    }

    this.currentLength = dist;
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
