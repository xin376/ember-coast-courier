// Ember Coast Courier — coastal, river canyon, alpine ridge, harbor town, and forest layout.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function sampleCoastlineX(z) {
  const base = -345 + Math.sin(z * 0.0021) * 95 + Math.sin(z * 0.0052 + 0.9) * 42;
  // Rocky southern headland jutting toward the lighthouse.
  const cape = -230 * Math.exp(-Math.pow((z + 615) / 145, 2));
  // Crescent cove recess west of the harbor town.
  const cove = 105 * Math.exp(-Math.pow((z + 240) / 170, 2));
  return base + cape + cove;
}

function sampleRiverCenterZ(x) {
  return -320 - Math.sin((x - 115) * 0.0031) * 140 - smoothstep(140, 1200, x) * 185;
}

function sampleRiverFactor(x, z) {
  if (x < -310) return 0;
  const rz = sampleRiverCenterZ(x);
  const width = lerp(84, 34, smoothstep(-160, 1080, x));
  const dist = Math.abs(z - rz);
  const westMask = smoothstep(-290, -140, x);
  const eastFade = 1 - smoothstep(680, 1180, x);
  return (1 - smoothstep(width * 0.25, width * 1.45, dist)) * westMask * eastFade;
}

function isNearRunway(x, z, padX, padZ) {
  const r = window.ECC.RUNWAY_SPEC;
  return Math.abs(x - r.centerX) < r.width * 0.5 + padX && Math.abs(z - r.centerZ) < r.length * 0.5 + padZ;
}

function sampleRawLandHeight(x, z) {
  const coastX = sampleCoastlineX(z);
  const inland = x - coastX;

  // Seabed profile dropping smoothly into deep bay water.
  if (inland < -28) {
    return clamp(-1.5 + inland * 0.04, -36, -1.5);
  }

  // Smooth beach rise to coastal meadow plateau.
  const shoreBlend = smoothstep(-28, 72, inland);
  let h = lerp(-2.2, 16.5, shoreBlend);

  // Rolling coastal hills.
  const meadowNoise = fbm2D(x * 0.0024 + 3.1, z * 0.0024 - 1.7, 4);
  const hillMask = smoothstep(55, 290, inland);
  h += hillMask * (meadowNoise - 0.34) * 58;

  // Rocky lighthouse headland peak.
  const dCape = Math.hypot((x + 540) / 130, (z + 620) / 120);
  if (dCape < 1.65) {
    h = Math.max(h, 24.5 * smoothstep(1.55, 0.3, dCape));
  }

  // Northern sea cliffs framing the bay.
  const northCliff = smoothstep(-760, -1120, z) * smoothstep(-20, 140, inland);
  h += northCliff * (48 + fbm2D(x * 0.005, z * 0.005, 3) * 52);

  // Dramatic snow-capped alpine spine along the eastern horizon.
  const ridgeDist = Math.abs(x - (860 + Math.sin(z * 0.0023) * 145));
  const ridgeMask = smoothstep(690, 80, ridgeDist);
  const peaks = ridgeNoise2D(x * 0.0022 - 4.2, z * 0.0022 + 2.8, 4);
  const shoulder = smoothstep(340, 860, x);
  h += ridgeMask * (115 + peaks * 255) + shoulder * (fbm2D(x * 0.0038, z * 0.0038, 3) * 44);

  // Carve winding river estuary and gentle mountain valley canyon.
  const river = sampleRiverFactor(x, z);
  if (river > 0.001) {
    const riverbed = lerp(-6.5, 2.5, smoothstep(120, 980, x));
    const softCarve = Math.pow(river, 0.72);
    h = lerp(h, Math.min(h, riverbed), softCarve * 0.96);
  }
  // Widen smooth valley walls around river so no sheer vertical cliff forms inside the alpine spine.
  const rzCenter = sampleRiverCenterZ(x);
  if (x > -80 && x < 1050) {
    const valleySlope = 1 - smoothstep(55, 245, Math.abs(z - rzCenter));
    const valleyFloor = lerp(8, 52, smoothstep(180, 960, x));
    h = lerp(h, Math.min(h, valleyFloor + Math.abs(z - rzCenter) * 0.42), valleySlope * 0.72);
  }

  // Flatten Lantern Field runway plateau cleanly with smooth aprons.
  const r = window.ECC.RUNWAY_SPEC;
  const rx = Math.abs(x - r.centerX);
  const rz = Math.abs(z - r.centerZ);
  const dx = Math.max(0, rx - (r.width * 0.5 + 34));
  const dz = Math.max(0, rz - (r.length * 0.5 + 54));
  const runwayDist = Math.hypot(dx, dz);
  const runwayFlat = 1 - smoothstep(0, 130, runwayDist);
  h = lerp(h, r.elevation, runwayFlat);

  // Flatten harbor town terrace east of the estuary mouth.
  const dTown = Math.hypot((x - 165) / 145, (z + 80) / 145);
  if (dTown < 1.35 && river < 0.25) {
    const townFlat = (1 - smoothstep(0.55, 1.3, dTown)) * (1 - river * 2.2);
    h = lerp(h, 15.2, clamp(townFlat, 0, 1));
  }

  return h;
}

