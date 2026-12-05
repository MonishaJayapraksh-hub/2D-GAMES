(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  class SurgeManager {
    constructor(level) {
      this.reset(level);
    }

    reset(level) {
      this.level = level;
      this.enabled = Boolean(level && level.surges && level.surges.enabled);
      this.interval = this.enabled ? level.surges.interval : 99;
      this.telegraphDuration = this.enabled ? level.surges.telegraph : 2.5;
      this.strength = this.enabled ? level.surges.strength : 0;

      this.cooldown = this.enabled ? Math.min(5.5, this.interval * 0.65) : 99;
      this.warningTimer = 0;
      this.activeBurstTimer = 0;
      this.targetRigIndex = 0;
      this.targetSide = 1;
      this.state = "idle"; // idle | warning | burst
    }

    update(dt, rigManager, callbacks) {
      if (!this.enabled || !rigManager || !rigManager.rigs.length) return;

      if (this.state === "idle") {
        this.cooldown -= dt;
        if (this.cooldown <= 0) {
          this.targetRigIndex = Math.floor(Math.random() * rigManager.rigs.length);
          this.targetSide = Math.random() < 0.5 ? -1 : 1;
          this.warningTimer = this.telegraphDuration;
          this.state = "warning";
          if (callbacks && typeof callbacks.onSurgeWarning === "function") {
            callbacks.onSurgeWarning(rigManager.rigs[this.targetRigIndex]);
          }
        }
      } else if (this.state === "warning") {
        this.warningTimer -= dt;
        if (this.warningTimer <= 0) {
          const rig = rigManager.rigs[this.targetRigIndex] || rigManager.rigs[0];
          if (rig) {
            rig.applyImpact(this.targetSide, this.strength, 0.75);
            if (callbacks && typeof callbacks.onSurgeTrigger === "function") {
              callbacks.onSurgeTrigger(rig, this.targetSide);
            }
          }
          this.activeBurstTimer = 0.85;
          this.state = "burst";
        }
      } else if (this.state === "burst") {
        this.activeBurstTimer -= dt;
        if (this.activeBurstTimer <= 0) {
          this.state = "idle";
          this.cooldown = this.interval;
        }
      }
    }
  }

  FP.SurgeManager = SurgeManager;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SurgeManager };
  }
})(typeof window !== "undefined" ? window : globalThis);
