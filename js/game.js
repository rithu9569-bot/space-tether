import { AllyShip } from "./allyShip.js";
import { SoundSystem } from "./audio.js";
import { SpaceBackground } from "./background.js";
import { CollectibleManager } from "./collectibles.js";
import { EnemyManager } from "./enemies.js";
import { HazardManager } from "./hazards.js";
import { HealthSystem } from "./health.js";
import { Level1Guide } from "./level1.js";
import { Level2Guide } from "./level2.js";
import { LEVEL_METADATA, ProgressionSystem } from "./progression.js";
import { ScoreSystem } from "./score.js";
import { Spaceship } from "./spaceship.js";
import { SwitchManager } from "./switches.js";
import { TetherSystem } from "./tether.js";
import { distance } from "./utils.js";

const LEVEL1_CONNECTION_SPECS = [
  { id: "SHUTTLE-01", nx: 0.64, ny: 0.38, accentColor: "#fbbf24", glowRgb: "251, 191, 36", vx: 14, vy: -10 },
  { id: "RELAY-02", nx: 0.24, ny: 0.28, accentColor: "#34d399", glowRgb: "52, 211, 153", vx: -12, vy: 12 },
  { id: "CARGO-03", nx: 0.78, ny: 0.72, accentColor: "#f472b6", glowRgb: "244, 114, 182", vx: -15, vy: -9 },
  { id: "PROBE-04", nx: 0.26, ny: 0.74, accentColor: "#a78bfa", glowRgb: "167, 139, 250", vx: 12, vy: 11 },
];

const LEVEL2_CONNECTION_SPECS = [
  { id: "SHUTTLE-01", nx: 0.18, ny: 0.22, accentColor: "#fbbf24", glowRgb: "251, 191, 36", vx: 20, vy: -16, mass: 1.55 },
  { id: "RELAY-02", nx: 0.82, ny: 0.22, accentColor: "#34d399", glowRgb: "52, 211, 153", vx: -20, vy: 14, mass: 1.55 },
  { id: "CARGO-03", nx: 0.82, ny: 0.78, accentColor: "#f472b6", glowRgb: "244, 114, 182", vx: -18, vy: -18, mass: 1.75 },
  { id: "PROBE-04", nx: 0.18, ny: 0.78, accentColor: "#a78bfa", glowRgb: "167, 139, 250", vx: 18, vy: 16, mass: 1.55 },
];

export class Game {
  constructor(renderer, input, ui = {}) {
    this.renderer = renderer;
    this.input = input;
    this.ui = ui;

    this.background = new SpaceBackground();
    this.player = new Spaceship(0, 0);
    this.connectionShips = LEVEL1_CONNECTION_SPECS.map((spec) => new AllyShip(0, 0, spec));
    this.allShips = [this.player, ...this.connectionShips];
    this.tether = new TetherSystem();
    this.hazards = new HazardManager();
    this.enemies = new EnemyManager();
    this.collectibles = new CollectibleManager();
    this.switches = new SwitchManager();
    this.health = new HealthSystem(100);
    this.score = new ScoreSystem();
    this.progression = new ProgressionSystem();
    this.sound = new SoundSystem();
    this.level1 = new Level1Guide();
    this.level2 = new Level2Guide();
    this.currentLevel = 1;
    this.gameState = "menu"; // menu | playing | paused | won | lost
    this.showHelp = false;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this._recordedCompletion = false;
    this._uiThrottleTimer = 0;

    this.activeShip = this.player;
    this.tetheredShip = null;
    this.hasTransferred = false;
    this.enemiesDefeated = 0;
    const isLevel2 = this.currentLevel === 2;
    this.maxEnergy = isLevel2 ? 60 : Infinity;
    this.energy = isLevel2 ? 30 : 0;
    this.tetherAttachCost = isLevel2 ? 10 : 0;
    this.tetherTransferCost = isLevel2 ? 15 : 0;
    this.resourceWarnTimer = 0;
    this.elapsed = 0;
    this.missionDuration = 120;
    this.remainingTime = this.missionDuration;

    this.width = 0;
    this.height = 0;
    this._initialized = false;
    this._reelHold = 0;

    this._bindUi();
    this._bindCanvasTap();
  }

