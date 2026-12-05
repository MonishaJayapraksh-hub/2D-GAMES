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
