/* =========================================================
   GRAVITY WELL – 2D Newtonian Physics Simulation Engine
   Implements F = G * (m1 * m2) / r^2 using Velocity-Verlet
   integration for stable orbits and accurate trajectory prediction.
   ========================================================= */

(function (global) {
  'use strict';

  const PHYSICS_CONFIG = {
    WORLD_WIDTH: 1200,
    WORLD_HEIGHT: 700,
    G: 1.0,
    SHIP_MASS: 1.0,
    SHIP_RADIUS: 12,
    SUBSTEPS: 5,
    STEP_DT: 0.2, // Total 1.0 simulation unit per 60Hz tick
    MAX_LAUNCH_DRAG: 190,
    MIN_LAUNCH_DRAG: 14,
    MIN_LAUNCH_SPEED: 2.2,
    MAX_LAUNCH_SPEED: 12.5,
    SOFTENING_SQ: 400, // Prevents division by zero if r -> 0
    MAX_SPEED: 24,
    BOUNDARY_MARGIN: 24
  };

  /**
   * Computes net gravitational acceleration acting on a unit-mass ship at (x, y)
   * from all gravitational bodies (planets and black holes).
   * Newton's Law: F = G * (m1 * m2) / r^2  =>  a = F / m_ship = G * m_body / r^2
   */
  function computeGravitationalAcceleration(x, y, bodies) {
    let ax = 0;
    let ay = 0;
    const contributions = [];

    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      const dx = body.x - x;
      const dy = body.y - y;
      const distSqRaw = dx * dx + dy * dy;
      const distSq = Math.max(distSqRaw, PHYSICS_CONFIG.SOFTENING_SQ);
      const dist = Math.sqrt(distSq);

      // Force magnitude per unit ship mass (a = G * M / r^2)
      const accelMag = (PHYSICS_CONFIG.G * body.mass) / distSq;
      const fx = accelMag * (dx / dist);
      const fy = accelMag * (dy / dist);

      ax += fx;
      ay += fy;

      contributions.push({
        body,
        fx,
        fy,
        mag: accelMag,
        dist: Math.sqrt(distSqRaw)
      });
    }

    return { ax, ay, contributions };
  }

  /**
   * Advances ship position & velocity by dt using Velocity-Verlet integration.
   */
  function stepShipState(ship, bodies, dt) {
    const accel1 = computeGravitationalAcceleration(ship.x, ship.y, bodies);

    const nextX = ship.x + ship.vx * dt + 0.5 * accel1.ax * dt * dt;
    const nextY = ship.y + ship.vy * dt + 0.5 * accel1.ay * dt * dt;

    const accel2 = computeGravitationalAcceleration(nextX, nextY, bodies);

    let nextVx = ship.vx + 0.5 * (accel1.ax + accel2.ax) * dt;
    let nextVy = ship.vy + 0.5 * (accel1.ay + accel2.ay) * dt;

    // Speed limiter for numerical stability near extreme wells
    const speed = Math.hypot(nextVx, nextVy);
    if (speed > PHYSICS_CONFIG.MAX_SPEED) {
      const scale = PHYSICS_CONFIG.MAX_SPEED / speed;
      nextVx *= scale;
      nextVy *= scale;
    }

    ship.x = nextX;
    ship.y = nextY;
    ship.vx = nextVx;
    ship.vy = nextVy;

    return accel2;
  }

  /**
   * Computes obstacle position at a given simulation time t.
   */
  function getObstaclePositionAt(obs, simTime) {
    if (obs.motion === 'orbit') {
      const angle = (obs.startAngle || 0) + simTime * (obs.angularSpeed || 0.02);
      return {
        x: obs.cx + Math.cos(angle) * obs.orbitRadius,
        y: obs.cy + Math.sin(angle) * obs.orbitRadius
      };
    }

    if (obs.motion === 'patrol') {
      const phase = (obs.phase || 0) + simTime * (obs.speed || 0.025);
      const wave = Math.sin(phase);
      return {
        x: obs.cx + (obs.dx || 0) * wave,
        y: obs.cy + (obs.dy || 0) * wave
      };
    }

    return { x: obs.x, y: obs.y };
  }

  /**
   * Checks collision between ship and portal, black holes, planets, asteroids, or bounds.
   */
  function checkCollisions(ship, bodies, obstacles, portal, simTime) {
    const shipRadius = ship.radius || PHYSICS_CONFIG.SHIP_RADIUS;

    // 1. Check Destination Portal (Win condition)
    const pdx = ship.x - portal.x;
    const pdy = ship.y - portal.y;
    const portalDist = Math.hypot(pdx, pdy);
    if (portalDist <= portal.radius + shipRadius * 0.45) {
      return { status: 'portal', dist: portalDist };
    }

    // 2. Check Gravitational Bodies (Black hole danger zone or Planet surface)
    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      const bdx = ship.x - body.x;
      const bdy = ship.y - body.y;
      const dist = Math.hypot(bdx, bdy);

      if (body.type === 'blackhole') {
        const dangerR = body.dangerRadius || body.radius * 2.1;
        if (dist <= dangerR + shipRadius * 0.35) {
          return {
            status: 'blackhole',
            body,
            reason: 'Captured by the black hole danger zone!'
          };
        }
      } else if (dist <= body.radius + shipRadius * 0.85) {
        return {
          status: 'planet',
          body,
          reason: 'Crashed into ' + (body.name || 'a planet') + '!'
        };
      }
    }

    // 3. Check Asteroids / Obstacles
    for (let i = 0; i < obstacles.length; i++) {
      const obs = obstacles[i];
      const pos = getObstaclePositionAt(obs, simTime);
      const odx = ship.x - pos.x;
      const ody = ship.y - pos.y;
      const dist = Math.hypot(odx, ody);
      if (dist <= obs.radius + shipRadius * 0.8) {
        return {
          status: 'asteroid',
          obstacle: obs,
          reason: 'Collided with a space asteroid!'
        };
      }
    }

    // 4. Check Playable Bounds
    const m = PHYSICS_CONFIG.BOUNDARY_MARGIN;
    if (
      ship.x < -m ||
      ship.x > PHYSICS_CONFIG.WORLD_WIDTH + m ||
      ship.y < -m ||
      ship.y > PHYSICS_CONFIG.WORLD_HEIGHT + m
    ) {
      return {
        status: 'bounds',
        reason: 'Drifted outside playable space!'
      };
    }

    return { status: 'flying' };
  }

  /**
   * Converts slingshot drag delta (dragStart - dragCurrent) into launch velocity & power.
   */
  function computeLaunchVector(pullDx, pullDy) {
    const rawDist = Math.hypot(pullDx, pullDy);
    if (rawDist < PHYSICS_CONFIG.MIN_LAUNCH_DRAG) {
      return { valid: false, vx: 0, vy: 0, powerRatio: 0, speed: 0, angle: 0 };
    }

    const clamped = Math.min(rawDist, PHYSICS_CONFIG.MAX_LAUNCH_DRAG);
    const powerRatio =
      (clamped - PHYSICS_CONFIG.MIN_LAUNCH_DRAG) /
      (PHYSICS_CONFIG.MAX_LAUNCH_DRAG - PHYSICS_CONFIG.MIN_LAUNCH_DRAG);

    const speed =
      PHYSICS_CONFIG.MIN_LAUNCH_SPEED +
      powerRatio * (PHYSICS_CONFIG.MAX_LAUNCH_SPEED - PHYSICS_CONFIG.MIN_LAUNCH_SPEED);

    const angle = Math.atan2(pullDy, pullDx);
    return {
      valid: true,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      powerRatio: Math.max(0.02, Math.min(1, powerRatio)),
      speed,
      angle
    };
  }

  /**
   * Predicts the ship's future dotted trajectory using the exact same Verlet integrator.
   */
  function predictTrajectory(
    startX,
    startY,
    vx,
    vy,
    bodies,
    obstacles,
    portal,
    simTimeStart,
    maxFrames,
    sampleEvery
  ) {
    const frames = maxFrames || 175;
    const stride = sampleEvery || 3;

    const simShip = {
      x: startX,
      y: startY,
      vx,
      vy,
      radius: PHYSICS_CONFIG.SHIP_RADIUS
    };

    const points = [{ x: startX, y: startY }];
    let outcome = 'flying';
    let simTime = simTimeStart || 0;

    for (let f = 1; f <= frames; f++) {
      for (let s = 0; s < PHYSICS_CONFIG.SUBSTEPS; s++) {
        stepShipState(simShip, bodies, PHYSICS_CONFIG.STEP_DT);
        simTime += PHYSICS_CONFIG.STEP_DT;

        const hit = checkCollisions(simShip, bodies, obstacles, portal, simTime);
        if (hit.status !== 'flying') {
          points.push({ x: simShip.x, y: simShip.y });
          outcome = hit.status;
          return { points, outcome };
        }
      }

      if (f % stride === 0) {
        points.push({ x: simShip.x, y: simShip.y });
      }
    }

    return { points, outcome };
  }

  global.GravityPhysics = {
    CONFIG: PHYSICS_CONFIG,
    computeGravitationalAcceleration,
    stepShipState,
    getObstaclePositionAt,
    checkCollisions,
    computeLaunchVector,
    predictTrajectory
  };
})(typeof window !== 'undefined' ? window : globalThis);