  _bindUi() {
    const { tetherBtn, reelInBtn, reelOutBtn, transferBtn } = this.ui;

    if (tetherBtn) {
      tetherBtn.addEventListener("click", () => {
        tetherBtn.blur();
        this._toggleTether();
        this._syncUi();
      });
    }

    if (reelInBtn) {
      reelInBtn.addEventListener("pointerdown", () => {
        this._reelHold = -1;
      });
      window.addEventListener("pointerup", () => {
        if (this._reelHold === -1) this._reelHold = 0;
      });
      window.addEventListener("pointercancel", () => {
        if (this._reelHold === -1) this._reelHold = 0;
      });
    }

    if (reelOutBtn) {
      reelOutBtn.addEventListener("pointerdown", () => {
        this._reelHold = 1;
      });
      window.addEventListener("pointerup", () => {
        if (this._reelHold === 1) this._reelHold = 0;
      });
      window.addEventListener("pointercancel", () => {
        if (this._reelHold === 1) this._reelHold = 0;
      });
    }

    if (transferBtn) {
      transferBtn.addEventListener("click", () => {
        this._tryTransfer();
      });
    }

    if (this.ui.restartBtn) {
      this.ui.restartBtn.addEventListener("click", () => this.resetMission());
    }

    if (this.ui.continueBtn) {
      this.ui.continueBtn.addEventListener("click", () => {
        this.activeGuide.enableFreeFlight();
        this.gameState = "playing";
        this._syncUi();
      });
    }

    if (this.ui.nextLevelBtn) {
      this.ui.nextLevelBtn.addEventListener("click", () => {
        this.loadLevel(2);
      });
    }

    if (this.ui.levelBtn) {
      this.ui.levelBtn.addEventListener("click", () => {
        this.ui.levelBtn.blur();
        this.loadLevel(this.currentLevel === 1 ? 2 : 1);
      });
    }

    if (this.ui.menuBtn) {
      this.ui.menuBtn.addEventListener("click", () => {
        this.openMenu();
      });
    }

    if (this.ui.playL1Btn) {
      this.ui.playL1Btn.addEventListener("click", () => {
        this.sound.unlock();
        this.loadLevel(1);
      });
    }

    if (this.ui.playL2Btn) {
      this.ui.playL2Btn.addEventListener("click", () => {
        this.sound.unlock();
        this.loadLevel(2);
      });
    }

    if (this.ui.pauseBtn) {
      this.ui.pauseBtn.addEventListener("click", () => {
        this.ui.pauseBtn.blur();
        this.sound.unlock();
        this.togglePause();
      });
    }

    if (this.ui.resumeBtn) {
      this.ui.resumeBtn.addEventListener("click", () => {
        this.togglePause();
      });
    }

    if (this.ui.pauseRestartBtn) {
      this.ui.pauseRestartBtn.addEventListener("click", () => {
        this.gameState = "playing";
        this.resetMission();
      });
    }

    if (this.ui.pauseMenuBtn) {
      this.ui.pauseMenuBtn.addEventListener("click", () => {
        this.openMenu();
      });
    }

    if (this.ui.musicBtn) {
      this.ui.musicBtn.addEventListener("click", () => {
        this.ui.musicBtn.blur();
        this.sound.toggleMusic();
        this._syncUi();
      });
    }

    if (this.ui.sfxBtn) {
      this.ui.sfxBtn.addEventListener("click", () => {
        this.ui.sfxBtn.blur();
        this.sound.unlock();
        this.sound.toggleSfx();
        this._syncUi();
      });
    }

    const openHelp = () => {
      this.sound.unlock();
      this.showHelp = true;
      this._syncUi();
    };
    if (this.ui.howToPlayBtn) this.ui.howToPlayBtn.addEventListener("click", openHelp);
    if (this.ui.pauseHelpBtn) this.ui.pauseHelpBtn.addEventListener("click", openHelp);
    if (this.ui.closeHelpBtn) {
      this.ui.closeHelpBtn.addEventListener("click", () => {
        this.showHelp = false;
        this._syncUi();
      });
    }

    window.addEventListener(
      "pointerdown",
      () => {
        this.sound.unlock();
      },
      { once: true }
    );
  }

