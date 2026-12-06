(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  class GameEngine {
    constructor(deps) {
      this.config = deps.config || FP.CONFIG;
      this.levels = deps.levels || FP.LEVELS;
      this.input = deps.input;
      this.callbacks = deps.callbacks || {};

      this.RigManager = deps.RigManager || FP.RigManager;
      this.PlayerSkiff = deps.PlayerSkiff || FP.PlayerSkiff;
      this.IcebergManager = deps.IcebergManager || FP.IcebergManager;
      this.SurgeManager = deps.SurgeManager || FP.SurgeManager;
      this.resolveCollisions = deps.resolveCollisions || FP.resolveCollisions;

      this.screen = "start"; // start | playing | paused | level_clear | won | lost
      this.levelIndex = 0;
      this.elapsed = 0;
      this.timeRemaining = this.levels[0].duration;
      this.redlineStress = 0;
      this.maxPressure = 0;
      this.loseReason = "";

      this.player = new this.PlayerSkiff(this.config);
      this.loadLevel(0, "start");
    }

    get level() {
      return this.levels[this.levelIndex];
    }

    get integrityPct() {
      const ratio = 1 - this.redlineStress / this.config.OVERPRESSURE_STRESS_MAX;
      return Math.max(0, Math.min(100, Math.round(ratio * 100)));
    }

    get isRedlining() {
      return this.maxPressure >= this.config.REDLINE_THRESHOLD;
    }

    loadLevel(index, targetScreen) {
      const clampedIdx = Math.max(0, Math.min(this.levels.length - 1, index));
      this.levelIndex = clampedIdx;
      const lvl = this.level;

      this.rigManager = new this.RigManager(lvl);
      this.player.reset();
      this.icebergManager = new this.IcebergManager(this.config, lvl);
      this.surgeManager = new this.SurgeManager(lvl);

      this.timeRemaining = lvl.duration;
      this.redlineStress = 0;
      this.maxPressure = this.rigManager.getMaxPressure();
      this.loseReason = "";
      this.screen = targetScreen || "playing";
    }

    startGame() {
      this.loadLevel(0, "playing");
    }

    restartLevel() {
      this.loadLevel(this.levelIndex, "playing");
    }

    nextLevel() {
      if (this.levelIndex + 1 < this.levels.length) {
        this.loadLevel(this.levelIndex + 1, "playing");
      } else {
        this.screen = "won";
      }
    }

    togglePause() {
      if (this.screen === "playing") {
        this.screen = "paused";
      } else if (this.screen === "paused") {
        this.screen = "playing";
      }
    }

    step(dt) {
      this.elapsed += dt;

      if (this.input) {
        if (this.input.consumePressed("KeyP") || this.input.consumePressed("Escape")) {
          this.togglePause();
        }
        if (this.input.consumePressed("KeyR")) {
          if (this.screen === "playing" || this.screen === "paused" || this.screen === "lost") {
            this.restartLevel();
            return;
          }
        }
        if (this.input.consumePressed("Enter")) {
          if (this.screen === "start") {
            this.startGame();
            return;
          } else if (this.screen === "level_clear") {
            this.nextLevel();
            return;
          } else if (this.screen === "lost") {
            this.restartLevel();
            return;
          } else if (this.screen === "won") {
            this.startGame();
            return;
          }
        }
      }

      if (this.screen !== "playing") return;

      this.player.update(dt, this.input, this.rigManager, {
        elapsed: this.elapsed,
        level: this.level,
        callbacks: this.callbacks
      });
      this.rigManager.handleControls(dt, this.input, this.player, this.config, this.callbacks);
      this.rigManager.update(dt, this.elapsed, this.level);
      this.icebergManager.update(dt, this.elapsed);
      this.surgeManager.update(dt, this.rigManager, this.callbacks);
      this.resolveCollisions(this.player, this.icebergManager, this.rigManager, this.callbacks);

      // Evaluate redline pressure & structural integrity
      this.maxPressure = this.rigManager.getMaxPressure();
      if (this.maxPressure >= this.config.BURST_THRESHOLD) {
        this.redlineStress = this.config.OVERPRESSURE_STRESS_MAX;
        this.screen = "lost";
        this.loseReason = "Catastrophic overpressure burst the U-tube rig!";
        if (this.callbacks.onLose) this.callbacks.onLose(this.loseReason);
        return;
      }

      if (this.maxPressure >= this.config.REDLINE_THRESHOLD) {
        const excess = 1 + (this.maxPressure - this.config.REDLINE_THRESHOLD) * 3.2;
        this.redlineStress += dt * excess;
      } else {
        this.redlineStress = Math.max(
          0,
          this.redlineStress - dt * this.config.STRESS_RECOVERY_RATE
        );
      }

      if (this.redlineStress >= this.config.OVERPRESSURE_STRESS_MAX) {
        this.screen = "lost";
        this.loseReason = "Sustained redline pressure ruptured rig seals!";
        if (this.callbacks.onLose) this.callbacks.onLose(this.loseReason);
        return;
      }

      // Countdown timer
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      if (this.timeRemaining <= 0) {
        if (this.levelIndex + 1 < this.levels.length) {
          this.screen = "level_clear";
          if (this.callbacks.onLevelClear) this.callbacks.onLevelClear(this.level);
        } else {
          this.screen = "won";
          if (this.callbacks.onWin) this.callbacks.onWin();
        }
      }
    }
  }

  FP.GameEngine = GameEngine;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { GameEngine };
  }
})(typeof window !== "undefined" ? window : globalThis);
