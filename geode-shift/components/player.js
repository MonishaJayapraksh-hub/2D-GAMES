(function (global) {
  "use strict";

  const GS = (global.GS = global.GS || {});

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function approach(current, target, maxDelta) {
    if (current < target) return Math.min(target, current + maxDelta);
    if (current > target) return Math.max(target, current - maxDelta);
    return target;
  }

  class ArcaneRunner {
    constructor(config) {
      this.config = config;
      this.reset();
    }

    get feetY() {
      return this.y + this.height * 0.5;
    }

    reset() {
      const p = this.config.PLAYER;
      const platforms = this.config.PLATFORMS || [];
      const startBridge = platforms.find((pl) => pl.id === "bridge-center") || null;

      this.width = p.WIDTH || 26;
      this.height = p.HEIGHT || 38;
      this.radius = p.RADIUS || 16;

      this.x = startBridge ? startBridge.x + startBridge.w * 0.5 : p.START_X;
      this.y = startBridge
        ? startBridge.y - this.height * 0.5
        : this.config.CAVERN.FLOOR_Y - this.height * 0.5;
      this.vx = 0;
      this.vy = 0;

      // Custom player state variables
      this.facing = 1;
      this.polarity = "amethyst"; // amethyst | aether
      this.grounded = true;
      this.onPlatformId = startBridge ? startBridge.id : "ground";
      this.animState = "idle"; // idle | run | jump | fall
      this.animTime = 0;
      this.walkCycle = 0;
      this.frameIndex = 0;
      this.squashX = 1;
      this.squashY = 1;

      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.dropThroughTimer = 0;
      this.shiftCooldown = 0;
      this.shiftFlash = 0;
      this.trail = [];
    }

    update(dt, input, world) {
      const p = this.config.PLAYER;
      const floorY = this.config.CAVERN.FLOOR_Y;
      const platforms = (world && world.platforms) || this.config.PLATFORMS || [];

      const prevGrounded = this.grounded;
      const prevFeetY = this.feetY;

      this.animTime += dt;
      if (this.shiftCooldown > 0) this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);
      if (this.shiftFlash > 0) this.shiftFlash = Math.max(0, this.shiftFlash - dt);
      if (this.dropThroughTimer > 0) {
        this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
      }

      // Read keyboard controls
      let moveX = 0;
      let jumpPressed = false;
      let downPressed = false;

      if (input) {
        if (input.anyDown(["ArrowLeft", "KeyA"])) moveX -= 1;
        if (input.anyDown(["ArrowRight", "KeyD"])) moveX += 1;
        jumpPressed = input.consumePressed("KeyW") || input.consumePressed("ArrowUp");
        downPressed = input.consumePressed("KeyS") || input.consumePressed("ArrowDown");
      }

      if (moveX !== 0) {
        this.facing = moveX > 0 ? 1 : -1;
      }

      if (jumpPressed) {
        this.jumpBufferTimer = p.JUMP_BUFFER || 0.12;
      } else if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }

      if (this.grounded) {
        this.coyoteTimer = p.COYOTE_TIME || 0.12;
      } else if (this.coyoteTimer > 0) {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      // Allow dropping off elevated platforms onto lower ledges/ground
      if (this.grounded && downPressed && this.onPlatformId !== "ground") {
        this.grounded = false;
        this.onPlatformId = null;
        this.coyoteTimer = 0;
        this.dropThroughTimer = 0.22;
        this.vy = 95;
      }

      // Horizontal acceleration & friction
      const accel = this.grounded ? p.RUN_ACCEL || 1850 : p.AIR_ACCEL || 1180;
      const maxSpeed = p.MAX_SPEED || 275;
      if (moveX !== 0) {
        this.vx += moveX * accel * dt;
        this.vx = clamp(this.vx, -maxSpeed, maxSpeed);
      } else {
        const friction = this.grounded ? p.GROUND_FRICTION || 12.5 : p.AIR_DRAG || 1.5;
        this.vx *= Math.exp(-friction * dt);
        if (Math.abs(this.vx) < 2) this.vx = 0;
      }

      // Jump launch & gravity
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.vy = -(p.JUMP_SPEED || 545);
        this.grounded = false;
        this.onPlatformId = null;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.squashX = 0.8;
        this.squashY = 1.24;
      } else {
        const gravity = p.GRAVITY || 1080;
        const maxFall = p.MAX_FALL_SPEED || 620;
        this.vy = Math.min(maxFall, this.vy + gravity * dt);
      }

      // Integrate position
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Playable horizontal cavern wall bounds
      const minX = p.BOUNDS_MIN_X != null ? p.BOUNDS_MIN_X : 68;
      const maxX = p.BOUNDS_MAX_X != null ? p.BOUNDS_MAX_X : this.config.WIDTH - 68;
      if (this.x < minX) {
        this.x = minX;
        if (this.vx < 0) this.vx = 0;
      } else if (this.x > maxX) {
        this.x = maxX;
        if (this.vx > 0) this.vx = 0;
      }

      // Playable ceiling bound
      const minY = (p.BOUNDS_TOP_Y || 88) + this.height * 0.5;
      if (this.y < minY) {
        this.y = minY;
        if (this.vy < 0) this.vy = 0;
      }

      // Ground & elevated platform landing detection (swept vertical check prevents falling through)
      this.grounded = false;
      this.onPlatformId = null;
      const nextFeetY = this.feetY;
      const footHalfW = this.width * 0.42;

      if (this.dropThroughTimer <= 0 && this.vy >= 0) {
        for (let i = 0; i < platforms.length; i++) {
          const plat = platforms[i];
          const horizOverlap =
            this.x + footHalfW >= plat.x + 2 && this.x - footHalfW <= plat.x + plat.w - 2;
          if (!horizOverlap) continue;

          if (prevFeetY <= plat.y + 6 && nextFeetY >= plat.y) {
            this.y = plat.y - this.height * 0.5;
            this.vy = 0;
            this.grounded = true;
            this.onPlatformId = plat.id;
            break;
          }
        }
      }

      // Solid cavern floor landing (lowest playable boundary)
      if (!this.grounded && this.feetY >= floorY) {
        this.y = floorY - this.height * 0.5;
        this.vy = 0;
        this.grounded = true;
        this.onPlatformId = "ground";
      }

      // Landing squash & subtle crystal dust puff
      if (!prevGrounded && this.grounded) {
        this.squashX = 1.24;
        this.squashY = 0.78;
        if (world && world.sparks) {
          const sparkColor =
            this.polarity === "amethyst"
              ? this.config.THEME.AMETHYST_CORE
              : this.config.THEME.AETHER_CORE;
          for (let i = 0; i < 6; i++) {
            const dir = i < 3 ? -1 : 1;
            world.sparks.push({
              x: this.x + dir * 4,
              y: this.feetY - 2,
              vx: dir * (28 + (i % 3) * 18),
              vy: -22 - (i % 2) * 18,
              size: 2,
              life: 0.28,
              maxLife: 0.28,
              color: sparkColor
            });
          }
        }
      }

      // Smooth squash/stretch recovery & animation frame progression
      this.squashX = approach(this.squashX, 1, dt * 5.2);
      this.squashY = approach(this.squashY, 1, dt * 5.2);

      if (!this.grounded) {
        this.animState = this.vy < 0 ? "jump" : "fall";
        this.frameIndex = 0;
      } else if (Math.abs(this.vx) > 16) {
        this.animState = "run";
        this.walkCycle += dt * (Math.abs(this.vx) * 0.052);
        this.frameIndex = Math.floor(this.walkCycle) % 4;
      } else {
        this.animState = "idle";
        this.frameIndex = Math.floor(this.animTime * 2.5) % 2;
      }

      // Movement trail
      this.trail.push({ x: this.x, y: this.y, polarity: this.polarity });
      if (this.trail.length > 10) {
        this.trail.shift();
      }

      // Geode Shift polarity pulse
      let pointsGained = 0;
      if (input && input.consumePressed("Space") && this.shiftCooldown <= 0) {
        this.polarity = this.polarity === "amethyst" ? "aether" : "amethyst";
        this.shiftCooldown = p.SHIFT_COOLDOWN || 0.45;
        this.shiftFlash = 0.3;
        if (world && typeof world.triggerShiftPulse === "function") {
          const hits = world.triggerShiftPulse(this.x, this.y, this.polarity);
          pointsGained = 25 + hits * 50;
        }
      }

      return pointsGained;
    }
  }

  GS.ArcaneRunner = ArcaneRunner;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { ArcaneRunner };
  }
})(typeof window !== "undefined" ? window : globalThis);