  togglePause() {
    if (this.gameState === "playing") {
      this.gameState = "paused";
      this._syncUi();
    } else if (this.gameState === "paused") {
      this.gameState = "playing";
      this.showHelp = false;
      this._syncUi();
    }
  }

  triggerShake(intensity = 6, duration = 0.22) {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTimer = Math.max(this.shakeTimer, duration);
  }

  openMenu() {
    this.gameState = "menu";
    this.tether.detach();
    this.tetheredShip = null;
    this._syncUi();
  }

  get activeGuide() {
    return this.currentLevel === 2 ? this.level2 : this.level1;
  }

  loadLevel(levelNumber) {
    this.currentLevel = levelNumber === 2 ? 2 : 1;
    this.gameState = "playing";
    this.progression.startTransition();
    this.resetMission();
  }

  resetMission() {
    const specs = this.currentLevel === 2 ? LEVEL2_CONNECTION_SPECS : LEVEL1_CONNECTION_SPECS;
    if (this.gameState !== "menu") {
      this.gameState = "playing";
    }
    this.tether.detach();
    this.tetheredShip = null;
    this.activeShip = this.player;
    this.health.reset();

    this.player.velocity.x = 0;
    this.player.velocity.y = 0;
    this.player.setPosition(
      this.width * (this.currentLevel === 2 ? 0.34 : 0.46),
      this.height * 0.54
    );

    this.connectionShips.forEach((ship, index) => {
      const spec = specs[index];
      ship.velocity.x = spec.vx;
      ship.velocity.y = spec.vy;
      ship.mass = spec.mass ?? 1.35;
      ship.setPosition(this.width * spec.nx, this.height * spec.ny);
    });

    this.hazards.init(
      this.width,
      this.height,
      this.allShips.map((s) => s.position),
      this.currentLevel
    );
    this.enemies.init(
      this.width,
      this.height,
      this.allShips.map((s) => s.position),
      this.currentLevel
    );
    this.collectibles.init(
      this.width,
      this.height,
      this.allShips.map((s) => s.position)
    );
    if (this.currentLevel === 2) {
      this.switches.init(this.width, this.height);
    }

    this.enemiesDefeated = 0;
    const isLevel2 = this.currentLevel === 2;
    this.maxEnergy = isLevel2 ? 60 : Infinity;
    this.energy = isLevel2 ? 30 : 0;
    this.tetherAttachCost = isLevel2 ? 10 : 0;
    this.tetherTransferCost = isLevel2 ? 15 : 0;
    this.resourceWarnTimer = 0;
    this.elapsed = 0;
    this.hasTransferred = false;
    this.missionDuration = this.currentLevel === 2 ? 110 : 120;
    this.remainingTime = this.missionDuration;
    this.score.reset();
    this.level1.reset(this.player.position);
    this.level2.reset();
    this._recordedCompletion = false;
    this._syncUi();
  }

  _bindCanvasTap() {
    const canvas = this.renderer.canvas;
    canvas.addEventListener("pointerdown", (e) => {
      const world = this.renderer.screenToWorld(e.clientX, e.clientY);
      const tappedShip = this.allShips.find(
        (ship) => ship !== this.activeShip && distance(world, ship.position) <= ship.radius + 18
      );
      if (!tappedShip) return;

      if (this.tether.connected && this.tetheredShip === tappedShip) {
        this.tether.detach();
        this.tetheredShip = null;
        this._syncUi();
      } else if (!this.tether.connected && this.tether.canAttach(this.activeShip, tappedShip)) {
        this._tryAttach(tappedShip);
        this._syncUi();
      }
    });
  }

  _getNearestCandidate() {
    let bestShip = null;
    let bestDist = Infinity;

    for (const ship of this.allShips) {
      if (ship === this.activeShip) continue;
      const d = distance(this.activeShip.position, ship.position);
      if (d <= this.tether.maxAttachRange && d < bestDist) {
        bestDist = d;
        bestShip = ship;
      }
    }
    return bestShip;
  }