function sampleTerrainHeight(x, z) {
  return sampleRawLandHeight(x, z);
}

function sampleTerrainNormal(x, z) {
  const e = 8.0;
  const hL = sampleTerrainHeight(x - e, z);
  const hR = sampleTerrainHeight(x + e, z);
  const hD = sampleTerrainHeight(x, z - e);
  const hU = sampleTerrainHeight(x, z + e);
  return vec3Normalize([hL - hR, 2.0 * e, hD - hU]);
}

function sampleBiomeColor(x, y, z, normalY, river) {
  const grain = (valueNoise2D(x * 0.045, z * 0.045) - 0.5) * 0.07;
  // Underwater seabed
  if (y < -0.5) return [0.11, 0.22, 0.27];
  // Warm golden sandy coast and estuary banks
  if (y < 6.5 || (river > 0.25 && y < 10.5)) {
    const wet = smoothstep(4.5, -0.2, y);
    return [lerp(0.76, 0.42, wet) + grain, lerp(0.61, 0.34, wet) + grain * 0.8, lerp(0.39, 0.24, wet)];
  }
  // Steep rocky basalt cliffs
  const slope = 1 - normalY;
  if (slope > 0.24) {
    const rock = smoothstep(0.24, 0.48, slope);
    return [lerp(0.34, 0.26, rock) + grain, lerp(0.31, 0.25, rock) + grain, lerp(0.34, 0.30, rock)];
  }
  // Rose-tinted twilight snow caps on the alpine spine
  if (y > 195 + valueNoise2D(x * 0.015, z * 0.015) * 28) {
    const snow = smoothstep(195, 245, y);
    return [lerp(0.46, 0.94, snow), lerp(0.41, 0.83, snow), lerp(0.46, 0.82, snow)];
  }
  // High rocky slate shoulders
  if (y > 118) {
    const alpine = smoothstep(118, 175, y);
    return [lerp(0.26, 0.41, alpine) + grain, lerp(0.34, 0.35, alpine) + grain, lerp(0.22, 0.38, alpine)];
  }
  // Sunlit olive-emerald coastal meadows and pine hills
  const forestTint = smoothstep(32, 95, y);
  return [
    lerp(0.31, 0.19, forestTint) + grain,
    lerp(0.45, 0.33, forestTint) + grain,
    lerp(0.21, 0.19, forestTint) + grain * 0.5,
  ];
}

