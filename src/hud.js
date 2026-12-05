(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  class HudController {
    constructor(doc, sound) {
      this.doc = doc;
      this.sound = sound;
      this.top = doc.getElementById("hudTop");
      this.bottom = doc.getElementById("hudBottom");
      this.levelEl = doc.getElementById("hudLevel");
      this.timerEl = doc.getElementById("hudTimer");
      this.pressureTextEl = doc.getElementById("hudPressureText");
      this.pressureFillEl = doc.getElementById("hudPressureFill");
      this.integrityTextEl = doc.getElementById("hudIntegrityText");
      this.integrityFillEl = doc.getElementById("hudIntegrityFill");
      this.ventEl = doc.getElementById("hudVent");
      this.linkPillEl = doc.getElementById("hudLinkPill");
      this.linkEl = doc.getElementById("hudLink");
      this.muteBtn = doc.getElementById("hudMuteBtn");

      if (this.muteBtn && this.sound) {
        this.muteBtn.addEventListener("click", () => {
          this.sound.unlock();
          this.sound.toggleMute();
          this._syncMuteLabel();
        });
      }
    }

    _syncMuteLabel() {
      if (!this.muteBtn || !this.sound) return;
      this.muteBtn.textContent = this.sound.muted ? "SFX OFF" : "SFX ON";
    }

    update(engine) {
      const active = engine.screen === "playing" || engine.screen === "paused";
      this.top.classList.toggle("hidden", !active);
      this.bottom.classList.toggle("hidden", !active);
      if (!active) return;

      const lvl = engine.level;
      this.levelEl.textContent = `${lvl.id}/${engine.levels.length} • ${lvl.name}`;

      const secs = Math.ceil(engine.timeRemaining);
      const mins = Math.floor(secs / 60);
      const rem = secs % 60;
      this.timerEl.textContent =
        String(mins).padStart(2, "0") + ":" + String(rem).padStart(2, "0");
      this.timerEl.classList.toggle("warn-text", secs <= 7);

      const pressurePct = Math.min(115, Math.round(engine.maxPressure * 100));
      const redlinePct = Math.round(engine.config.REDLINE_THRESHOLD * 100);
      this.pressureTextEl.textContent =
        pressurePct >= redlinePct ? `${pressurePct}% REDLINE` : `${pressurePct}%`;
      this.pressureTextEl.classList.toggle("danger-text", pressurePct >= redlinePct);
      this.pressureTextEl.classList.toggle(
        "warn-text",
        pressurePct >= redlinePct * 0.78 && pressurePct < redlinePct
      );

      this.pressureFillEl.style.width = `${Math.min(100, pressurePct)}%`;
      if (pressurePct >= redlinePct) {
        this.pressureFillEl.style.background = "#ef4747";
      } else if (pressurePct >= redlinePct * 0.78) {
        this.pressureFillEl.style.background = "#f5b041";
      } else {
        this.pressureFillEl.style.background = "#48d1e8";
      }

      const integrity = engine.integrityPct;
      this.integrityTextEl.textContent = `${integrity}%`;
      this.integrityTextEl.classList.toggle("danger-text", integrity <= 35);
      this.integrityFillEl.style.width = `${integrity}%`;
      this.integrityFillEl.style.background =
        integrity <= 35 ? "#ef4747" : integrity <= 65 ? "#f5b041" : "#48e8a8";

      const cd = engine.player.ventCooldown;
      if (cd <= 0.05) {
        this.ventEl.textContent = "READY";
        this.ventEl.classList.remove("warn-text");
      } else {
        this.ventEl.textContent = `${cd.toFixed(1)}s`;
        this.ventEl.classList.add("warn-text");
      }

      const hasLinks = engine.rigManager.links && engine.rigManager.links.length > 0;
      this.linkPillEl.classList.toggle("hidden", !hasLinks);
      if (hasLinks) {
        const isOpen = engine.rigManager.links[0].open;
        this.linkEl.textContent = isOpen ? "OPEN" : "SHUT";
        this.linkEl.classList.toggle("warn-text", !isOpen);
      }

      this._syncMuteLabel();
    }
  }

  FP.HudController = HudController;
})(typeof window !== "undefined" ? window : globalThis);