  _tryAttach(target) {
    if (!target || !this.tether.canAttach(this.activeShip, target)) return false;
    if (this.energy < this.tetherAttachCost) {
      this._triggerResourceWarning(`NEED ${this.tetherAttachCost} EN`);
      return false;
    }
    if (this.tether.attach(this.activeShip, target)) {
      this.energy = Math.max(0, this.energy - this.tetherAttachCost);
      this.tetheredShip = target;
      this.score.onTetherAttached(target, this.elapsed);
      this.sound.playSfx("tether");
      return true;
    }
    return false;
  }

  _tryTransfer() {
    if (!this.tether.connected || !this.tetheredShip || this.tether.transferring) return false;
    if (this.energy < this.tetherTransferCost) {
      this._triggerResourceWarning(`NEED ${this.tetherTransferCost} EN`);
      return false;
    }
    if (this.tether.startTransfer(this.activeShip, this.tetheredShip)) {
      this.energy = Math.max(0, this.energy - this.tetherTransferCost);
      this.sound.playSfx("transfer");
      return true;
    }
    return false;
  }

  _triggerResourceWarning(label) {
    this.resourceWarnTimer = 0.7;
    this.score.popups.push({
      x: this.activeShip.position.x,
      y: this.activeShip.position.y - 28,
      vy: -26,
      text: label,
      color: "#fb7185",
      life: 0.75,
      maxLife: 0.75,
    });
  }

  _toggleTether() {
    if (this.tether.connected) {
      this.tether.detach();
      this.tetheredShip = null;
      this.sound.playSfx("detach");
      return;
    }
    const target = this._getNearestCandidate();
    if (target) {
      this._tryAttach(target);
    }
  }

  resize(viewport) {
    this.width = viewport.logicalWidth;
    this.height = viewport.logicalHeight;
    this.background.resize(this.width, this.height);

    if (!this._initialized) {
      this._initialized = true;
      this.resetMission();
    } else {
      const bounds = { width: this.width, height: this.height };
      for (const ship of this.allShips) {
        ship.clampToBounds(bounds, ship === this.activeShip);
      }
      this.hazards.clampToBounds(this.width, this.height);
      this.enemies.clampToBounds(this.width, this.height);
      this.collectibles.clampToBounds(this.width, this.height);
      if (this.currentLevel === 2) {
        this.switches.clampToBounds(this.width, this.height);
      }
    }
  }

  get isMissionEnded() {
    return this.gameState === "won" || this.gameState === "lost";
  }

  update(dt) {
    const bounds = { width: this.width, height: this.height };
    this.elapsed += dt;
    this.progression.updateTransition(dt);

    if (this.gameState === "menu") {
      this.background.update(dt * 0.45);
      this.input.clearFrameState();
      return;
    }

    if (this.input.consumeJustPressed("Escape") || this.input.consumeJustPressed("KeyP")) {
      if (this.showHelp) {
        this.showHelp = false;
      } else {
        this.togglePause();
      }
      this.input.clearFrameState();
      this._syncUi();
      return;
    }

    if (this.gameState === "paused") {
      if (this.input.consumeJustPressed("KeyR")) {
        this.gameState = "playing";
        this.resetMission();
      } else if (this.input.consumeJustPressed("KeyM")) {
        this.openMenu();
      }
      this.input.clearFrameState();
      this._syncUi();
      return;
    }

    if (this.isMissionEnded) {
      this.background.update(dt * 0.3);
      this.health.update(dt);
      this.score.update(dt);
      if (this.input.consumeJustPressed("KeyR") || this.input.consumeJustPressed("Enter")) {
        this.resetMission();
      } else if (this.input.consumeJustPressed("KeyM")) {
        this.openMenu();
      }
      this.input.clearFrameState();
      this._syncUi();
      return;
    }

    this.remainingTime = Math.max(0, this.remainingTime - dt);

    if (this.input.consumeJustPressed("Space") || this.input.consumeJustPressed("KeyE")) {
      this._toggleTether();
    }

    if (
      this.tether.connected &&
      this.tetheredShip &&
      (this.input.consumeJustPressed("Tab") || this.input.consumeJustPressed("KeyX"))
    ) {
      this._tryTransfer();
    }

    if (this.resourceWarnTimer > 0) {
      this.resourceWarnTimer = Math.max(0, this.resourceWarnTimer - dt);
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer === 0) this.shakeIntensity = 0;
    }

