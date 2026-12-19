// Ember Coast Courier — WebGL renderer, camera rigs, dynamic lights, contrails, and FX particles.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function compileGlShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error('Shader compile error: ' + gl.getShaderInfoLog(shader));
  }
  return shader;
}

function linkGlProgram(gl, vertSrc, fragSrc) {
  const prog = gl.createProgram();
  gl.attachShader(prog, compileGlShader(gl, gl.VERTEX_SHADER, vertSrc));
  gl.attachShader(prog, compileGlShader(gl, gl.FRAGMENT_SHADER, fragSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error('Program link error: ' + gl.getProgramInfoLog(prog));
  }
  return prog;
}

function uploadWorldMesh(gl, data) {
  const makeBuf = (arr) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, arr, gl.STATIC_DRAW);
    return b;
  };
  return {
    pos: makeBuf(data.positions),
    norm: makeBuf(data.normals),
    col: makeBuf(data.colors),
    emi: makeBuf(data.emissives),
    spec: makeBuf(data.specs),
    count: data.count,
  };
}

function uploadPosOnlyMesh(gl, data) {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);
  return { pos: b, count: data.count };
}

function uploadFxMesh(gl, data) {
  const pos = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, pos);
  gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);
  const col = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, col);
  gl.bufferData(gl.ARRAY_BUFFER, data.colors, gl.STATIC_DRAW);
  return { pos: pos, col: col, count: data.count };
}

function createWebGLRenderer(canvas) {
  const gl =
    canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true, alpha: false }) ||
    canvas.getContext('experimental-webgl', { antialias: true, preserveDrawingBuffer: true });
  if (!gl) {
    throw new Error('WebGL context unavailable in this browser.');
  }

  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0.11, 0.10, 0.19, 1.0);

  const skyProg = linkGlProgram(gl, window.ECC.SKY_VERT_SHADER, window.ECC.SKY_FRAG_SHADER);
  const worldProg = linkGlProgram(gl, window.ECC.WORLD_VERT_SHADER, window.ECC.WORLD_FRAG_SHADER);
  const waterProg = linkGlProgram(gl, window.ECC.WATER_VERT_SHADER, window.ECC.WATER_FRAG_SHADER);
  const fxProg = linkGlProgram(gl, window.ECC.FX_VERT_SHADER, window.ECC.FX_FRAG_SHADER);

  const landmarks = window.ECC.generateWorldLandmarks();
  const planeParts = window.ECC.buildAircraftParts();

  const meshes = {
    sky: uploadPosOnlyMesh(gl, window.ECC.buildSkyDomeMesh()),
    terrain: uploadWorldMesh(gl, window.ECC.buildTerrainMesh()),
    water: uploadPosOnlyMesh(gl, window.ECC.buildWaterMesh()),
    runway: uploadWorldMesh(gl, window.ECC.buildRunwayMesh()),
    town: uploadWorldMesh(gl, window.ECC.buildTownAndLandmarksMesh(landmarks)),
    forest: uploadWorldMesh(gl, window.ECC.buildPineForestMesh(landmarks)),
    clouds: uploadWorldMesh(gl, window.ECC.buildCloudDeckMesh()),
    planeAirframe: uploadWorldMesh(gl, planeParts.airframe),
    planeGear: uploadWorldMesh(gl, planeParts.gear),
    planeProp: uploadWorldMesh(gl, planeParts.prop),
    ringActive: uploadWorldMesh(gl, window.ECC.buildRingMesh(26, 1.95, [1.0, 0.82, 0.28], [2.25, 1.45, 0.28])),
    ringNext: uploadWorldMesh(gl, window.ECC.buildRingMesh(24, 1.8, [0.45, 0.88, 1.0], [0.45, 1.15, 1.4])),
    ringCleared: uploadWorldMesh(gl, window.ECC.buildRingMesh(22, 1.3, [0.32, 0.92, 0.60], [0.22, 0.90, 0.50])),
    lighthouseBeam: uploadFxMesh(gl, window.ECC.buildLightBeamFxMesh(360, 48, [1.0, 0.86, 0.52])),
    landingBeam: uploadFxMesh(gl, window.ECC.buildLightBeamFxMesh(55, 8.5, [1.0, 0.92, 0.70])),
    groundShadow: uploadFxMesh(gl, window.ECC.buildGroundShadowFxMesh()),
    propDisc: uploadFxMesh(gl, window.ECC.buildPropDiscFxMesh()),
  };

  // Pre-build PAPI box unit mesh (4 lights on left of RWY 02 threshold).
  const papiRedMb = window.ECC.createMeshBuilder();
  papiRedMb.addSphere(0, 0, 0, 1.35, 1.35, 1.35, 5, 6, [1.0, 0.24, 0.18], [2.2, 0.35, 0.2], 0.5);
  meshes.papiRed = uploadWorldMesh(gl, papiRedMb.toBuffers());

  const papiWhiteMb = window.ECC.createMeshBuilder();
  papiWhiteMb.addSphere(0, 0, 0, 1.35, 1.35, 1.35, 5, 6, [1.0, 0.96, 0.88], [2.1, 1.95, 1.65], 0.5);
  meshes.papiWhite = uploadWorldMesh(gl, papiWhiteMb.toBuffers());

  // Dynamic particle buffer for ring bursts, smoke, and contrails.
  const dynPosBuf = gl.createBuffer();
  const dynColBuf = gl.createBuffer();

  return {
    gl: gl,
    programs: { skyProg: skyProg, worldProg: worldProg, waterProg: waterProg, fxProg: fxProg },
    meshes: meshes,
    landmarks: landmarks,
    dynPosBuf: dynPosBuf,
    dynColBuf: dynColBuf,
    particles: [],
    trailsLeft: [],
    trailsRight: [],
  };
}

