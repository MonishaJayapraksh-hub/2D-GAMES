(function (global) {
  "use strict";

  const GS = (global.GS = global.GS || {});

  class GeodeRenderer {
    constructor(config) {
      this.config = config;
      this.spriteCache = this._buildSpriteAtlas();
    }

    _buildSpriteAtlas() {
      if (typeof document === "undefined") return null;
      const cache = {};
      const polarities = ["amethyst", "aether"];
      const poses = [
        { state: "idle", frame: 0 },
        { state: "idle", frame: 1 },
        { state: "run", frame: 0 },
        { state: "run", frame: 1 },
        { state: "run", frame: 2 },
        { state: "run", frame: 3 },
        { state: "jump", frame: 0 },
        { state: "fall", frame: 0 }
      ];

      for (let p = 0; p < polarities.length; p++) {
        const polarity = polarities[p];
        for (let k = 0; k < poses.length; k++) {
          const pose = poses[k];
          const key = `${polarity}-${pose.state}-${pose.frame}`;
          cache[key] = this._paintSpriteFrame(polarity, pose.state, pose.frame);
        }
      }
      return cache;
    }

    _paintSpriteFrame(polarity, animState, frame) {
      const canvas = document.createElement("canvas");
      const scale = 2;
      canvas.width = 36 * scale;
      canvas.height = 46 * scale;
      const sctx = canvas.getContext("2d");
      sctx.scale(scale, scale);
      sctx.translate(18, 25);

      const theme = this.config.THEME;
      const pal = this._paletteColors(polarity);

      // Pose offsets for 4-frame run, 2-frame idle, jump, and fall
      let bodyY = 0;
      let lean = 0;
      let legA = 0;
      let legB = 0;
      let armAngle = 0;
      let cloakFlare = 0;

      if (animState === "idle") {
        bodyY = frame === 1 ? -1.2 : 0;
        cloakFlare = frame === 1 ? 1.5 : 0;
      } else if (animState === "run") {
        const angles = [0.65, 0.15, -0.65, -0.15];
        const bobs = [-1.4, 0.4, -1.4, 0.4];
        legA = angles[frame % 4];
        legB = -legA;
        bodyY = bobs[frame % 4];
        lean = 0.1;
        armAngle = -legA * 0.7;
        cloakFlare = 3.5;
      } else if (animState === "jump") {
        bodyY = -2;
        lean = 0.08;
        legA = -0.45;
        legB = 0.35;
        armAngle = -0.85;
        cloakFlare = 4;
      } else if (animState === "fall") {
        bodyY = 1;
        lean = -0.06;
        legA = 0.25;
        legB = -0.25;
        armAngle = -1.2;
        cloakFlare = 5;
      }

      sctx.save();
      sctx.translate(0, bodyY);
      sctx.rotate(lean);

      // Back leg & boot
      this._paintSpriteLeg(sctx, -2, 6, legB, "#150e24", theme.GOLD_DIM);

      // Flowing obsidian arcane cloak
      sctx.fillStyle = "#19102b";
      sctx.strokeStyle = theme.GOLD_DIM;
      sctx.lineWidth = 1.2;
      sctx.beginPath();
      sctx.moveTo(-4, -9);
      sctx.lineTo(-12 - cloakFlare, 11);
      sctx.lineTo(3, 12);
      sctx.lineTo(6, -6);
      sctx.closePath();
      sctx.fill();
      sctx.stroke();

      // Front leg & gold-trimmed boot
      this._paintSpriteLeg(sctx, 2, 6, legA, "#23173b", theme.GOLD);

      // Tunic torso with tarnished gold rune sash
      sctx.fillStyle = "#221638";
      sctx.strokeStyle = theme.GOLD;
      sctx.lineWidth = 1.3;
      sctx.beginPath();
      sctx.roundRect
        ? sctx.roundRect(-6, -7, 12, 14, 3)
        : sctx.rect(-6, -7, 12, 14);
      sctx.fill();
      sctx.stroke();

      // Glowing chest core rune
      sctx.fillStyle = pal.main;
      sctx.beginPath();
      sctx.moveTo(0, -4);
      sctx.lineTo(3.2, 0);
      sctx.lineTo(0, 4);
      sctx.lineTo(-3.2, 0);
      sctx.closePath();
      sctx.fill();

      // Articulated arm holding glowing crystal catalyst
      sctx.save();
      sctx.translate(2, -3);
      sctx.rotate(armAngle);
      sctx.strokeStyle = "#2e1f4a";
      sctx.lineWidth = 3.2;
      sctx.lineCap = "round";
      sctx.beginPath();
      sctx.moveTo(0, 0);
      sctx.lineTo(5, 7);
      sctx.stroke();

      // Handheld crystal shard
      sctx.fillStyle = pal.core;
      sctx.strokeStyle = pal.main;
      sctx.lineWidth = 1;
      sctx.beginPath();
      sctx.moveTo(5, 3);
      sctx.lineTo(8.5, 7);
      sctx.lineTo(5, 11);
      sctx.lineTo(2.5, 7);
      sctx.closePath();
      sctx.fill();
      sctx.stroke();
      sctx.restore();

      // Hooded cowl & glowing arcane visor
      sctx.fillStyle = "#160e26";
      sctx.strokeStyle = theme.GOLD;
      sctx.lineWidth = 1.4;
      sctx.beginPath();
      sctx.moveTo(-7, -7);
      sctx.quadraticCurveTo(-8, -19, 1, -20);
      sctx.quadraticCurveTo(9, -19, 8, -8);
      sctx.closePath();
      sctx.fill();
      sctx.stroke();

      // Inner shadow & glowing eyes
      sctx.fillStyle = "#08050f";
      sctx.beginPath();
      sctx.arc(2.5, -12.5, 4.5, 0, Math.PI * 2);
      sctx.fill();

      sctx.fillStyle = pal.core;
      sctx.beginPath();
      sctx.arc(4.2, -13, 1.8, 0, Math.PI * 2);
      sctx.fill();

      sctx.restore();
      return canvas;
    }

    _paintSpriteLeg(sctx, hipX, hipY, angle, color, bootTrim) {
      sctx.save();
      sctx.translate(hipX, hipY);
      sctx.rotate(angle);
      sctx.strokeStyle = color;
      sctx.lineWidth = 3.6;
      sctx.lineCap = "round";
      sctx.beginPath();
      sctx.moveTo(0, 0);
      sctx.lineTo(0, 10);
      sctx.stroke();

      sctx.fillStyle = "#0b0714";
      sctx.strokeStyle = bootTrim;
      sctx.lineWidth = 1;
      sctx.fillRect(-2, 9, 6, 4);
      sctx.strokeRect(-2, 9, 6, 4);
      sctx.restore();
    }

    syncCanvasResolution(canvas) {
      if (!canvas) return 1;
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      const targetW = Math.round(this.config.WIDTH * dpr);
      const targetH = Math.round(this.config.HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      return dpr;
    }

    _paletteColors(palette) {
      const t = this.config.THEME;
      if (palette === "aether") {
        return { main: t.AETHER, core: t.AETHER_CORE, glow: "rgba(75, 227, 255, 0.28)" };
      }
      if (palette === "rose") {
        return { main: t.ROSE_QUARTZ, core: t.ROSE_CORE, glow: "rgba(244, 114, 182, 0.26)" };
      }
      return { main: t.AMETHYST, core: t.AMETHYST_CORE, glow: "rgba(182, 108, 255, 0.28)" };
    }

    render(ctx, dpr, state) {
      const { WIDTH, HEIGHT } = this.config;
      const t = state.elapsed || 0;
      const world = state.world;
      const player = state.player;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Layer 1: Abyssal subterranean sky & volumetric background lighting
      this._drawCavernBackgroundAndLighting(ctx, WIDTH, HEIGHT, t);

      // Layer 2: Far basalt arches, recessed geode veins & far atmospheric dust
      this._drawFarCavernAndDust(ctx, WIDTH, HEIGHT, world, t);

      // Layer 3: Sculpted rocky cavern walls & ceiling stalactites
      this._drawRockyWallsAndCeiling(ctx, WIDTH, HEIGHT);

      // Layer 4: Glowing quartz formations & crystal decorations
      this._drawQuartzAndDecorations(ctx, world, t);

      // Layer 5: Ground platforms & chiseled cavern floor
      this._drawGroundAndPlatforms(ctx, WIDTH, HEIGHT, world, t);

      // Layer 6: Interactive resonance nodes, player sprite & shockwave pulses
      this._drawCrystalNodes(ctx, world, t);
      this._drawSparks(ctx, world);
      this._drawPlayer(ctx, player, t);
      this._drawPulses(ctx, world);

      // Layer 7: Foreground motes, parallax rock framing & additive lighting pass
      this._drawForegroundAndLighting(ctx, WIDTH, HEIGHT, world, player, t);

      ctx.restore();
    }

    _drawCavernBackgroundAndLighting(ctx, width, height, t) {
      const theme = this.config.THEME;
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, theme.VOID_TOP);
      bg.addColorStop(0.55, theme.VOID_MID);
      bg.addColorStop(1, theme.VOID_DEEP);
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Background radial crystal bounce lighting & diagonal light shafts
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      const pools = [
        { x: width * 0.22, y: height * 0.34, r: 230, c: "rgba(182, 108, 255, 0.14)" },
        { x: width * 0.5, y: height * 0.42, r: 280, c: "rgba(75, 227, 255, 0.10)" },
        { x: width * 0.78, y: height * 0.36, r: 230, c: "rgba(244, 114, 182, 0.11)" }
      ];
      for (let i = 0; i < pools.length; i++) {
        const p = pools[i];
        const pulse = 0.85 + 0.15 * Math.sin(t * 0.9 + i * 1.4);
        const grad = ctx.createRadialGradient(p.x, p.y, 12, p.x, p.y, p.r * pulse);
        grad.addColorStop(0, p.c);
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft angled light rays descending from ceiling geode fissures
      for (let i = 0; i < 3; i++) {
        const rx = 250 + i * 225 + Math.sin(t * 0.4 + i) * 14;
        const rayGrad = ctx.createLinearGradient(rx, 40, rx + 70, this.config.CAVERN.FLOOR_Y);
        rayGrad.addColorStop(0, i === 1 ? "rgba(75, 227, 255, 0.09)" : "rgba(182, 108, 255, 0.09)");
        rayGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = rayGrad;
        ctx.beginPath();
        ctx.moveTo(rx - 22, 32);
        ctx.lineTo(rx + 28, 32);
        ctx.lineTo(rx + 125, this.config.CAVERN.FLOOR_Y);
        ctx.lineTo(rx - 45, this.config.CAVERN.FLOOR_Y);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    _drawFarCavernAndDust(ctx, width, height, world, t) {
      const floorY = this.config.CAVERN.FLOOR_Y;
      const theme = this.config.THEME;

      ctx.save();
      // Distant recessed stone ridges
      ctx.fillStyle = theme.ROCK_FAR;
      ctx.beginPath();
      ctx.moveTo(0, floorY);
      for (let x = 0; x <= width; x += 80) {
        const h = 110 + Math.sin(x * 0.011) * 48 + Math.cos(x * 0.027) * 26;
        ctx.lineTo(x, floorY - h);
      }
      ctx.lineTo(width, floorY);
      ctx.closePath();
      ctx.fill();

      // Gothic cavern sanctuary arches in the distance
      ctx.strokeStyle = "rgba(140, 106, 50, 0.18)";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const ax = 120 + i * 240;
        ctx.beginPath();
        ctx.moveTo(ax - 70, floorY);
        ctx.lineTo(ax - 70, 152);
        ctx.quadraticCurveTo(ax, 54, ax + 70, 152);
        ctx.lineTo(ax + 70, floorY);
        ctx.stroke();
      }

      // Faint glowing geode mineral veins in far rock
      ctx.strokeStyle = `rgba(182, 108, 255, ${0.14 + Math.sin(t * 1.4) * 0.05})`;
      ctx.lineWidth = 1.6;
      const veins = [
        [150, 390, 188, 330, 212, 305],
        [430, 410, 465, 360, 515, 340],
        [740, 405, 780, 345, 810, 315]
      ];
      for (let i = 0; i < veins.length; i++) {
        const v = veins[i];
        ctx.beginPath();
        ctx.moveTo(v[0], v[1]);
        ctx.lineTo(v[2], v[3]);
        ctx.lineTo(v[4], v[5]);
        ctx.stroke();
      }

      // Far atmospheric dust motes
      if (world && world.farDust) {
        for (let i = 0; i < world.farDust.length; i++) {
          const d = world.farDust[i];
          ctx.globalAlpha = 0.16 + 0.14 * Math.sin(t * 1.6 + d.phase);
          ctx.fillStyle = "#cfc3eb";
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    _drawRockyWallsAndCeiling(ctx, width, height) {
      const theme = this.config.THEME;

      ctx.save();
      // Left rocky cavern cliff wall
      ctx.fillStyle = theme.ROCK_NEAR;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(54, 0);
      ctx.lineTo(40, 88);
      ctx.lineTo(56, 175);
      ctx.lineTo(38, 265);
      ctx.lineTo(52, 355);
      ctx.lineTo(36, 435);
      ctx.lineTo(58, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Right rocky cavern cliff wall
      ctx.beginPath();
      ctx.moveTo(width, 0);
      ctx.lineTo(width - 54, 0);
      ctx.lineTo(width - 40, 92);
      ctx.lineTo(width - 56, 180);
      ctx.lineTo(width - 38, 270);
      ctx.lineTo(width - 52, 360);
      ctx.lineTo(width - 36, 438);
      ctx.lineTo(width - 58, height);
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      // Wall facet highlights
      ctx.strokeStyle = theme.ROCK_EDGE;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(54, 0);
      ctx.lineTo(40, 88);
      ctx.lineTo(56, 175);
      ctx.lineTo(38, 265);
      ctx.lineTo(52, 355);
      ctx.lineTo(36, 435);
      ctx.lineTo(58, height);
      ctx.moveTo(width - 54, 0);
      ctx.lineTo(width - 40, 92);
      ctx.lineTo(width - 56, 180);
      ctx.lineTo(width - 38, 270);
      ctx.lineTo(width - 52, 360);
      ctx.lineTo(width - 36, 438);
      ctx.lineTo(width - 58, height);
      ctx.stroke();

      // Jagged ceiling rock & stalactites
      ctx.fillStyle = theme.ROCK_NEAR;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = 0; x <= width; x += 36) {
        const drop = 36 + Math.abs(Math.sin(x * 0.031)) * 42 + Math.cos(x * 0.085) * 14;
        ctx.lineTo(x, drop);
      }
      ctx.lineTo(width, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = theme.ROCK_EDGE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 36) {
        const drop = 36 + Math.abs(Math.sin(x * 0.031)) * 42 + Math.cos(x * 0.085) * 14;
        if (x === 0) ctx.moveTo(x, drop);
        else ctx.lineTo(x, drop);
      }
      ctx.stroke();
      ctx.restore();
    }

    _drawQuartzAndDecorations(ctx, world, t) {
      if (!world) return;

      // Multi-prism glowing quartz formations
      const formations = world.quartzFormations || [];
      for (let i = 0; i < formations.length; i++) {
        const f = formations[i];
        const pal = this._paletteColors(f.palette);
        const pulse = 0.78 + 0.22 * Math.sin(t * 2.1 + f.phase);

        // Soft ambient glow behind formation
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const glow = ctx.createRadialGradient(f.x, f.y, 4, f.x, f.y, 68);
        glow.addColorStop(0, pal.glow);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = pulse;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 68, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        for (let p = 0; p < f.prisms.length; p++) {
          const pr = f.prisms[p];
          this._drawQuartzPrism(
            ctx,
            f.x + pr.dx,
            f.y + pr.dy,
            pr.angle,
            pr.w,
            pr.h,
            pal,
            pulse
          );
        }
      }

      // Delicate crystal decorations (hanging icicles & floor/ledge buds)
      const decos = world.crystalDecorations || [];
      for (let i = 0; i < decos.length; i++) {
        const d = decos[i];
        const pal = this._paletteColors(d.palette);
        const shimmer = 0.6 + 0.3 * Math.sin(t * 2.4 + d.phase);
        ctx.save();
        ctx.globalAlpha = shimmer;
        ctx.fillStyle = pal.main;
        ctx.strokeStyle = pal.core;
        ctx.lineWidth = 1;
        ctx.beginPath();
        if (d.kind === "hang") {
          ctx.moveTo(d.x - d.w * 0.5, d.y);
          ctx.lineTo(d.x + d.w * 0.5, d.y);
          ctx.lineTo(d.x, d.y + d.h);
        } else {
          ctx.moveTo(d.x - d.w * 0.5, d.y);
          ctx.lineTo(d.x, d.y - d.h);
          ctx.lineTo(d.x + d.w * 0.5, d.y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawQuartzPrism(ctx, x, y, angle, w, h, pal, pulse) {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);

      const hw = w * 0.5;
      const tipY = -h;
      const shoulderY = -h * 0.72;

      const grad = ctx.createLinearGradient(-hw, 0, hw, tipY);
      grad.addColorStop(0, pal.main);
      grad.addColorStop(0.65, pal.core);
      grad.addColorStop(1, "#ffffff");

      ctx.globalAlpha = 0.9 * pulse;
      ctx.fillStyle = grad;
      ctx.strokeStyle = pal.core;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.lineTo(-hw * 0.85, shoulderY);
      ctx.lineTo(0, tipY);
      ctx.lineTo(hw * 0.85, shoulderY);
      ctx.lineTo(hw, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Inner crystal facet ridge
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, tipY);
      ctx.lineTo(-hw * 0.12, 0);
      ctx.stroke();
      ctx.restore();
    }

    _drawGroundAndPlatforms(ctx, width, height, world, t) {
      const floorY = this.config.CAVERN.FLOOR_Y;
      const theme = this.config.THEME;

      // Sculpted cavern ground floor
      ctx.save();
      const floorGrad = ctx.createLinearGradient(0, floorY, 0, height);
      floorGrad.addColorStop(0, "#23193b");
      floorGrad.addColorStop(0.28, "#130d22");
      floorGrad.addColorStop(1, "#06040b");
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, floorY, width, height - floorY);

      // Chiseled stone edge & gold arcane trim
      ctx.strokeStyle = theme.GOLD_DIM;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(46, floorY);
      ctx.lineTo(width - 46, floorY);
      ctx.stroke();

      ctx.strokeStyle = `rgba(229, 190, 110, ${0.22 + Math.sin(t * 1.6) * 0.07})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([18, 22]);
      ctx.beginPath();
      ctx.moveTo(76, floorY + 12);
      ctx.lineTo(width - 76, floorY + 12);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Elevated rocky ground platforms
      const platforms = (world && world.platforms) || [];
      for (let i = 0; i < platforms.length; i++) {
        const p = platforms[i];
        const pal = this._paletteColors(p.accent);

        ctx.save();
        // Jagged stone underbelly
        ctx.fillStyle = theme.ROCK_NEAR;
        ctx.beginPath();
        ctx.moveTo(p.x + 6, p.y + p.h);
        ctx.lineTo(p.x + p.w * 0.25, p.y + p.h + 13);
        ctx.lineTo(p.x + p.w * 0.5, p.y + p.h + 7);
        ctx.lineTo(p.x + p.w * 0.76, p.y + p.h + 14);
        ctx.lineTo(p.x + p.w - 6, p.y + p.h);
        ctx.closePath();
        ctx.fill();

        // Main chiseled basalt slab
        const slabGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
        slabGrad.addColorStop(0, "#2f224f");
        slabGrad.addColorStop(1, "#140e24");
        ctx.fillStyle = slabGrad;
        ctx.strokeStyle = theme.GOLD_DIM;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(p.x + 4, p.y);
        ctx.lineTo(p.x + p.w - 4, p.y);
        ctx.lineTo(p.x + p.w, p.y + 6);
        ctx.lineTo(p.x + p.w - 6, p.y + p.h);
        ctx.lineTo(p.x + 6, p.y + p.h);
        ctx.lineTo(p.x, p.y + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Glowing crystal mineral vein along platform rim
        ctx.strokeStyle = pal.main;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.moveTo(p.x + 14, p.y + 4);
        ctx.lineTo(p.x + p.w - 14, p.y + 4);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawCrystalNodes(ctx, world, t) {
      if (!world || !world.nodes) return;

      for (let i = 0; i < world.nodes.length; i++) {
        const node = world.nodes[i];
        const pal = this._paletteColors(node.polarity);
        const glowAlpha = 0.28 + node.pulse * 0.35 + Math.sin(t * 2.4 + node.phase) * 0.06;
        const bob = Math.sin(t * 2.1 + node.phase) * 3.5;

        ctx.save();
        ctx.translate(node.x, node.y + bob);

        ctx.globalCompositeOperation = "lighter";
        const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 44 + node.pulse * 18);
        glow.addColorStop(0, pal.main);
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.globalAlpha = glowAlpha;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(0, 0, 44 + node.pulse * 18, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.main;
        ctx.strokeStyle = "#f8f0ff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -17);
        ctx.lineTo(11, -3);
        ctx.lineTo(7, 14);
        ctx.lineTo(-7, 14);
        ctx.lineTo(-11, -3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(7, -3);
        ctx.lineTo(0, 7);
        ctx.closePath();
        ctx.fill();

        ctx.restore();
      }
    }

    _drawSparks(ctx, world) {
      if (!world || !world.sparks.length) return;
      ctx.save();
      for (let i = 0; i < world.sparks.length; i++) {
        const s = world.sparks[i];
        ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawPlayer(ctx, player, t) {
      if (!player) return;
      const theme = this.config.THEME;
      const pal = this._paletteColors(player.polarity);
      const halfH = (player.height || 38) * 0.5;
      const facing = player.facing || 1;
      const squashX = player.squashX || 1;
      const squashY = player.squashY || 1;

      // Ground contact shadow when standing on floor or platform
      if (player.grounded) {
        ctx.save();
        ctx.fillStyle = "rgba(4, 2, 10, 0.48)";
        ctx.beginPath();
        ctx.ellipse(player.x, player.y + halfH + 1, 14 * squashX, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Movement trail
      ctx.save();
      for (let i = 0; i < player.trail.length; i++) {
        const pt = player.trail[i];
        const frac = (i + 1) / player.trail.length;
        ctx.globalAlpha = frac * 0.18;
        ctx.fillStyle = pt.polarity === "amethyst" ? theme.AMETHYST : theme.AETHER;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (player.radius || 16) * frac * 0.56, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(player.x, player.y);

      // Additive polarity lantern halo
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const halo = ctx.createRadialGradient(0, -4, 4, 0, -4, 62);
      halo.addColorStop(0, pal.main);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.globalAlpha = 0.34 + (player.shiftFlash || 0) * 0.6;
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, -4, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Orbiting arcane sigil arc
      ctx.strokeStyle = theme.GOLD;
      ctx.lineWidth = 1.4;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(0, 0, (player.radius || 16) + 7, t * 1.8, t * 1.8 + Math.PI * 1.25);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Anchor squash & stretch at character's feet
      ctx.translate(0, halfH);
      ctx.scale(facing * squashX, squashY);
      ctx.translate(0, -halfH);

      const animState = player.animState || "idle";
      const frame = player.frameIndex || 0;
      const key = `${player.polarity}-${animState}-${frame}`;
      const sprite = this.spriteCache && this.spriteCache[key];

      if (sprite) {
        ctx.drawImage(sprite, -18, -25, 36, 46);
      } else {
        ctx.fillStyle = pal.main;
        ctx.fillRect(-10, -halfH, 20, halfH * 2);
      }

      ctx.restore();
    }

    _drawPulses(ctx, world) {
      if (!world || !world.pulses.length) return;
      const theme = this.config.THEME;

      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < world.pulses.length; i++) {
        const p = world.pulses[i];
        const alpha = Math.max(0, p.life / p.maxLife);
        ctx.globalAlpha = alpha * 0.85;
        ctx.strokeStyle = p.polarity === "amethyst" ? theme.AMETHYST : theme.AETHER;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawForegroundAndLighting(ctx, width, height, world, player, t) {
      // Foreground glowing atmospheric motes
      if (world && world.motes) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < world.motes.length; i++) {
          const m = world.motes[i];
          const pal = this._paletteColors(m.polarity);
          ctx.globalAlpha = 0.3 + 0.35 * (0.5 + 0.5 * Math.sin(t * 2.2 + m.phase));
          ctx.fillStyle = pal.core;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Subtle foreground silhouette corner framing
      ctx.save();
      ctx.fillStyle = "#040308";
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, height - 48);
      ctx.lineTo(36, height - 18);
      ctx.lineTo(68, height);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(width, height);
      ctx.lineTo(width, height - 48);
      ctx.lineTo(width - 36, height - 18);
      ctx.lineTo(width - 68, height);
      ctx.closePath();
      ctx.fill();

      // Atmospheric dark-fantasy edge vignette
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        width * 0.28,
        width * 0.5,
        height * 0.5,
        width * 0.68
      );
      vig.addColorStop(0, "rgba(5, 4, 10, 0)");
      vig.addColorStop(1, "rgba(4, 3, 8, 0.52)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
    }
  }

  GS.GeodeRenderer = GeodeRenderer;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { GeodeRenderer };
  }
})(typeof window !== "undefined" ? window : globalThis);
