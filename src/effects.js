(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  class EffectsManager {
    constructor() {
      this.particles = [];
      this.shake = 0;
    }

    clear() {
      this.particles = [];
      this.shake = 0;
    }

    addShake(amount) {
      this.shake = Math.min(14, this.shake + amount);
    }

    emitSplash(x, y, count) {
      const n = count || 10;
      for (let i = 0; i < n; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 35 + Math.random() * 110;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2 + Math.random() * 3,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color: Math.random() < 0.5 ? "#e5f9ff" : "#6ce3f7"
        });
      }
    }

    emitSnowPuff(x, y) {
      for (let i = 0; i < 8; i++) {
        const side = i < 4 ? -1 : 1;
        const speed = 25 + Math.random() * 55;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 12,
          y,
          vx: side * speed,
          vy: -18 - Math.random() * 28,
          size: 2 + Math.random() * 2.2,
          life: 0.28 + Math.random() * 0.16,
          maxLife: 0.44,
          color: "#eefaff"
        });
      }
    }

    emitSteam(x, y) {
      for (let i = 0; i < 16; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.4;
        const speed = 55 + Math.random() * 95;
        this.particles.push({
          x: x + (Math.random() - 0.5) * 20,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 4 + Math.random() * 5,
          life: 0.55 + Math.random() * 0.35,
          maxLife: 0.9,
          color: "#c8f6ff"
        });
      }
    }

    emitImpact(x, y) {
      for (let i = 0; i < 14; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 60 + Math.random() * 140;
        this.particles.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.5 + Math.random() * 3,
          life: 0.4 + Math.random() * 0.25,
          maxLife: 0.65,
          color: Math.random() < 0.55 ? "#f5b041" : "#ef4747"
        });
      }
    }

    update(dt) {
      if (this.shake > 0) {
        this.shake = Math.max(0, this.shake - dt * 26);
      }
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.exp(-3.0 * dt);
        p.vy *= Math.exp(-3.0 * dt);
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    getShakeOffset() {
      if (this.shake <= 0.1) return { x: 0, y: 0 };
      return {
        x: (Math.random() - 0.5) * 2 * this.shake,
        y: (Math.random() - 0.5) * 2 * this.shake
      };
    }
  }

  FP.EffectsManager = EffectsManager;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { EffectsManager };
  }
})(typeof window !== "undefined" ? window : globalThis);
