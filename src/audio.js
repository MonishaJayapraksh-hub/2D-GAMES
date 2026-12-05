(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  class SoundManager {
    constructor() {
      this.ctx = null;
      this.muted = false;
    }

    unlock() {
      if (typeof window === "undefined") return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    }

    toggleMute() {
      this.muted = !this.muted;
      return this.muted;
    }

    _tone(freq, endFreq, duration, type, volume) {
      if (this.muted || !this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(volume || 0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    playVent() {
      this._tone(520, 140, 0.25, "triangle", 0.14);
    }

    playDeflect() {
      this._tone(240, 420, 0.12, "sine", 0.12);
    }

    playRigImpact() {
      this._tone(130, 55, 0.28, "sawtooth", 0.16);
    }

    playSurge() {
      this._tone(160, 82, 0.34, "square", 0.1);
    }

    playLevelClear() {
      this._tone(440, 660, 0.22, "triangle", 0.13);
      setTimeout(() => this._tone(660, 880, 0.28, "triangle", 0.12), 110);
    }

    playLose() {
      this._tone(190, 45, 0.45, "sawtooth", 0.18);
    }
  }

  FP.SoundManager = SoundManager;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { SoundManager };
  }
})(typeof window !== "undefined" ? window : globalThis);
