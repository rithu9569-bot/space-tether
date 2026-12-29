const STORAGE_KEY = "space_tether_progression";

export const LEVEL_METADATA = {
  1: {
    number: 1,
    name: "SECTOR 01 \u2022 TRAINING ORBIT",
    subtitle: "Learn movement, tethering, and ship-to-ship transfer.",
  },
  2: {
    number: 2,
    name: "SECTOR 02 \u2022 CONTAINMENT GRID",
    subtitle: "Energy Cap 60 \u2022 Activate ALPHA & BETA switches.",
  },
};

export class ProgressionSystem {
  constructor() {
    this.highestUnlockedLevel = 1;
    this.completedLevels = new Set();
    this.levelBestScores = { 1: 0, 2: 0 };
    this.transitionTimer = 0;
    this.transitionDuration = 1.5;
    this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.highestUnlockedLevel === "number") {
        this.highestUnlockedLevel = Math.max(1, Math.min(2, data.highestUnlockedLevel));
      }
      if (Array.isArray(data.completedLevels)) {
        this.completedLevels = new Set(data.completedLevels.filter((n) => n === 1 || n === 2));
      }
      if (data.levelBestScores && typeof data.levelBestScores === "object") {
        this.levelBestScores[1] = Number(data.levelBestScores[1]) || 0;
        this.levelBestScores[2] = Number(data.levelBestScores[2]) || 0;
      }
    } catch {
      // Ignore storage errors
    }
  }

  _save() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          highestUnlockedLevel: this.highestUnlockedLevel,
          completedLevels: Array.from(this.completedLevels),
          levelBestScores: this.levelBestScores,
        })
      );
    } catch {
      // Ignore storage errors
    }
  }

  startTransition() {
    this.transitionTimer = this.transitionDuration;
  }

  updateTransition(dt) {
    if (this.transitionTimer > 0) {
      this.transitionTimer = Math.max(0, this.transitionTimer - dt);
    }
  }

  isTransitioning() {
    return this.transitionTimer > 0;
  }

  isLevelCompleted(levelNumber) {
    return this.completedLevels.has(levelNumber);
  }

  recordLevelCompletion(levelNumber, score) {
    this.completedLevels.add(levelNumber);
    if (levelNumber === 1 && this.highestUnlockedLevel < 2) {
      this.highestUnlockedLevel = 2;
    }
    if (score > (this.levelBestScores[levelNumber] || 0)) {
      this.levelBestScores[levelNumber] = score;
    }
    this._save();
  }

  getSummaryText() {
    return `CLEARED ${this.completedLevels.size}/2 \u2022 L1 BEST ${this.levelBestScores[1]} \u2022 L2 BEST ${this.levelBestScores[2]}`;
  }
}
