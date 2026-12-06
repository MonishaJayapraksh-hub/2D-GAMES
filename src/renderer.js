(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function clampAngle(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  class FjordRenderer {
    constructor(config) {
      this.config = config;
    }

    drawBackdrop(ctx, state) {
      const { WIDTH, HEIGHT, WATERLINE_Y, SEABED_Y } = this.config;
      const t = state.elapsed || 0;
      const level = state.level || { swellAmplitude: 0.16, swellFrequency: 0.8 };
      const env = state.environment || null;

      // Layer 1: Arctic twilight sky, twinkling stars, moon, and aurora curtains
      this._drawSkyAndAurora(ctx, WIDTH, WATERLINE_Y, t, env);

      // Layer 2: Far and midground snowy fjord mountains & glacial valley mist
      this._drawSnowyMountains(ctx, WIDTH, WATERLINE_Y, t);

      // Layer 3: Deep blue underwater basin, volumetric rays, caustics & motes
      this._drawDeepWater(ctx, WIDTH, HEIGHT, WATERLINE_Y, SEABED_Y, t, env);

      // Layer 4: Floating glacier platforms, shore ice formations & industrial stations
      this._drawGlacierPlatformsAndMachinery(
        ctx,
        WIDTH,
        WATERLINE_Y,
        t,
        level,
        env,
        state.activeStation || null
      );

      // Layer 5: Dual-layer surface swell & icy foam highlight
      this._drawWaveSurface(ctx, WIDTH, WATERLINE_Y, t, level);

      // Layer 6: Rocky seabed, crystalline seabed ice & submerged pipeline manifold
      this._drawSeabedAndManifold(ctx, WIDTH, HEIGHT, SEABED_Y, t, env);
    }

    _drawSkyAndAurora(ctx, width, waterlineY, t, env) {
      const sky = ctx.createLinearGradient(0, 0, 0, waterlineY + 24);
      sky.addColorStop(0, "#040d18");
      sky.addColorStop(0.5, "#0b2238");
      sky.addColorStop(0.85, "#153d59");
      sky.addColorStop(1, "#225573");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, waterlineY + 24);

      // Twinkling Arctic stars
      if (env && env.stars) {
        ctx.save();
        for (let i = 0; i < env.stars.length; i++) {
          const s = env.stars[i];
          const twinkle = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.speed + s.phase));
          ctx.globalAlpha = twinkle;
          ctx.fillStyle = "#dcf4ff";
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Pale Arctic moon & atmospheric halo
      const moonX = width * 0.72;
      const moonY = 44;
      ctx.save();
      const moonHalo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 76);
      moonHalo.addColorStop(0, "rgba(218, 245, 255, 0.42)");
      moonHalo.addColorStop(0.45, "rgba(116, 206, 235, 0.14)");
      moonHalo.addColorStop(1, "rgba(72, 209, 232, 0)");
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 76, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#e8f8ff";
      ctx.beginPath();
      ctx.arc(moonX, moonY, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Multi-ribbon Aurora Borealis
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const ribbons = [
        { yBase: 46, amp: 14, speed: 0.42, alpha: 0.24, c1: "rgba(62, 242, 194, 0.55)", c2: "rgba(72, 209, 232, 0.35)" },
        { yBase: 64, amp: 10, speed: -0.31, alpha: 0.16, c1: "rgba(92, 225, 255, 0.45)", c2: "rgba(130, 175, 255, 0.25)" }
      ];
      for (let r = 0; r < ribbons.length; r++) {
        const rb = ribbons[r];
        ctx.globalAlpha = rb.alpha;
        const grad = ctx.createLinearGradient(0, 8, width, 102);
        grad.addColorStop(0, "rgba(72, 209, 232, 0)");
        grad.addColorStop(0.28, rb.c1);
        grad.addColorStop(0.65, rb.c2);
        grad.addColorStop(1, "rgba(72, 209, 232, 0)");
        ctx.fillStyle = grad;

        ctx.beginPath();
        ctx.moveTo(0, rb.yBase + 36);
        for (let x = 0; x <= width; x += 48) {
          const y = rb.yBase + Math.sin(x * 0.008 + t * rb.speed + r) * rb.amp;
          ctx.lineTo(x, y);
        }
        ctx.lineTo(width, rb.yBase + 44);
        ctx.lineTo(0, rb.yBase + 44);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawSnowyMountains(ctx, width, waterlineY, t) {
      // Far jagged alpine peaks with snow caps
      const farPeaks = [
        { x: -20, y: waterlineY + 4 },
        { x: 55, y: waterlineY - 82 },
        { x: 135, y: waterlineY - 46 },
        { x: 225, y: waterlineY - 96 },
        { x: 320, y: waterlineY - 52 },
        { x: 405, y: waterlineY - 76 },
        { x: 485, y: waterlineY - 36 },
        { x: 565, y: waterlineY - 84 },
        { x: 655, y: waterlineY - 48 },
        { x: 745, y: waterlineY - 102 },
        { x: 845, y: waterlineY - 58 },
        { x: 925, y: waterlineY - 88 },
        { x: width + 20, y: waterlineY + 4 }
      ];
      this._drawMountainPoly(ctx, farPeaks, "#0f273d", "#244d6b", "#a9ddf2", 0.34);

      // Midground fjord canyon walls (steeper left/right glacial shoulders)
      const midPeaks = [
        { x: -10, y: waterlineY + 6 },
        { x: 38, y: waterlineY - 74 },
        { x: 112, y: waterlineY - 42 },
        { x: 175, y: waterlineY - 62 },
        { x: 248, y: waterlineY - 26 },
        { x: 350, y: waterlineY - 38 },
        { x: 440, y: waterlineY - 18 },
        { x: 530, y: waterlineY - 36 },
        { x: 628, y: waterlineY - 22 },
        { x: 705, y: waterlineY - 58 },
        { x: 790, y: waterlineY - 38 },
        { x: 882, y: waterlineY - 78 },
        { x: width + 10, y: waterlineY + 6 }
      ];
      this._drawMountainPoly(ctx, midPeaks, "#15344d", "#2c5f80", "#d9f3ff", 0.42);

      // Subtle glacial valley frost mist along the waterline horizon
      ctx.save();
      const mist = ctx.createLinearGradient(0, waterlineY - 28, 0, waterlineY + 8);
      mist.addColorStop(0, "rgba(176, 228, 248, 0)");
      mist.addColorStop(0.65, `rgba(176, 228, 248, ${0.14 + Math.sin(t * 0.5) * 0.03})`);
      mist.addColorStop(1, "rgba(140, 214, 240, 0.24)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, waterlineY - 28, width, 36);
      ctx.restore();
    }

    _drawMountainPoly(ctx, pts, shadowColor, midColor, snowColor, snowRatio) {
      ctx.save();
      // Base mountain silhouette
      const minY = pts.reduce((m, p) => Math.min(m, p.y), 999);
      const maxY = pts[0].y;
      const bodyGrad = ctx.createLinearGradient(0, minY, 0, maxY);
      bodyGrad.addColorStop(0, midColor);
      bodyGrad.addColorStop(1, shadowColor);

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.closePath();
      ctx.fill();

      // Lit right-facing facets & snow caps on peaks
      for (let i = 1; i < pts.length - 1; i += 2) {
        const prev = pts[i - 1];
        const peak = pts[i];
        const next = pts[i + 1];

        // Sun/moonlit right facet
        ctx.fillStyle = "rgba(128, 198, 230, 0.16)";
        ctx.beginPath();
        ctx.moveTo(peak.x, peak.y);
        ctx.lineTo(next.x, next.y);
        ctx.lineTo(peak.x + (next.x - peak.x) * 0.18, maxY);
        ctx.closePath();
        ctx.fill();

        // Snow cap triangle along peak ridge
        const lx = peak.x + (prev.x - peak.x) * snowRatio;
        const ly = peak.y + (prev.y - peak.y) * snowRatio;
        const rx = peak.x + (next.x - peak.x) * (snowRatio + 0.08);
        const ry = peak.y + (next.y - peak.y) * (snowRatio + 0.08);

        ctx.fillStyle = snowColor;
        ctx.beginPath();
        ctx.moveTo(peak.x, peak.y);
        ctx.lineTo(rx, ry);
        ctx.lineTo(peak.x + 4, Math.max(ly, ry) - 5);
        ctx.lineTo(lx, ly);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    _drawDeepWater(ctx, width, height, waterlineY, seabedY, t, env) {
      const waterGrad = ctx.createLinearGradient(0, waterlineY, 0, height);
      waterGrad.addColorStop(0, "#144b6e");
      waterGrad.addColorStop(0.28, "#0d3857");
      waterGrad.addColorStop(0.68, "#072238");
      waterGrad.addColorStop(1, "#04111e");
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, waterlineY, width, height - waterlineY);

      // Volumetric underwater moonlit shafts
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < 5; i++) {
        const bx = 90 + i * 205 + Math.sin(t * 0.35 + i * 1.4) * 18;
        const beamGrad = ctx.createLinearGradient(bx, waterlineY, bx + 95, seabedY);
        beamGrad.addColorStop(0, "rgba(124, 224, 255, 0.09)");
        beamGrad.addColorStop(0.6, "rgba(72, 190, 232, 0.04)");
        beamGrad.addColorStop(1, "rgba(40, 140, 190, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(bx, waterlineY);
        ctx.lineTo(bx + 62, waterlineY);
        ctx.lineTo(bx + 158, seabedY);
        ctx.lineTo(bx - 16, seabedY);
        ctx.closePath();
        ctx.fill();
      }

      // Subtle upper-water caustic shimmer bands
      ctx.strokeStyle = "rgba(140, 234, 255, 0.11)";
      ctx.lineWidth = 1.6;
      for (let row = 0; row < 3; row++) {
        const cy = waterlineY + 26 + row * 24;
        ctx.beginPath();
        for (let x = 0; x <= width; x += 28) {
          const y = cy + Math.sin(x * 0.025 + t * (1.4 - row * 0.2) + row) * 4;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();

      // Subtle depth guide lines
      ctx.save();
      ctx.strokeStyle = "rgba(147, 179, 196, 0.07)";
      ctx.lineWidth = 1;
      for (let y = 230; y < seabedY; y += 70) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();

      // Suspended underwater ice-motes / micro-bubbles
      if (env && env.waterMotes) {
        ctx.save();
        for (let i = 0; i < env.waterMotes.length; i++) {
          const m = env.waterMotes[i];
          ctx.globalAlpha = m.alpha * (0.65 + 0.35 * Math.sin(t * 2 + m.phase));
          ctx.fillStyle = "#9beeff";
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawGlacierPlatformsAndMachinery(ctx, width, waterlineY, t, level, env, activeStation) {
      const platforms = env ? env.glacierPlatforms : [];
      const freq = level.swellFrequency || 0.8;
      const amp = level.swellAmplitude || 0.16;

      // Shore ice spires framing far left and far right cliff edges
      this._drawShoreIceSpire(ctx, 0, waterlineY, 1, t);
      this._drawShoreIceSpire(ctx, width, waterlineY, -1, t);

      for (let i = 0; i < platforms.length; i++) {
        const g = platforms[i];
        const bob = Math.sin(t * freq * 1.45 + g.phase) * (2.2 + amp * 5);
        const topY = waterlineY - g.deckH + bob;

        // Industrial machinery anchored onto outer glacier platforms
        if (g.hasMachinery) {
          const isStationActive = Boolean(activeStation && activeStation === g.stationId);
          this._drawIndustrialStation(ctx, g, topY, t, g.hasMachinery, isStationActive);
        }

        this._drawFloatingGlacier(ctx, g, topY, waterlineY, bob);
      }

      // Rising steam wisps from industrial compressor stacks
      if (env && env.stackSteam && env.stackSteam.length) {
        ctx.save();
        for (let i = 0; i < env.stackSteam.length; i++) {
          const s = env.stackSteam[i];
          const a = Math.max(0, Math.min(0.32, (s.life / s.maxLife) * 0.32));
          ctx.fillStyle = `rgba(214, 244, 255, ${a})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }

    _drawShoreIceSpire(ctx, edgeX, waterlineY, dir, t) {
      ctx.save();
      const grad = ctx.createLinearGradient(edgeX, waterlineY - 54, edgeX + dir * 48, waterlineY + 26);
      grad.addColorStop(0, "#d8f5ff");
      grad.addColorStop(0.55, "#67bad9");
      grad.addColorStop(1, "#296b8c");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(edgeX, waterlineY + 24);
      ctx.lineTo(edgeX, waterlineY - 52);
      ctx.lineTo(edgeX + dir * 18, waterlineY - 30);
      ctx.lineTo(edgeX + dir * 32, waterlineY - 40);
      ctx.lineTo(edgeX + dir * 44, waterlineY - 6);
      ctx.lineTo(edgeX + dir * 28, waterlineY + 22);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(edgeX + dir * 18, waterlineY - 30);
      ctx.lineTo(edgeX + dir * 12, waterlineY + 4);
      ctx.moveTo(edgeX + dir * 32, waterlineY - 40);
      ctx.lineTo(edgeX + dir * 24, waterlineY + 8);
      ctx.stroke();

      // Subtle shimmer dot on ice tip
      ctx.fillStyle = `rgba(255, 255, 255, ${0.4 + 0.3 * Math.sin(t * 2 + dir)})`;
      ctx.beginPath();
      ctx.arc(edgeX + dir * 32, waterlineY - 40, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawFloatingGlacier(ctx, g, topY, waterlineY, bob) {
      const x = g.x;
      const w = g.w;
      const keelBottom = waterlineY + g.keelH + bob * 0.6;

      ctx.save();
      // Submerged translucent ice keel beneath the waterline
      const keelGrad = ctx.createLinearGradient(x, waterlineY, x, keelBottom);
      keelGrad.addColorStop(0, "rgba(116, 222, 248, 0.34)");
      keelGrad.addColorStop(0.65, "rgba(54, 152, 194, 0.22)");
      keelGrad.addColorStop(1, "rgba(22, 82, 118, 0.04)");
      ctx.fillStyle = keelGrad;
      ctx.beginPath();
      ctx.moveTo(x + 8, waterlineY);
      ctx.lineTo(x + w - 8, waterlineY);
      ctx.lineTo(x + w * 0.78, keelBottom - 6);
      ctx.lineTo(x + w * 0.5, keelBottom + 5);
      ctx.lineTo(x + w * 0.22, keelBottom - 8);
      ctx.closePath();
      ctx.fill();

      // Main above-water glacier shelf face
      const faceGrad = ctx.createLinearGradient(x, topY, x, waterlineY + 8);
      faceGrad.addColorStop(0, "#cdeffc");
      faceGrad.addColorStop(0.45, "#78cae6");
      faceGrad.addColorStop(1, "#357da1");
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.moveTo(x + 4, topY + 3);
      ctx.lineTo(x + w - 4, topY + 2);
      ctx.lineTo(x + w, topY + 10);
      ctx.lineTo(x + w - 6, waterlineY + 7);
      ctx.lineTo(x + 6, waterlineY + 7);
      ctx.lineTo(x, topY + 10);
      ctx.closePath();
      ctx.fill();

      // Faceted cyan ice bevel lines
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.28, topY + 6);
      ctx.lineTo(x + w * 0.22, waterlineY + 4);
      ctx.moveTo(x + w * 0.68, topY + 6);
      ctx.lineTo(x + w * 0.74, waterlineY + 4);
      ctx.stroke();

      // Crisp snow-crusted top platform cap
      ctx.fillStyle = "#eefaff";
      ctx.beginPath();
      ctx.moveTo(x + 2, topY + 6);
      ctx.quadraticCurveTo(x + w * 0.25, topY - 2, x + w * 0.5, topY + 2);
      ctx.quadraticCurveTo(x + w * 0.78, topY - 1, x + w - 2, topY + 6);
      ctx.lineTo(x + w - 5, topY + 9);
      ctx.lineTo(x + 5, topY + 9);
      ctx.closePath();
      ctx.fill();

      // Hanging icicle formations on underside rim
      if (g.icicles) {
        ctx.fillStyle = "rgba(182, 240, 255, 0.75)";
        for (let k = 0; k < g.icicles.length; k++) {
          const ix = x + g.icicles[k];
          const ih = 7 + (k % 3) * 4;
          ctx.beginPath();
          ctx.moveTo(ix - 3, waterlineY + 5);
          ctx.lineTo(ix + 3, waterlineY + 5);
          ctx.lineTo(ix, waterlineY + 5 + ih);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Waterline reflection highlight under glacier
      ctx.strokeStyle = "rgba(185, 244, 255, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(x + 5, waterlineY + 7);
      ctx.lineTo(x + w - 5, waterlineY + 7);
      ctx.stroke();
      ctx.restore();
    }

    _drawIndustrialStation(ctx, g, topY, t, side, isStationActive) {
      const isLeft = side === "left";
      const baseX = isLeft ? g.x + 24 : g.x + g.w - 118;
      const baseY = topY + 3;

      ctx.save();

      // Submerged steel intake pipe descending from platform into fjord water
      const pipeX = isLeft ? baseX + 76 : baseX + 18;
      ctx.strokeStyle = "#1d3d54";
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.moveTo(pipeX, baseY - 12);
      ctx.lineTo(pipeX, baseY + 54);
      ctx.stroke();

      ctx.strokeStyle = "#487491";
      ctx.lineWidth = 2;
      ctx.strokeRect(pipeX - 6, baseY + 14, 12, 5);

      // Steel truss tower / crane frame
      ctx.strokeStyle = "#2b4f69";
      ctx.lineWidth = 3;
      ctx.strokeRect(baseX + 8, baseY - 46, 36, 46);
      ctx.beginPath();
      ctx.moveTo(baseX + 8, baseY - 46);
      ctx.lineTo(baseX + 44, baseY - 23);
      ctx.lineTo(baseX + 8, baseY);
      ctx.moveTo(baseX + 44, baseY - 46);
      ctx.lineTo(baseX + 8, baseY - 23);
      ctx.lineTo(baseX + 44, baseY);
      ctx.stroke();

      // Exhaust stack
      const stackX = isLeft ? baseX + 36 : baseX + 50;
      ctx.fillStyle = "#224259";
      ctx.fillRect(stackX, baseY - 56, 8, 28);
      ctx.fillStyle = "#c9963b";
      ctx.fillRect(stackX - 2, baseY - 58, 12, 4);

      // Pressure accumulator drum
      ctx.fillStyle = "#19364b";
      ctx.strokeStyle = "#4a7999";
      ctx.lineWidth = 2;
      this._roundedRectPath(ctx, baseX + 48, baseY - 28, 38, 28, 6);
      ctx.fill();
      ctx.stroke();

      // Drum band & status LED
      ctx.fillStyle = "#c9963b";
      ctx.fillRect(baseX + 56, baseY - 28, 4, 28);
      ctx.fillRect(baseX + 74, baseY - 28, 4, 28);

      const pulse = 0.55 + 0.45 * Math.sin(t * 3.4 + (isLeft ? 0 : 1.5));
      ctx.fillStyle = `rgba(72, 209, 232, ${pulse})`;
      ctx.beginPath();
      ctx.arc(baseX + 67, baseY - 14, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Rotating spoked industrial turbine / flywheel
      const wheelX = baseX + 26;
      const wheelY = baseY - 22;
      const wheelR = 14;
      const angle = t * (isLeft ? 1.5 : -1.5);
      ctx.save();
      ctx.translate(wheelX, wheelY);
      ctx.rotate(angle);
      ctx.strokeStyle = "#76a7c4";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
      ctx.stroke();
      for (let s = 0; s < 4; s++) {
        const a = (s * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * -wheelR, Math.sin(a) * -wheelR);
        ctx.lineTo(Math.cos(a) * wheelR, Math.sin(a) * wheelR);
        ctx.stroke();
      }
      ctx.fillStyle = "#c9963b";
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Amber floodlight lamp atop truss tower
      const lampX = isLeft ? baseX + 44 : baseX + 8;
      const lampY = baseY - 46;
      ctx.fillStyle = "#f5b041";
      ctx.beginPath();
      ctx.arc(lampX, lampY, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Station beacon plate & active label
      const stationX = g.stationX != null ? g.stationX : g.x + g.w / 2;
      const stationTitle = isLeft ? "WEST STATION" : "EAST STATION";
      ctx.fillStyle = isStationActive ? "rgba(21, 73, 94, 0.92)" : "rgba(8, 25, 38, 0.8)";
      this._roundedRectPath(ctx, stationX - 42, baseY - 76, 84, 15, 4);
      ctx.fill();
      ctx.strokeStyle = isStationActive ? "#7ef2ff" : "rgba(72, 209, 232, 0.45)";
      ctx.lineWidth = isStationActive ? 1.6 : 1;
      ctx.stroke();

      ctx.fillStyle = isStationActive ? "#ffffff" : "#9beeff";
      ctx.font = "700 8.5px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(stationTitle, stationX, baseY - 65.5);

      ctx.restore();
    }

    drawRigs(ctx, rigManager, state) {
      if (!rigManager || !rigManager.rigs) return;
      this.drawLinks(ctx, rigManager, state);
      const rigs = rigManager.rigs;
      for (let i = 0; i < rigs.length; i++) {
        this._drawSingleRig(ctx, rigs[i], i === rigManager.activeIndex, state);
      }
    }

    drawSurges(ctx, surgeManager, rigManager, state) {
      if (!surgeManager || !surgeManager.enabled || !rigManager) return;
      if (surgeManager.state === "idle") return;

      const rig = rigManager.rigs[surgeManager.targetRigIndex];
      if (!rig) return;

      const t = state.elapsed || 0;
      const cx = surgeManager.targetSide < 0 ? rig.leftX : rig.rightX;
      const seabedY = this.config.SEABED_Y;

      ctx.save();
      if (surgeManager.state === "warning") {
        const pulse = 0.45 + Math.sin(t * 14) * 0.35;
        const grad = ctx.createLinearGradient(cx, seabedY, cx, rig.topY);
        grad.addColorStop(0, `rgba(245, 176, 65, ${pulse})`);
        grad.addColorStop(1, "rgba(245, 176, 65, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(cx - 24, rig.topY, 48, seabedY - rig.topY);

        ctx.fillStyle = "#f5b041";
        ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          "SURGE " + surgeManager.warningTimer.toFixed(1) + "s",
          cx,
          seabedY - 12
        );
      } else if (surgeManager.state === "burst") {
        const alpha = Math.min(1, surgeManager.activeBurstTimer * 1.4);
        const grad = ctx.createLinearGradient(cx, seabedY, cx, rig.topY - 20);
        grad.addColorStop(0, `rgba(239, 71, 71, ${alpha * 0.85})`);
        grad.addColorStop(0.6, `rgba(245, 176, 65, ${alpha * 0.5})`);
        grad.addColorStop(1, "rgba(239, 71, 71, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(cx - 32, rig.topY - 20, 64, seabedY - rig.topY + 20);
      }
      ctx.restore();
    }

    drawIcebergs(ctx, icebergManager) {
      if (!icebergManager || !icebergManager.items) return;
      const items = icebergManager.items;
      for (let i = 0; i < items.length; i++) {
        const ice = items[i];
        ctx.save();
        ctx.translate(ice.x, ice.y);

        // Subtle underwater cyan rim glow around floating icebergs
        const halo = ctx.createRadialGradient(0, 0, ice.radius * 0.4, 0, 0, ice.radius * 1.6);
        halo.addColorStop(0, "rgba(124, 228, 255, 0.16)");
        halo.addColorStop(1, "rgba(124, 228, 255, 0)");
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(0, 0, ice.radius * 1.6, 0, Math.PI * 2);
        ctx.fill();

        ctx.rotate(ice.rot);

        // Ice body gradient
        const grad = ctx.createLinearGradient(-ice.radius, -ice.radius, ice.radius, ice.radius);
        grad.addColorStop(0, "#effbff");
        grad.addColorStop(0.5, "#9fdbf0");
        grad.addColorStop(1, "#3f87ab");

        ctx.fillStyle = grad;
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let v = 0; v < ice.vertices.length; v++) {
          const p = ice.vertices[v];
          if (v === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner crystalline facet line
        ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(ice.vertices[0].x * 0.5, ice.vertices[0].y * 0.5);
        ctx.lineTo(ice.vertices[3].x * 0.65, ice.vertices[3].y * 0.65);
        ctx.lineTo(ice.vertices[6].x * 0.45, ice.vertices[6].y * 0.45);
        ctx.stroke();

        ctx.restore();
      }
    }

    drawEffects(ctx, effects) {
      if (!effects || !effects.particles.length) return;
      ctx.save();
      for (let i = 0; i < effects.particles.length; i++) {
        const p = effects.particles[i];
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawLinks(ctx, rigManager, state) {
      if (!rigManager.links || !rigManager.links.length) return;
      const t = state.elapsed || 0;
      const pipeY = 334;

      for (let i = 0; i < rigManager.links.length; i++) {
        const link = rigManager.links[i];
        const a = rigManager.rigs[link.from];
        const b = rigManager.rigs[link.to];
        if (!a || !b) continue;

        const x1 = a.rightX;
        const x2 = b.leftX;
        const midX = (x1 + x2) / 2;

        ctx.save();
        // Outer pipe casing
        ctx.strokeStyle = "#193549";
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(x1, pipeY);
        ctx.lineTo(x2, pipeY);
        ctx.stroke();

        // Inner pipe fluid channel
        ctx.strokeStyle = link.open ? "#246e8a" : "#2b2520";
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(x1, pipeY);
        ctx.lineTo(x2, pipeY);
        ctx.stroke();

        // Animated flow dots when open
        if (link.open) {
          const diff = a.basePressure - b.basePressure;
          const dir = diff >= 0 ? 1 : -1;
          const speed = Math.min(1.6, 0.35 + Math.abs(diff) * 4);
          ctx.fillStyle = "#7cf0ff";
          for (let d = 0; d < 4; d++) {
            const raw = ((t * speed * dir + d * 0.25) % 1 + 1) % 1;
            const px = x1 + (x2 - x1) * raw;
            ctx.beginPath();
            ctx.arc(px, pipeY, 3.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Cross-valve wheel at center
        ctx.fillStyle = link.open ? "#15495e" : "#4a271f";
        ctx.strokeStyle = link.open ? "#48d1e8" : "#f5b041";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(midX, pipeY, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#e8f3f8";
        ctx.font = "700 9px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(link.open ? "LINK" : "SHUT", midX, pipeY - 18);

        ctx.restore();
      }
    }

    drawPlayer(ctx, player, state) {
      if (!player) return;
      const t = state.elapsed || 0;
      const px = player.x;
      const py = player.y;
      const halfH = (player.height || 34) / 2;
      const animState = player.animState || "idle";
      const cycle = player.walkCycle || 0;
      const facing = player.facing || 1;
      const squashX = player.squashX || 1;
      const squashY = player.squashY || 1;

      ctx.save();
      ctx.translate(px, py);

      // Ground contact shadow when standing on a glacier platform
      if (player.grounded) {
        ctx.fillStyle = "rgba(6, 20, 32, 0.38)";
        ctx.beginPath();
        ctx.ellipse(0, halfH + 1, 13 * squashX, 3.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Forward searchlight beam when submerged or at a station
      if (player.inWater) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const beamLen = 132;
        const beamX = facing * beamLen;
        const beamGrad = ctx.createLinearGradient(facing * 10, -8, beamX, -4);
        beamGrad.addColorStop(0, "rgba(255, 232, 165, 0.30)");
        beamGrad.addColorStop(0.55, "rgba(116, 224, 248, 0.12)");
        beamGrad.addColorStop(1, "rgba(72, 209, 232, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(facing * 10, -10);
        ctx.lineTo(beamX, -36);
        ctx.lineTo(beamX, 28);
        ctx.lineTo(facing * 10, -2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Docking / station aura ring
      if (player.dockedRigIndex !== -1 || player.activeStation) {
        ctx.strokeStyle = player.activeStation
          ? "rgba(126, 242, 255, 0.65)"
          : "rgba(72, 209, 232, 0.5)";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, (player.radius || 18) + 6 + Math.sin(t * 8) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Anchor squash & stretch at character's feet
      ctx.translate(0, halfH);
      ctx.scale(squashX, squashY);
      ctx.translate(0, -halfH);

      // Subtle idle breathing or swim tilt
      const idleBob = animState === "idle" ? Math.sin(t * 3.8) * 1.1 : 0;
      const swimTilt = animState === "swim" ? clampAngle(player.vy * 0.0018, -0.32, 0.32) * facing : 0;
      const runLean = animState === "run" ? 0.08 : 0;

      ctx.translate(0, idleBob);
      ctx.scale(facing, 1);
      ctx.rotate(swimTilt + runLean);

      // Hydro-thruster jet flame / bubble plume when jumping or swimming fast
      const speed = Math.hypot(player.vx || 0, player.vy || 0);
      if (animState === "jump" || (animState === "swim" && speed > 45)) {
        ctx.fillStyle = "rgba(108, 227, 247, 0.65)";
        ctx.beginPath();
        ctx.moveTo(-8, 1);
        ctx.lineTo(-19 - Math.sin(t * 28) * 3, 5);
        ctx.lineTo(-9, 8);
        ctx.closePath();
        ctx.fill();
      }

      // Articulated legs & insulated Arctic boots
      const stride =
        animState === "run"
          ? Math.sin(cycle) * 6.5
          : animState === "swim"
          ? Math.sin(cycle * 1.4) * 5.0
          : animState === "jump"
          ? -3.5
          : animState === "fall"
          ? 2.5
          : 0;
      const liftBack = animState === "run" ? Math.max(0, -Math.cos(cycle) * 3.5) : animState === "jump" ? 4 : 0;
      const liftFront = animState === "run" ? Math.max(0, Math.cos(cycle) * 3.5) : animState === "jump" ? 2 : 0;

      // Back leg
      this._drawCharacterLeg(ctx, -3 - stride * 0.85, 6, 10 - liftBack, "#163044");

      // Hydro-pack backpack
      ctx.fillStyle = "#1d3d54";
      ctx.strokeStyle = "#48d1e8";
      ctx.lineWidth = 1.4;
      this._roundedRectPath(ctx, -11, -6, 6, 13, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#6ce3f7";
      ctx.fillRect(-9.5, -2, 3, 5);

      // Front leg
      this._drawCharacterLeg(ctx, 2 + stride * 0.85, 6, 10 - liftFront, "#224661");

      // Insulated rescue parka torso
      const coatGrad = ctx.createLinearGradient(-7, -7, 7, 9);
      coatGrad.addColorStop(0, "#f7b84b");
      coatGrad.addColorStop(1, "#d9821e");
      ctx.fillStyle = coatGrad;
      ctx.strokeStyle = "#fff1cf";
      ctx.lineWidth = 1.5;
      this._roundedRectPath(ctx, -7, -7, 14, 15, 4);
      ctx.fill();
      ctx.stroke();

      // Parka navy chest belt & fur trim collar
      ctx.fillStyle = "#1d384d";
      ctx.fillRect(-6.5, 3, 13, 3);
      ctx.fillStyle = "#eefaff";
      this._roundedRectPath(ctx, -7, -9, 14, 4, 2);
      ctx.fill();

      // Articulated front arm swinging opposite stride
      const armSwing =
        animState === "run"
          ? -Math.sin(cycle) * 0.55
          : animState === "jump"
          ? -0.95
          : animState === "fall"
          ? -1.25
          : animState === "swim"
          ? -0.6 + Math.cos(cycle * 1.4) * 0.35
          : Math.sin(t * 2.5) * 0.06;
      ctx.save();
      ctx.translate(1, -3);
      ctx.rotate(armSwing);
      ctx.fillStyle = "#f2a93b";
      ctx.strokeStyle = "#fff1cf";
      ctx.lineWidth = 1.3;
      this._roundedRectPath(ctx, -2, 0, 5, 10, 2.5);
      ctx.fill();
      ctx.stroke();
      // Insulated glove
      ctx.fillStyle = "#203b4f";
      ctx.beginPath();
      ctx.arc(0.5, 10, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Brass-trimmed dive/snow helmet & glowing cyan visor
      ctx.fillStyle = "#d9a243";
      ctx.strokeStyle = "#fff3d6";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0.5, -13, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Visor glass
      const visorGrad = ctx.createLinearGradient(0, -17, 7, -10);
      visorGrad.addColorStop(0, "#b8f9ff");
      visorGrad.addColorStop(1, "#38b6d9");
      ctx.fillStyle = visorGrad;
      this._roundedRectPath(ctx, -0.5, -16.5, 8.2, 6.2, 2.5);
      ctx.fill();

      // Visor specular glint
      ctx.fillStyle = "rgba(255, 255, 255, 0.75)";
      ctx.fillRect(1, -15.5, 4.5, 1.4);

      ctx.restore();
    }

    _drawCharacterLeg(ctx, footX, hipY, legLen, color) {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 4.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, hipY);
      ctx.lineTo(footX, hipY + legLen);
      ctx.stroke();

      // Snow/dive boot
      ctx.fillStyle = "#0e2232";
      ctx.strokeStyle = "#6fa8c7";
      ctx.lineWidth = 1;
      this._roundedRectPath(ctx, footX - 2.5, hipY + legLen - 1.5, 6.5, 3.6, 1.5);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    drawAtmosphereAndLighting(ctx, state) {
      const { WIDTH, HEIGHT, WATERLINE_Y } = this.config;
      const t = state.elapsed || 0;
      const env = state.environment || null;
      const rigManager = state.rigManager || null;

      // Industrial tower warm amber floodlights & rig pressure radial bloom
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      if (env && env.glacierPlatforms) {
        const level = state.level || { swellAmplitude: 0.16, swellFrequency: 0.8 };
        for (let i = 0; i < env.glacierPlatforms.length; i++) {
          const g = env.glacierPlatforms[i];
          if (!g.hasMachinery) continue;
          const bob = Math.sin(t * (level.swellFrequency || 0.8) * 1.45 + g.phase) * (2.2 + (level.swellAmplitude || 0.16) * 5);
          const topY = WATERLINE_Y - g.deckH + bob;
          const isLeft = g.hasMachinery === "left";
          const baseX = isLeft ? g.x + 24 : g.x + g.w - 118;
          const lampX = isLeft ? baseX + 44 : baseX + 8;
          const lampY = topY - 43;

          const cone = ctx.createRadialGradient(lampX, lampY, 2, lampX, lampY + 34, 88);
          cone.addColorStop(0, "rgba(255, 198, 102, 0.28)");
          cone.addColorStop(0.5, "rgba(245, 176, 65, 0.09)");
          cone.addColorStop(1, "rgba(245, 176, 65, 0)");
          ctx.fillStyle = cone;
          ctx.beginPath();
          ctx.arc(lampX, lampY + 24, 88, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      let maxRigPressure = 0;
      if (rigManager && rigManager.rigs) {
        for (let i = 0; i < rigManager.rigs.length; i++) {
          const rig = rigManager.rigs[i];
          const p = rig.effectivePressure;
          if (p > maxRigPressure) maxRigPressure = p;

          const gx = rig.x;
          const gy = rig.topY + 42;
          const isRed = p >= this.config.REDLINE_THRESHOLD;
          const isWarn = p >= this.config.REDLINE_THRESHOLD * 0.72;
          const glowColor = isRed
            ? `rgba(239, 71, 71, ${0.24 + 0.12 * Math.sin(t * 10)})`
            : isWarn
            ? "rgba(245, 176, 65, 0.16)"
            : "rgba(72, 209, 232, 0.14)";

          const halo = ctx.createRadialGradient(gx, gy, 8, gx, gy, 76);
          halo.addColorStop(0, glowColor);
          halo.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(gx, gy, 76, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Atmospheric snowfall particles (far & near parallax layers)
      if (env && env.snowflakes) {
        ctx.save();
        for (let i = 0; i < env.snowflakes.length; i++) {
          const f = env.snowflakes[i];
          // Gently dissolve snowflakes as they hit the fjord surface
          const waterFade =
            f.y > WATERLINE_Y - 6
              ? Math.max(0, 1 - (f.y - (WATERLINE_Y - 6)) / 28)
              : 1;
          if (waterFade <= 0.01) continue;
          ctx.globalAlpha = f.alpha * waterFade;
          ctx.fillStyle = f.layer === 1 ? "#f2fbff" : "#cbeeff";
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Redline alarm border pulse when any rig exceeds redline
      if (maxRigPressure >= this.config.REDLINE_THRESHOLD) {
        const pulse = 0.14 + 0.1 * Math.sin(t * 10);
        ctx.save();
        const alarm = ctx.createRadialGradient(
          WIDTH / 2,
          HEIGHT / 2,
          WIDTH * 0.28,
          WIDTH / 2,
          HEIGHT / 2,
          WIDTH * 0.65
        );
        alarm.addColorStop(0, "rgba(239, 71, 71, 0)");
        alarm.addColorStop(1, `rgba(239, 71, 71, ${pulse})`);
        ctx.fillStyle = alarm;
        ctx.fillRect(0, 0, WIDTH, HEIGHT);
        ctx.restore();
      }

      // Subtle atmospheric Arctic vignette framing the stage
      ctx.save();
      const vignette = ctx.createRadialGradient(
        WIDTH / 2,
        HEIGHT / 2,
        WIDTH * 0.34,
        WIDTH / 2,
        HEIGHT / 2,
        WIDTH * 0.68
      );
      vignette.addColorStop(0, "rgba(4, 13, 22, 0)");
      vignette.addColorStop(1, "rgba(3, 10, 18, 0.38)");
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      ctx.restore();
    }

    _pressureColor(pressure) {
      const redline = this.config.REDLINE_THRESHOLD;
      if (pressure >= redline) return "#ef4747";
      if (pressure >= redline * 0.72) return "#f5b041";
      return "#3ed6eb";
    }

    _drawSingleRig(ctx, rig, isActive, state) {
      const t = state.elapsed || 0;
      const redline = this.config.REDLINE_THRESHOLD;
      const colH = rig.bottomY - rig.topY;
      const halfW = rig.tubeWidth / 2;
      const leftX = rig.leftX;
      const rightX = rig.rightX;
      const effP = rig.effectivePressure;
      const fluidColor = this._pressureColor(effP);

      ctx.save();

      // Active rig highlight aura
      if (isActive) {
        ctx.strokeStyle = "rgba(72, 209, 232, 0.45)";
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 5]);
        ctx.strokeRect(
          leftX - halfW - 14,
          rig.topY - 22,
          rig.armOffset * 2 + rig.tubeWidth + 28,
          colH + rig.armOffset + 32
        );
        ctx.setLineDash([]);
      }

      // Support struts down to seabed with industrial anchor collars
      ctx.strokeStyle = "#224358";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(leftX, rig.bottomY + 18);
      ctx.lineTo(leftX, this.config.SEABED_Y + 4);
      ctx.moveTo(rightX, rig.bottomY + 18);
      ctx.lineTo(rightX, this.config.SEABED_Y + 4);
      ctx.stroke();

      ctx.fillStyle = "#3b6682";
      ctx.fillRect(leftX - 8, this.config.SEABED_Y - 8, 16, 10);
      ctx.fillRect(rightX - 8, this.config.SEABED_Y - 8, 16, 10);

      // Horizontal steel cross-brace & rivets
      ctx.strokeStyle = "#355e78";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(leftX - halfW, rig.topY + 42);
      ctx.lineTo(rightX + halfW, rig.topY + 42);
      ctx.stroke();

      // Outer U-tube pipe shell (bottom arc + vertical columns)
      ctx.lineCap = "round";
      ctx.strokeStyle = "#193549";
      ctx.lineWidth = rig.tubeWidth + 10;
      ctx.beginPath();
      ctx.moveTo(leftX, rig.topY);
      ctx.lineTo(leftX, rig.bottomY);
      ctx.arc(rig.x, rig.bottomY, rig.armOffset, Math.PI, 0, true);
      ctx.lineTo(rightX, rig.topY);
      ctx.stroke();

      // Inner dark glass channel
      ctx.strokeStyle = "#081926";
      ctx.lineWidth = rig.tubeWidth;
      ctx.beginPath();
      ctx.moveTo(leftX, rig.topY);
      ctx.lineTo(leftX, rig.bottomY);
      ctx.arc(rig.x, rig.bottomY, rig.armOffset, Math.PI, 0, true);
      ctx.lineTo(rightX, rig.topY);
      ctx.stroke();

      // Fluid in bottom U-bend
      ctx.strokeStyle = fluidColor;
      ctx.lineWidth = rig.tubeWidth - 6;
      ctx.beginPath();
      ctx.arc(rig.x, rig.bottomY, rig.armOffset, Math.PI, 0, true);
      ctx.stroke();

      // Fluid columns (left & right)
      this._drawFluidColumn(ctx, leftX, rig.topY, rig.bottomY, rig.tubeWidth - 6, rig.leftLevel, fluidColor, t, 0);
      this._drawFluidColumn(ctx, rightX, rig.topY, rig.bottomY, rig.tubeWidth - 6, rig.rightLevel, fluidColor, t, 1.7);

      // Subtle glass specular highlight strip on both columns
      ctx.fillStyle = "rgba(255, 255, 255, 0.11)";
      ctx.fillRect(leftX - halfW + 4, rig.topY + 4, 4, colH - 8);
      ctx.fillRect(rightX - halfW + 4, rig.topY + 4, 4, colH - 8);

      // Glass tube rim & brass caps
      ctx.strokeStyle = rig.impactFlash > 0 ? "#ff6b6b" : "#5a8da8";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(leftX - halfW, rig.topY, rig.tubeWidth, colH);
      ctx.strokeRect(rightX - halfW, rig.topY, rig.tubeWidth, colH);

      // Redline danger marker across both columns
      const redlineY = rig.bottomY - colH * Math.min(1, redline);
      ctx.strokeStyle = "#ef4747";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(leftX - halfW - 6, redlineY);
      ctx.lineTo(leftX + halfW + 6, redlineY);
      ctx.moveTo(rightX - halfW - 6, redlineY);
      ctx.lineTo(rightX + halfW + 6, redlineY);
      ctx.stroke();

      // Brass column caps & frost trim
      ctx.fillStyle = "#c9963b";
      ctx.fillRect(leftX - halfW - 4, rig.topY - 8, rig.tubeWidth + 8, 9);
      ctx.fillRect(rightX - halfW - 4, rig.topY - 8, rig.tubeWidth + 8, 9);
      ctx.fillStyle = "rgba(232, 249, 255, 0.55)";
      ctx.fillRect(leftX - halfW - 3, rig.topY - 9, rig.tubeWidth + 6, 2);
      ctx.fillRect(rightX - halfW - 3, rig.topY - 9, rig.tubeWidth + 6, 2);

      // Center pressure dial gauge
      this._drawGauge(ctx, rig.x, rig.topY + 42, rig, isActive);

      // Vent flash steam ring
      if (rig.ventFlash > 0) {
        ctx.strokeStyle = `rgba(140, 233, 255, ${rig.ventFlash * 1.6})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(rig.x, rig.topY + 42, 30 + (0.45 - rig.ventFlash) * 45, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Active pump direction chevrons under U-bend
      if (isActive && state.pumpDirection) {
        ctx.fillStyle = "#6ce3f7";
        ctx.font = "700 14px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(
          state.pumpDirection < 0 ? "<<< PUMP LEFT" : "PUMP RIGHT >>>",
          rig.x,
          rig.bottomY + rig.armOffset + 22
        );
      }

      ctx.restore();
    }

    _drawFluidColumn(ctx, cx, topY, bottomY, width, level, color, t, phase) {
      const colH = bottomY - topY;
      const clamped = Math.max(0.03, Math.min(1, level));
      const fillH = colH * clamped;
      const yTop = bottomY - fillH;

      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(cx - width / 2, bottomY + 2);
      ctx.lineTo(cx - width / 2, yTop);
      const wave = Math.sin(t * 5.2 + phase) * 2.2;
      ctx.quadraticCurveTo(cx, yTop + wave, cx + width / 2, yTop - wave * 0.5);
      ctx.lineTo(cx + width / 2, bottomY + 2);
      ctx.closePath();
      ctx.fill();

      // Rising micro-bubbles inside pressurized fluid
      if (fillH > 26) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
        for (let b = 0; b < 3; b++) {
          const frac = ((t * (0.45 + b * 0.12) + phase + b * 0.33) % 1 + 1) % 1;
          const by = bottomY - frac * (fillH - 8);
          const bx = cx + Math.sin(t * 3 + b * 2.1 + phase) * (width * 0.24);
          ctx.beginPath();
          ctx.arc(bx, by, 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Meniscus highlight
      ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - width / 2 + 2, yTop + 1);
      ctx.lineTo(cx + width / 2 - 2, yTop - wave * 0.4 + 1);
      ctx.stroke();
      ctx.restore();
    }

    _drawGauge(ctx, gx, gy, rig, isActive) {
      const r = 24;
      const effP = rig.effectivePressure;
      const redline = this.config.REDLINE_THRESHOLD;

      ctx.save();
      ctx.fillStyle = "#0b1e2d";
      ctx.strokeStyle = isActive ? "#48d1e8" : "#c9963b";
      ctx.lineWidth = isActive ? 3 : 2.5;
      ctx.beginPath();
      ctx.arc(gx, gy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Redline arc (from 78% to 100% of dial sweep)
      const startAngle = Math.PI * 0.75;
      const sweep = Math.PI * 1.5;
      ctx.strokeStyle = "#ef4747";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(gx, gy, r - 5, startAngle + sweep * redline, startAngle + sweep);
      ctx.stroke();

      // Gauge needle
      const pct = Math.max(0, Math.min(1.1, effP));
      const angle = startAngle + sweep * pct;
      ctx.strokeStyle = effP >= redline ? "#ff5c5c" : "#f5f9fc";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(gx, gy);
      ctx.lineTo(gx + Math.cos(angle) * (r - 6), gy + Math.sin(angle) * (r - 6));
      ctx.stroke();

      ctx.fillStyle = "#c9963b";
      ctx.beginPath();
      ctx.arc(gx, gy, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Rig label & percentage badge
      ctx.fillStyle = isActive ? "#48d1e8" : "#d4e6f1";
      ctx.font = "700 11px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(rig.label, gx, gy + r + 15);

      ctx.fillStyle = effP >= redline ? "#ff6b6b" : "#93b3c4";
      ctx.font = "600 11px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(Math.round(effP * 100) + "%", gx, gy + r + 29);

      ctx.restore();
    }

    _drawWaveSurface(ctx, width, waterlineY, t, level) {
      const amp = 3 + (level.swellAmplitude || 0.16) * 14;
      const freq = level.swellFrequency || 0.8;

      ctx.save();
      // Secondary deeper back wave crest
      ctx.strokeStyle = "rgba(72, 180, 218, 0.38)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 18) {
        const y =
          waterlineY +
          3 +
          Math.sin(x * 0.015 - t * freq * 1.5 + 1.1) * (amp * 0.7);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Primary icy surface crest + translucent shimmer apron
      ctx.strokeStyle = "#85ecff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 16) {
        const y =
          waterlineY +
          Math.sin(x * 0.018 + t * freq * 2.1) * amp +
          Math.cos(x * 0.042 - t * freq * 1.4) * (amp * 0.35);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.lineTo(width, waterlineY + 20);
      ctx.lineTo(0, waterlineY + 20);
      ctx.closePath();
      ctx.fillStyle = "rgba(124, 232, 255, 0.14)";
      ctx.fill();
      ctx.restore();
    }

    _drawSeabedAndManifold(ctx, width, height, seabedY, t, env) {
      ctx.save();

      // Seabed crystalline ice clusters behind the rock ridge
      if (env && env.seabedIceClusters) {
        for (let i = 0; i < env.seabedIceClusters.length; i++) {
          const cluster = env.seabedIceClusters[i];
          for (let s = 0; s < cluster.shards.length; s++) {
            const sh = cluster.shards[s];
            const sx = cluster.x + sh.dx;
            const sy = seabedY + 4;
            const grad = ctx.createLinearGradient(sx, sy - sh.h, sx, sy);
            grad.addColorStop(0, "rgba(165, 238, 255, 0.72)");
            grad.addColorStop(1, "rgba(38, 108, 145, 0.4)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.moveTo(sx - sh.w / 2, sy);
            ctx.lineTo(sx, sy - sh.h);
            ctx.lineTo(sx + sh.w / 2, sy);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // Submerged industrial pipeline manifold running across seabed
      const pipeY = seabedY - 5;
      ctx.strokeStyle = "#173145";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, pipeY);
      ctx.lineTo(width, pipeY);
      ctx.stroke();

      ctx.strokeStyle = "#2b5573";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, pipeY - 2);
      ctx.lineTo(width, pipeY - 2);
      ctx.stroke();

      for (let fx = 60; fx < width; fx += 120) {
        ctx.fillStyle = "#3a6987";
        ctx.fillRect(fx - 4, pipeY - 7, 8, 14);
        const ledAlpha = 0.45 + 0.45 * Math.sin(t * 2.5 + fx * 0.05);
        ctx.fillStyle = `rgba(72, 209, 232, ${ledAlpha})`;
        ctx.beginPath();
        ctx.arc(fx, pipeY, 2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rocky fjord seabed floor
      ctx.fillStyle = "#07131d";
      ctx.beginPath();
      ctx.moveTo(0, height);
      ctx.lineTo(0, seabedY);
      for (let x = 0; x <= width; x += 48) {
        const bump = Math.sin(x * 0.028) * 6 + Math.cos(x * 0.065) * 4;
        ctx.lineTo(x, seabedY + bump);
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#20435a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let x = 0; x <= width; x += 48) {
        const bump = Math.sin(x * 0.028) * 6 + Math.cos(x * 0.065) * 4;
        if (x === 0) ctx.moveTo(x, seabedY + bump);
        else ctx.lineTo(x, seabedY + bump);
      }
      ctx.stroke();
      ctx.restore();
    }

    _roundedRectPath(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h - radius);
      ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
      ctx.lineTo(x + radius, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }
  }

  FP.FjordRenderer = FjordRenderer;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { FjordRenderer };
  }
})(typeof window !== "undefined" ? window : globalThis);
