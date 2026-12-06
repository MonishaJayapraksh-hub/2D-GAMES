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
    aabbOverlap,
    getAABBIntersection,
    buildWorldColliders,
    resolvePlayerWorldCollisions,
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

  runTest("Reusable AABB collision detection resolves all 4 directions and world colliders", () => {
    // 1. Core AABB overlap and directional MTV normals
    const target = { x: 100, y: 100, w: 40, h: 40 };
    assert.strictEqual(aabbOverlap({ x: 0, y: 0, w: 20, h: 20 }, target), false);

    // Top hit (ny = -1)
    const topHit = getAABBIntersection({ x: 108, y: 78, w: 24, h: 26 }, target);
    assert.ok(topHit && topHit.ny === -1 && topHit.nx === 0, "detects top AABB collision");

    // Bottom hit (ny = +1)
    const botHit = getAABBIntersection({ x: 108, y: 136, w: 24, h: 26 }, target);
    assert.ok(botHit && botHit.ny === 1 && botHit.nx === 0, "detects bottom AABB collision");

    // Left hit (nx = -1)
    const leftHit = getAABBIntersection({ x: 80, y: 108, w: 26, h: 24 }, target);
    assert.ok(leftHit && leftHit.nx === -1 && leftHit.ny === 0, "detects left AABB collision");

    // Right hit (nx = +1)
    const rightHit = getAABBIntersection({ x: 134, y: 108, w: 26, h: 24 }, target);
    assert.ok(rightHit && rightHit.nx === 1 && rightHit.ny === 0, "detects right AABB collision");

    // 2. Build world colliders (walls, platforms, machinery, environment)
    const colliders = buildWorldColliders(CONFIG, 0, LEVELS[1], null);
    const hasKind = (k) => colliders.some((c) => c.kind === k);
    assert.ok(hasKind("wall") && hasKind("platform") && hasKind("machinery") && hasKind("environment"));

    const input = new InputManager(null);
    const rm = new RigManager(LEVELS[1]);
    const player = new PlayerSkiff(CONFIG);
    const centerPlat = colliders.find((c) => c.id === "center-floe");
    const westPlat = colliders.find((c) => c.id === "west-station");
    const eastPlat = colliders.find((c) => c.id === "east-station");
    const westDrum = colliders.find((c) => c.id === "west-station-drum");
    const eastTower = colliders.find((c) => c.id === "east-station-tower");
    const leftWall = colliders.find((c) => c.id === "wall-left");
    const rightWall = colliders.find((c) => c.id === "wall-right");
    const skyWall = colliders.find((c) => c.id === "wall-sky");
    const seabedWall = colliders.find((c) => c.id === "wall-seabed");
    const seabedIce = colliders.find((c) => c.id === "env-seabed-ice-4");

    // 3. Top landing & anti-tunneling: fast fall across thin glacier platform never falls through
    player.x = centerPlat.x + centerPlat.w * 0.5;
    player.y = centerPlat.y - player.height * 0.5 - 12;
    player.vx = 0;
    player.vy = 540;
    player.grounded = false;
    const fastRes = resolvePlayerWorldCollisions(
      player,
      colliders,
      player.x,
      player.y,
      player.x,
      player.y + 42
    );
    assert.strictEqual(fastRes.grounded, true, "fast fall lands cleanly on glacier platform");
    assert.strictEqual(player.vy, 0);
    assert.strictEqual(player.y, centerPlat.y - player.height * 0.5);
    assert.strictEqual(aabbOverlap(player.getAABB(), centerPlat), false);

    // 4. Bottom collision against glacier platform underside (ny = +1)
    player.x = centerPlat.x + centerPlat.w * 0.5;
    player.y = centerPlat.y + centerPlat.h + player.height * 0.5 + 4;
    player.vy = -220;
    const underRes = resolvePlayerWorldCollisions(
      player,
      colliders,
      player.x,
      player.y,
      player.x,
      player.y - 16
    );
    assert.ok(underRes.contacts.some((c) => c.collider.id === "center-floe" && c.ny === 1), "blocks upward overlap into platform underside");
    assert.strictEqual(aabbOverlap(player.getAABB(), centerPlat), false);

    // 4b. Side collisions against glacier platform walls (nx = -1 and nx = +1)
    player.y = centerPlat.y + centerPlat.h * 0.5 + 8;
    player.x = centerPlat.x - player.width * 0.5 - 4;
    player.vx = 180;
    const platLeftRes = resolvePlayerWorldCollisions(player, colliders, player.x, player.y, player.x + 16, player.y);
    assert.ok(platLeftRes.contacts.some((c) => c.collider.id === "center-floe" && c.nx === -1), "blocks rightward overlap into glacier side");
    assert.strictEqual(aabbOverlap(player.getAABB(), centerPlat), false);

    player.x = centerPlat.x + centerPlat.w + player.width * 0.5 + 4;
    player.vx = -180;
    const platRightRes = resolvePlayerWorldCollisions(player, colliders, player.x, player.y, player.x - 16, player.y);
    assert.ok(platRightRes.contacts.some((c) => c.collider.id === "center-floe" && c.nx === 1), "blocks leftward overlap into glacier side");
    assert.strictEqual(aabbOverlap(player.getAABB(), centerPlat), false);

    // 4c. Landing on top of machinery unit (ny = -1) sets grounded and activeStation
    player.x = westDrum.x + westDrum.w * 0.5;
    player.y = westDrum.y - player.height * 0.5 - 8;
    player.vy = 220;
    const machTopRes = resolvePlayerWorldCollisions(player, colliders, player.x, player.y, player.x, player.y + 18);
    assert.strictEqual(machTopRes.grounded, true, "landing on machinery sets grounded");
    assert.strictEqual(machTopRes.activeStation, "west", "landing on west machinery sets west station");
    assert.ok(machTopRes.contacts.some((c) => c.collider.id === "west-station-drum" && c.ny === -1), "machinery top contact ny=-1");
    assert.strictEqual(aabbOverlap(player.getAABB(), westDrum), false);

    // 5. Horizontal collision against machinery from right (nx = +1) and left (nx = -1)
    player.y = westPlat.y - player.height * 0.5;
    player.x = westDrum.x + westDrum.w + player.width * 0.5 + 4;
    player.vx = -200;
    const machRightRes = resolvePlayerWorldCollisions(
      player,
      colliders,
      player.x,
      player.y,
      player.x - 16,
      player.y
    );
    assert.ok(machRightRes.contacts.some((c) => c.collider.id === "west-station-drum" && c.nx === 1), "machinery blocks leftward movement");
    assert.strictEqual(aabbOverlap(player.getAABB(), westDrum), false);

    player.y = eastPlat.y - player.height * 0.5;
    player.x = eastTower.x - player.width * 0.5 - 4;
    player.vx = 200;
    const machLeftRes = resolvePlayerWorldCollisions(
      player,
      colliders,
      player.x,
      player.y,
      player.x + 16,
      player.y
    );
    assert.ok(machLeftRes.contacts.some((c) => c.collider.id === "east-station-tower" && c.nx === -1), "machinery blocks rightward movement");
    assert.strictEqual(aabbOverlap(player.getAABB(), eastTower), false);

    // 6. Boundary walls (left, right, sky, seabed) and environmental seabed ice
    player.x = leftWall.x + leftWall.w + player.width * 0.5 + 2;
    player.y = 260;
    player.vx = -200;
    const lwRes = resolvePlayerWorldCollisions(player, colliders, player.x, player.y, player.x - 20, player.y);
    assert.ok(lwRes.contacts.some((c) => c.collider.id === "wall-left" && c.nx === 1), "left boundary wall nx=1");
    assert.strictEqual(aabbOverlap(player.getAABB(), leftWall), false);

    player.x = rightWall.x - player.width * 0.5 - 2;
    player.vx = 200;
    const rwRes = resolvePlayerWorldCollisions(player, colliders, player.x, player.y, player.x + 20, player.y);
    assert.ok(rwRes.contacts.some((c) => c.collider.id === "wall-right" && c.nx === -1), "right boundary wall nx=-1");
    assert.strictEqual(aabbOverlap(player.getAABB(), rightWall), false);

    player.x = 380;
    player.y = skyWall.y + skyWall.h + player.height * 0.5 + 2;
    player.vy = -200;
    const skyRes = resolvePlayerWorldCollisions(player, colliders, player.x, player.y, player.x, player.y - 20);
    assert.ok(skyRes.contacts.some((c) => c.collider.id === "wall-sky" && c.ny === 1), "sky ceiling wall ny=1");
    assert.strictEqual(aabbOverlap(player.getAABB(), skyWall), false);

    player.x = 270;
    player.y = seabedWall.y - player.height * 0.5 - 2;
    player.vy = 200;
    const sbRes = resolvePlayerWorldCollisions(player, colliders, player.x, player.y, player.x, player.y + 20);
    assert.ok(sbRes.contacts.some((c) => c.collider.id === "wall-seabed" && c.ny === -1), "seabed floor wall ny=-1");
    assert.strictEqual(aabbOverlap(player.getAABB(), seabedWall), false);

    player.x = seabedIce.x - player.width * 0.5 - 2;
    player.y = seabedWall.y - player.height * 0.5;
    player.vx = 180;
    const envRes = resolvePlayerWorldCollisions(player, colliders, player.x, player.y, player.x + 14, player.y);
    assert.ok(envRes.contacts.some((c) => c.collider.id === seabedIce.id && c.nx === -1), "seabed ice formation nx=-1");
    assert.strictEqual(aabbOverlap(player.getAABB(), seabedIce), false);

    // 7. End-to-end PlayerSkiff.update keeps player free of any collider overlap
    player.reset();
    input.down.add("KeyD");
    for (let i = 0; i < 15; i++) {
      player.update(0.03, input, rm, { elapsed: i * 0.03, level: LEVELS[1] });
      for (const c of buildWorldColliders(CONFIG, i * 0.03, LEVELS[1], null)) {
        assert.strictEqual(aabbOverlap(player.getAABB(), c), false, "no overlap with " + c.id);
      }
    }
    input.down.delete("KeyD");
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
