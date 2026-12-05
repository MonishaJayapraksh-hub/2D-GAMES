(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  const PREVENT_CODES = new Set([
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "Space",
    "Tab"
  ]);

  class InputManager {
    constructor(target) {
      this.down = new Set();
      this.pressed = new Set();
      this.target = target || (typeof window !== "undefined" ? window : null);

      this._onKeyDown = (e) => {
        if (PREVENT_CODES.has(e.code)) {
          e.preventDefault();
        }
        if (!this.down.has(e.code)) {
          this.pressed.add(e.code);
        }
        this.down.add(e.code);
      };

      this._onKeyUp = (e) => {
        this.down.delete(e.code);
      };

      this._onBlur = () => {
        this.down.clear();
        this.pressed.clear();
      };

      if (this.target && typeof this.target.addEventListener === "function") {
        this.target.addEventListener("keydown", this._onKeyDown);
        this.target.addEventListener("keyup", this._onKeyUp);
        this.target.addEventListener("blur", this._onBlur);
      }
    }

    isDown(code) {
      return this.down.has(code);
    }

    anyDown(codes) {
      for (let i = 0; i < codes.length; i++) {
        if (this.down.has(codes[i])) return true;
      }
      return false;
    }

    wasPressed(code) {
      return this.pressed.has(code);
    }

    consumePressed(code) {
      if (!this.pressed.has(code)) return false;
      this.pressed.delete(code);
      return true;
    }

    getMoveVector() {
      let dx = 0;
      let dy = 0;
      if (this.anyDown(["ArrowLeft", "KeyA"])) dx -= 1;
      if (this.anyDown(["ArrowRight", "KeyD"])) dx += 1;
      if (this.anyDown(["ArrowUp", "KeyW"])) dy -= 1;
      if (this.anyDown(["ArrowDown", "KeyS"])) dy += 1;

      if (dx !== 0 && dy !== 0) {
        const inv = 1 / Math.SQRT2;
        dx *= inv;
        dy *= inv;
      }
      return { dx, dy };
    }

    endFrame() {
      this.pressed.clear();
    }

    destroy() {
      if (this.target && typeof this.target.removeEventListener === "function") {
        this.target.removeEventListener("keydown", this._onKeyDown);
        this.target.removeEventListener("keyup", this._onKeyUp);
        this.target.removeEventListener("blur", this._onBlur);
      }
    }
  }

  FP.InputManager = InputManager;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { InputManager };
  }
})(typeof window !== "undefined" ? window : globalThis);
