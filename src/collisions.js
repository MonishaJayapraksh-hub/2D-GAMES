(function (global) {
  "use strict";

  const FP = (global.FP = global.FP || {});

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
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

    // 1. Skiff <-> Iceberg collisions (deflect icebergs away from rigs)
    if (player) {
      for (let i = 0; i < items.length; i++) {
        const ice = items[i];
        const dx = ice.x - player.x;
        const dy = ice.y - player.y;
        const minDist = player.radius + ice.radius;
        const distSq = dx * dx + dy * dy;
        if (distSq < minDist * minDist) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;

          ice.x += nx * overlap * 0.75;
          ice.y += ny * overlap * 0.75;
          player.x -= nx * overlap * 0.25;
          player.y -= ny * overlap * 0.25;

          const pushSpeed = 165 + Math.hypot(player.vx, player.vy) * 0.65;
          ice.vx = nx * pushSpeed;
          ice.vy = ny * pushSpeed;
          ice.rotSpeed += (nx - ny) * 0.9;

          player.vx *= 0.45;
          player.vy *= 0.45;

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

  FP.resolveCollisions = resolveCollisions;
  FP.circleRectHit = circleRectHit;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { resolveCollisions, circleRectHit };
  }
})(typeof window !== "undefined" ? window : globalThis);