function generateWorldLandmarks() {
  const rng = createSeededRng(20261219);
  const buildings = [];
  const boats = [];
  const piers = [];
  const trees = [];

  // Lantern Bay harbor town cluster between runway and river estuary.
  const townOriginX = 88;
  const townOriginZ = -135;
  const roofs = [
    [0.56, 0.25, 0.19],
    [0.32, 0.34, 0.40],
    [0.64, 0.39, 0.22],
    [0.24, 0.30, 0.34],
  ];
  const walls = [
    [0.86, 0.77, 0.64],
    [0.74, 0.68, 0.61],
    [0.82, 0.66, 0.54],
    [0.62, 0.66, 0.69],
  ];

  for (let gx = 0; gx < 6; gx++) {
    for (let gz = 0; gz < 7; gz++) {
      if (rng() < 0.22) continue;
      const bx = townOriginX + gx * 31 + (rng() - 0.5) * 10;
      const bz = townOriginZ + gz * 32 + (rng() - 0.5) * 10;
      if (isNearRunway(bx, bz, 55, 40)) continue;
      if (sampleRiverFactor(bx, bz) > 0.12) continue;
      const by = sampleTerrainHeight(bx, bz);
      if (by < 8.5 || by > 38) continue;
      buildings.push({
        x: bx,
        y: by,
        z: bz,
        w: 11 + rng() * 14,
        d: 11 + rng() * 15,
        h: 7 + rng() * (gx < 2 ? 22 : 12),
        rotY: (rng() - 0.5) * 0.25,
        wallColor: walls[Math.floor(rng() * walls.length)],
        roofColor: roofs[Math.floor(rng() * roofs.length)],
        pitched: rng() > 0.28,
        litSeed: rng(),
      });
    }
  }

  // Harbor piers jutting into the estuary & cove.
  for (let i = 0; i < 4; i++) {
    const pz = -210 + i * 54;
    const coast = sampleCoastlineX(pz);
    piers.push({ x: coast - 18, y: 2.2, z: pz, length: 58, width: 7.5 });
    boats.push({
      x: coast - 42 - rng() * 34,
      y: 0.2,
      z: pz + (rng() - 0.5) * 20,
      rotY: rng() * Math.PI * 2,
      scale: 0.85 + rng() * 0.45,
    });
  }
  // Extra anchored sailboats catching the sunset reflection in Lantern Bay.
  for (let i = 0; i < 8; i++) {
    const bz = -680 + rng() * 980;
    const bx = sampleCoastlineX(bz) - 95 - rng() * 240;
    boats.push({ x: bx, y: 0.2, z: bz, rotY: rng() * Math.PI * 2, scale: 0.9 + rng() * 0.55 });
  }

  // 420+ 3D evergreen pines distributed organically across hills and ridges.
  let attempts = 0;
  while (trees.length < 440 && attempts < 3600) {
    attempts++;
    const tx = -520 + rng() * 1650;
    const tz = -1180 + rng() * 2360;
    if (isNearRunway(tx, tz, 48, 52)) continue;
    if (Math.hypot(tx - 165, tz + 80) < 135) continue;
    if (sampleRiverFactor(tx, tz) > 0.14) continue;
    const ty = sampleTerrainHeight(tx, tz);
    if (ty < 9.5 || ty > 175) continue;
    const normal = sampleTerrainNormal(tx, tz);
    if (normal[1] < 0.72) continue;
    trees.push({
      x: tx,
      y: ty - 0.6,
      z: tz,
      height: 11 + rng() * 15,
      radius: 3.8 + rng() * 3.2,
      tint: rng(),
    });
  }

  return { buildings, piers, boats, trees };
}

window.ECC.sampleCoastlineX = sampleCoastlineX;
window.ECC.sampleRiverCenterZ = sampleRiverCenterZ;
window.ECC.sampleRiverFactor = sampleRiverFactor;
window.ECC.isNearRunway = isNearRunway;
window.ECC.sampleTerrainHeight = sampleTerrainHeight;
window.ECC.sampleTerrainNormal = sampleTerrainNormal;
window.ECC.sampleBiomeColor = sampleBiomeColor;
window.ECC.generateWorldLandmarks = generateWorldLandmarks;
