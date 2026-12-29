const OBJECTIVES = [
  {
    id: "switches",
    title: "OBJECTIVE 1/3 \u2022 UNLOCK & DISABLE BARRIER",
    hint: "Charge SWITCH ALPHA to open the gate, then activate BETA on the East side.",
    target: 2,
    reward: 250,
  },
  {
    id: "energy",
    title: "OBJECTIVE 2/3 \u2022 HARVEST SECTOR ENERGY",
    hint: "Collect 50 Energy across the hazard field.",
    target: 50,
    reward: 250,
  },
  {
    id: "combat",
    title: "OBJECTIVE 3/3 \u2022 NEUTRALIZE HOSTILES",
    hint: "Use tether-whip attacks to defeat 2 enemy spacecraft.",
    target: 2,
    reward: 400,
  },
];

export class Level2Guide {
  constructor() {
    this.stepIndex = 0;
    this.completed = false;
    this.freeFlight = false;
  }

  reset() {
    this.stepIndex = 0;
    this.completed = false;
    this.freeFlight = false;
  }

  enableFreeFlight() {
    this.freeFlight = true;
  }

  getCurrentStep(stats = {}) {
    if (this.completed) {
      return {
        id: "done",
        title: "LEVEL 2 COMPLETE",
        hint: "Sector secured! Continue free flight or replay.",
        progressText: "3/3",
      };
    }

    const step = OBJECTIVES[this.stepIndex];
    let progress = 0;
    if (step.id === "switches") {
      progress = Math.min(stats.switchesActivated || 0, step.target);
    } else if (step.id === "energy") {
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

  update(dt, { switchesActivated, energy, enemiesDefeated }) {
    if (this.completed) return null;

    const step = OBJECTIVES[this.stepIndex];
    let done = false;

    if (step.id === "switches") {
      done = switchesActivated >= step.target;
    } else if (step.id === "energy") {
      done = energy >= step.target;
    } else if (step.id === "combat") {
      done = enemiesDefeated >= step.target;
    }

    if (done) {
      const reward = step.reward;
      this.stepIndex += 1;
      const allCompleted = this.stepIndex >= OBJECTIVES.length;
      if (allCompleted) {
        this.completed = true;
      }
      return { completedStep: step, reward, allCompleted };
    }

    return null;
  }

  renderGuideMarkers() {
    // Switches and barrier render their own clear markers in SwitchManager
  }
}
