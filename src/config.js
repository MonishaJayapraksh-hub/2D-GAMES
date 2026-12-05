(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  const CONFIG = {
    WIDTH: 960,
    HEIGHT: 540,
    WATERLINE_Y: 148,
    SEABED_Y: 506,

    REDLINE_THRESHOLD: 0.78,
    BURST_THRESHOLD: 1.08,
    OVERPRESSURE_STRESS_MAX: 3.0,
    STRESS_RECOVERY_RATE: 0.45,

    VENT_COOLDOWN: 3.8,
    VENT_RELIEF: 0.24,
    PUMP_POWER: 0.62,
    SKIFF_PUMP_POWER: 0.46,

    SKIFF: {
      RADIUS: 18,
      ACCEL: 820,
      MAX_SPEED: 290,
      DRAG: 4.5,
      WATER_MIN_Y: 128,
      WATER_MAX_Y: 482
    }
  };

  const LEVELS = [
    {
      id: 1,
      name: "Calm Inlet",
      subtitle: "Balance the U-tube rig before the timer expires.",
      duration: 35,
      rigs: [
        { id: "A", x: 480, label: "RIG A", basePressure: 0.34, tilt: 0.12 }
      ],
      links: [],
      swellAmplitude: 0.16,
      swellFrequency: 0.75,
      inflowRate: 0.018,
      icebergs: {
        enabled: false,
        maxCount: 0,
        spawnInterval: 99,
        speedMin: 0,
        speedMax: 0
      },
      surges: {
        enabled: false,
        interval: 99,
        telegraph: 3.0,
        strength: 0
      }
    },
    {
      id: 2,
      name: "Twin Fjord",
      subtitle: "Linked tanks share pressure across cross-valves.",
      duration: 45,
      rigs: [
        { id: "A", x: 310, label: "RIG A", basePressure: 0.38, tilt: -0.18 },
        { id: "B", x: 650, label: "RIG B", basePressure: 0.36, tilt: 0.15 }
      ],
      links: [
        { from: 0, to: 1, flowRate: 0.55, open: true }
      ],
      swellAmplitude: 0.22,
      swellFrequency: 0.92,
      inflowRate: 0.025,
      icebergs: {
        enabled: false,
        maxCount: 0,
        spawnInterval: 99,
        speedMin: 0,
        speedMax: 0
      },
      surges: {
        enabled: false,
        interval: 99,
        telegraph: 3.0,
        strength: 0
      }
    },
    {
      id: 3,
      name: "Drift Ice",
      subtitle: "Deflect moving icebergs with your skiff before they strike rigs.",
      duration: 50,
      rigs: [
        { id: "A", x: 310, label: "RIG A", basePressure: 0.40, tilt: 0.14 },
        { id: "B", x: 650, label: "RIG B", basePressure: 0.40, tilt: -0.14 }
      ],
      links: [
        { from: 0, to: 1, flowRate: 0.58, open: true }
      ],
      swellAmplitude: 0.24,
      swellFrequency: 1.0,
      inflowRate: 0.028,
      icebergs: {
        enabled: true,
        maxCount: 4,
        spawnInterval: 4.2,
        speedMin: 46,
        speedMax: 84
      },
      surges: {
        enabled: false,
        interval: 99,
        telegraph: 3.0,
        strength: 0
      }
    },
    {
      id: 4,
      name: "Deep Surge",
      subtitle: "Watch the seabed vents and bleed off pressure surges.",
      duration: 55,
      rigs: [
        { id: "A", x: 300, label: "RIG A", basePressure: 0.42, tilt: -0.16 },
        { id: "B", x: 660, label: "RIG B", basePressure: 0.42, tilt: 0.16 }
      ],
      links: [
        { from: 0, to: 1, flowRate: 0.62, open: true }
      ],
      swellAmplitude: 0.27,
      swellFrequency: 1.12,
      inflowRate: 0.032,
      icebergs: {
        enabled: true,
        maxCount: 5,
        spawnInterval: 3.8,
        speedMin: 56,
        speedMax: 98
      },
      surges: {
        enabled: true,
        interval: 9.5,
        telegraph: 2.6,
        strength: 0.24
      }
    },
    {
      id: 5,
      name: "Maelstrom Gate",
      subtitle: "Three linked rigs, heavy drift ice, and rapid surges.",
      duration: 65,
      rigs: [
        { id: "A", x: 210, label: "RIG A", basePressure: 0.44, tilt: 0.18 },
        { id: "B", x: 480, label: "RIG B", basePressure: 0.46, tilt: -0.12 },
        { id: "C", x: 750, label: "RIG C", basePressure: 0.44, tilt: 0.15 }
      ],
      links: [
        { from: 0, to: 1, flowRate: 0.64, open: true },
        { from: 1, to: 2, flowRate: 0.64, open: true }
      ],
      swellAmplitude: 0.31,
      swellFrequency: 1.25,
      inflowRate: 0.036,
      icebergs: {
        enabled: true,
        maxCount: 6,
        spawnInterval: 3.1,
        speedMin: 68,
        speedMax: 118
      },
      surges: {
        enabled: true,
        interval: 7.4,
        telegraph: 2.2,
        strength: 0.28
      }
    }
  ];

  FP.CONFIG = CONFIG;
  FP.LEVELS = LEVELS;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CONFIG, LEVELS };
  }
})(typeof window !== "undefined" ? window : globalThis);
