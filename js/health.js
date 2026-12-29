import { clamp } from "./utils.js";

export class HealthSystem {
  constructor(maxHealth = 100) {
    this.maxHealth = maxHealth;
    this.currentHealth = maxHealth;
    this.invulnerabilityDuration = 0.75;
    this.damageFlashDuration = 0.45;

    this.invulnerabilityTimer = 0;
    this.damageFlashTimer = 0;
    this.floatingDamages = [];
  }

  get isDead() {
    return this.currentHealth <= 0;
  }

  get ratio() {
    return clamp(this.currentHealth / this.maxHealth, 0, 1);
  }

  reset() {
    this.currentHealth = this.maxHealth;
    this.invulnerabilityTimer = 0;
    this.damageFlashTimer = 0;
    this.floatingDamages = [];
  }

  takeDamage(amount, x, y) {
    if (this.isDead || this.invulnerabilityTimer > 0 || amount <= 0) {
      return { applied: false, remaining: this.currentHealth, isDead: this.isDead };
    }

    this.currentHealth = Math.max(0, this.currentHealth - amount);
    this.invulnerabilityTimer = this.invulnerabilityDuration;
    this.damageFlashTimer = this.damageFlashDuration;

    if (typeof x === "number" && typeof y === "number") {
      this.floatingDamages.push({
        x,
        y: y - 10,
        vy: -42,
        text: `-${Math.round(amount)}`,
        life: 0.85,
        maxLife: 0.85,
      });
    }

    return {
      applied: true,
      amount,
      remaining: this.currentHealth,
      isDead: this.isDead,
    };
  }

  heal(amount) {
    if (this.isDead || amount <= 0) return;
    this.currentHealth = Math.min(this.maxHealth, this.currentHealth + amount);
  }

  update(dt) {
    if (this.invulnerabilityTimer > 0) {
      this.invulnerabilityTimer = Math.max(0, this.invulnerabilityTimer - dt);
    }
    if (this.damageFlashTimer > 0) {
      this.damageFlashTimer = Math.max(0, this.damageFlashTimer - dt);
    }

    for (let i = this.floatingDamages.length - 1; i >= 0; i--) {
      const item = this.floatingDamages[i];
      item.y += item.vy * dt;
      item.life -= dt;
      if (item.life <= 0) {
        this.floatingDamages.splice(i, 1);
      }
    }
  }

  renderOverlay(ctx, width, height, activeShip) {
    // Screen-edge crimson vignette flash on impact
    if (this.damageFlashTimer > 0) {
      const flashAlpha = (this.damageFlashTimer / this.damageFlashDuration) * 0.42;
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.28,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.72
      );
      grad.addColorStop(0, "rgba(225, 29, 72, 0)");
      grad.addColorStop(1, `rgba(225, 29, 72, ${flashAlpha})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);
    }

    // Invulnerability shield ring around active spacecraft
    if (this.invulnerabilityTimer > 0 && activeShip && !this.isDead) {
      const blink = 0.4 + 0.6 * Math.abs(Math.sin(this.invulnerabilityTimer * 24));
      ctx.save();
      ctx.strokeStyle = `rgba(251, 113, 133, ${blink * 0.85})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(
        activeShip.position.x,
        activeShip.position.y,
        activeShip.radius + 13,
        0,
        Math.PI * 2
      );
      ctx.stroke();
      ctx.restore();
    }

    // Floating damage numbers
    for (const item of this.floatingDamages) {
      const alpha = clamp(item.life / item.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = "700 15px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fda4af";
      ctx.shadowColor = "rgba(225, 29, 72, 0.8)";
      ctx.shadowBlur = 8;
      ctx.fillText(item.text, item.x, item.y);
      ctx.restore();
    }
  }
}
