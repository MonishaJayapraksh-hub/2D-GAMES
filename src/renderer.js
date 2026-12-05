(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  class FjordRenderer {
    constructor(config) {
      this.config = config;
    }

    drawBackdrop(ctx, state) {
      const { WIDTH, HEIGHT, WATERLINE_Y, SEABED_Y } = this.config;
      const t = state.elapsed || 0;
      const level = state.level || { swellAmplitude: 0.16, swellFrequency: 0.8 };

      // Sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, WATERLINE_Y + 20);
      sky.addColorStop(0, "#081726");
      sky.addColorStop(0.65, "#113049");
      sky.addColorStop(1, "#1c4a66");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, WIDTH, WATERLINE_Y + 20);

      // Subtle northern aurora ribbon
      ctx.save();
      ctx.globalAlpha = 0.22;
      const aurora = ctx.createLinearGradient(0, 12, WIDTH, 92);
      aurora.addColorStop(0, "rgba(72, 209, 232, 0)");
      aurora.addColorStop(0.35, "rgba(72, 232, 185, 0.5)");
      aurora.addColorStop(0.65, "rgba(72, 209, 232, 0.4)");
      aurora.addColorStop(1, "rgba(72, 209, 232, 0)");
      ctx.fillStyle = aurora;
      ctx.beginPath();
      ctx.moveTo(0, 56);
      for (let x = 0; x <= WIDTH; x += 60) {
        const y = 34 + Math.sin(x * 0.008 + t * 0.45) * 14;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(WIDTH, 92);
      ctx.lineTo(0, 92);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Distant fjord cliffs
      this._drawMountainRidge(ctx, WIDTH, WATERLINE_Y, "#0f2538", 74, 0.8);
      this._drawMountainRidge(ctx, WIDTH, WATERLINE_Y, "#153249", 46, 1.3);

      // Underwater fjord basin
      const waterGrad = ctx.createLinearGradient(0, WATERLINE_Y, 0, HEIGHT);
      waterGrad.addColorStop(0, "#12425e");
      waterGrad.addColorStop(0.45, "#0b2c43");
      waterGrad.addColorStop(1, "#061726");
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, WATERLINE_Y, WIDTH, HEIGHT - WATERLINE_Y);

      // Subtle underwater light shafts
      ctx.save();
      ctx.globalAlpha = 0.06;
      ctx.fillStyle = "#8ce9ff";
      for (let i = 0; i < 4; i++) {
        const bx = 130 + i * 235 + Math.sin(t * 0.35 + i) * 16;
        ctx.beginPath();
        ctx.moveTo(bx, WATERLINE_Y);
        ctx.lineTo(bx + 70, WATERLINE_Y);
        ctx.lineTo(bx + 150, SEABED_Y);
        ctx.lineTo(bx - 20, SEABED_Y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Depth guide lines
      ctx.save();
      ctx.strokeStyle = "rgba(147, 179, 196, 0.08)";
      ctx.lineWidth = 1;
      for (let y = 230; y < SEABED_Y; y += 70) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(WIDTH, y);
        ctx.stroke();
      }
      ctx.restore();

      // Surface wave highlight
      this._drawWaveSurface(ctx, WIDTH, WATERLINE_Y, t, level);

      // Rocky seabed
      this._drawSeabed(ctx, WIDTH, HEIGHT, SEABED_Y);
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
        ctx.rotate(ice.rot);

        // Ice body gradient
        const grad = ctx.createLinearGradient(-ice.radius, -ice.radius, ice.radius, ice.radius);
        grad.addColorStop(0, "#e5f9ff");
        grad.addColorStop(0.55, "#9fdbf0");
        grad.addColorStop(1, "#4c95b8");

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
        ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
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
      const bob = Math.sin(t * 4.2) * 1.5;
      const px = player.x;
      const py = player.y + bob;

      ctx.save();
      ctx.translate(px, py);

      // Docking beam indicator when aligned with a rig column
      if (player.dockedRigIndex !== -1) {
        ctx.strokeStyle = "rgba(72, 209, 232, 0.55)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, player.radius + 7 + Math.sin(t * 9) * 2, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Thruster glow
      const speed = Math.hypot(player.vx, player.vy);
      if (speed > 25) {
        ctx.fillStyle = "rgba(108, 227, 247, 0.45)";
        ctx.beginPath();
        ctx.ellipse(-player.facing * 20, 2, 10, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Skiff hull (high-visibility Nordic rescue orange/gold)
      ctx.fillStyle = "#f2a93b";
      ctx.strokeStyle = "#fff1cf";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-19, 4);
      ctx.lineTo(-12, -8);
      ctx.lineTo(13, -8);
      ctx.lineTo(21, 2);
      ctx.lineTo(14, 11);
      ctx.lineTo(-14, 11);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Reinforced ice-ram nose stripe
      ctx.fillStyle = "#203b4f";
      ctx.fillRect(-10, 4, 22, 4);

      // Glass cabin dome
      ctx.fillStyle = "#6ce3f7";
      ctx.beginPath();
      ctx.arc(player.facing * 2, -6, 7, Math.PI, 0);
      ctx.fill();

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

      // Support struts down to seabed
      ctx.strokeStyle = "#224358";
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(leftX, rig.bottomY + 18);
      ctx.lineTo(leftX, this.config.SEABED_Y + 4);
      ctx.moveTo(rightX, rig.bottomY + 18);
      ctx.lineTo(rightX, this.config.SEABED_Y + 4);
      ctx.stroke();

      // Horizontal steel cross-brace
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

      // Brass column caps
      ctx.fillStyle = "#c9963b";
      ctx.fillRect(leftX - halfW - 4, rig.topY - 8, rig.tubeWidth + 8, 9);
      ctx.fillRect(rightX - halfW - 4, rig.topY - 8, rig.tubeWidth + 8, 9);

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

    _drawMountainRidge(ctx, width, baseY, color, maxHeight, seed) {
      ctx.save();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, baseY + 6);
      const step = 64;
      for (let x = 0; x <= width + step; x += step) {
        const ridge =
          Math.abs(Math.sin(x * 0.007 * seed + seed)) * maxHeight +
          Math.cos(x * 0.015 + seed * 2) * (maxHeight * 0.25);
        ctx.lineTo(x, baseY - Math.max(12, ridge));
      }
      ctx.lineTo(width, baseY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    _drawWaveSurface(ctx, width, waterlineY, t, level) {
      const amp = 3 + (level.swellAmplitude || 0.16) * 14;
      const freq = level.swellFrequency || 0.8;

      ctx.save();
      ctx.strokeStyle = "#6ce3f7";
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

      ctx.lineTo(width, waterlineY + 18);
      ctx.lineTo(0, waterlineY + 18);
      ctx.closePath();
      ctx.fillStyle = "rgba(108, 227, 247, 0.12)";
      ctx.fill();
      ctx.restore();
    }

    _drawSeabed(ctx, width, height, seabedY) {
      ctx.save();
      ctx.fillStyle = "#08141f";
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
  }

  FP.FjordRenderer = FjordRenderer;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { FjordRenderer };
  }
})(typeof window !== "undefined" ? window : globalThis);
