(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function boot() {
    const canvas = document.getElementById("gameCanvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const renderer = new FP.FjordRenderer(FP.CONFIG);
    const environment = new FP.FjordEnvironment(FP.CONFIG);
    const input = new FP.InputManager(window);
    const effects = new FP.EffectsManager();
    const sound = new FP.SoundManager();

    const unlockAudio = () => sound.unlock();
    window.addEventListener("keydown", unlockAudio, { once: true });
    window.addEventListener("pointerdown", unlockAudio, { once: true });

    const engine = new FP.GameEngine({
      config: FP.CONFIG,
      levels: FP.LEVELS,
      input,
      callbacks: {
        onVent: (rig) => {
          effects.emitSteam(rig.x, rig.topY + 20);
          sound.playVent();
        },
        onSkiffDeflect: (ice) => {
          effects.emitSplash(ice.x, ice.y, 10);
          sound.playDeflect();
        },
        onRigImpact: (ice, rig, side, cx, cy) => {
          effects.emitImpact(cx, cy);
          effects.addShake(6.5);
          sound.playRigImpact();
        },
        onSurgeTrigger: (rig, side) => {
          const sx = side < 0 ? rig.leftX : rig.rightX;
          effects.emitImpact(sx, FP.CONFIG.SEABED_Y - 16);
          effects.addShake(5.5);
          sound.playSurge();
        },
        onPlayerLand: (player) => {
          effects.emitSnowPuff(player.x, player.feetY);
        },
        onPlayerSplash: (player) => {
          effects.emitSplash(player.x, FP.CONFIG.WATERLINE_Y + 4, 9);
        },
        onLevelClear: () => sound.playLevelClear(),
        onWin: () => sound.playLevelClear(),
        onLose: () => sound.playLose()
      }
    });

    // Expose for debugging/automation
    FP.engine = engine;
    FP.sound = sound;
    const hud = new FP.HudController(document, sound);
    const ui = new FP.ScreenController(document, engine, sound);

    let lastTime = performance.now();

    function loop(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (input.consumePressed("KeyM")) {
        sound.toggleMute();
      }

      engine.step(dt);
      environment.update(dt, engine.elapsed, engine.level);
      effects.update(dt);
      hud.update(engine);
      ui.update();

      const renderState = {
        elapsed: engine.elapsed,
        level: engine.level,
        pumpDirection: engine.player.pumpDirection,
        activeStation: engine.player.activeStation,
        environment,
        rigManager: engine.rigManager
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
      renderer.drawAtmosphereAndLighting(ctx, renderState);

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
