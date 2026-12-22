// A real 2D rigid-body world (matter.js) with toy defaults: gentle gravity,
// rounded blocks, and a fixed step so an old iPad stays near 60fps.
// Games call `step(dt)` from their own frame loop. This file does not start one.
// Nothing in here is a win or a loss. That decision stays with the game, and
// the calm rule is that a toppled block is just a block on its side.

import Matter from 'matter-js';
import { MAX_FRAME_MS } from './motion.js';

const { Engine, Bodies, Composite, Events } = Matter;

/** One physics step, matching the 60fps frame. */
export const STEP_MS = 1000 / 60;

/** Steps per frame at most, so a hitch cannot simulate a whole second. */
export const MAX_STEPS = 3;

function finite(n, fallback) {
  return Number.isFinite(n) ? n : fallback;
}

/**
 * A world `width` by `height` pixels, y pointing down.
 * `gravity` is matter's y component (1 is the library's normal pull).
 */
export function createWorld({
  width = 800,
  height = 600,
  gravity = 0.9,
  floor = true,
} = {}) {
  const engine = Engine.create({ enableSleeping: true });
  engine.gravity.x = 0;
  engine.gravity.y = finite(gravity, 0.9);
  engine.gravity.scale = 0.001;
  const { world } = engine;
  const walls = [];

  function add(body) {
    Composite.add(world, body);
    return body;
  }

  if (floor) {
    walls.push(add(Bodies.rectangle(width / 2, height + 30, Math.max(width, 10) + 200, 60, {
      isStatic: true,
      friction: 0.85,
      label: 'floor',
    })));
  }

  let acc = 0;

  return {
    engine,
    world,
    width,
    height,
    /** A wooden ball. `r` is the radius in pixels. */
    addBall(x, y, r, opts = {}) {
      return add(Bodies.circle(finite(x, 0), finite(y, 0), Math.max(1, finite(r, 12)), {
        restitution: 0.32,
        friction: 0.18,
        frictionAir: 0.012,
        density: 0.002,
        ...opts,
      }));
    },
    /** A rounded block, the kind a child would stack. */
    addBlock(x, y, w, h, opts = {}) {
      const width = Math.max(4, finite(w, 40));
      const height = Math.max(4, finite(h, 24));
      return add(Bodies.rectangle(finite(x, 0), finite(y, 0), width, height, {
        restitution: 0.12,
        friction: 0.7,
        chamfer: { radius: Math.min(10, width, height) * 0.18 },
        ...opts,
      }));
    },
    /** A fixed wall or shelf. */
    addWall(x, y, w, h) {
      const body = add(Bodies.rectangle(finite(x, 0), finite(y, 0), Math.max(4, finite(w, 20)), Math.max(4, finite(h, 20)), {
        isStatic: true,
        friction: 0.8,
        label: 'wall',
      }));
      walls.push(body);
      return body;
    },
    remove(body) {
      if (body) Composite.remove(world, body);
    },
    /**
     * Advance by `ms` of real time, in fixed 60fps steps.
     * Returns how many steps ran. Extra time from a long pause is dropped.
     */
    step(ms) {
      const frame = Math.min(MAX_FRAME_MS, Math.max(0, finite(ms, 0)));
      acc += frame;
      let steps = 0;
      while (acc >= STEP_MS && steps < MAX_STEPS) {
        Engine.update(engine, STEP_MS);
        acc -= STEP_MS;
        steps += 1;
      }
      if (steps === MAX_STEPS) acc = 0;
      return steps;
    },
    /** `{ x, y, angle }` for drawing. */
    place(body) {
      return {
        x: body?.position?.x ?? 0,
        y: body?.position?.y ?? 0,
        angle: body?.angle ?? 0,
      };
    },
    /** `fn(pair)` when two bodies start touching. Returns an unsubscribe. */
    onContact(fn) {
      if (typeof fn !== 'function') return () => {};
      const handler = (event) => {
        for (const pair of event.pairs) {
          try {
            fn(pair);
          } catch {
            // A game's reaction must not stop the world.
          }
        }
      };
      Events.on(engine, 'collisionStart', handler);
      return () => Events.off(engine, 'collisionStart', handler);
    },
    destroy() {
      Composite.clear(world, false, true);
      Engine.clear(engine);
    },
  };
}
