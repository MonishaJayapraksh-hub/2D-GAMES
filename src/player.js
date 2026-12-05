(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  class PlayerSkiff {
    constructor(config) {
      this.config = config;
      this.reset();
    }

    reset() {
      this.x = this.config.WIDTH / 2;
      this.y = this.config.WATERLINE_Y + 42;
      this.vx = 0;
      this.vy = 0;
      this.radius = this.config.SKIFF.RADIUS;
      this.facing = 1;
      this.ventCooldown = 0;
      this.pumpDirection = 0;
      this.dockedRigIndex = -1;
      this.dockedSide = 0; // -1 left column, +1 right column, 0 none
    }

    update(dt, input, rigManager) {
      const skiffCfg = this.config.SKIFF;
      const move = input.getMoveVector();

      this.vx += move.dx * skiffCfg.ACCEL * dt;
      this.vy += move.dy * skiffCfg.ACCEL * dt;

      const dragFactor = Math.exp(-skiffCfg.DRAG * dt);
      this.vx *= dragFactor;
      this.vy *= dragFactor;

      const speed = Math.hypot(this.vx, this.vy);
      if (speed > skiffCfg.MAX_SPEED) {
        const scale = skiffCfg.MAX_SPEED / speed;
        this.vx *= scale;
        this.vy *= scale;
      }

      this.x += this.vx * dt;
      this.y += this.vy * dt;

      if (Math.abs(move.dx) > 0.1) {
        this.facing = move.dx > 0 ? 1 : -1;
      }

      const margin = this.radius + 8;
      if (this.x < margin) {
        this.x = margin;
        this.vx = Math.max(0, this.vx);
      } else if (this.x > this.config.WIDTH - margin) {
        this.x = this.config.WIDTH - margin;
        this.vx = Math.min(0, this.vx);
      }

      if (this.y < skiffCfg.WATER_MIN_Y) {
        this.y = skiffCfg.WATER_MIN_Y;
        this.vy = Math.max(0, this.vy);
      } else if (this.y > skiffCfg.WATER_MAX_Y) {
        this.y = skiffCfg.WATER_MAX_Y;
        this.vy = Math.min(0, this.vy);
      }

      if (this.ventCooldown > 0) {
        this.ventCooldown = Math.max(0, this.ventCooldown - dt);
      }

      this._updateRigProximity(rigManager);
    }

    _updateRigProximity(rigManager) {
      this.dockedRigIndex = -1;
      this.dockedSide = 0;
      if (!rigManager || !rigManager.rigs) return;

      let bestDist = Infinity;
      let nearestIdx = rigManager.activeIndex;

      for (let i = 0; i < rigManager.rigs.length; i++) {
        const rig = rigManager.rigs[i];
        const dCenter = Math.hypot(this.x - rig.x, this.y - (rig.topY + 40));
        if (dCenter < bestDist) {
          bestDist = dCenter;
          nearestIdx = i;
        }

        const inYBand = this.y >= rig.topY - 46 && this.y <= rig.bottomY + 12;
        if (inYBand) {
          if (Math.abs(this.x - rig.leftX) <= 36) {
            this.dockedRigIndex = i;
            this.dockedSide = -1;
          } else if (Math.abs(this.x - rig.rightX) <= 36) {
            this.dockedRigIndex = i;
            this.dockedSide = 1;
          }
        }
      }

      // If docked over a rig column, automatically target that rig
      if (this.dockedRigIndex !== -1) {
        rigManager.selectRig(this.dockedRigIndex);
      } else if (bestDist < 120) {
        rigManager.selectRig(nearestIdx);
      }
    }
  }

  FP.PlayerSkiff = PlayerSkiff;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { PlayerSkiff };
  }
})(typeof window !== "undefined" ? window : globalThis);
