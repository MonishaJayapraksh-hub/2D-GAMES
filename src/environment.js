(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function createRng(seed) {
    let s = seed >>> 0;
    return function next() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  class FjordEnvironment {
    constructor(config) {
      this.config = config;
      this.rng = createRng(20261206);

      this.stars = this._createStars(48);
      this.snowflakes = this._createSnowflakes(105);
      this.waterMotes = this._createWaterMotes(42);
      this.stackSteam = [];
      this.steamTimer = 0;

      this.glacierPlatforms = (config.GLACIER_PLATFORMS || []).map((g) => ({
        ...g,
        icicles: g.icicles ? g.icicles.slice() : []
      }));

      this.seabedIceClusters = this._createSeabedIce();
    }

    getPlatformSurfaces(elapsed, level) {
      const freq = level && level.swellFrequency ? level.swellFrequency : 0.8;
      const amp = level && level.swellAmplitude ? level.swellAmplitude : 0.16;
      const waterline = this.config.WATERLINE_Y;
      return this.glacierPlatforms.map((g, index) => {
        const bob = Math.sin(elapsed * freq * 1.45 + g.phase) * (2.2 + amp * 5);
        const topY = waterline - g.deckH + bob;
        return {
          index,
          id: g.id,
          x: g.x,
          w: g.w,
          topY,
          bob,
          stationId: g.stationId || null,
          stationLabel: g.stationLabel || null,
          stationX: g.stationX != null ? g.stationX : g.x + g.w / 2
        };
      });
    }

    _createStars(count) {
      const stars = [];
      for (let i = 0; i < count; i++) {
        stars.push({
          x: this.rng() * this.config.WIDTH,
          y: 6 + this.rng() * (this.config.WATERLINE_Y - 58),
          r: 0.7 + this.rng() * 1.4,
          phase: this.rng() * Math.PI * 2,
          speed: 1.2 + this.rng() * 2.2
        });
      }
      return stars;
    }

    _createSnowflakes(count) {
      const flakes = [];
      for (let i = 0; i < count; i++) {
        const layer = i < 65 ? 0 : 1; // 0 = far/fine, 1 = near/soft
        flakes.push({
          x: this.rng() * this.config.WIDTH,
          y: this.rng() * (this.config.WATERLINE_Y + 26),
          layer,
          r: layer === 0 ? 0.9 + this.rng() * 1.2 : 1.7 + this.rng() * 1.9,
          vy: layer === 0 ? 18 + this.rng() * 16 : 32 + this.rng() * 24,
          vxBase: layer === 0 ? -10 - this.rng() * 10 : -18 - this.rng() * 16,
          swayAmp: layer === 0 ? 8 + this.rng() * 8 : 14 + this.rng() * 12,
          swayFreq: 0.9 + this.rng() * 1.4,
          phase: this.rng() * Math.PI * 2,
          alpha: layer === 0 ? 0.42 + this.rng() * 0.3 : 0.65 + this.rng() * 0.3
        });
      }
      return flakes;
    }

    _createWaterMotes(count) {
      const motes = [];
      const minY = this.config.WATERLINE_Y + 18;
      const maxY = this.config.SEABED_Y - 14;
      for (let i = 0; i < count; i++) {
        motes.push({
          x: this.rng() * this.config.WIDTH,
          y: minY + this.rng() * (maxY - minY),
          r: 1 + this.rng() * 2.1,
          vx: 4 + this.rng() * 10,
          vy: -3 - this.rng() * 6,
          phase: this.rng() * Math.PI * 2,
          alpha: 0.16 + this.rng() * 0.28
        });
      }
      return motes;
    }

    _createSeabedIce() {
      const anchors = this.config.SEABED_ICE_ANCHORS || [42, 118, 194, 372, 438, 536, 612, 742, 845, 915];
      return anchors.map((x, idx) => ({
        x,
        shards: [
          { dx: -10, h: 16 + (idx % 3) * 7, w: 9 },
          { dx: 0, h: 24 + ((idx + 1) % 4) * 6, w: 12 },
          { dx: 11, h: 14 + ((idx + 2) % 3) * 6, w: 8 }
        ]
      }));
    }

    update(dt, elapsed, level) {
      const width = this.config.WIDTH;
      const waterline = this.config.WATERLINE_Y;
      const seabed = this.config.SEABED_Y;
      const swellAmp = level && level.swellAmplitude ? level.swellAmplitude : 0.16;
      const windGust = Math.sin(elapsed * 0.32) * (10 + swellAmp * 28);

      for (let i = 0; i < this.snowflakes.length; i++) {
        const f = this.snowflakes[i];
        const sway = Math.sin(elapsed * f.swayFreq + f.phase) * f.swayAmp;
        f.x += (f.vxBase + windGust + sway) * dt;
        f.y += f.vy * dt;

        if (f.x < -12) f.x += width + 24;
        if (f.x > width + 12) f.x -= width + 24;

        if (f.y > waterline + 24) {
          f.y = -8 - (i % 15);
          f.x = ((f.x + width * 0.37) % width + width) % width;
        }
      }

      for (let i = 0; i < this.waterMotes.length; i++) {
        const m = this.waterMotes[i];
        m.x += (m.vx + Math.sin(elapsed * 0.7 + m.phase) * 4) * dt;
        m.y += m.vy * dt;
        if (m.x > width + 8) m.x = -8;
        if (m.y < waterline + 12) {
          m.y = seabed - 12;
        }
      }

      // Subtle industrial exhaust steam puffs from shore glacier towers
      this.steamTimer -= dt;
      if (this.steamTimer <= 0) {
        this.steamTimer = 0.28;
        const leftStackY = waterline - 70;
        const rightStackY = waterline - 70;
        this.stackSteam.push(
          { x: 88, y: leftStackY, vx: -12, vy: -20, r: 4, life: 1.4, maxLife: 1.4 },
          { x: 872, y: rightStackY, vx: -10, vy: -22, r: 4, life: 1.4, maxLife: 1.4 }
        );
      }

      for (let i = this.stackSteam.length - 1; i >= 0; i--) {
        const s = this.stackSteam[i];
        s.x += (s.vx + windGust * 0.25) * dt;
        s.y += s.vy * dt;
        s.r += 7 * dt;
        s.life -= dt;
        if (s.life <= 0) {
          this.stackSteam.splice(i, 1);
        }
      }
    }
  }

  FP.FjordEnvironment = FjordEnvironment;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { FjordEnvironment };
  }
})(typeof window !== "undefined" ? window : globalThis);