function createCameraRig() {
  return {
    pos: [-120, 26, 355],
    target: [-120, 18, 300],
    up: [0, 1, 0],
    fov: degToRad(58),
    mode: 0, // 0 = CHASE, 1 = COCKPIT, 2 = WINGMAN
  };
}

function updateCameraRig(camera, aircraft, dt, snap) {
  const fwd = aircraftForwardVector(aircraft.yaw, aircraft.pitch);
  const basis = mat4FromAircraftBasis(aircraft.x, aircraft.y, aircraft.z, aircraft.yaw, aircraft.pitch, aircraft.roll);
  const rightVec = [basis[0], basis[1], basis[2]];
  const upVec = [basis[4], basis[5], basis[6]];

  let desiredPos;
  let desiredTarget;
  let desiredUp = [0, 1, 0];
  let desiredFov = degToRad(58);

  if (camera.mode === 1) {
    // Cockpit view: seated behind the glowing panel looking over the nose & spinning prop.
    desiredPos = [
      aircraft.x + upVec[0] * 1.18 - fwd[0] * 0.12,
      aircraft.y + upVec[1] * 1.18 - fwd[1] * 0.12,
      aircraft.z + upVec[2] * 1.18 - fwd[2] * 0.12,
    ];
    desiredTarget = vec3Add(desiredPos, vec3Scale(fwd, 120));
    desiredUp = upVec;
    desiredFov = degToRad(64);
  } else if (camera.mode === 2) {
    // Dramatic golden-hour 3/4 wingman vista shot.
    const back = vec3Scale(fwd, -15.5);
    const side = vec3Scale(rightVec, -13.5);
    desiredPos = [
      aircraft.x + back[0] + side[0],
      aircraft.y + 5.6 + back[1] * 0.4,
      aircraft.z + back[2] + side[2],
    ];
    desiredTarget = [
      aircraft.x + fwd[0] * 34 + rightVec[0] * 5,
      aircraft.y + fwd[1] * 18 - 1.8,
      aircraft.z + fwd[2] * 34 + rightVec[2] * 5,
    ];
    desiredUp = [0, 1, 0];
    desiredFov = degToRad(55);
  } else {
    // Smooth hero chase view keeping aircraft framed cleanly with instruments & horizon open.
    const dist = aircraft.onGround ? 18.5 : 17.8;
    const heightOff = aircraft.onGround ? 4.8 : 4.9;
    desiredPos = [
      aircraft.x - fwd[0] * dist + rightVec[0] * (aircraft.roll * 1.4),
      aircraft.y - fwd[1] * dist * 0.58 + heightOff,
      aircraft.z - fwd[2] * dist + rightVec[2] * (aircraft.roll * 1.4),
    ];
    desiredTarget = [
      aircraft.x + fwd[0] * 58,
      aircraft.y + fwd[1] * 32 - 0.8,
      aircraft.z + fwd[2] * 58,
    ];
    desiredUp = [Math.sin(aircraft.roll * 0.16), Math.cos(aircraft.roll * 0.16), 0];
    desiredFov = degToRad(58);
  }

  // Clamp chase camera safely above terrain.
  if (camera.mode !== 1) {
    const camGround = window.ECC.sampleTerrainHeight(desiredPos[0], desiredPos[2]);
    desiredPos[1] = Math.max(desiredPos[1], Math.max(window.ECC.RUNWAY_SPEC.elevation, camGround) + 2.8);
  }

  const blend = snap ? 1.0 : clamp(dt * (camera.mode === 1 ? 26 : 8.5), 0, 1);
  camera.pos = [
    lerp(camera.pos[0], desiredPos[0], blend),
    lerp(camera.pos[1], desiredPos[1], blend),
    lerp(camera.pos[2], desiredPos[2], blend),
  ];
  camera.target = [
    lerp(camera.target[0], desiredTarget[0], blend),
    lerp(camera.target[1], desiredTarget[1], blend),
    lerp(camera.target[2], desiredTarget[2], blend),
  ];
  camera.up = vec3Normalize([
    lerp(camera.up[0], desiredUp[0], blend),
    lerp(camera.up[1], desiredUp[1], blend),
    lerp(camera.up[2], desiredUp[2], blend),
  ]);
  camera.fov = lerp(camera.fov, desiredFov, blend);
}

