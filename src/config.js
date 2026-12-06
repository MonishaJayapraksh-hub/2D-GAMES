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

    VENT_COOLDOWN: 3.4,
    VENT_RELIEF: 0.26,
    PUMP_POWER: 0.68,
    SKIFF_PUMP_POWER: 0.46,

    SKIFF: {
      RADIUS: 18,
      ACCEL: 820,
      MAX_SPEED: 290,
      DRAG: 4.5,
      WATER_MIN_Y: 128,
      WATER_MAX_Y: 482
    },

    PLAYER: {
      WIDTH: 24,
      HEIGHT: 34,
      RADIUS: 18,
      GRAVITY: 980,
      MAX_FALL_SPEED: 540,
      JUMP_SPEED: 390,
      BREACH_SPEED: 340,
      RUN_ACCEL: 1600,
      AIR_ACCEL: 980,
      MAX_RUN_SPEED: 255,
      GROUND_FRICTION: 11.5,
      AIR_DRAG: 1.6,
      SWIM_ACCEL: 920,
      WATER_MAX_SPEED: 265,
      WATER_DRAG: 4.6,
      WATER_GRAVITY: 110,
      COYOTE_TIME: 0.12,
      JUMP_BUFFER: 0.12,
      MIN_Y: 28,
      MAX_Y: 482
    },

    GLACIER_PLATFORMS: [
      {
        id: "west-station",
        x: 24,
        w: 158,
        deckH: 14,
        keelH: 36,
        phase: 0.2,
        hasMachinery: "left",
        stationId: "west",
        stationLabel: "WEST STATION",
        stationX: 156,
        icicles: [22, 48, 86, 124, 142]
      },
      {
        id: "west-floe",
        x: 232,
        w: 96,
        deckH: 10,
        keelH: 24,
        phase: 1.9,
        hasMachinery: null,
        stationId: null,
        icicles: [16, 44, 72]
      },
      {
        id: "center-floe",
        x: 416,
        w: 128,
        deckH: 11,
        keelH: 22,
        phase: 2.7,
        hasMachinery: null,
        stationId: null,
        icicles: [20, 56, 94, 112]
      },
      {
        id: "east-floe",
        x: 632,
        w: 96,
        deckH: 10,
        keelH: 25,
        phase: 3.6,
        hasMachinery: null,
        stationId: null,
        icicles: [18, 48, 76]
      },
      {
        id: "east-station",
        x: 782,
        w: 154,
        deckH: 14,
        keelH: 38,
        phase: 4.5,
        hasMachinery: "right",
        stationId: "east",
        stationLabel: "EAST STATION",
        stationX: 804,
        icicles: [18, 52, 92, 118, 138]
      }
    ],

    SEABED_ICE_ANCHORS: [42, 118, 194, 372, 438, 536, 612, 742, 845, 915]
  };

  const LEVELS = [
    {
      id: 1,
      name: "Calm Inlet",
      subtitle: "Balance the U-tube rig before the timer expires.",
      duration: 30,
      rigs: [
        { id: "A", x: 480, label: "RIG A", basePressure: 0.34, tilt: 0.14, inflowScale: 1.0 }
      ],
      links: [],
      swellAmplitude: 0.16,
      swellFrequency: 0.78,
      inflowRate: 0.017,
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
      duration: 38,
      rigs: [
        { id: "A", x: 310, label: "RIG A", basePressure: 0.40, tilt: -0.20, inflowScale: 1.35 },
        { id: "B", x: 650, label: "RIG B", basePressure: 0.34, tilt: 0.16, inflowScale: 0.75 }
      ],
      links: [
        { from: 0, to: 1, flowRate: 0.60, open: true }
      ],
      swellAmplitude: 0.21,
      swellFrequency: 0.92,
      inflowRate: 0.022,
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
      duration: 45,
      rigs: [
        { id: "A", x: 310, label: "RIG A", basePressure: 0.40, tilt: 0.16, inflowScale: 1.15 },
        { id: "B", x: 650, label: "RIG B", basePressure: 0.38, tilt: -0.15, inflowScale: 0.9 }
      ],
      links: [
        { from: 0, to: 1, flowRate: 0.62, open: true }
      ],
      swellAmplitude: 0.23,
      swellFrequency: 1.0,
      inflowRate: 0.024,
      icebergs: {
        enabled: true,
        maxCount: 4,
        spawnInterval: 4.0,
        speedMin: 48,
        speedMax: 82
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
      duration: 50,
      rigs: [
        { id: "A", x: 300, label: "RIG A", basePressure: 0.41, tilt: -0.16, inflowScale: 1.1 },
        { id: "B", x: 660, label: "RIG B", basePressure: 0.41, tilt: 0.16, inflowScale: 1.0 }
      ],
      links: [
        { from: 0, to: 1, flowRate: 0.65, open: true }
      ],
      swellAmplitude: 0.25,
      swellFrequency: 1.1,
      inflowRate: 0.026,
      icebergs: {
        enabled: true,
        maxCount: 5,
        spawnInterval: 3.7,
        speedMin: 56,
        speedMax: 95
      },
      surges: {
        enabled: true,
        interval: 9.0,
        telegraph: 2.5,
        strength: 0.21
      }
    },
    {
      id: 5,
      name: "Maelstrom Gate",
      subtitle: "Three linked rigs, heavy drift ice, and rapid surges.",
      duration: 58,
      rigs: [
        { id: "A", x: 210, label: "RIG A", basePressure: 0.42, tilt: 0.18, inflowScale: 1.2 },
        { id: "B", x: 480, label: "RIG B", basePressure: 0.44, tilt: -0.14, inflowScale: 0.9 },
        { id: "C", x: 750, label: "RIG C", basePressure: 0.42, tilt: 0.15, inflowScale: 1.15 }
      ],
      links: [
        { from: 0, to: 1, flowRate: 0.68, open: true },
        { from: 1, to: 2, flowRate: 0.68, open: true }
      ],
      swellAmplitude: 0.29,
      swellFrequency: 1.22,
      inflowRate: 0.029,
      icebergs: {
        enabled: true,
        maxCount: 6,
        spawnInterval: 3.1,
        speedMin: 65,
        speedMax: 112
      },
      surges: {
        enabled: true,
        interval: 7.2,
        telegraph: 2.2,
        strength: 0.24
      }
    }
  ];

  FP.CONFIG = CONFIG;
  FP.LEVELS = LEVELS;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { CONFIG, LEVELS };
  }
})(typeof window !== "undefined" ? window : globalThis);
