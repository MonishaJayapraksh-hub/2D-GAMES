(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function randRange(min, max) {
    return min + Math.random() * (max - min);
  }

  class Iceberg {
    constructor(opts) {
      this.x = opts.x;
      this.y = opts.y;
      this.vx = opts.vx;
      this.vy = opts.vy || 0;
      this.radius = opts.radius || 24;
      this.rot = randRange(0, Math.PI * 2);
      this.rotSpeed = randRange(-0.7, 0.7);
      this.hitCooldown = 0;
      this.rigHitCooldown = 0;
      this.vertices = this._buildPolygon(9, this.radius);
    }

    _buildPolygon(count, radius) {
      const pts = [];
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const r = radius * randRange(0.76, 1.12);
        pts.push({
          x: Math.cos(angle) * r,
          y: Math.sin(angle) * r
        });
      }
      return pts;
    }

    update(dt, config, elapsed) {
      this.x += this.vx * dt;
      this.y += (this.vy + Math.sin(elapsed * 1.8 + this.x * 0.02) * 14) * dt;
      this.rot += this.rotSpeed * dt;

      const minY = config.WATERLINE_Y + this.radius + 10;
      const maxY = config.SEABED_Y - this.radius - 12;
      if (this.y < minY) {
        this.y = minY;
        this.vy = Math.abs(this.vy) * 0.7;
      } else if (this.y > maxY) {
        this.y = maxY;
        this.vy = -Math.abs(this.vy) * 0.7;
      }

      if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dt);
      if (this.rigHitCooldown > 0) this.rigHitCooldown = Math.max(0, this.rigHitCooldown - dt);
    }

    isOutOfBounds(config) {
      const pad = this.radius + 70;
      return this.x < -pad || this.x > config.WIDTH + pad;
    }

    getAABB() {
      const half = this.radius * 0.85;
      return {
        x: this.x - half,
        y: this.y - half,
        w: half * 2,
        h: half * 2
      };
    }
  }

  class IcebergManager {
    constructor(config, level) {
      this.config = config;
      this.level = level;
      this.items = [];
      this.spawnTimer = 1.2;
    }

    reset(level) {
      this.level = level;
      this.items = [];
      this.spawnTimer = 1.2;
    }

    spawnOne() {
      const cfg = this.level.icebergs;
      if (!cfg || !cfg.enabled) return;

      const fromLeft = Math.random() < 0.5;
      const radius = randRange(19, 30);
      const speed = randRange(cfg.speedMin, cfg.speedMax);
      const x = fromLeft ? -radius - 10 : this.config.WIDTH + radius + 10;
      const y = randRange(
        this.config.WATERLINE_Y + 48,
        this.config.SEABED_Y - 62
      );

      this.items.push(
        new Iceberg({
          x,
          y,
          vx: fromLeft ? speed : -speed,
          vy: randRange(-18, 18),
          radius
        })
      );
    }

    update(dt, elapsed) {
      const cfg = this.level.icebergs;
      if (cfg && cfg.enabled) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0 && this.items.length < cfg.maxCount) {
          this.spawnOne();
          this.spawnTimer = cfg.spawnInterval;
        }
      }

      for (let i = this.items.length - 1; i >= 0; i--) {
        const ice = this.items[i];
        ice.update(dt, this.config, elapsed);
        if (ice.isOutOfBounds(this.config)) {
          this.items.splice(i, 1);
        }
      }
    }
  }

  FP.Iceberg = Iceberg;
  FP.IcebergManager = IcebergManager;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { Iceberg, IcebergManager };
  }
})(typeof window !== "undefined" ? window : globalThis);