function spawnRingBurst(renderer, x, y, z, bullseye) {
  const count = bullseye ? 44 : 28;
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2;
    const spd = 16 + Math.random() * 28;
    renderer.particles.push({
      x: x + Math.cos(ang) * 18,
      y: y + Math.sin(ang) * 18,
      z: z,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd + 5,
      vz: (Math.random() - 0.5) * 18,
      life: 1.0,
      maxLife: 0.7 + Math.random() * 0.5,
      size: bullseye ? 2.4 : 1.8,
      color: bullseye ? [1.0, 0.90, 0.45] : [1.0, 0.68, 0.28],
    });
  }
}

function spawnCrashSmoke(renderer, x, y, z) {
  for (let i = 0; i < 42; i++) {
    renderer.particles.push({
      x: x + (Math.random() - 0.5) * 4,
      y: y + Math.random() * 3,
      z: z + (Math.random() - 0.5) * 4,
      vx: (Math.random() - 0.5) * 14,
      vy: 6 + Math.random() * 14,
      vz: (Math.random() - 0.5) * 14,
      life: 1.0,
      maxLife: 1.5 + Math.random() * 1.2,
      size: 2.6 + Math.random() * 2.2,
      color: i % 3 === 0 ? [1.0, 0.45, 0.16] : [0.22, 0.20, 0.22],
    });
  }
}

function stepVisualEffects(renderer, aircraft, dt) {
  // Update wingtip ribbons when banking or flying fast.
  if (!aircraft.onGround && !aircraft.crashed && aircraft.speed > 44) {
    const m = mat4FromAircraftBasis(aircraft.x, aircraft.y, aircraft.z, aircraft.yaw, aircraft.pitch, aircraft.roll);
    const tx = (lx, ly, lz) => [
      m[0] * lx + m[4] * ly + m[8] * lz + m[12],
      m[1] * lx + m[5] * ly + m[9] * lz + m[13],
      m[2] * lx + m[6] * ly + m[10] * lz + m[14],
    ];
    renderer.trailsLeft.push(tx(-5.65, 0.55, 0.2));
    renderer.trailsRight.push(tx(5.65, 0.55, 0.2));
    if (renderer.trailsLeft.length > 26) renderer.trailsLeft.shift();
    if (renderer.trailsRight.length > 26) renderer.trailsRight.shift();
  } else {
    if (renderer.trailsLeft.length > 0) renderer.trailsLeft.shift();
    if (renderer.trailsRight.length > 0) renderer.trailsRight.shift();
  }

  for (let i = renderer.particles.length - 1; i >= 0; i--) {
    const p = renderer.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.vy -= 4.5 * dt;
    p.life -= dt / p.maxLife;
    if (p.life <= 0) renderer.particles.splice(i, 1);
  }
}

function drawWorldMesh(gl, prog, mesh, modelMat) {
  gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uModel'), false, modelMat);

  const bindAttr = (name, buf, size) => {
    const loc = gl.getAttribLocation(prog, name);
    if (loc < 0) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };
  bindAttr('aPos', mesh.pos, 3);
  bindAttr('aNormal', mesh.norm, 3);
  bindAttr('aColor', mesh.col, 3);
  bindAttr('aEmissive', mesh.emi, 3);
  bindAttr('aSpec', mesh.spec, 1);
  gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}