    let reelDir = this._reelHold;
    if (this.input.isPressed("KeyQ")) reelDir = -1;
    else if (this.input.isPressed("KeyF")) reelDir = 1;
    if (reelDir !== 0) {
      this.tether.reel(reelDir, dt);
    }

    this.background.update(dt);
    this.hazards.update(dt, bounds);
    this.enemies.update(dt, bounds, this.activeShip);
    this.health.update(dt);

    const activeInput = this.tether.transferring ? null : this.input;
    this.player.update(dt, this.activeShip === this.player ? activeInput : null, bounds);

    for (const ship of this.connectionShips) {
      const isControlled = this.activeShip === ship;
      const isTethered = this.tether.connected && (this.tetheredShip === ship || isControlled);
      ship.update(dt, isControlled ? activeInput : null, bounds, isTethered);
    }

    const tetherEvent = this.tether.update(dt);
    if (tetherEvent && tetherEvent.transferredTo) {
      const previousActive = this.activeShip;
      this.activeShip = tetherEvent.transferredTo;
      this.tetheredShip = previousActive;
      this.hasTransferred = true;
    }

    // Check collisions between active (and tethered) spacecraft and hazards
    let tookDamage = false;
    const collision = this.hazards.resolveShipCollision(this.activeShip);
    if (collision) {
      const dmgRes = this.health.takeDamage(collision.damage, collision.contactX, collision.contactY);
      if (dmgRes.applied) {
        tookDamage = true;
        this.sound.playSfx("damage");
        this.triggerShake(7, 0.25);
      }
    }

    if (this.tether.connected && this.tetheredShip) {
      this.hazards.resolveShipCollision(this.tetheredShip);
    }

    const enemyResult = this.enemies.resolveCollisions(
      this.activeShip,
      this.tether.connected ? this.tetheredShip : null
    );
    if (enemyResult.playerHit) {
      const dmgRes = this.health.takeDamage(
        enemyResult.playerHit.damage,
        enemyResult.playerHit.contactX,
        enemyResult.playerHit.contactY
      );
      if (dmgRes.applied) {
        tookDamage = true;
        this.sound.playSfx("damage");
        this.triggerShake(7, 0.25);
      }
    }
    if (enemyResult.defeatedCount > 0) {
      this.enemiesDefeated += enemyResult.defeatedCount;
      this.score.onEnemyDefeated(enemyResult.defeatedCount, this.activeShip);
      this.sound.playSfx("defeat");
      this.triggerShake(5, 0.18);
    }

    for (const ship of this.allShips) {
      ship.clampToBounds(bounds, ship === this.activeShip);
    }

    const collectors = this.tether.connected && this.tetheredShip
      ? [this.activeShip, this.tetheredShip]
      : [this.activeShip];

    if (this.currentLevel === 2) {
      const activatedSwitches = this.switches.update(dt, collectors);
      for (const sw of activatedSwitches) {
        this.score.addPoints(150, `SWITCH ${sw.id}`, sw.x, sw.y, "#34d399");
        this.sound.playSfx("switch");
      }
      const barrierHit = this.switches.resolveBarrierCollision(this.activeShip);
      if (barrierHit) {
        const dmgRes = this.health.takeDamage(
          barrierHit.damage,
          barrierHit.contactX,
          barrierHit.contactY
        );
        if (dmgRes.applied) {
          tookDamage = true;
          this.sound.playSfx("damage");
          this.triggerShake(8, 0.25);
        }
      }
      if (this.tether.connected && this.tetheredShip) {
        this.switches.resolveBarrierCollision(this.tetheredShip);
      }
    }

    const canCollect = this.energy < this.maxEnergy;
    const gainedEnergy = this.collectibles.update(dt, bounds, collectors, canCollect);
    if (gainedEnergy > 0) {
      const nextEnergy = Math.min(this.maxEnergy, this.energy + gainedEnergy);
      const actualGain = nextEnergy - this.energy;
      this.energy = nextEnergy;
      if (actualGain > 0) {
        this.score.onResourceCollected(actualGain, this.activeShip);
        this.sound.playSfx("collect");
      }
    }

