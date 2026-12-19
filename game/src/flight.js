// Ember Coast Courier — 6-DOF arcade-sim flight dynamics, fuel, gear, flaps, and touchdown grading.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function createAircraftState(sortie) {
  const r = window.ECC.RUNWAY_SPEC;
  const spec = window.ECC.AIRCRAFT_SPEC;
  return {
    x: r.centerX,
    y: r.elevation + spec.gearHeight,
    z: r.startZ,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: 0,
    pitch: 0.03,
    roll: 0,
    speed: 0,
    verticalSpeed: 0,
    throttle: 0.0,
    propAngle: 0,
    fuel: sortie ? sortie.fuelStart : 100,
    health: 100,
    flaps: 1,
    gearDown: true,
    onGround: true,
    braking: false,
    stalling: false,
    engineOut: false,
    crashed: false,
    crashReason: '',
    crashDetail: '',
    landedSuccess: false,
    touchdownRate: 0,
    touchdownGrade: '',
    gLoad: 1.0,
    peakG: 1.0,
    aileronDeflect: 0,
    elevatorDeflect: 0,
    rudderDeflect: 0,
    damageFlash: 0,
    windX: 0,
    windZ: 0,
    agl: 0,
    onRunway: true,
  };
}

function isOverRunwaySurface(x, z) {
  const r = window.ECC.RUNWAY_SPEC;
  return (
    Math.abs(x - r.centerX) <= r.width * 0.5 + 3.0 &&
    Math.abs(z - r.centerZ) <= r.length * 0.5 + 10.0
  );
}

function evaluateTouchdown(state, verticalImpact, groundY, onRunway) {
  const r = window.ECC.RUNWAY_SPEC;
  state.touchdownRate = verticalImpact;

  // Water ditching check.
  if (groundY < 0.4) {
    state.crashed = true;
    state.health = 0;
    state.crashReason = 'WATER DITCHING';
    state.crashDetail = 'Touched down over Lantern Bay waters. Aim for Runway 02.';
    return 'crash';
  }

  // Off-runway hard terrain collision check.
  if (!onRunway) {
    if (verticalImpact < -4.2 || state.speed > 36 || Math.abs(state.roll) > 0.45) {
      state.crashed = true;
      state.health = 0;
      state.crashReason = 'TERRAIN COLLISION';
      state.crashDetail = 'Struck terrain away from Lantern Field Runway 02.';
      return 'crash';
    }
    state.health = Math.max(0, state.health - Math.max(8, Math.abs(verticalImpact) * 6));
  }

  // Belly landing check.
  if (!state.gearDown) {
    state.crashed = true;
    state.health = Math.max(0, state.health - 65);
    state.crashReason = 'GEAR UP TOUCHDOWN';
    state.crashDetail = 'Lower landing gear with G before crossing the threshold.';
    return 'crash';
  }

  // Wingtip strike or severe sink rate.
  if (Math.abs(state.roll) > 0.52) {
    state.crashed = true;
    state.health = 0;
    state.crashReason = 'WINGTIP STRIKE';
    state.crashDetail = 'Level wings with A/D or arrow keys before touching down.';
    return 'crash';
  }
  if (verticalImpact < -9.5) {
    state.crashed = true;
    state.health = 0;
    state.crashReason = 'HARD IMPACT';
    state.crashDetail = 'Sink rate ' + Math.abs(verticalImpact).toFixed(1) + ' m/s exceeded landing gear rating.';
    return 'crash';
  }

  // Grade valid landing quality.
  const absSink = Math.abs(verticalImpact);
  if (absSink < 2.2) {
    state.touchdownGrade = 'BUTTER LANDING';
  } else if (absSink < 4.5) {
    state.touchdownGrade = 'SOLID TOUCHDOWN';
    state.health = Math.max(10, state.health - 2);
  } else {
    state.touchdownGrade = 'FIRM LANDING';
    state.health = Math.max(10, state.health - Math.round((absSink - 3.5) * 4.5));
  }

  state.y = (onRunway ? r.elevation : groundY) + window.ECC.AIRCRAFT_SPEC.gearHeight;
  state.onGround = true;
  state.roll = lerp(state.roll, 0, 0.7);
  state.pitch = clamp(state.pitch, 0.0, 0.08);
  state.vy = 0;
  return 'landed';
}