function drawFxMesh(gl, prog, mesh, modelMat, alphaScale) {
  gl.uniformMatrix4fv(gl.getUniformLocation(prog, 'uModel'), false, modelMat);
  gl.uniform1f(gl.getUniformLocation(prog, 'uAlphaScale'), alphaScale);
  const pLoc = gl.getAttribLocation(prog, 'aPos');
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
  gl.enableVertexAttribArray(pLoc);
  gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);
  const cLoc = gl.getAttribLocation(prog, 'aColor');
  gl.bindBuffer(gl.ARRAY_BUFFER, mesh.col);
  gl.enableVertexAttribArray(cLoc);
  gl.vertexAttribPointer(cLoc, 4, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
}

function drawRibbon(gl, prog, pts, rgb, maxAlpha) {
  if (pts.length < 2) return;
  const pos = [];
  const col = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const t0 = i / (pts.length - 1);
    const t1 = (i + 1) / (pts.length - 1);
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const w0 = 0.08 + t0 * 0.24;
    const w1 = 0.08 + t1 * 0.24;
    pos.push(p0[0], p0[1] - w0, p0[2], p0[0], p0[1] + w0, p0[2], p1[0], p1[1] + w1, p1[2]);
    col.push(rgb[0], rgb[1], rgb[2], t0 * maxAlpha, rgb[0], rgb[1], rgb[2], t0 * maxAlpha, rgb[0], rgb[1], rgb[2], t1 * maxAlpha);
    pos.push(p0[0], p0[1] - w0, p0[2], p1[0], p1[1] + w1, p1[2], p1[0], p1[1] - w1, p1[2]);
    col.push(rgb[0], rgb[1], rgb[2], t0 * maxAlpha, rgb[0], rgb[1], rgb[2], t1 * maxAlpha, rgb[0], rgb[1], rgb[2], t1 * maxAlpha);
  }
  return { pos: pos, col: col };
}

