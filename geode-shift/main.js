(function (global) {
  "use strict";

  const GS = (global.GS = global.GS || {});

  class GeodeShiftGame {
    constructor(canvas, doc) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.doc = doc;
      this.config = GS.CONFIG;

      this.input = new GS.InputManager(global);
      this.world = new GS.CavernWorld(this.config);
      this.player = new GS.ArcaneRunner(this.config);
      this.renderer = new GS.GeodeRenderer(this.config);

      this.screen = "start"; // start | playing | paused
      this.elapsed = 0;
      this.score = 0;
      this.fps = 60;
      this._fpsTimer = 0;
      this._fpsFrames = 0;
      this._lastTime = 0;
      this._rafId = null;

      this.dom = {
        hudTop: doc.getElementById("hudTop"),
        hudBottom: doc.getElementById("hudBottom"),
        hudPolarity: doc.getElementById("hudPolarity"),
        hudScore: doc.getElementById("hudScore"),
        hudFps: doc.getElementById("hudFps"),
        overlay: doc.getElementById("screenOverlay"),
        startCard: doc.getElementById("startCard"),
        pauseCard: doc.getElementById("pauseCard"),
        btnStart: doc.getElementById("btnStart"),
        btnPause: doc.getElementById("btnPause"),
        btnResume: doc.getElementById("btnResume"),
        btnReset: doc.getElementById("btnReset")
      };

      this._bindUI();
      this._onResize = () => {
        this.dpr = this.renderer.syncCanvasResolution(this.canvas);
      };
      this.dpr = this.renderer.syncCanvasResolution(this.canvas);
      if (typeof global.addEventListener === "function") {
        global.addEventListener("resize", this._onResize);
      }
      this.syncUI();
    }

    _bindUI() {
      if (this.dom.btnStart) {
        this.dom.btnStart.addEventListener("click", () => this.startGame());
      }
      if (this.dom.btnPause) {
        this.dom.btnPause.addEventListener("click", () => this.togglePause());
      }
      if (this.dom.btnResume) {
        this.dom.btnResume.addEventListener("click", () => this.togglePause());
      }
      if (this.dom.btnReset) {
        this.dom.btnReset.addEventListener("click", () => this.resetSession());
      }
    }

    startGame() {
      this.screen = "playing";
      this.syncUI();
    }

    togglePause() {
      if (this.screen === "playing") {
        this.screen = "paused";
      } else if (this.screen === "paused") {
        this.screen = "playing";
      }
      this.syncUI();
    }

    resetSession() {
      this.score = 0;
      this.world.reset();
      this.player.reset();
      this.screen = "playing";
      this.syncUI();
    }

    step(dt) {
      this.elapsed += dt;

      // FPS counter
      this._fpsFrames += 1;
      this._fpsTimer += dt;
      if (this._fpsTimer >= 0.5) {
        this.fps = Math.round(this._fpsFrames / this._fpsTimer);
        this._fpsFrames = 0;
        this._fpsTimer = 0;
      }

      if (this.input.consumePressed("Enter") && this.screen === "start") {
        this.startGame();
      }
      if (this.input.consumePressed("KeyP") || this.input.consumePressed("Escape")) {
        this.togglePause();
      }
      if (this.input.consumePressed("KeyR") && this.screen !== "start") {
        this.resetSession();
      }

      // Ambient cavern stays alive on start screen; player updates while playing
      if (this.screen !== "paused") {
        this.world.update(dt, this.elapsed);
      }

      if (this.screen === "playing") {
        const gained = this.player.update(dt, this.input, this.world);
        if (gained > 0) {
          this.score += gained;
        }
      }

      this.syncUI();
      this.input.endFrame();
    }

    syncUI() {
      const showHud = this.screen !== "start";
      if (this.dom.hudTop) this.dom.hudTop.classList.toggle("hidden", !showHud);
      if (this.dom.hudBottom) this.dom.hudBottom.classList.toggle("hidden", !showHud);

      const showOverlay = this.screen !== "playing";
      if (this.dom.overlay) this.dom.overlay.classList.toggle("hidden", !showOverlay);
      if (this.dom.startCard) {
        this.dom.startCard.classList.toggle("hidden", this.screen !== "start");
      }
      if (this.dom.pauseCard) {
        this.dom.pauseCard.classList.toggle("hidden", this.screen !== "paused");
      }

      if (this.dom.hudPolarity) {
        const isAmethyst = this.player.polarity === "amethyst";
        this.dom.hudPolarity.textContent = isAmethyst ? "AMETHYST" : "AETHER";
        this.dom.hudPolarity.classList.toggle("polarity-amethyst", isAmethyst);
        this.dom.hudPolarity.classList.toggle("polarity-aether", !isAmethyst);
      }
      if (this.dom.hudScore) {
        this.dom.hudScore.textContent = String(this.score);
      }
      if (this.dom.hudFps) {
        this.dom.hudFps.textContent = String(this.fps);
      }
    }

    render() {
      this.renderer.render(this.ctx, this.dpr, {
        elapsed: this.elapsed,
        world: this.world,
        player: this.player
      });
    }

    startLoop() {
      this._lastTime = global.performance ? global.performance.now() : Date.now();
      const tick = (now) => {
        const dt = Math.min(this.config.MAX_DT, Math.max(0, (now - this._lastTime) / 1000));
        this._lastTime = now;
        this.step(dt);
        this.render();
        this._rafId = global.requestAnimationFrame(tick);
      };
      this._rafId = global.requestAnimationFrame(tick);
    }
  }

  function boot() {
    const canvas = document.getElementById("geodeCanvas");
    if (!canvas) return;
    const game = new GeodeShiftGame(canvas, document);
    GS.game = game;
    game.startLoop();
  }

  GS.GeodeShiftGame = GeodeShiftGame;

  if (typeof document !== "undefined") {
    document.addEventListener("DOMContentLoaded", boot);
  }
})(typeof window !== "undefined" ? window : globalThis);
