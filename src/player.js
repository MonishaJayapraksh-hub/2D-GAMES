(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function approach(current, target, maxDelta) {
    if (current < target) return Math.min(target, current + maxDelta);
    if (current > target) return Math.max(target, current - maxDelta);
    return target;
  }

  class PlayerSkiff {
    constructor(config) {
      this.config = config;
      this.reset();
    }

    get feetY() {
      return this.y + this.height / 2;
    }

    getPlatformSurfaces(elapsed, level) {
      const platforms = this.config.GLACIER_PLATFORMS || [];
      const freq = level && level.swellFrequency ? level.swellFrequency : 0.8;
      const amp = level && level.swellAmplitude ? level.swellAmplitude : 0.16;
      const waterline = this.config.WATERLINE_Y;

      const list = [];
      for (let i = 0; i < platforms.length; i++) {
        const g = platforms[i];
        const bob = Math.sin(elapsed * freq * 1.45 + g.phase) * (2.2 + amp * 5);
        list.push({
          index: i,
          id: g.id,
          x: g.x,
          w: g.w,
          topY: waterline - g.deckH + bob,
          bob,
          stationId: g.stationId || null,
          stationLabel: g.stationLabel || null,
          stationX: g.stationX != null ? g.stationX : g.x + g.w / 2
        });
      }
      return list;
    }

    reset() {
      const pCfg = this.config.PLAYER || {};
      const width = pCfg.WIDTH || 24;
      const height = pCfg.HEIGHT || 34;
      const surfaces = this.getPlatformSurfaces(0, null);
      const startPlatform = surfaces[2] || surfaces[0] || null;

      this.width = width;
      this.height = height;
      this.radius = pCfg.RADIUS || this.config.SKIFF.RADIUS || 18;

      this.x = startPlatform ? startPlatform.x + startPlatform.w / 2 : this.config.WIDTH / 2;
      this.y = startPlatform
        ? startPlatform.topY - height / 2
        : this.config.WATERLINE_Y - height / 2;
      this.vx = 0;
      this.vy = 0;

      // Custom character state variables
      this.facing = 1;
      this.grounded = Boolean(startPlatform);
      this.inWater = false;
      this.onPlatformIndex = startPlatform ? startPlatform.index : -1;
      this.activeStation = startPlatform ? startPlatform.stationId : null;
      this.visitedStations = { west: false, east: false };

      this.animState = "idle"; // idle | run | jump | fall | swim
      this.animTime = 0;
      this.walkCycle = 0;
      this.squashX = 1;
      this.squashY = 1;
      this.landFlash = 0;

      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.dropThroughTimer = 0;

      this.ventCooldown = 0;
      this.pumpDirection = 0;
      this.dockedRigIndex = -1;
      this.dockedSide = 0; // -1 left column, +1 right column, 0 none
    }

    update(dt, input, rigManager, context) {
      const pCfg = this.config.PLAYER || {};
      const elapsed = context && context.elapsed != null ? context.elapsed : 0;
      const level = context && context.level ? context.level : null;
      const callbacks = context && context.callbacks ? context.callbacks : null;
      const surfaces =
        context && context.platforms
          ? context.platforms
          : this.getPlatformSurfaces(elapsed, level);

      const prevGrounded = this.grounded;
      const prevInWater = this.inWater;
      const prevFeetY = this.feetY;

      this.animTime += dt;
      if (this.landFlash > 0) this.landFlash = Math.max(0, this.landFlash - dt);
      if (this.dropThroughTimer > 0) {
        this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
      }

      // Read keyboard controls
      let moveX = 0;
      let wantUp = false;
      let wantDown = false;
      let jumpPressed = false;
      let downPressed = false;

      if (input) {
        if (input.anyDown(["ArrowLeft", "KeyA"])) moveX -= 1;
        if (input.anyDown(["ArrowRight", "KeyD"])) moveX += 1;
        wantUp = input.anyDown(["ArrowUp", "KeyW"]);
        wantDown = input.anyDown(["ArrowDown", "KeyS"]);
        jumpPressed = input.consumePressed("KeyW") || input.consumePressed("ArrowUp");
        downPressed = input.consumePressed("KeyS") || input.consumePressed("ArrowDown");
      }

      if (moveX !== 0) {
        this.facing = moveX > 0 ? 1 : -1;
      }

      if (jumpPressed) {
        this.jumpBufferTimer = pCfg.JUMP_BUFFER || 0.12;
      } else if (this.jumpBufferTimer > 0) {
        this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
      }

      if (this.grounded) {
        this.coyoteTimer = pCfg.COYOTE_TIME || 0.12;
      } else if (this.coyoteTimer > 0) {
        this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
      }

      // Drop off glacier platform into the fjord water on Down press
      if (this.grounded && downPressed) {
        this.grounded = false;
        this.onPlatformIndex = -1;
        this.coyoteTimer = 0;
        this.dropThroughTimer = 0.25;
        this.vy = 110;
      }

      const waterlineY = this.config.WATERLINE_Y;
      this.inWater = !this.grounded && this.y > waterlineY + 4;

      // Horizontal acceleration & damping
      const accel = this.grounded
        ? pCfg.RUN_ACCEL || 1600
        : this.inWater
        ? pCfg.SWIM_ACCEL || 920
        : pCfg.AIR_ACCEL || 980;
      const maxVx = this.inWater
        ? pCfg.WATER_MAX_SPEED || 265
        : pCfg.MAX_RUN_SPEED || 255;

      if (moveX !== 0) {
        this.vx += moveX * accel * dt;
        this.vx = clamp(this.vx, -maxVx, maxVx);
      } else {
        const dragRate = this.grounded
          ? pCfg.GROUND_FRICTION || 11.5
          : this.inWater
          ? pCfg.WATER_DRAG || 4.6
          : pCfg.AIR_DRAG || 1.6;
        this.vx *= Math.exp(-dragRate * dt);
        if (Math.abs(this.vx) < 2) this.vx = 0;
      }

      // Jumping & vertical movement (air gravity vs underwater hydro-jet)
      if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
        this.vy = -(pCfg.JUMP_SPEED || 390);
        this.grounded = false;
        this.onPlatformIndex = -1;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.squashX = 0.82;
        this.squashY = 1.22;
        if (callbacks && typeof callbacks.onPlayerJump === "function") {
          callbacks.onPlayerJump(this);
        }
      } else if (this.inWater) {
        const swimAccel = pCfg.SWIM_ACCEL || 920;
        let moveY = 0;
        if (wantUp) moveY -= 1;
        if (wantDown) moveY += 1;
        if (moveY !== 0) {
          this.vy += moveY * swimAccel * dt;
        } else {
          // Slight underwater gravity/buoyancy settle
          this.vy += (pCfg.WATER_GRAVITY || 110) * 0.25 * dt;
        }
        this.vy *= Math.exp(-(pCfg.WATER_DRAG || 4.6) * dt);
        const maxSwimV = pCfg.WATER_MAX_SPEED || 265;
        this.vy = clamp(this.vy, -maxSwimV, maxSwimV);

        // Breach leap out of water onto surface glacier platforms
        if (wantUp && this.y < waterlineY + 26 && this.vy < -105) {
          this.vy = -(pCfg.BREACH_SPEED || 340);
          this.squashX = 0.86;
          this.squashY = 1.16;
        }
      } else if (!this.grounded) {
        const gravity = pCfg.GRAVITY || 980;
        const maxFall = pCfg.MAX_FALL_SPEED || 540;
        this.vy = Math.min(maxFall, this.vy + gravity * dt);
      }

      // Integrate position
      this.x += this.vx * dt;
      this.y += this.vy * dt;

      // Stage horizontal bounds
      const margin = this.width / 2 + 8;
      if (this.x < margin) {
        this.x = margin;
        this.vx = Math.max(0, this.vx);
      } else if (this.x > this.config.WIDTH - margin) {
        this.x = this.config.WIDTH - margin;
        this.vx = Math.min(0, this.vx);
      }

      // Platform landing & walking support
      this.grounded = false;
      this.onPlatformIndex = -1;
      const halfW = this.width * 0.42;

      if (this.dropThroughTimer <= 0 && this.vy >= -20) {
        const nextFeetY = this.feetY;
        for (let i = 0; i < surfaces.length; i++) {
          const plat = surfaces[i];
          const overlapsX =
            this.x + halfW >= plat.x + 2 && this.x - halfW <= plat.x + plat.w - 2;
          if (!overlapsX) continue;

          const wasStandingHere = prevGrounded && prevFeetY <= plat.topY + 12;
          const crossedTop = prevFeetY <= plat.topY + 9 && nextFeetY >= plat.topY - 2;

          if ((wasStandingHere && this.vy >= 0) || (crossedTop && this.vy >= 0)) {
            this.y = plat.topY - this.height / 2;
            this.vy = 0;
            this.grounded = true;
            this.onPlatformIndex = plat.index;
            break;
          }
        }
      }

      // Vertical stage bounds
      const minY = pCfg.MIN_Y || 28;
      const maxY = pCfg.MAX_Y || this.config.SKIFF.WATER_MAX_Y || 482;
      if (this.y < minY) {
        this.y = minY;
        this.vy = Math.max(0, this.vy);
      } else if (this.y > maxY) {
        this.y = maxY;
        this.vy = Math.min(0, this.vy);
      }

      this.inWater = !this.grounded && this.y > waterlineY + 4;

      // Landing & water entry feedback
      if (!prevGrounded && this.grounded) {
        this.squashX = 1.24;
        this.squashY = 0.78;
        this.landFlash = 0.25;
        if (callbacks && typeof callbacks.onPlayerLand === "function") {
          callbacks.onPlayerLand(this);
        }
      }
      if (!prevInWater && this.inWater && this.vy > 45) {
        if (callbacks && typeof callbacks.onPlayerSplash === "function") {
          callbacks.onPlayerSplash(this);
        }
      } else if (prevInWater && !this.inWater && this.vy < -120) {
        if (callbacks && typeof callbacks.onPlayerSplash === "function") {
          callbacks.onPlayerSplash(this);
        }
      }

      // Smooth squash/stretch recovery & animation state machine
      this.squashX = approach(this.squashX, 1, dt * 4.5);
      this.squashY = approach(this.squashY, 1, dt * 4.5);

      if (this.inWater) {
        this.animState = "swim";
        this.walkCycle += dt * (4 + Math.hypot(this.vx, this.vy) * 0.03);
      } else if (!this.grounded) {
        this.animState = this.vy < 0 ? "jump" : "fall";
      } else if (Math.abs(this.vx) > 14) {
        this.animState = "run";
        this.walkCycle += dt * (Math.abs(this.vx) * 0.065);
      } else {
        this.animState = "idle";
        this.walkCycle = approach(this.walkCycle, Math.round(this.walkCycle / Math.PI) * Math.PI, dt * 4);
      }

      // Track active glacier machinery station
      const activePlat =
        this.onPlatformIndex >= 0 ? surfaces[this.onPlatformIndex] : null;
      this.activeStation = activePlat && activePlat.stationId ? activePlat.stationId : null;
      if (this.activeStation) {
        this.visitedStations[this.activeStation] = true;
      }

      if (this.ventCooldown > 0) {
        this.ventCooldown = Math.max(0, this.ventCooldown - dt);
      }

      this._updateRigProximity(rigManager);
    }

    _updateRigProximity(rigManager) {
      this.dockedRigIndex = -1;
      this.dockedSide = 0;
      if (!rigManager || !rigManager.rigs || !rigManager.rigs.length) return;

      // Standing at West / East glacier machinery station auto-targets outer rigs
      if (this.activeStation === "west") {
        rigManager.selectRig(0);
      } else if (this.activeStation === "east") {
        rigManager.selectRig(rigManager.rigs.length - 1);
      }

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

      if (this.dockedRigIndex !== -1) {
        rigManager.selectRig(this.dockedRigIndex);
      } else if (bestDist < 120) {
        rigManager.selectRig(nearestIdx);
      }
    }
  }

  FP.PlayerSkiff = PlayerSkiff;
  FP.PlayerCharacter = PlayerSkiff;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { PlayerSkiff, PlayerCharacter: PlayerSkiff };
  }
})(typeof window !== "undefined" ? window : globalThis);