function renderScene(renderer, aircraft, mission, camera, time) {
  const gl = renderer.gl;
  const world = window.ECC.WORLD_CONFIG;
  const w = gl.canvas.width;
  const h = gl.canvas.height;
  gl.viewport(0, 0, w, h);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  const aspect = w / Math.max(1, h);
  const proj = mat4Perspective(camera.fov, aspect, 0.8, 5600);
  const view = mat4LookAt(camera.pos, camera.target, camera.up);
  const viewProj = mat4Multiply(proj, view);
  const ident = mat4Identity();

  // 1. Sky dome (no depth write).
  gl.depthMask(false);
  gl.disable(gl.BLEND);
  const sp = renderer.programs.skyProg;
  gl.useProgram(sp);
  gl.uniformMatrix4fv(gl.getUniformLocation(sp, 'uViewProj'), false, viewProj);
  gl.uniform3fv(gl.getUniformLocation(sp, 'uCamPos'), camera.pos);
  gl.uniform3fv(gl.getUniformLocation(sp, 'uSunDir'), world.sunDirection);
  gl.uniform1f(gl.getUniformLocation(sp, 'uTime'), time);
  const skyPosLoc = gl.getAttribLocation(sp, 'aPos');
  gl.bindBuffer(gl.ARRAY_BUFFER, renderer.meshes.sky.pos);
  gl.enableVertexAttribArray(skyPosLoc);
  gl.vertexAttribPointer(skyPosLoc, 3, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, renderer.meshes.sky.count);
  gl.depthMask(true);

  // 2. Lit world geometry (terrain, runway, town, bridge, lighthouse, forest, clouds).
  const wp = renderer.programs.worldProg;
  gl.useProgram(wp);
  gl.uniformMatrix4fv(gl.getUniformLocation(wp, 'uViewProj'), false, viewProj);
  gl.uniform3fv(gl.getUniformLocation(wp, 'uCamPos'), camera.pos);
  gl.uniform3fv(gl.getUniformLocation(wp, 'uSunDir'), world.sunDirection);
  gl.uniform3fv(gl.getUniformLocation(wp, 'uSunColor'), world.sunColor);
  gl.uniform3fv(gl.getUniformLocation(wp, 'uFogColor'), world.skyFogColor);
  gl.uniform1f(gl.getUniformLocation(wp, 'uFogDensity'), world.hazeDensity);

  drawWorldMesh(gl, wp, renderer.meshes.terrain, ident);
  drawWorldMesh(gl, wp, renderer.meshes.runway, ident);
  drawWorldMesh(gl, wp, renderer.meshes.town, ident);
  drawWorldMesh(gl, wp, renderer.meshes.forest, ident);
  drawWorldMesh(gl, wp, renderer.meshes.clouds, mat4Translate(Math.sin(time * 0.015) * 40, 0, 0));

  // Dynamic PAPI approach glideslope lights beside RWY 02 (3-degree ideal path).
  const rw = window.ECC.RUNWAY_SPEC;
  const distToPapi = Math.max(40, aircraft.z - rw.papiZ);
  const slopeAngle = Math.atan2(Math.max(0, aircraft.y - rw.elevation), distToPapi);
  const slopeDeg = radToDeg(slopeAngle);
  for (let i = 0; i < 4; i++) {
    const threshold = 2.5 + i * 0.35;
    const isWhite = slopeDeg > threshold;
    const pMat = mat4Translate(rw.papiX - i * 4.5, rw.elevation + 1.5, rw.papiZ);
    drawWorldMesh(gl, wp, isWhite ? renderer.meshes.papiWhite : renderer.meshes.papiRed, pMat);
  }

  // 3. Mission mail rings.
  for (let i = 0; i < mission.rings.length; i++) {
    const rg = mission.rings[i];
    const isActive = !mission.allRingsDone && i === mission.targetRingIndex;
    const spin = isActive ? Math.sin(time * 2.2) * 0.14 : 0;
    const scalePulse = isActive ? 1.0 + Math.sin(time * 4.2) * 0.045 : 1.0;
    const rm = mat4Multiply(
      mat4Multiply(mat4Translate(rg.x, rg.y, rg.z), mat4RotateY(-rg.heading + spin)),
      mat4Scale(scalePulse, scalePulse, scalePulse)
    );
    if (rg.cleared) {
      drawWorldMesh(gl, wp, renderer.meshes.ringCleared, rm);
    } else if (isActive) {
      drawWorldMesh(gl, wp, renderer.meshes.ringActive, rm);
    } else {
      drawWorldMesh(gl, wp, renderer.meshes.ringNext, rm);
    }
  }

  // 4. Sculpted EC-7 Lantern aircraft (hidden only when inside cockpit seat to avoid clipping).
  const planeMat = mat4FromAircraftBasis(aircraft.x, aircraft.y, aircraft.z, aircraft.yaw, aircraft.pitch, aircraft.roll);
  if (camera.mode !== 1) {
    drawWorldMesh(gl, wp, renderer.meshes.planeAirframe, planeMat);
    if (aircraft.gearDown) {
      drawWorldMesh(gl, wp, renderer.meshes.planeGear, planeMat);
    }
    const propMat = mat4Multiply(
      mat4Multiply(planeMat, mat4Translate(0, 0.08, 0)),
      mat4Multiply(mat4RotateZ(aircraft.propAngle), mat4Translate(0, -0.08, 0))
    );
    drawWorldMesh(gl, wp, renderer.meshes.planeProp, propMat);
  }

  // 5. Shimmering golden-hour ocean and river water.
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const wtp = renderer.programs.waterProg;
  gl.useProgram(wtp);
  gl.uniformMatrix4fv(gl.getUniformLocation(wtp, 'uViewProj'), false, viewProj);
  gl.uniform3fv(gl.getUniformLocation(wtp, 'uCamPos'), camera.pos);
  gl.uniform3fv(gl.getUniformLocation(wtp, 'uSunDir'), world.sunDirection);
  gl.uniform3fv(gl.getUniformLocation(wtp, 'uSunColor'), world.sunColor);
  gl.uniform3fv(gl.getUniformLocation(wtp, 'uFogColor'), world.skyFogColor);
  gl.uniform1f(gl.getUniformLocation(wtp, 'uFogDensity'), world.hazeDensity);
  gl.uniform1f(gl.getUniformLocation(wtp, 'uTime'), time);
  const wtLoc = gl.getAttribLocation(wtp, 'aPos');
  gl.bindBuffer(gl.ARRAY_BUFFER, renderer.meshes.water.pos);
  gl.enableVertexAttribArray(wtLoc);
  gl.vertexAttribPointer(wtLoc, 3, gl.FLOAT, false, 0, 0);
  gl.drawArrays(gl.TRIANGLES, 0, renderer.meshes.water.count);

  // 6. Translucent volumetric effects (shadow, prop blur disc, lighthouse beam, wingtip trails, particles).
  gl.depthMask(false);
  const fxp = renderer.programs.fxProg;
  gl.useProgram(fxp);
  gl.uniformMatrix4fv(gl.getUniformLocation(fxp, 'uViewProj'), false, viewProj);

  // Aircraft ground shadow decal.
  if (camera.mode !== 1) {
    const shY = Math.max(
      window.ECC.RUNWAY_SPEC.elevation,
      window.ECC.sampleTerrainHeight(aircraft.x, aircraft.z)
    ) + 0.35;
    const altFade = clamp(1.0 - (aircraft.y - shY) / 140, 0.08, 0.85);
    const shScale = lerp(1.0, 2.2, clamp((aircraft.y - shY) / 120, 0, 1));
    const shMat = mat4Multiply(
      mat4Multiply(mat4Translate(aircraft.x, shY, aircraft.z), mat4RotateY(-aircraft.yaw)),
      mat4Scale(shScale, 1, shScale)
    );
    drawFxMesh(gl, fxp, renderer.meshes.groundShadow, shMat, altFade);
    drawFxMesh(gl, fxp, renderer.meshes.propDisc, planeMat, aircraft.engineOut ? 0.0 : 0.85);
  }

  // Additive glow passes for lighthouse sweep beam & wing landing cone.
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  const lh = window.ECC.LIGHTHOUSE_SPEC;
  const lhTop = Math.max(12, window.ECC.sampleTerrainHeight(lh.x, lh.z) - 2) + lh.height + 6;
  const beamRot = time * 0.65;
  drawFxMesh(gl, fxp, renderer.meshes.lighthouseBeam, mat4Multiply(mat4Translate(lh.x, lhTop, lh.z), mat4RotateY(beamRot)), 0.72);
  drawFxMesh(gl, fxp, renderer.meshes.lighthouseBeam, mat4Multiply(mat4Translate(lh.x, lhTop, lh.z), mat4RotateY(beamRot + Math.PI)), 0.72);

  if (aircraft.gearDown && camera.mode !== 1) {
    drawFxMesh(gl, fxp, renderer.meshes.landingBeam, mat4Multiply(planeMat, mat4Translate(0, 0.1, -3.5)), 0.52);
  }

  // Dynamic wingtip trails and ember particles.
  const dynPos = [];
  const dynCol = [];
  const rL = drawRibbon(gl, fxp, renderer.trailsLeft, [1.0, 0.84, 0.68], 0.34);
  if (rL) {
    dynPos.push.apply(dynPos, rL.pos);
    dynCol.push.apply(dynCol, rL.col);
  }
  const rR = drawRibbon(gl, fxp, renderer.trailsRight, [1.0, 0.84, 0.68], 0.34);
  if (rR) {
    dynPos.push.apply(dynPos, rR.pos);
    dynCol.push.apply(dynCol, rR.col);
  }
  for (let i = 0; i < renderer.particles.length; i++) {
    const p = renderer.particles[i];
    const s = p.size * (0.6 + p.life * 0.9);
    const a = clamp(p.life, 0, 1);
    dynPos.push(p.x - s, p.y - s, p.z, p.x + s, p.y - s, p.z, p.x, p.y + s, p.z);
    dynCol.push(p.color[0], p.color[1], p.color[2], a, p.color[0], p.color[1], p.color[2], a, p.color[0], p.color[1], p.color[2], a);
  }
  if (dynPos.length > 0) {
    gl.uniformMatrix4fv(gl.getUniformLocation(fxp, 'uModel'), false, ident);
    gl.uniform1f(gl.getUniformLocation(fxp, 'uAlphaScale'), 1.0);
    gl.bindBuffer(gl.ARRAY_BUFFER, renderer.dynPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dynPos), gl.DYNAMIC_DRAW);
    const pLoc = gl.getAttribLocation(fxp, 'aPos');
    gl.enableVertexAttribArray(pLoc);
    gl.vertexAttribPointer(pLoc, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, renderer.dynColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dynCol), gl.DYNAMIC_DRAW);
    const cLoc = gl.getAttribLocation(fxp, 'aColor');
    gl.enableVertexAttribArray(cLoc);
    gl.vertexAttribPointer(cLoc, 4, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLES, 0, dynPos.length / 3);
  }

  gl.depthMask(true);
  gl.disable(gl.BLEND);

  return viewProj;
}

window.ECC.createWebGLRenderer = createWebGLRenderer;
window.ECC.createCameraRig = createCameraRig;
window.ECC.updateCameraRig = updateCameraRig;
window.ECC.spawnRingBurst = spawnRingBurst;
window.ECC.spawnCrashSmoke = spawnCrashSmoke;
window.ECC.stepVisualEffects = stepVisualEffects;
window.ECC.renderScene = renderScene;
