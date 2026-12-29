import { clamp } from "./utils.js";

const HIGH_SCORE_KEY = "space_tether_high_score";

const OBJECTIVE_POOL = [
  { id: "tether_craft", title: "Tether to 2 craft", target: 2, reward: 200 },
  { id: "collect_energy", title: "Collect 50 Energy", target: 50, reward: 200 },
  { id: "defeat_enemies", title: "Defeat 2 enemies", target: 2, reward: 250 },
  { id: "evade_hazards", title: "Avoid 3 hazards", target: 3, reward: 200 },
];

export class ScoreSystem {
  constructor() {
    this.score = 0;
    this.highScore = this._loadHighScore();
    this.popups = [];

    this._lastTetherRewardTime = -10;
    this._lastTetheredId = null;
    this._evasionTimer = 0;
    this._trackedNearMisses = new Set();

    this.objectiveIndex = 0;
    this.objectiveProgress = 0;
    this.objectivesCompleted = 0;
  }

  _loadHighScore() {
    try {
      const saved = localStorage.getItem(HIGH_SCORE_KEY);
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  }

  _saveHighScore() {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
    } catch {
      // Ignore storage restrictions
    }
  }

  reset() {
    this.score = 0;
    this.popups = [];
    this._lastTetherRewardTime = -10;
    this._lastTetheredId = null;
    this._evasionTimer = 0;
    this._trackedNearMisses.clear();
    this.objectiveIndex = 0;
    this.objectiveProgress = 0;
    this.objectivesCompleted = 0;
  }

  addPoints(points, label, x, y, color = "#7dd3fc") {
    if (points <= 0) return;
    this.score += Math.round(points);
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this._saveHighScore();
    }

    if (typeof x === "number" && typeof y === "number") {
      this.popups.push({
        x,
        y: y - 16,
        vy: -34,
        text: `+${Math.round(points)} ${label}`,
        color,
        life: 0.95,
        maxLife: 0.95,
      });
    }
  }

  onTetherAttached(ship, elapsedTime) {
    if (!ship) return;
    const isNewTarget = ship.id !== this._lastTetheredId;
    const cooldownPassed = elapsedTime - this._lastTetherRewardTime >= 3.0;

    if (isNewTarget || cooldownPassed) {
      this._lastTetheredId = ship.id;
      this._lastTetherRewardTime = elapsedTime;
      this.addPoints(50, "TETHER", ship.position.x, ship.position.y, "#38bdf8");
      this._advanceObjective("tether_craft", 1, ship.position.x, ship.position.y);
    }
  }

  onResourceCollected(energyGained, ship) {
    if (energyGained <= 0) return;
    const pts = energyGained * 2;
    const x = ship ? ship.position.x : undefined;
    const y = ship ? ship.position.y : undefined;
    this.addPoints(pts, "RESOURCE", x, y, "#34d399");
    this._advanceObjective("collect_energy", energyGained, x, y);
  }

  onEnemyDefeated(count, ship) {
    if (count <= 0) return;
    const pts = count * 120;
    const x = ship ? ship.position.x : undefined;
    const y = ship ? ship.position.y : undefined;
    this.addPoints(pts, "TAKEDOWN", x, y, "#fb923c");
    this._advanceObjective("defeat_enemies", count, x, y);
  }

  update(dt, activeShip, hazards = [], tookDamage = false) {
    for (let i = this.popups.length - 1; i >= 0; i--) {
      const p = this.popups[i];
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) this.popups.splice(i, 1);
    }

    if (!activeShip) return;

    if (tookDamage) {
      this._evasionTimer = 0;
      this._trackedNearMisses.clear();
      return;
    }

    // Steady survival points for clean flying
    this._evasionTimer += dt;
    if (this._evasionTimer >= 2.5) {
      this._evasionTimer -= 2.5;
      this.addPoints(10, "CLEAR");
    }

    // Near-miss obstacle evasion bonus
    for (const h of hazards) {
      const dist = Math.hypot(activeShip.position.x - h.x, activeShip.position.y - h.y);
      const nearZone = activeShip.radius + h.radius + 30;
      const clearZone = nearZone + 35;

      if (dist < nearZone) {
        this._trackedNearMisses.add(h);
      } else if (dist > clearZone && this._trackedNearMisses.has(h)) {
        this._trackedNearMisses.delete(h);
        this.addPoints(35, "EVADE", activeShip.position.x, activeShip.position.y, "#fde047");
        this._advanceObjective("evade_hazards", 1, activeShip.position.x, activeShip.position.y);
      }
    }
  }

  getCurrentObjective() {
    const obj = OBJECTIVE_POOL[this.objectiveIndex % OBJECTIVE_POOL.length];
    return {
      ...obj,
      progress: Math.min(this.objectiveProgress, obj.target),
    };
  }

  _advanceObjective(id, amount, x, y) {
    const obj = OBJECTIVE_POOL[this.objectiveIndex % OBJECTIVE_POOL.length];
    if (obj.id !== id) return;

    this.objectiveProgress += amount;
    if (this.objectiveProgress >= obj.target) {
      this.objectivesCompleted += 1;
      this.addPoints(obj.reward, "OBJECTIVE!", x, y, "#c084fc");
      this.objectiveIndex = (this.objectiveIndex + 1) % OBJECTIVE_POOL.length;
      this.objectiveProgress = 0;
    }
  }

  render(ctx) {
    for (const p of this.popups) {
      ctx.save();
      ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
      ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = p.color;
      ctx.shadowColor = "rgba(2, 6, 23, 0.9)";
      ctx.shadowBlur = 6;
      ctx.fillText(p.text, p.x, p.y);
      ctx.restore();
    }
  }
}
