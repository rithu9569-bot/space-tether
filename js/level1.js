import { distance } from "./utils.js";

const STEPS = [
  {
    id: "move",
    title: "STEP 1/4 \u2022 SPACECRAFT MOVEMENT",
    hint: "Fly with WASD / Arrow keys (or drag on touch screen).",
    reward: 50,
  },
  {
    id: "approach",
    title: "STEP 2/4 \u2022 CONNECTION POINTS",
    hint: "Fly close to SHUTTLE-01 until the amber lock ring appears.",
    reward: 50,
  },
  {
    id: "tether",
    title: "STEP 3/4 \u2022 ATTACH SPACE TETHER",
    hint: "Press SPACE / E (or tap TETHER) to link the two spacecraft.",
    reward: 100,
  },
  {
    id: "transfer",
    title: "STEP 4/4 \u2022 MOVE BETWEEN SPACECRAFT",
    hint: "Press TAB / X (or tap SWITCH) to zip across the tether!",
    reward: 200,
  },
];

export class Level1Guide {
  constructor() {
    this.stepIndex = 0;
    this.completed = false;
    this.dismissed = false;
    this.startPos = null;
    this.movedDistance = 0;
    this.animTime = 0;
  }

  reset(startPos) {
    this.stepIndex = 0;
    this.completed = false;
    this.dismissed = false;
    this.startPos = startPos ? { x: startPos.x, y: startPos.y } : null;
    this.movedDistance = 0;
  }

  dismiss() {
    this.dismissed = true;
  }

  getCurrentStep() {
    if (this.completed) {
      return {
        id: "done",
        title: "LEVEL 1 COMPLETE \u2022 FREE EXPLORATION",
        hint: "Swing (WASD), Pull/Slack (Q/F), collect Energy, and whip enemies!",
      };
    }
    return STEPS[this.stepIndex];
  }

  update(dt, { activeShip, primaryTarget, tether, hasTransferred }) {
    this.animTime += dt;
    if (this.completed || this.dismissed || !activeShip) return null;

    if (!this.startPos) {
      this.startPos = { x: activeShip.position.x, y: activeShip.position.y };
    }

    const step = STEPS[this.stepIndex];
    let advance = false;

    if (step.id === "move") {
      this.movedDistance = distance(this.startPos, activeShip.position);
      if (this.movedDistance >= 75) {
        advance = true;
      }
    } else if (step.id === "approach") {
      if (tether.connected || (primaryTarget && tether.canAttach(activeShip, primaryTarget))) {
        advance = true;
      }
    } else if (step.id === "tether") {
      if (tether.connected) {
        advance = true;
      }
    } else if (step.id === "transfer") {
      if (hasTransferred) {
        advance = true;
      }
    }

    if (advance) {
      const reward = step.reward;
      this.stepIndex += 1;
      if (this.stepIndex >= STEPS.length) {
        this.completed = true;
      }
      return { completedStep: step, reward };
    }

    return null;
  }

  renderGuideMarkers(ctx, activeShip, primaryTarget) {
    if (this.completed || this.dismissed || !activeShip || !primaryTarget) return;
    const step = STEPS[this.stepIndex];
    if (step.id !== "approach" && step.id !== "tether") return;

    const pulse = 0.65 + 0.35 * Math.sin(this.animTime * 4.5);
    ctx.save();
    ctx.strokeStyle = `rgba(251, 191, 36, ${0.55 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(
      primaryTarget.position.x,
      primaryTarget.position.y,
      primaryTarget.radius + 18 + (1 - pulse) * 8,
      0,
      Math.PI * 2
    );
    ctx.stroke();

    // Subtle directional chevron from activeShip toward primaryTarget if far
    const dx = primaryTarget.position.x - activeShip.position.x;
    const dy = primaryTarget.position.y - activeShip.position.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 140) {
      const angle = Math.atan2(dy, dx);
      const markerDist = activeShip.radius + 26;
      const mx = activeShip.position.x + Math.cos(angle) * markerDist;
      const my = activeShip.position.y + Math.sin(angle) * markerDist;

      ctx.translate(mx, my);
      ctx.rotate(angle);
      ctx.fillStyle = `rgba(251, 191, 36, ${0.85 * pulse})`;
      ctx.beginPath();
      ctx.moveTo(8, 0);
      ctx.lineTo(-4, -5);
      ctx.lineTo(-2, 0);
      ctx.lineTo(-4, 5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}
