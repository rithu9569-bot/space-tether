import { distance } from "./utils.js";

const OBJECTIVES = [
  {
    id: "move",
    title: "OBJECTIVE 1/5 \u2022 LAUNCH FLIGHT",
    hint: "Fly with WASD / Arrow keys (or drag on touch screen).",
    target: 1,
    reward: 50,
  },
  {
    id: "tether",
    title: "OBJECTIVE 2/5 \u2022 ATTACH SPACE TETHER",
    hint: "Approach SHUTTLE-01 and press SPACE / E (or tap TETHER).",
    target: 1,
    reward: 100,
  },
  {
    id: "transfer",
    title: "OBJECTIVE 3/5 \u2022 MOVE BETWEEN CRAFT",
    hint: "Press TAB / X (or tap SWITCH) to zip across the tether.",
    target: 1,
    reward: 150,
  },
  {
    id: "energy",
    title: "OBJECTIVE 4/5 \u2022 GATHER ENERGY",
    hint: "Collect 30 Energy from glowing green/gold crystals.",
    target: 30,
    reward: 200,
  },
  {
    id: "combat",
    title: "OBJECTIVE 5/5 \u2022 TETHER TAKEDOWN",
    hint: "Swing a tethered craft into an enemy to stun & defeat it!",
    target: 1,
    reward: 300,
  },
];

export class Level1Guide {
  constructor() {
    this.stepIndex = 0;
    this.completed = false;
    this.freeFlight = false;
    this.startPos = null;
    this.animTime = 0;
  }

  reset(startPos) {
    this.stepIndex = 0;
    this.completed = false;
    this.freeFlight = false;
    this.startPos = startPos ? { x: startPos.x, y: startPos.y } : null;
  }

  enableFreeFlight() {
    this.freeFlight = true;
  }

  getCurrentStep(stats = {}) {
    if (this.completed) {
      return {
        id: "done",
        title: "LEVEL 1 COMPLETE",
        hint: "All objectives cleared! Keep exploring or replay anytime.",
        progressText: "5/5",
      };
    }

    const step = OBJECTIVES[this.stepIndex];
    let progress = 0;
    if (step.id === "energy") {
      progress = Math.min(stats.energy || 0, step.target);
    } else if (step.id === "combat") {
      progress = Math.min(stats.enemiesDefeated || 0, step.target);
    }

    return {
      ...step,
      progress,
      progressText: `${progress}/${step.target}`,
    };
  }

  update(dt, { activeShip, tether, hasTransferred, energy, enemiesDefeated }) {
    this.animTime += dt;
    if (this.completed || !activeShip) return null;

    if (!this.startPos) {
      this.startPos = { x: activeShip.position.x, y: activeShip.position.y };
    }

    const step = OBJECTIVES[this.stepIndex];
    let done = false;

    if (step.id === "move") {
      done = distance(this.startPos, activeShip.position) >= 75;
    } else if (step.id === "tether") {
      done = tether.connected;
    } else if (step.id === "transfer") {
      done = hasTransferred;
    } else if (step.id === "energy") {
      done = energy >= step.target;
    } else if (step.id === "combat") {
      done = enemiesDefeated >= step.target;
    }

    if (done) {
      const reward = step.reward;
      this.stepIndex += 1;
      const justFinishedAll = this.stepIndex >= OBJECTIVES.length;
      if (justFinishedAll) {
        this.completed = true;
      }
      return { completedStep: step, reward, allCompleted: justFinishedAll };
    }

    return null;
  }

  renderGuideMarkers(ctx, activeShip, primaryTarget) {
    if (this.completed || !activeShip || !primaryTarget) return;
    const step = OBJECTIVES[this.stepIndex];
    if (step.id !== "tether") return;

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
