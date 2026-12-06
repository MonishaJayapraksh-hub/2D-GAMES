(function (global) {
  "use strict";

  const GS = (global.GS = global.GS || {});

  function createRng(seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  class CavernWorld {
    constructor(config) {
      this.config = config;
      this.rng = createRng(9042026);
      this.platforms = (config.PLATFORMS || []).map((p) => ({ ...p }));
      this.quartzFormations = this._createQuartzFormations();
      this.crystalDecorations = this._createCrystalDecorations();
      this.farDust = this._createFarDust(config.CAVERN.DUST_COUNT || 40);
      this.motes = this._createMotes(config.CAVERN.MOTE_COUNT || 72);
      this.nodes = this._createCrystalNodes();
      this.pulses = [];
      this.sparks = [];
    }

    reset() {
      this.pulses = [];
      this.sparks = [];
      this.nodes = this._createCrystalNodes();
    }

    _createQuartzFormations() {
      return [
        // Left cavern wall quartz clusters
        {
          x: 42,
          y: 268,
          palette: "amethyst",
          phase: 0.4,
          prisms: [
            { dx: -10, dy: 0, angle: 0.95, w: 12, h: 42 },
            { dx: -4, dy: -12, angle: 1.25, w: 14, h: 52 },
            { dx: -6, dy: 12, angle: 0.65, w: 10, h: 32 }
          ]
        },
        {
          x: 44,
          y: 426,
          palette: "rose",
          phase: 1.8,
          prisms: [
            { dx: -8, dy: 0, angle: 1.05, w: 11, h: 34 },
            { dx: -2, dy: -10, angle: 1.35, w: 13, h: 44 }
          ]
        },
        // Right cavern wall quartz clusters
        {
          x: 918,
          y: 262,
          palette: "aether",
          phase: 1.1,
          prisms: [
            { dx: 10, dy: 0, angle: -0.95, w: 12, h: 42 },
            { dx: 4, dy: -12, angle: -1.25, w: 14, h: 52 },
            { dx: 6, dy: 12, angle: -0.65, w: 10, h: 32 }
          ]
        },
        {
          x: 916,
          y: 424,
          palette: "amethyst",
          phase: 2.7,
          prisms: [
            { dx: 8, dy: 0, angle: -1.05, w: 11, h: 36 },
            { dx: 2, dy: -10, angle: -1.35, w: 13, h: 46 }
          ]
        },
        // Ceiling geode pocket clusters
        {
          x: 274,
          y: 52,
          palette: "amethyst",
          phase: 0.9,
          prisms: [
            { dx: -10, dy: -4, angle: 2.85, w: 10, h: 34 },
            { dx: 2, dy: -2, angle: 3.12, w: 13, h: 46 },
            { dx: 14, dy: -5, angle: 3.42, w: 9, h: 30 }
          ]
        },
        {
          x: 482,
          y: 46,
          palette: "aether",
          phase: 2.1,
          prisms: [
            { dx: -14, dy: -2, angle: 2.78, w: 11, h: 36 },
            { dx: 0, dy: 0, angle: 3.14, w: 15, h: 52 },
            { dx: 15, dy: -3, angle: 3.48, w: 11, h: 38 }
          ]
        },
        {
          x: 688,
          y: 54,
          palette: "rose",
          phase: 3.4,
          prisms: [
            { dx: -10, dy: -3, angle: 2.84, w: 10, h: 32 },
            { dx: 2, dy: -2, angle: 3.14, w: 13, h: 44 },
            { dx: 14, dy: -4, angle: 3.44, w: 10, h: 30 }
          ]
        },
        // Floor quartz outcrops
        {
          x: 132,
          y: 476,
          palette: "aether",
          phase: 1.5,
          prisms: [
            { dx: -12, dy: 2, angle: -0.35, w: 10, h: 32 },
            { dx: 0, dy: 0, angle: 0.04, w: 14, h: 48 },
            { dx: 13, dy: 3, angle: 0.42, w: 9, h: 28 }
          ]
        },
        {
          x: 480,
          y: 476,
          palette: "amethyst",
          phase: 2.9,
          prisms: [
            { dx: -16, dy: 3, angle: -0.38, w: 10, h: 28 },
            { dx: 0, dy: 0, angle: 0.0, w: 14, h: 42 },
            { dx: 16, dy: 3, angle: 0.38, w: 10, h: 28 }
          ]
        },
        {
          x: 828,
          y: 476,
          palette: "rose",
          phase: 4.1,
          prisms: [
            { dx: -12, dy: 3, angle: -0.4, w: 10, h: 30 },
            { dx: 0, dy: 0, angle: -0.04, w: 14, h: 46 },
            { dx: 12, dy: 2, angle: 0.36, w: 10, h: 32 }
          ]
        }
      ];
    }

    _createCrystalDecorations() {
      const items = [];
      // Hanging crystal icicles under platforms and small floor shards
      for (let i = 0; i < this.platforms.length; i++) {
        const p = this.platforms[i];
        const count = 4;
        for (let k = 0; k < count; k++) {
          items.push({
            kind: "hang",
            x: p.x + 22 + ((p.w - 44) * k) / (count - 1),
            y: p.y + p.h + 4,
            h: 10 + ((i + k) % 3) * 6,
            w: 5 + (k % 2) * 2,
            palette: p.accent,
            phase: i * 1.3 + k * 0.8
          });
        }
        // Small top-edge crystal bud
        items.push({
          kind: "bud",
          x: p.x + (i % 2 === 0 ? 18 : p.w - 18),
          y: p.y,
          h: 14,
          w: 8,
          palette: p.accent,
          phase: i * 1.9
        });
      }

      // Floor crystal buds along ground
      const floorXs = [215, 310, 390, 575, 655, 745];
      const palettes = ["amethyst", "aether", "rose"];
      for (let i = 0; i < floorXs.length; i++) {
        items.push({
          kind: "bud",
          x: floorXs[i],
          y: this.config.CAVERN.FLOOR_Y,
          h: 11 + (i % 3) * 4,
          w: 7,
          palette: palettes[i % palettes.length],
          phase: i * 1.15
        });
      }
      return items;
    }

    _createFarDust(count) {
      const dust = [];
      for (let i = 0; i < count; i++) {
        dust.push({
          x: this.rng() * this.config.WIDTH,
          y: 30 + this.rng() * (this.config.CAVERN.FLOOR_Y - 50),
          r: 0.8 + this.rng() * 1.4,
          vx: (this.rng() - 0.5) * 6,
          vy: -3 - this.rng() * 5,
          phase: this.rng() * Math.PI * 2
        });
      }
      return dust;
    }

    _createMotes(count) {
      const motes = [];
      const palettes = ["amethyst", "aether", "rose"];
      for (let i = 0; i < count; i++) {
        motes.push({
          x: 40 + this.rng() * (this.config.WIDTH - 80),
          y: 50 + this.rng() * (this.config.CAVERN.FLOOR_Y - 70),
          r: 1.1 + this.rng() * 2.3,
          vy: -9 - this.rng() * 16,
          vx: (this.rng() - 0.5) * 12,
          phase: this.rng() * Math.PI * 2,
          polarity: palettes[i % palettes.length]
        });
      }
      return motes;
    }

    _createCrystalNodes() {
      const positions = [
        { x: 147, y: 326, polarity: "amethyst" },
        { x: 237, y: 178, polarity: "aether" },
        { x: 480, y: 250, polarity: "amethyst" },
        { x: 723, y: 178, polarity: "aether" },
        { x: 813, y: 326, polarity: "amethyst" },
        { x: 480, y: 432, polarity: "aether" }
      ];
      return positions.map((p, idx) => ({
        id: idx,
        x: p.x,
        y: p.y,
        polarity: p.polarity,
        pulse: 0,
        phase: idx * 1.1
      }));
    }

    triggerShiftPulse(x, y, polarity) {
      this.pulses.push({
        x,
        y,
        polarity,
        radius: 14,
        maxRadius: this.config.PLAYER.PULSE_RADIUS,
        life: 0.45,
        maxLife: 0.45
      });

      const color =
        polarity === "amethyst" ? this.config.THEME.AMETHYST : this.config.THEME.AETHER;
      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2 + this.rng() * 0.25;
        const speed = 60 + this.rng() * 115;
        this.sparks.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 1.8 + this.rng() * 2.5,
          life: 0.45 + this.rng() * 0.25,
          maxLife: 0.7,
          color
        });
      }

      let resonantHits = 0;
      const range = this.config.PLAYER.PULSE_RADIUS;
      for (let i = 0; i < this.nodes.length; i++) {
        const node = this.nodes[i];
        const dist = Math.hypot(node.x - x, node.y - y);
        if (dist <= range) {
          node.pulse = 1;
          if (node.polarity === polarity) {
            resonantHits += 1;
          }
          node.polarity = node.polarity === "amethyst" ? "aether" : "amethyst";
        }
      }
      return resonantHits;
    }

    update(dt, elapsed) {
      const w = this.config.WIDTH;
      const floorY = this.config.CAVERN.FLOOR_Y;

      for (let i = 0; i < this.farDust.length; i++) {
        const d = this.farDust[i];
        d.x += (d.vx + Math.sin(elapsed * 0.5 + d.phase) * 3) * dt;
        d.y += d.vy * dt;
        if (d.x < -8) d.x = w + 8;
        if (d.x > w + 8) d.x = -8;
        if (d.y < 24) d.y = floorY - 12;
      }

      for (let i = 0; i < this.motes.length; i++) {
        const m = this.motes[i];
        m.x += (m.vx + Math.sin(elapsed * 0.9 + m.phase) * 7) * dt;
        m.y += m.vy * dt;
        if (m.x < 24) m.x = w - 24;
        if (m.x > w - 24) m.x = 24;
        if (m.y < 24) m.y = floorY - 12;
      }

      for (let i = 0; i < this.nodes.length; i++) {
        if (this.nodes[i].pulse > 0) {
          this.nodes[i].pulse = Math.max(0, this.nodes[i].pulse - dt * 1.8);
        }
      }

      for (let i = this.pulses.length - 1; i >= 0; i--) {
        const p = this.pulses[i];
        p.life -= dt;
        const progress = 1 - Math.max(0, p.life / p.maxLife);
        p.radius = 16 + (p.maxRadius - 16) * progress;
        if (p.life <= 0) this.pulses.splice(i, 1);
      }

      for (let i = this.sparks.length - 1; i >= 0; i--) {
        const s = this.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= Math.exp(-3.4 * dt);
        s.vy *= Math.exp(-3.4 * dt);
        s.life -= dt;
        if (s.life <= 0) this.sparks.splice(i, 1);
      }
    }
  }

  GS.CavernWorld = CavernWorld;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CavernWorld };
  }
})(typeof window !== "undefined" ? window : globalThis);
