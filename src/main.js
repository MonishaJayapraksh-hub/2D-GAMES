(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function boot() {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const renderer = new FP.FjordRenderer(FP.CONFIG);
    const input = new FP.InputManager(window);
    const level = FP.LEVELS[0];
    const rigManager = new FP.RigManager(level);
    const player = new FP.PlayerSkiff(FP.CONFIG);
    const icebergManager = new FP.IcebergManager(FP.CONFIG, level);
    const surgeManager = new FP.SurgeManager(level);

    let lastTime = performance.now();
    const state = {
      elapsed: 0,
      level,
      pumpDirection: 0
    };

    function loop(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      state.elapsed += dt;

      player.update(dt, input, rigManager);
      rigManager.handleControls(dt, input, player, FP.CONFIG);
      state.pumpDirection = player.pumpDirection;
      rigManager.update(dt, state.elapsed, level);
      icebergManager.update(dt, state.elapsed);
      surgeManager.update(dt, rigManager);
      FP.resolveCollisions(player, icebergManager, rigManager);

      renderer.drawBackdrop(ctx, state);
      renderer.drawSurges(ctx, surgeManager, rigManager, state);
      renderer.drawRigs(ctx, rigManager, state);
      renderer.drawIcebergs(ctx, icebergManager);
      renderer.drawPlayer(ctx, player, state);

      input.endFrame();
      requestAnimationFrame(loop);
    }

    requestAnimationFrame(loop);
  }

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", boot);
  }
})(typeof window !== "undefined" ? window : globalThis);
