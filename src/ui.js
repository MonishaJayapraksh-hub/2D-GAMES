(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  class ScreenController {
    constructor(doc, engine, sound) {
      this.doc = doc;
      this.engine = engine;
      this.sound = sound;

      this.overlay = doc.getElementById("screenOverlay");
      this.cards = {
        start: doc.getElementById("startCard"),
        paused: doc.getElementById("pauseCard"),
        level_clear: doc.getElementById("clearCard"),
        won: doc.getElementById("winCard"),
        lost: doc.getElementById("loseCard")
      };

      this.pauseTitle = doc.getElementById("pauseTitle");
      this.clearTitle = doc.getElementById("clearTitle");
      this.clearNextDesc = doc.getElementById("clearNextDesc");
      this.loseReasonText = doc.getElementById("loseReasonText");

      this._bindButtons();
    }

    _bindButtons() {
      const bind = (id, fn) => {
        const el = this.doc.getElementById(id);
        if (el) {
          el.addEventListener("click", () => {
            if (this.sound) this.sound.unlock();
            fn();
          });
        }
      };

      bind("btnStart", () => this.engine.startGame());
      bind("btnResume", () => this.engine.togglePause());
      bind("btnPauseRestart", () => this.engine.restartLevel());
      bind("btnNextLevel", () => this.engine.nextLevel());
      bind("btnPlayAgain", () => this.engine.startGame());
      bind("btnRetryLevel", () => this.engine.restartLevel());
      bind("btnRestartAll", () => this.engine.startGame());
    }

    update() {
      const screen = this.engine.screen;
      const showOverlay = screen !== "playing";
      this.overlay.classList.toggle("hidden", !showOverlay);

      for (const key of Object.keys(this.cards)) {
        if (this.cards[key]) {
          this.cards[key].classList.toggle("hidden", key !== screen);
        }
      }

      if (screen === "paused") {
        this.pauseTitle.textContent = `Sector ${this.engine.level.id}: ${this.engine.level.name}`;
      } else if (screen === "level_clear") {
        this.clearTitle.textContent = `${this.engine.level.name} Stabilized!`;
        const nextLvl = this.engine.levels[this.engine.levelIndex + 1];
        this.clearNextDesc.textContent = nextLvl
          ? `Next: Sector ${nextLvl.id} — ${nextLvl.name}. ${nextLvl.subtitle}`
          : "All sectors clear!";
      } else if (screen === "lost") {
        this.loseReasonText.textContent =
          this.engine.loseReason || "Pressure exceeded safe redline limits.";
      }
    }
  }

  FP.ScreenController = ScreenController;
})(typeof window !== "undefined" ? window : globalThis);
