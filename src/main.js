(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function boot() {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const renderer = new FP.FjordRenderer(FP.CONFIG);
    const input = new FP.InputManager(window);
    const effects = new FP.EffectsManager();

    const engine = new FP.GameEngine({
      config: FP.CONFIG,
      levels: FP.LEVELS,
      input,
      callbacks: {
        onVent: (rig) => {
          effects.emitSteam(rig.x, rig.topY + 20);
        },
        onSkiffDeflect: (ice) => {
          effects.emitSplash(ice.x, ice.y, 10);
        },
        onRigImpact: (ice, rig, side, cx, cy) => {
          effects.emitImpact(cx, cy);
          effects.addShake(6.5);
        },
        onSurgeTrigger: (rig, side) => {
          const sx = side < 0 ? rig.leftX : rig.rightX;
          effects.emitImpact(sx, FP.CONFIG.SEABED_Y - 16);
          effects.addShake(5.5);
        }
      }
    });

    // Expose for debugging/automation
    FP.engine = engine;

    let lastTime = performance.now();

    function loop(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      engine.step(dt);
      effects.update(dt);

      const renderState = {
        elapsed: engine.elapsed,
        level: engine.level,
        pumpDirection: engine.player.pumpDirection
      };

      const shake = effects.getShakeOffset();
      ctx.save();
      ctx.translate(shake.x, shake.y);

      renderer.drawBackdrop(ctx, renderState);
      renderer.drawSurges(ctx, engine.surgeManager, engine.rigManager, renderState);
      renderer.drawRigs(ctx, engine.rigManager, renderState);
      renderer.drawIcebergs(ctx, engine.icebergManager);
      renderer.drawPlayer(ctx, engine.player, renderState);
      renderer.drawEffects(ctx, effects);

      ctx.restore();

      input.endFrame();
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", boot);
  }
})(typeof window !== "undefined" ? window : globalThis);