    this.score.update(dt, this.activeShip, this.hazards.hazards, tookDamage);

    const guideEvent = this.activeGuide.update(dt, {
      activeShip: this.activeShip,
      tether: this.tether,
      hasTransferred: this.hasTransferred,
      switchesActivated: this.switches.activatedCount,
      energy: this.energy,
      enemiesDefeated: this.enemiesDefeated,
    });
    if (guideEvent) {
      this.score.addPoints(
        guideEvent.reward,
        guideEvent.allCompleted ? `LEVEL ${this.currentLevel} CLEAR!` : "STAGE STEP",
        this.activeShip.position.x,
        this.activeShip.position.y,
        guideEvent.allCompleted ? "#34d399" : "#a78bfa"
      );
      if (guideEvent.allCompleted && !this._recordedCompletion) {
        this._recordedCompletion = true;
        this.progression.recordLevelCompletion(this.currentLevel, this.score.score);
        if (!this.activeGuide.freeFlight) {
          this.gameState = "won";
          this.sound.playSfx("victory");
        }
      }
    }

    if (this.health.isDead || this.remainingTime <= 0) {
      this.gameState = "lost";
      this.sound.playSfx("loss");
    }

    this.input.clearFrameState();
    this._uiThrottleTimer += dt;
    if (this._uiThrottleTimer >= 0.1 || this.isMissionEnded) {
      this._uiThrottleTimer = 0;
      this._syncUi();
    }
  }

  _formatTime(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }

  _syncUi() {
    const {
      tetherBtn,
      tetherActions,
      tetherHud,
      healthBarFill,
      healthLabel,
      resourceLabel,
      objectiveHud,
      timerHud,
      timerValue,
      scoreValue,
      highScoreValue,
      gameOverCard,
      gameOverTitle,
      gameOverSubtitle,
      gameOverScore,
      progressionSummary,
      menuOverlay,
      menuProgression,
      pauseOverlay,
      instructionsOverlay,
      pauseBtn,
      musicBtn,
      sfxBtn,
      transitionOverlay,
      transitionTitle,
      transitionSubtitle,
      nextLevelBtn,
      continueBtn,
      restartBtn,
      levelBtn,
      gameOverOverlay,
    } = this.ui;
    const ended = this.isMissionEnded;
    const inMenu = this.gameState === "menu";
    const isPaused = this.gameState === "paused";

    if (menuOverlay) {
      menuOverlay.classList.toggle("hidden", !inMenu || this.showHelp);
    }
    if (pauseOverlay) {
      pauseOverlay.classList.toggle("hidden", !isPaused || this.showHelp);
    }
    if (instructionsOverlay) {
      instructionsOverlay.classList.toggle("hidden", !this.showHelp);
    }
    if (menuProgression) {
      menuProgression.textContent = this.progression.getSummaryText();
    }
    if (pauseBtn) {
      pauseBtn.classList.toggle("hidden", inMenu || ended);
      pauseBtn.textContent = isPaused ? "RESUME (P)" : "PAUSE (P)";
    }
    if (levelBtn) {
      levelBtn.classList.toggle("hidden", inMenu);
    }
    if (timerHud) {
      timerHud.classList.toggle("hidden", inMenu);
    }
    if (this.ui.guideBanner) {
      this.ui.guideBanner.classList.toggle("hidden", inMenu);
    }
    if (this.ui.tetherControls) {
      this.ui.tetherControls.classList.toggle("hidden", inMenu || ended);
    }
    if (musicBtn) {
      musicBtn.textContent = this.sound.musicEnabled ? "MUSIC: ON" : "MUSIC: OFF";
      musicBtn.classList.toggle("muted", !this.sound.musicEnabled);
    }
    if (sfxBtn) {
      sfxBtn.textContent = this.sound.sfxEnabled ? "SFX: ON" : "SFX: OFF";
      sfxBtn.classList.toggle("muted", !this.sound.sfxEnabled);
    }

    if (levelBtn) {
      const doneMark = this.progression.isLevelCompleted(this.currentLevel) ? " \u2713" : "";
      levelBtn.textContent = `STAGE: LEVEL ${this.currentLevel}${doneMark}`;
    }

    if (transitionOverlay && transitionTitle && transitionSubtitle) {
      const showTrans = this.progression.isTransitioning() && !ended;
      transitionOverlay.classList.toggle("hidden", !showTrans);
      if (showTrans) {
        const meta = LEVEL_METADATA[this.currentLevel];
        transitionTitle.textContent = meta.name;
        transitionSubtitle.textContent = meta.subtitle;
      }
    }

    if (tetherActions) {
      tetherActions.classList.toggle("hidden", !this.tether.connected || ended);
    }

    if (healthBarFill && healthLabel) {
      const pct = Math.round(this.health.ratio * 100);
      healthBarFill.style.width = `${pct}%`;
      healthBarFill.className = pct <= 25 ? "critical" : pct <= 50 ? "caution" : "";
      healthLabel.textContent = `HULL ${this.health.currentHealth}%`;
    }

    if (resourceLabel) {
      if (Number.isFinite(this.maxEnergy)) {
        const atCap = this.energy >= this.maxEnergy;
        resourceLabel.textContent = atCap
          ? `ENERGY ${this.energy}/${this.maxEnergy} (MAX)`
          : `ENERGY ${this.energy}/${this.maxEnergy}`;
        resourceLabel.className =
          this.resourceWarnTimer > 0 ? "warn" : atCap ? "at-cap" : "";
      } else {
        resourceLabel.textContent = `ENERGY ${this.energy}`;
        resourceLabel.className = "";
      }
    }

    if (timerValue && timerHud) {
      timerValue.textContent = this._formatTime(this.remainingTime);
      timerHud.classList.toggle("low", this.remainingTime <= 20 && this.remainingTime > 0);
    }

    if (objectiveHud) {
      const obj = this.score.getCurrentObjective();
      objectiveHud.textContent = `OBJ: ${obj.title} (${obj.progress}/${obj.target}) \u2022 +${obj.reward}`;
    }

    if (scoreValue) {
      scoreValue.textContent = `SCORE ${this.score.score}`;
    }
    if (highScoreValue) {
      highScoreValue.textContent = `BEST ${this.score.highScore}`;
    }

    const candidate = this.tether.connected ? null : this._getNearestCandidate();
    if (tetherHud) {
      if (this.tether.connected && this.tetheredShip) {
        const m = this.tether.getMetrics();
        tetherHud.className = "connected";
        tetherHud.textContent = `TETHER: ${this.tetheredShip.label} \u2022 ${Math.round(m.currentLength)}m \u2022 ${Math.round(m.tension * 100)}%`;
      } else if (candidate) {
        tetherHud.className = "ready";
        tetherHud.textContent = `TETHER: READY (${candidate.label})`;
      } else {
        tetherHud.className = "";
        tetherHud.textContent = "TETHER: FREE FLIGHT";
      }
    }

    if (gameOverOverlay) {
      gameOverOverlay.classList.toggle("hidden", !ended || inMenu);
      const isSuccess = this.gameState === "won";
      if (gameOverCard) {
        gameOverCard.classList.toggle("success", isSuccess);
        gameOverCard.classList.toggle("failure", this.gameState === "lost");
      }
      if (nextLevelBtn) {
        nextLevelBtn.classList.toggle("hidden", !(isSuccess && this.currentLevel === 1));
      }
      if (continueBtn) {
        continueBtn.classList.toggle("hidden", !isSuccess);
      }
      if (restartBtn) {
        restartBtn.textContent = isSuccess ? "PLAY AGAIN (R)" : "RETRY LEVEL (R)";
      }

      if (ended && gameOverTitle && gameOverSubtitle) {
        if (this.gameState === "lost") {
          gameOverTitle.textContent = this.health.isDead ? "HULL BREACHED" : "TIME EXPIRED";
          gameOverTitle.style.color = "#fb7185";
          gameOverSubtitle.textContent = this.health.isDead
            ? "Your spacecraft sustained critical damage."
            : "Mission timer ran out before all objectives were cleared.";
        } else if (isSuccess) {
          gameOverTitle.textContent =
            this.currentLevel === 2 ? "MISSION VICTORY!" : "LEVEL 1 COMPLETE!";
          gameOverTitle.style.color = "#34d399";
          gameOverSubtitle.textContent =
            this.currentLevel === 2
              ? `All sectors cleared with ${this._formatTime(this.remainingTime)} remaining!`
              : `All Level 1 objectives cleared with ${this._formatTime(this.remainingTime)} remaining!`;
        }
      }
    }

    if (gameOverScore) {
      gameOverScore.textContent = `SCORE ${this.score.score} \u2022 ENERGY ${this.energy} \u2022 BEST ${this.score.highScore}`;
    }
    if (progressionSummary) {
      progressionSummary.textContent = this.progression.getSummaryText();
    }

    const { guideBanner, guideTitle, guideHint } = this.ui;
    if (guideBanner && guideTitle && guideHint) {
      const step = this.activeGuide.getCurrentStep({
        switchesActivated: this.switches.activatedCount,
        energy: this.energy,
        enemiesDefeated: this.enemiesDefeated,
      });
      guideBanner.classList.toggle("complete", this.activeGuide.completed);
      guideTitle.textContent = step.progressText
        ? `${step.title} (${step.progressText})`
        : step.title;
      guideHint.textContent = step.hint;
    }

    if (!tetherBtn) return;
    if (ended) {
      tetherBtn.disabled = true;
      tetherBtn.className = "";
      return;
    }
    if (this.tether.connected && this.tetheredShip) {
      tetherBtn.disabled = false;
      tetherBtn.className = "connected";
      tetherBtn.textContent = `DETACH ${this.tetheredShip.label} (SPACE)`;
    } else if (candidate) {
      const canAfford = this.energy >= this.tetherAttachCost;
      tetherBtn.disabled = !canAfford;
      tetherBtn.className = canAfford ? "ready" : "";
      tetherBtn.textContent =
        this.tetherAttachCost > 0
          ? `TETHER ${candidate.label} (-${this.tetherAttachCost} EN)`
          : `TETHER ${candidate.label} (SPACE)`;
    } else {
      tetherBtn.disabled = true;
      tetherBtn.className = "";
      tetherBtn.textContent = "APPROACH CRAFT TO TETHER";
    }
  }

  render() {
    const { renderer } = this;
    const ctx = renderer.ctx;
    const nearestCandidate = this.tether.connected ? null : this._getNearestCandidate();

    renderer.beginFrame("#020308");
    ctx.save();
    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.25);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }
    this.background.render(ctx);
    if (this.gameState !== "menu") {
      if (this.currentLevel === 2) {
        this.switches.render(ctx);
      }
      this.collectibles.render(ctx);
      this.hazards.render(ctx);
      this.enemies.render(ctx);
      this.tether.render(ctx, this.activeShip, nearestCandidate);

      for (const ship of this.connectionShips) {
        const isControlled = this.activeShip === ship;
        const isTethered = this.tether.connected && (this.tetheredShip === ship || isControlled);
        const inRange = !this.tether.connected && this.tether.canAttach(this.activeShip, ship);
        const isHighlighted = ship === nearestCandidate;
        ship.render(ctx, inRange, isTethered, isControlled, isHighlighted);
      }

      this.player.render(ctx, this.activeShip === this.player);
      this.activeGuide.renderGuideMarkers(ctx, this.activeShip, this.connectionShips[0]);
      this.score.render(ctx);
      this.health.renderOverlay(ctx, this.width, this.height, this.activeShip);
      this._renderTouchJoystick(ctx);
    }
    ctx.restore();
  }

  _renderTouchJoystick(ctx) {
    const joy = this.input?.joystick;
    if (!joy || !joy.active) return;

    ctx.save();
    ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(joy.originX, joy.originY, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "rgba(56, 189, 248, 0.65)";
    ctx.strokeStyle = "rgba(224, 242, 254, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(joy.currentX, joy.currentY, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