function stepFlightDynamics(state, input, sortie, elapsed, dt) {
  if (state.crashed) {
    state.speed = lerp(state.speed, 0, dt * 3.0);
    state.throttle = 0;
    state.damageFlash = Math.max(0, state.damageFlash - dt * 1.4);
    return null;
  }

  const spec = window.ECC.AIRCRAFT_SPEC;
  const r = window.ECC.RUNWAY_SPEC;
  const world = window.ECC.WORLD_CONFIG;

  // Throttle command and fuel burn.
  state.throttle = clamp(state.throttle + input.throttleDelta * dt * 0.68, 0, 1);
  if (input.throttleSet !== null && input.throttleSet !== undefined) {
    state.throttle = clamp(input.throttleSet, 0, 1);
  }
  state.braking = !!input.brake;

  if (state.fuel <= 0) {
    state.fuel = 0;
    state.engineOut = true;
    state.throttle = 0;
  } else {
    state.engineOut = false;
    const burn = lerp(spec.fuelBurnIdle, spec.fuelBurnFull, Math.pow(state.throttle, 1.55));
    state.fuel = Math.max(0, state.fuel - burn * dt);
  }

  // Smooth control surface animations.
  state.aileronDeflect = lerp(state.aileronDeflect, input.roll, clamp(dt * 12, 0, 1));
  state.elevatorDeflect = lerp(state.elevatorDeflect, input.pitch, clamp(dt * 12, 0, 1));
  state.rudderDeflect = lerp(state.rudderDeflect, input.rudder, clamp(dt * 12, 0, 1));

  // Propeller rotation scales smoothly with power and airspeed.
  const propOmega = state.engineOut ? state.speed * 0.45 : 18 + state.throttle * 74;
  state.propAngle = (state.propAngle + propOmega * dt) % (Math.PI * 2);

  // Dynamic wind gusting per sortie.
  const gust = Math.sin(elapsed * 0.43) * Math.cos(elapsed * 0.19) * (sortie.gustAmp || 0);
  state.windX = sortie.windX + gust;
  state.windZ = sortie.windZ + gust * 0.45;

  const stallSpeed = lerp(spec.minSpeedClean, spec.minSpeedFlaps, state.flaps / 2);
  const altRatio = clamp(state.y / world.ceiling, 0, 1);
  const densityFactor = 1.0 - altRatio * 0.24;

  // Control authority scales smoothly so aircraft stays responsive at every speed.
  const controlAuth = state.onGround
    ? smoothstep(6, 28, state.speed)
    : clamp(state.speed / 34.0, 0.42, 1.25);

  if (state.onGround) {
    state.roll = lerp(state.roll, 0, clamp(dt * 8, 0, 1));
    state.yaw = wrapAngle(state.yaw + input.rudder * 0.72 * dt * clamp(state.speed / 12 + 0.35, 0.35, 1.0));
    state.yaw = wrapAngle(state.yaw + input.roll * 0.36 * dt * clamp(state.speed / 14, 0, 1));

    const thrust = state.throttle * spec.maxThrustAccel;
    const flapDrag = state.flaps * 1.1;
    const rollResist = 2.6 + (state.braking ? spec.maxBrakeDecel : 0);
    const aeroDrag = 0.0022 * state.speed * state.speed;
    state.speed = clamp(state.speed + (thrust - rollResist - flapDrag - aeroDrag) * dt, 0, spec.maxSpeed);

    // Rotation for takeoff once airspeed builds past lift threshold.
    const rotateMin = stallSpeed * 0.92;
    if (input.pitch > 0.15 && state.speed > rotateMin) {
      state.pitch = clamp(state.pitch + input.pitch * 0.92 * dt, 0.0, 0.34);
      if (state.pitch > 0.095) {
        state.onGround = false;
        state.vy = Math.max(4.2, state.speed * Math.sin(state.pitch));
      }
    } else {
      state.pitch = lerp(state.pitch, 0.03, clamp(dt * 5, 0, 1));
    }

    const fwd = aircraftForwardVector(state.yaw, 0);
    state.vx = fwd[0] * state.speed;
    state.vz = fwd[2] * state.speed;
    state.x += state.vx * dt;
    state.z += state.vz * dt;

    const onRwy = isOverRunwaySurface(state.x, state.z);
    state.onRunway = onRwy;
    const groundY = onRwy ? r.elevation : Math.max(0, window.ECC.sampleTerrainHeight(state.x, state.z));
    state.y = groundY + spec.gearHeight;
    state.agl = 0;
    state.verticalSpeed = 0;
    state.gLoad = 1.0;
    state.stalling = false;
    return null;
  }

  // Airborne flight dynamics.
  const prevVy = state.vy;
  const targetRoll = state.roll + input.roll * spec.maxRollRate * controlAuth * dt;
  // Gentle auto-level stability when pilot releases bank input.
  state.roll = Math.abs(input.roll) < 0.04
    ? clamp(lerp(state.roll, 0, dt * 1.15), -1.18, 1.18)
    : clamp(targetRoll, -1.18, 1.18);

  const pitchStep = input.pitch * spec.maxPitchRate * controlAuth * dt;
  state.pitch = Math.abs(input.pitch) < 0.04
    ? clamp(lerp(state.pitch, -0.015, dt * 0.25), -0.92, 0.88)
    : clamp(state.pitch + pitchStep, -0.92, 0.88);

  // Coordinated bank-to-turn yaw rate + direct rudder control.
  const coordinatedYaw = Math.sin(state.roll) * (0.98 * clamp(48 / Math.max(state.speed, 28), 0.55, 1.35));
  state.yaw = wrapAngle(state.yaw + (coordinatedYaw + input.rudder * spec.maxRudderRate) * dt);

  // Soft stall warning and nose-down recovery below stall speed.
  state.stalling = state.speed < stallSpeed && state.y > window.ECC.sampleTerrainHeight(state.x, state.z) + 12;
  if (state.stalling) {
    state.pitch = lerp(state.pitch, -0.26, dt * 1.9);
  }

  // Energy balance: thrust + gravity pitch component - drag (parasitic + flaps + gear + turn induced).
  const thrustAccel = state.throttle * spec.maxThrustAccel * densityFactor;
  const pitchGravity = -Math.sin(state.pitch) * world.gravity * 1.18;
  const parasiticDrag = 0.00265 * state.speed * state.speed;
  const flapsDrag = state.flaps * 0.0018 * state.speed * state.speed;
  const gearDrag = state.gearDown ? 0.0011 * state.speed * state.speed : 0;
  const inducedDrag = Math.abs(Math.sin(state.roll)) * 3.4 + (state.braking ? 9.5 : 0);
  const netAccel = thrustAccel + pitchGravity - parasiticDrag - flapsDrag - gearDrag - inducedDrag;
  state.speed = clamp(state.speed + netAccel * dt, 16.0, spec.maxSpeed);

  // Compute velocity vector including slight crosswind drift and flap lift.
  const fwd = aircraftForwardVector(state.yaw, state.pitch);
  const flapSinkOffset = state.flaps * 0.65;
  const stallSink = state.stalling ? -(stallSpeed - state.speed) * 0.85 : 0;
  state.vx = fwd[0] * state.speed + state.windX * 0.35;
  state.vy = fwd[1] * state.speed + (state.speed > stallSpeed ? flapSinkOffset * 0.25 : 0) + stallSink;
  state.vz = fwd[2] * state.speed + state.windZ * 0.35;
  state.verticalSpeed = state.vy;

  state.x += state.vx * dt;
  state.y += state.vy * dt;
  state.z += state.vz * dt;

  // Soft geographic boundary turnback so player stays over the sculpted coast.
  const maxCoord = world.halfSize - 260;
  if (Math.abs(state.x) > maxCoord || Math.abs(state.z) > maxCoord) {
    const toCenterYaw = Math.atan2(-state.x, state.z);
    const diff = wrapAngle(toCenterYaw - state.yaw);
    state.yaw = wrapAngle(state.yaw + clamp(diff, -dt * 1.6, dt * 1.6));
    state.x = clamp(state.x, -maxCoord - 40, maxCoord + 40);
    state.z = clamp(state.z, -maxCoord - 40, maxCoord + 40);
  }
  state.y = Math.min(state.y, world.ceiling);

  // Instantaneous G-load and structural strain.
  const turnG = 1.0 / Math.max(0.32, Math.cos(state.roll));
  const pitchG = ((state.vy - prevVy) / Math.max(dt, 0.008)) / world.gravity;
  state.gLoad = clamp(lerp(state.gLoad, turnG + pitchG * 0.42, clamp(dt * 7, 0, 1)), -1.5, 6.2);
  state.peakG = Math.max(state.peakG, state.gLoad);
  if (state.gLoad > spec.maxGLoad) {
    state.health = Math.max(0, state.health - (state.gLoad - spec.maxGLoad) * 14 * dt);
    state.damageFlash = 0.5;
  } else {
    state.damageFlash = Math.max(0, state.damageFlash - dt * 1.8);
  }

  // Terrain & runway surface collision evaluation.
  const onRwy = isOverRunwaySurface(state.x, state.z);
  state.onRunway = onRwy;
  const terrainY = window.ECC.sampleTerrainHeight(state.x, state.z);
  const surfaceY = onRwy ? r.elevation : Math.max(0, terrainY);
  const wheelY = state.y - spec.gearHeight;
  state.agl = Math.max(0, wheelY - surfaceY);

  if (wheelY <= surfaceY + 0.05) {
    return evaluateTouchdown(state, state.vy, terrainY, onRwy);
  }

  return null;
}

window.ECC.createAircraftState = createAircraftState;
window.ECC.isOverRunwaySurface = isOverRunwaySurface;
window.ECC.evaluateTouchdown = evaluateTouchdown;
window.ECC.stepFlightDynamics = stepFlightDynamics;
