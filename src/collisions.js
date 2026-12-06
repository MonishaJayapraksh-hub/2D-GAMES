(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  /**
   * Returns true when two axis-aligned bounding boxes strictly overlap.
   * Each box has { x, y, w, h } with top-left origin.
   */
  function aabbOverlap(a, b) {
    return (
      a.x < b.x + b.w &&
      a.x + a.w > b.x &&
      a.y < b.y + b.h &&
      a.y + a.h > b.y
    );
  }

  /**
   * Computes Minimum Translation Vector (MTV) between two AABBs a and b.
   * Normal (nx, ny) points from b toward a (direction to push a out of b).
   */
  function getAABBIntersection(a, b) {
    if (!aabbOverlap(a, b)) return null;

    const aCenterX = a.x + a.w * 0.5;
    const aCenterY = a.y + a.h * 0.5;
    const bCenterX = b.x + b.w * 0.5;
    const bCenterY = b.y + b.h * 0.5;

    const dx = aCenterX - bCenterX;
    const dy = aCenterY - bCenterY;
    const overlapX = a.w * 0.5 + b.w * 0.5 - Math.abs(dx);
    const overlapY = a.h * 0.5 + b.h * 0.5 - Math.abs(dy);

    if (overlapX <= 0 || overlapY <= 0) return null;

    if (overlapY <= overlapX) {
      const ny = dy < 0 ? -1 : 1;
      return {
        overlapX,
        overlapY,
        nx: 0,
        ny,
        penetration: overlapY
      };
    }

    const nx = dx < 0 ? -1 : 1;
    return {
      overlapX,
      overlapY,
      nx,
      ny: 0,
      penetration: overlapX
    };
  }

  /**
   * Resolves a center-anchored sprite entity against a single solid AABB rect.
   * Returns the collision contact { nx, ny, penetration, rect } or null.
   */
  function resolveSpriteAABB(entity, rect) {
    const box = entity.getAABB
      ? entity.getAABB()
      : {
          x: entity.x - (entity.width || 24) * 0.5,
          y: entity.y - (entity.height || 34) * 0.5,
          w: entity.width || 24,
          h: entity.height || 34
        };
    const hit = getAABBIntersection(box, rect);
    if (!hit) return null;

    entity.x += hit.nx * hit.penetration;
    entity.y += hit.ny * hit.penetration;

    if (hit.nx < 0 && entity.vx > 0) entity.vx = 0;
    else if (hit.nx > 0 && entity.vx < 0) entity.vx = 0;

    if (hit.ny < 0 && entity.vy > 0) entity.vy = 0;
    else if (hit.ny > 0 && entity.vy < 0) entity.vy = 0;

    return {
      collider: rect,
      nx: hit.nx,
      ny: hit.ny,
      penetration: hit.penetration
    };
  }

  /**
   * Builds all solid world AABBs for a frame: boundary walls, bobbing glacier platforms,
   * glacier machinery housings, shore ice spires, and seabed ice formations.
   */
  function buildWorldColliders(config, elapsed, level, environment) {
    const width = config.WIDTH;
    const height = config.HEIGHT;
    const waterlineY = config.WATERLINE_Y;
    const seabedY = config.SEABED_Y;
    const freq = level && level.swellFrequency ? level.swellFrequency : 0.8;
    const amp = level && level.swellAmplitude ? level.swellAmplitude : 0.16;

    const colliders = [
      // Boundary walls
      { id: "wall-left", kind: "wall", x: -40, y: 0, w: 48, h: height },
      { id: "wall-right", kind: "wall", x: width - 8, y: 0, w: 48, h: height },
      { id: "wall-sky", kind: "wall", x: 0, y: -40, w: width, h: 48 },
      { id: "wall-seabed", kind: "wall", x: 0, y: seabedY - 6, w: width, h: 60 },
      // Shore cliff ice formations
      { id: "env-spire-left", kind: "environment", x: 0, y: waterlineY - 52, w: 18, h: 74 },
      { id: "env-spire-right", kind: "environment", x: width - 18, y: waterlineY - 52, w: 18, h: 74 }
    ];

    const platforms =
      environment && environment.glacierPlatforms
        ? environment.glacierPlatforms
        : config.GLACIER_PLATFORMS || [];

    for (let i = 0; i < platforms.length; i++) {
      const g = platforms[i];
      const bob = Math.sin(elapsed * freq * 1.45 + g.phase) * (2.2 + amp * 5);
      const topY = waterlineY - g.deckH + bob;
      const bottomY = waterlineY + 7;

      colliders.push({
        id: g.id || "platform-" + i,
        kind: "platform",
        platformIndex: i,
        stationId: g.stationId || null,
        stationX: g.stationX != null ? g.stationX : g.x + g.w / 2,
        x: g.x,
        y: topY,
        w: g.w,
        h: Math.max(12, bottomY - topY)
      });

      if (g.hasMachinery) {
        const isLeft = g.hasMachinery === "left";
        const baseX = isLeft ? g.x + 24 : g.x + g.w - 118;
        const baseY = topY + 3;

        colliders.push({
          id: (g.id || "station-" + i) + "-tower",
          kind: "machinery",
          platformIndex: i,
          stationId: g.stationId || null,
          x: baseX + 8,
          y: baseY - 46,
          w: 36,
          h: 43
        });

        colliders.push({
          id: (g.id || "station-" + i) + "-drum",
          kind: "machinery",
          platformIndex: i,
          stationId: g.stationId || null,
          x: baseX + 48,
          y: baseY - 28,
          w: 38,
          h: 25
        });
      }
    }

    const seabedAnchors =
      environment && environment.seabedIceClusters
        ? environment.seabedIceClusters.map((c) => c.x)
        : config.SEABED_ICE_ANCHORS || [];

    for (let i = 0; i < seabedAnchors.length; i++) {
      const cx = seabedAnchors[i];
      const maxH = 24 + ((i + 1) % 4) * 6;
      colliders.push({
        id: "env-seabed-ice-" + i,
        kind: "environment",
        x: cx - 12,
        y: seabedY - maxH + 4,
        w: 24,
        h: Math.max(10, maxH - 10)
      });
    }

    return colliders;
  }

  /**
   * Resolves player sprite movement against solid world colliders using
   * axis-separated X-then-Y sweeps plus anti-tunneling platform landing
   * and final depenetration so the player never overlaps or falls through.
   */
  function resolvePlayerWorldCollisions(player, colliders, prevX, prevY, nextX, nextY) {
    const halfW = (player.width || 24) * 0.5;
    const halfH = (player.height || 34) * 0.5;
    const contacts = [];

    let grounded = false;
    let onPlatformIndex = -1;
    let activeStation = null;

    // Pass 1: Horizontal sweep along X at prevY
    // Skip colliders the sprite was already above (e.g., bobbing floor under feet)
    player.x = nextX;
    player.y = prevY;
    const prevFeetForX = prevY + halfH;
    const skin = 2;

    for (let i = 0; i < colliders.length; i++) {
      const rect = colliders[i];
      if (prevFeetForX <= rect.y + 6) continue;
      // If the sprite was already wholly inside rect's horizontal span, resolve vertically in Pass 2
      if (prevX - halfW >= rect.x + 1 && prevX + halfW <= rect.x + rect.w - 1) continue;

      const box = {
        x: player.x - halfW,
        y: player.y - halfH + skin,
        w: halfW * 2,
        h: Math.max(2, halfH * 2 - skin * 2)
      };
      if (!aabbOverlap(box, rect)) continue;

      const prevCenterX = prevX;
      const rectCenterX = rect.x + rect.w * 0.5;
      if (prevCenterX <= rectCenterX) {
        player.x = rect.x - halfW;
        if (player.vx > 0) player.vx = 0;
        contacts.push({ collider: rect, nx: -1, ny: 0 });
      } else {
        player.x = rect.x + rect.w + halfW;
        if (player.vx < 0) player.vx = 0;
        contacts.push({ collider: rect, nx: 1, ny: 0 });
      }
    }

    // Pass 2: Vertical sweep along Y (includes swept downward check to prevent tunneling)
    player.y = nextY;
    const prevFeet = prevY + halfH;
    const nextFeet = nextY + halfH;
    const prevTop = prevY - halfH;
    const nextTop = nextY - halfH;

    for (let i = 0; i < colliders.length; i++) {
      const rect = colliders[i];
      const horizOverlap =
        player.x + halfW > rect.x + 0.5 && player.x - halfW < rect.x + rect.w - 0.5;
      if (!horizOverlap) continue;

      const sweptTopCross =
        player.vy >= 0 && prevFeet <= rect.y + 6 && nextFeet >= rect.y;
      const sweptBottomCross =
        player.vy < 0 && prevTop >= rect.y + rect.h - 6 && nextTop <= rect.y + rect.h;

      const box = {
        x: player.x - halfW,
        y: player.y - halfH,
        w: halfW * 2,
        h: halfH * 2
      };
      const overlaps = aabbOverlap(box, rect);

      if (sweptTopCross || (overlaps && player.vy >= 0 && prevFeet <= rect.y + rect.h * 0.55)) {
        player.y = rect.y - halfH;
        player.vy = 0;
        if (rect.kind === "platform" || rect.kind === "machinery") {
          grounded = true;
          if (rect.platformIndex != null) onPlatformIndex = rect.platformIndex;
          if (rect.stationId) activeStation = rect.stationId;
        }
        contacts.push({ collider: rect, nx: 0, ny: -1 });
      } else if (sweptBottomCross || (overlaps && player.vy < 0)) {
        player.y = rect.y + rect.h + halfH;
        player.vy = 0;
        contacts.push({ collider: rect, nx: 0, ny: 1 });
      } else if (overlaps) {
        const hit = resolveSpriteAABB(player, rect);
        if (hit) {
          if (hit.ny < 0 && (rect.kind === "platform" || rect.kind === "machinery")) {
            grounded = true;
            if (rect.platformIndex != null) onPlatformIndex = rect.platformIndex;
            if (rect.stationId) activeStation = rect.stationId;
          }
          contacts.push(hit);
        }
      }
    }

    // Pass 3: Final strict depenetration pass so moving/bobbing platforms never overlap sprite
    for (let i = 0; i < colliders.length; i++) {
      const rect = colliders[i];
      const box = {
        x: player.x - halfW,
        y: player.y - halfH,
        w: halfW * 2,
        h: halfH * 2
      };
      if (aabbOverlap(box, rect)) {
        const hit = resolveSpriteAABB(player, rect);
        if (hit) {
          if (hit.ny < 0 && (rect.kind === "platform" || rect.kind === "machinery")) {
            grounded = true;
            if (rect.platformIndex != null) onPlatformIndex = rect.platformIndex;
            if (rect.stationId) activeStation = rect.stationId;
          }
          contacts.push(hit);
        }
      }
    }

    return {
      grounded,
      onPlatformIndex,
      activeStation,
      contacts
    };
  }

  function circleRectHit(cx, cy, r, rect) {
    const closestX = clamp(cx, rect.x, rect.x + rect.w);
    const closestY = clamp(cy, rect.y, rect.y + rect.h);
    const dx = cx - closestX;
    const dy = cy - closestY;
    const distSq = dx * dx + dy * dy;
    if (distSq > r * r) return null;

    const dist = Math.sqrt(distSq) || 0.001;
    return {
      nx: dx / dist,
      ny: dy / dist,
      penetration: r - dist,
      contactX: closestX,
      contactY: closestY
    };
  }

  function resolveCollisions(player, icebergManager, rigManager, callbacks) {
    if (!icebergManager || !icebergManager.items) return;
    const items = icebergManager.items;

    // 1. Player sprite <-> Iceberg AABB collisions (deflect icebergs away from rigs)
    if (player) {
      const pBox = player.getAABB
        ? player.getAABB()
        : {
            x: player.x - (player.width || 24) * 0.5,
            y: player.y - (player.height || 34) * 0.5,
            w: player.width || 24,
            h: player.height || 34
          };

      for (let i = 0; i < items.length; i++) {
        const ice = items[i];
        const iceBox = ice.getAABB
          ? ice.getAABB()
          : {
              x: ice.x - ice.radius * 0.85,
              y: ice.y - ice.radius * 0.85,
              w: ice.radius * 1.7,
              h: ice.radius * 1.7
            };

        const hit = getAABBIntersection(iceBox, pBox);
        if (hit) {
          const dx = ice.x - player.x;
          const dy = ice.y - player.y;
          const dist = Math.hypot(dx, dy) || 1;
          const pushX = hit.nx !== 0 ? hit.nx : dx / dist;
          const pushY = hit.ny !== 0 ? hit.ny : dy / dist;

          ice.x += hit.nx * hit.penetration * 0.75;
          ice.y += hit.ny * hit.penetration * 0.75;
          player.x -= hit.nx * hit.penetration * 0.25;
          player.y -= hit.ny * hit.penetration * 0.25;

          const pushSpeed = 165 + Math.hypot(player.vx, player.vy) * 0.65;
          ice.vx = pushX * pushSpeed;
          ice.vy = pushY * pushSpeed;
          ice.rotSpeed += (pushX - pushY) * 0.9;

          player.vx *= 0.45;
          player.vy *= 0.45;

          // Keep pBox synced in case of simultaneous iceberg contacts
          pBox.x = player.x - pBox.w * 0.5;
          pBox.y = player.y - pBox.h * 0.5;

          if (ice.hitCooldown <= 0) {
            ice.hitCooldown = 0.25;
            if (callbacks && typeof callbacks.onSkiffDeflect === "function") {
              callbacks.onSkiffDeflect(ice, player);
            }
          }
        }
      }
    }

    // 2. Iceberg <-> Iceberg elastic separation
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minDist = a.radius + b.radius;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minDist - dist) * 0.5;

          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const vn = rvx * nx + rvy * ny;
          if (vn < 0) {
            const jImpulse = -0.9 * vn;
            a.vx -= nx * jImpulse;
            a.vy -= ny * jImpulse;
            b.vx += nx * jImpulse;
            b.vy += ny * jImpulse;
          }
        }
      }
    }

    // 3. Iceberg <-> U-Tube rig columns
    if (rigManager && rigManager.rigs) {
      for (let i = 0; i < items.length; i++) {
        const ice = items[i];
        for (let r = 0; r < rigManager.rigs.length; r++) {
          const rig = rigManager.rigs[r];
          const sides = [-1, 1];
          for (let s = 0; s < sides.length; s++) {
            const side = sides[s];
            const colRect = rig.getColumnBounds(side);
            const hit = circleRectHit(ice.x, ice.y, ice.radius, colRect);
            if (hit) {
              ice.x += hit.nx * (hit.penetration + 2);
              ice.y += hit.ny * (hit.penetration + 2);

              const vn = ice.vx * hit.nx + ice.vy * hit.ny;
              if (vn < 0) {
                ice.vx -= 1.8 * vn * hit.nx;
                ice.vy -= 1.8 * vn * hit.ny;
              } else {
                ice.vx = hit.nx * 70;
                ice.vy = hit.ny * 70;
              }

              if (ice.rigHitCooldown <= 0) {
                ice.rigHitCooldown = 0.85;
                rig.applyImpact(side, 0.12, 0.95);
                if (callbacks && typeof callbacks.onRigImpact === "function") {
                  callbacks.onRigImpact(ice, rig, side, hit.contactX, hit.contactY);
                }
              }
            }
          }
        }
      }
    }
  }

  FP.aabbOverlap = aabbOverlap;
  FP.getAABBIntersection = getAABBIntersection;
  FP.resolveSpriteAABB = resolveSpriteAABB;
  FP.buildWorldColliders = buildWorldColliders;
  FP.resolvePlayerWorldCollisions = resolvePlayerWorldCollisions;
  FP.resolveCollisions = resolveCollisions;
  FP.circleRectHit = circleRectHit;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      aabbOverlap,
      getAABBIntersection,
      resolveSpriteAABB,
      buildWorldColliders,
      resolvePlayerWorldCollisions,
      resolveCollisions,
      circleRectHit
    };
  }
})(typeof window !== "undefined" ? window : globalThis);
