(function (global) {
  "use strict";

  const isNode = typeof module !== "undefined" && module.exports && typeof require === "function";
  const assert = isNode
    ? require("assert")
    : {
        strictEqual(a, b, msg) {
          if (a !== b) throw new Error(msg || `Expected ${a} === ${b}`);
        },
        ok(cond, msg) {
          if (!cond) throw new Error(msg || "Assertion failed");
        }
      };

  const deps = isNode
    ? {
        ...require("../src/config.js"),
        ...require("../src/input.js"),
        ...require("../src/rigs.js"),
        ...require("../src/player.js"),
        ...require("../src/icebergs.js"),
        ...require("../src/collisions.js"),
        ...require("../src/surges.js"),
        ...require("../src/game.js")
      }
    : global.FP;

  const {
    CONFIG,
    LEVELS,
    InputManager,
    UTubeRig,
    RigManager,
    PlayerSkiff,
    Iceberg,
    IcebergManager,
    resolveCollisions,
    SurgeManager,
    GameEngine
  } = deps;

  const results = [];

  function runTest(name, fn) {
    try {
      fn();
      results.push({ name, pass: true });
      console.log("PASS:", name);
    } catch (err) {
      results.push({ name, pass: false, error: err.message });
      console.error("FAIL:", name, err);
      if (isNode) throw err;
    }
  }

  runTest("5 progressive levels add linked tanks, icebergs, and surges", () => {
    assert.strictEqual(LEVELS.length, 5);
    assert.strictEqual(LEVELS[0].links.length, 0);
    assert.strictEqual(LEVELS[0].icebergs.enabled, false);
    assert.strictEqual(LEVELS[0].surges.enabled, false);

    assert.strictEqual(LEVELS[1].links.length, 1);
    assert.strictEqual(LEVELS[1].icebergs.enabled, false);

    assert.strictEqual(LEVELS[2].icebergs.enabled, true);
    assert.strictEqual(LEVELS[2].surges.enabled, false);

    assert.strictEqual(LEVELS[3].icebergs.enabled, true);
    assert.strictEqual(LEVELS[3].surges.enabled, true);

    assert.strictEqual(LEVELS[4].rigs.length, 3);
    assert.strictEqual(LEVELS[4].links.length, 2);
  });

  runTest("UTubeRig pumping and venting affect tilt and basePressure", () => {
    const rig = new UTubeRig({ id: "A", x: 480, basePressure: 0.6, tilt: 0 }, 0);
    rig.applyPump(1, 0.8, 0.25);
    assert.ok(rig.tilt > 0, "pumping right increases positive tilt");

    const beforeVent = rig.basePressure;
    rig.applyVent(CONFIG.VENT_RELIEF);
    assert.ok(rig.basePressure < beforeVent, "venting lowers basePressure");
  });

  runTest("Linked tanks equalize pressure when open and stop when shut", () => {
    const level2 = LEVELS[1];
    const rm = new RigManager(level2);
    rm.rigs[0].basePressure = 0.72;
    rm.rigs[1].basePressure = 0.32;
    rm.update(0.5, 1.0, level2);
    assert.ok(rm.rigs[0].basePressure < 0.72, "high-pressure rig drains into linked neighbor");
    assert.ok(rm.rigs[1].basePressure > 0.32, "low-pressure rig receives pressure");

    rm.toggleLinks();
    assert.strictEqual(rm.links[0].open, false);
    const p0 = rm.rigs[0].basePressure;
    const p1 = rm.rigs[1].basePressure;
    rm.rigs[0].inflowScale = 0;
    rm.rigs[1].inflowScale = 0;
    rm.update(0.5, 2.0, level2);
    assert.strictEqual(rm.rigs[0].basePressure, p0);
    assert.strictEqual(rm.rigs[1].basePressure, p1);
  });

  runTest("Collisions deflect icebergs with skiff and spike rig on column hit", () => {
    const rm = new RigManager(LEVELS[2]);
    const player = new PlayerSkiff(CONFIG);
    const im = new IcebergManager(CONFIG, LEVELS[2]);

    const ice = new Iceberg({ x: player.x + 12, y: player.y, vx: -50, vy: 0, radius: 22 });
    im.items.push(ice);

    let deflected = false;
    resolveCollisions(player, im, rm, {
      onSkiffDeflect: () => {
        deflected = true;
      }
    });
    assert.ok(deflected, "skiff deflects colliding iceberg");
    assert.ok(ice.vx > 0, "iceberg velocity reverses away from skiff");

    const rig = rm.rigs[0];
    const beforeP = rig.basePressure;
    const colIce = new Iceberg({ x: rig.leftX, y: rig.topY + 80, vx: 40, vy: 0, radius: 22 });
    im.items = [colIce];

    let rigHit = false;
    resolveCollisions(null, im, rm, {
      onRigImpact: () => {
        rigHit = true;
      }
    });
    assert.ok(rigHit, "iceberg hitting U-tube column fires impact");
    assert.ok(rig.basePressure > beforeP, "column impact spikes rig pressure");
  });

  runTest("SurgeManager telegraphs then triggers pressure spike", () => {
    const level4 = LEVELS[3];
    const rm = new RigManager(level4);
    const sm = new SurgeManager(level4);
    const initialMax = rm.getMaxPressure();

    let warned = false;
    let triggered = false;
    const cbs = {
      onSurgeWarning: () => {
        warned = true;
      },
      onSurgeTrigger: () => {
        triggered = true;
      }
    };

    for (let i = 0; i < 90; i++) {
      sm.update(0.1, rm, cbs);
    }
    assert.ok(warned, "surge enters warning state");
    assert.ok(triggered, "surge triggers after telegraph");
    assert.ok(rm.getMaxPressure() > initialMax, "surge increases rig pressure");
  });

  runTest("GameEngine handles timer win, redline lose, and restart", () => {
    const input = new InputManager(null);
    const engine = new GameEngine({
      config: CONFIG,
      levels: LEVELS,
      input
    });

    assert.strictEqual(engine.screen, "start");
    engine.startGame();
    assert.strictEqual(engine.screen, "playing");

    engine.timeRemaining = 0.08;
    engine.rigManager.rigs[0].basePressure = 0.35;
    engine.rigManager.rigs[0].tilt = 0;
    engine.step(0.1);
    assert.strictEqual(engine.screen, "level_clear");

    engine.loadLevel(4, "playing");
    engine.timeRemaining = 0.08;
    for (const r of engine.rigManager.rigs) {
      r.basePressure = 0.35;
      r.tilt = 0;
    }
    engine.step(0.1);
    assert.strictEqual(engine.screen, "won");

    engine.loadLevel(0, "playing");
    engine.rigManager.rigs[0].basePressure = 0.92;
    for (let i = 0; i < 40 && engine.screen === "playing"; i++) {
      engine.step(0.1);
    }
    assert.strictEqual(engine.screen, "lost");
    engine.restartLevel();
    assert.strictEqual(engine.screen, "playing");
    assert.strictEqual(engine.integrityPct, 100);
  });

  runTest("Player character handles gravity, jumping, platform landing, and stations", () => {
    const input = new InputManager(null);
    const rm = new RigManager(LEVELS[1]);
    const player = new PlayerSkiff(CONFIG);

    // Starts grounded on central glacier pontoon
    assert.strictEqual(player.grounded, true);
    assert.strictEqual(player.animState, "idle");
    assert.strictEqual(player.onPlatformIndex, 2);
    assert.strictEqual(player.activeStation, null);

    // Left/right running updates velocity, facing, and animState
    input.down.add("KeyD");
    player.update(0.1, input, rm, { elapsed: 0.1, level: LEVELS[1] });
    assert.ok(player.vx > 0, "pressing D accelerates player right");
    assert.strictEqual(player.facing, 1);
    assert.strictEqual(player.animState, "run");
    input.down.delete("KeyD");

    // Jumping applies upward velocity and transitions to jump, then gravity pulls down to platform landing
    input.pressed.add("KeyW");
    player.update(0.016, input, rm, { elapsed: 0.12, level: LEVELS[1] });
    assert.strictEqual(player.grounded, false);
    assert.ok(player.vy < 0, "jumping imparts negative upward vy");
    assert.strictEqual(player.animState, "jump");
    input.endFrame();

    const vyAtJump = player.vy;
    player.update(0.2, input, rm, { elapsed: 0.32, level: LEVELS[1] });
    assert.ok(player.vy > vyAtJump, "gravity accelerates player downward");

    // Simulate falling back onto the platform
    for (let i = 0; i < 40 && !player.grounded; i++) {
      player.update(0.03, input, rm, { elapsed: 0.35 + i * 0.03, level: LEVELS[1] });
    }
    assert.strictEqual(player.grounded, true, "player lands back on glacier platform");

    // Moving between West and East glacier machinery stations
    const surfaces = player.getPlatformSurfaces(0, LEVELS[1]);
    const west = surfaces[0];
    const east = surfaces[4];

    player.x = west.stationX;
    player.y = west.topY - player.height / 2;
    player.vy = 0;
    player.grounded = true;
    player.update(0.02, input, rm, { elapsed: 0, level: LEVELS[1] });
    assert.strictEqual(player.activeStation, "west");
    assert.strictEqual(player.visitedStations.west, true);
    assert.strictEqual(rm.activeIndex, 0);

    player.x = east.stationX;
    player.y = east.topY - player.height / 2;
    player.vy = 0;
    player.grounded = true;
    player.update(0.02, input, rm, { elapsed: 0, level: LEVELS[1] });
    assert.strictEqual(player.activeStation, "east");
    assert.strictEqual(player.visitedStations.east, true);
    assert.strictEqual(rm.activeIndex, rm.rigs.length - 1);
  });

  if (!isNode && typeof document !== "undefined") {
    const out = document.getElementById("testResults");
    if (out) {
      const passed = results.filter((r) => r.pass).length;
      out.textContent = `${passed}/${results.length} tests passed\n` +
        results.map((r) => `${r.pass ? "PASS" : "FAIL"}: ${r.name}${r.error ? " -> " + r.error : ""}`).join("\n");
      out.dataset.status = passed === results.length ? "pass" : "fail";
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
