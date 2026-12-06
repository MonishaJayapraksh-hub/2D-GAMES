(function (global) {
  "use strict";

  const GS = (global.GS = global.GS || {});

  const CONFIG = {
    TITLE: "GEODE SHIFT",
    REALM_NAME: "Obsidian Vault",
    WIDTH: 960,
    HEIGHT: 540,
    MAX_DT: 0.05,

    THEME: {
      VOID_TOP: "#05030b",
      VOID_MID: "#100920",
      VOID_DEEP: "#190f30",
      ROCK_FAR: "#120c21",
      ROCK_MID: "#19122b",
      ROCK_NEAR: "#0b0814",
      ROCK_EDGE: "#392b59",
      GOLD: "#e5be6e",
      GOLD_DIM: "#8c6a32",
      AMETHYST: "#b66cff",
      AMETHYST_CORE: "#ecd4ff",
      AETHER: "#4be3ff",
      AETHER_CORE: "#d4fbff",
      ROSE_QUARTZ: "#f472b6",
      ROSE_CORE: "#ffd9ee"
    },

    PLAYER: {
      START_X: 480,
      START_Y: 270,
      WIDTH: 26,
      HEIGHT: 38,
      RADIUS: 16,
      RUN_ACCEL: 1850,
      AIR_ACCEL: 1180,
      MAX_SPEED: 275,
      GROUND_FRICTION: 12.5,
      AIR_DRAG: 1.5,
      GRAVITY: 1080,
      MAX_FALL_SPEED: 620,
      JUMP_SPEED: 545,
      COYOTE_TIME: 0.12,
      JUMP_BUFFER: 0.12,
      SHIFT_COOLDOWN: 0.45,
      PULSE_RADIUS: 135,
      BOUNDS_MIN_X: 68,
      BOUNDS_MAX_X: 892,
      BOUNDS_TOP_Y: 88,
      BOUNDS_BOTTOM_Y: 474
    },

    CAVERN: {
      MOTE_COUNT: 72,
      DUST_COUNT: 40,
      FLOOR_Y: 474
    },

    PLATFORMS: [
      { id: "ledge-left", x: 54, y: 362, w: 186, h: 18, accent: "amethyst" },
      { id: "ledge-right", x: 720, y: 362, w: 186, h: 18, accent: "aether" },
      { id: "bridge-center", x: 364, y: 288, w: 232, h: 20, accent: "amethyst" },
      { id: "perch-left", x: 164, y: 214, w: 146, h: 16, accent: "rose" },
      { id: "perch-right", x: 650, y: 214, w: 146, h: 16, accent: "aether" }
    ]
  };

  GS.CONFIG = CONFIG;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CONFIG };
  }
})(typeof window !== "undefined" ? window : globalThis);
