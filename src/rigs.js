(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  class UTubeRig {
    constructor(spec, index) {
      this.index = index;
      this.id = spec.id;
      this.label = spec.label || "RIG " + spec.id;
      this.x = spec.x;
      this.topY = 178;
      this.bottomY = 412;
      this.armOffset = 66;
      this.tubeWidth = 36;

      this.basePressure = spec.basePressure != null ? spec.basePressure : 0.36;
      this.tilt = spec.tilt != null ? spec.tilt : 0;
      this.inflowScale = spec.inflowScale != null ? spec.inflowScale : 1.0;
      this.tiltVel = 0;
      this.phaseSeed = index * 1.9 + 0.6;
      this.impactFlash = 0;
      this.ventFlash = 0;
    }

    get leftX() {
      return this.x - this.armOffset;
    }

    get rightX() {
      return this.x + this.armOffset;
    }

    get leftLevel() {
      return clamp(this.basePressure - this.tilt * 0.44, 0.06, 1.15);
    }

    get rightLevel() {
      return clamp(this.basePressure + this.tilt * 0.44, 0.06, 1.15);
    }

    get peakColumnLevel() {
      return Math.max(this.leftLevel, this.rightLevel);
    }

    get imbalance() {
      return Math.abs(this.tilt);
    }

    get effectivePressure() {
      return clamp(this.basePressure + Math.abs(this.tilt) * 0.36, 0, 1.25);
    }

    applyPump(direction, strength, dt) {
      // direction < 0 shifts fluid left (negative tilt), > 0 shifts fluid right
      this.tiltVel += direction * strength * 2.5 * dt;
      this.tilt = clamp(this.tilt + direction * strength * 0.55 * dt, -1, 1);
    }

    applyVent(relief) {
      this.basePressure = clamp(this.basePressure - relief, 0.14, 1.25);
      this.tiltVel *= 0.55;
      this.ventFlash = 0.45;
    }

    applyImpact(side, spikePressure, sloshImpulse) {
      this.basePressure = clamp(this.basePressure + spikePressure, 0.12, 1.25);
      // Impact on left (-1) pushes fluid right (+), impact on right (+1) pushes fluid left (-)
      const pushDir = side < 0 ? 1 : -1;
      this.tiltVel += pushDir * sloshImpulse;
      this.impactFlash = 0.5;
    }

    update(dt, elapsed, level) {
      const freq = level.swellFrequency || 0.8;
      const amp = level.swellAmplitude || 0.16;

      // Fjord swell applies alternating lateral torque to the U-tube fluid
      const swellTorque =
        Math.sin(elapsed * freq * 1.35 + this.phaseSeed) * amp * 1.55 +
        Math.cos(elapsed * freq * 0.65 - this.phaseSeed) * amp * 0.65;

      // Natural U-tube restoring force + fluid damping
      const restoring = -this.tilt * 0.32;
      this.tiltVel += (swellTorque + restoring) * dt;
      this.tiltVel *= Math.exp(-1.85 * dt);

      this.tilt += this.tiltVel * dt;
      if (this.tilt > 1) {
        this.tilt = 1;
        this.tiltVel = Math.min(0, this.tiltVel * -0.3);
      } else if (this.tilt < -1) {
        this.tilt = -1;
        this.tiltVel = Math.max(0, this.tiltVel * -0.3);
      }

      // Steady subterranean inflow slowly increases base pressure
      const inflow = (level.inflowRate || 0.02) * this.inflowScale * dt;
      this.basePressure = clamp(this.basePressure + inflow, 0.12, 1.25);

      if (this.impactFlash > 0) this.impactFlash = Math.max(0, this.impactFlash - dt);
      if (this.ventFlash > 0) this.ventFlash = Math.max(0, this.ventFlash - dt);
    }

    getColumnBounds(side) {
      const cx = side < 0 ? this.leftX : this.rightX;
      return {
        x: cx - this.tubeWidth / 2,
        y: this.topY,
        w: this.tubeWidth,
        h: this.bottomY - this.topY,
        cx
      };
    }
  }

  class RigManager {
    constructor(level) {
      this.rigs = (level.rigs || []).map((spec, idx) => new UTubeRig(spec, idx));
      this.links = (level.links || []).map((link) => ({
        from: link.from,
        to: link.to,
        flowRate: link.flowRate || 0.55,
        open: link.open !== false
      }));
      this.activeIndex = 0;
    }

    get activeRig() {
      return this.rigs[this.activeIndex] || this.rigs[0] || null;
    }

    selectRig(index) {
      if (index >= 0 && index < this.rigs.length) {
        this.activeIndex = index;
      }
    }

    cycleRig() {
      if (this.rigs.length > 0) {
        this.activeIndex = (this.activeIndex + 1) % this.rigs.length;
      }
    }

    handleControls(dt, input, player, config, callbacks) {
      if (!this.rigs.length) return;

      if (input.consumePressed("Tab")) {
        this.cycleRig();
      }
      if (input.consumePressed("Digit1")) this.selectRig(0);
      if (input.consumePressed("Digit2")) this.selectRig(1);
      if (input.consumePressed("Digit3")) this.selectRig(2);

      const rig = this.activeRig;
      if (!rig) return;

      let pumpDir = 0;
      if (input.anyDown(["KeyQ", "BracketLeft"])) pumpDir -= 1;
      if (input.anyDown(["KeyE", "BracketRight"])) pumpDir += 1;

      if (pumpDir !== 0) {
        const dockedBoost =
          player && player.dockedRigIndex === this.activeIndex ? 1.35 : 1.0;
        rig.applyPump(pumpDir, config.PUMP_POWER * dockedBoost, dt);
      }

      if (player) {
        player.pumpDirection = pumpDir;
      }

      if (input.consumePressed("Space")) {
        if (player && player.ventCooldown <= 0) {
          rig.applyVent(config.VENT_RELIEF);
          player.ventCooldown = config.VENT_COOLDOWN;
          if (callbacks && typeof callbacks.onVent === "function") {
            callbacks.onVent(rig);
          }
        }
      }

      if (input.consumePressed("KeyF") || input.consumePressed("KeyV")) {
        this.toggleLinks();
        if (callbacks && typeof callbacks.onToggleLinks === "function") {
          callbacks.onToggleLinks(this.links);
        }
      }
    }

    toggleLinks() {
      if (!this.links.length) return;
      const nextState = !this.links[0].open;
      for (let i = 0; i < this.links.length; i++) {
        this.links[i].open = nextState;
      }
    }

    getMaxPressure() {
      let maxP = 0;
      for (let i = 0; i < this.rigs.length; i++) {
        const p = this.rigs[i].effectivePressure;
        if (p > maxP) maxP = p;
      }
      return maxP;
    }

    update(dt, elapsed, level) {
      for (let i = 0; i < this.rigs.length; i++) {
        this.rigs[i].update(dt, elapsed, level);
      }

      // Linked tank cross-pipe equalization
      for (let i = 0; i < this.links.length; i++) {
        const link = this.links[i];
        if (!link.open) continue;
        const a = this.rigs[link.from];
        const b = this.rigs[link.to];
        if (!a || !b) continue;

        const diff = a.basePressure - b.basePressure;
        const transfer = diff * link.flowRate * dt;
        a.basePressure = clamp(a.basePressure - transfer, 0.12, 1.25);
        b.basePressure = clamp(b.basePressure + transfer, 0.12, 1.25);
        link.lastFlow = transfer;
      }
    }
  }

  FP.UTubeRig = UTubeRig;
  FP.RigManager = RigManager;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { UTubeRig, RigManager };
  }
})(typeof window !== "undefined" ? window : globalThis);
