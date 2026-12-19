// Ember Coast Courier — procedural 3D mesh builders for world, landmarks, aircraft, rings, and clouds.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function createMeshBuilder() {
  return {
    pos: [],
    norm: [],
    col: [],
    emi: [],
    spec: [],
    pushVertex(p, n, c, e, s) {
      this.pos.push(p[0], p[1], p[2]);
      this.norm.push(n[0], n[1], n[2]);
      this.col.push(c[0], c[1], c[2]);
      const ev = e || [0, 0, 0];
      this.emi.push(ev[0], ev[1], ev[2]);
      this.spec.push(s === undefined ? 0.1 : s);
    },
    addTri(a, b, c, color, emissive, spec) {
      const n = vec3Normalize(vec3Cross(vec3Sub(b, a), vec3Sub(c, a)));
      this.pushVertex(a, n, color, emissive, spec);
      this.pushVertex(b, n, color, emissive, spec);
      this.pushVertex(c, n, color, emissive, spec);
    },
    addQuad(a, b, c, d, color, emissive, spec) {
      this.addTri(a, b, c, color, emissive, spec);
      this.addTri(a, c, d, color, emissive, spec);
    },
    addBeam(p0, p1, radius, color, emissive, spec) {
      const dir = vec3Sub(p1, p0);
      const len = vec3Length(dir);
      if (len < 0.05) return;
      const fwd = vec3Scale(dir, 1 / len);
      const ref = Math.abs(fwd[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
      const side = vec3Scale(vec3Normalize(vec3Cross(fwd, ref)), radius);
      const up = vec3Scale(vec3Normalize(vec3Cross(side, fwd)), radius);
      const v00 = vec3Add(vec3Sub(p0, side), vec3Scale(up, -1));
      const v10 = vec3Add(vec3Add(p0, side), vec3Scale(up, -1));
      const v11 = vec3Add(vec3Add(p0, side), up);
      const v01 = vec3Add(vec3Sub(p0, side), up);
      const w00 = vec3Add(vec3Sub(p1, side), vec3Scale(up, -1));
      const w10 = vec3Add(vec3Add(p1, side), vec3Scale(up, -1));
      const w11 = vec3Add(vec3Add(p1, side), up);
      const w01 = vec3Add(vec3Sub(p1, side), up);
      this.addQuad(v01, v11, w11, w01, color, emissive, spec);
      this.addQuad(v10, v00, w00, w10, color, emissive, spec);
      this.addQuad(v11, v10, w10, w11, color, emissive, spec);
      this.addQuad(v00, v01, w01, w00, color, emissive, spec);
    },
    addBox(cx, cy, cz, sx, sy, sz, color, emissive, spec, rotY) {
      const hx = sx * 0.5;
      const hy = sy * 0.5;
      const hz = sz * 0.5;
      const cosR = Math.cos(rotY || 0);
      const sinR = Math.sin(rotY || 0);
      const tx = (lx, ly, lz) => [
        cx + lx * cosR - lz * sinR,
        cy + ly,
        cz + lx * sinR + lz * cosR,
      ];
      const p000 = tx(-hx, -hy, -hz);
      const p100 = tx(hx, -hy, -hz);
      const p110 = tx(hx, hy, -hz);
      const p010 = tx(-hx, hy, -hz);
      const p001 = tx(-hx, -hy, hz);
      const p101 = tx(hx, -hy, hz);
      const p111 = tx(hx, hy, hz);
      const p011 = tx(-hx, hy, hz);
      this.addQuad(p001, p101, p111, p011, color, emissive, spec);
      this.addQuad(p100, p000, p010, p110, color, emissive, spec);
      this.addQuad(p011, p111, p110, p010, color, emissive, spec);
      this.addQuad(p000, p100, p101, p001, color, emissive, spec);
      this.addQuad(p101, p100, p110, p111, color, emissive, spec);
      this.addQuad(p000, p001, p011, p010, color, emissive, spec);
    },
    addCylinderY(cx, y0, y1, cz, rBottom, rTop, segs, color, emissive, spec, cap) {
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const b0 = [cx + Math.cos(a0) * rBottom, y0, cz + Math.sin(a0) * rBottom];
        const b1 = [cx + Math.cos(a1) * rBottom, y0, cz + Math.sin(a1) * rBottom];
        const t1 = [cx + Math.cos(a1) * rTop, y1, cz + Math.sin(a1) * rTop];
        const t0 = [cx + Math.cos(a0) * rTop, y1, cz + Math.sin(a0) * rTop];
        this.addQuad(b0, b1, t1, t0, color, emissive, spec);
        if (cap && rTop > 0.01) {
          this.addTri([cx, y1, cz], t0, t1, color, emissive, spec);
        }
      }
    },
    addCylinderZ(cx, cy, z0, z1, r0, r1, segs, color, emissive, spec, caps) {
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const p0 = [cx + Math.cos(a0) * r0, cy + Math.sin(a0) * r0, z0];
        const p1 = [cx + Math.cos(a1) * r0, cy + Math.sin(a1) * r0, z0];
        const p2 = [cx + Math.cos(a1) * r1, cy + Math.sin(a1) * r1, z1];
        const p3 = [cx + Math.cos(a0) * r1, cy + Math.sin(a0) * r1, z1];
        this.addQuad(p0, p1, p2, p3, color, emissive, spec);
        if (caps) {
          if (r0 > 0.01) this.addTri([cx, cy, z0], p1, p0, color, emissive, spec);
          if (r1 > 0.01) this.addTri([cx, cy, z1], p3, p2, color, emissive, spec);
        }
      }
    },
    addSphere(cx, cy, cz, rx, ry, rz, latSegs, lonSegs, color, emissive, spec, smooth) {
      for (let la = 0; la < latSegs; la++) {
        const t0 = (la / latSegs) * Math.PI;
        const t1 = ((la + 1) / latSegs) * Math.PI;
        for (let lo = 0; lo < lonSegs; lo++) {
          const p0 = (lo / lonSegs) * Math.PI * 2;
          const p1 = ((lo + 1) / lonSegs) * Math.PI * 2;
          const v = (t, p) => [
            cx + Math.sin(t) * Math.cos(p) * rx,
            cy + Math.cos(t) * ry,
            cz + Math.sin(t) * Math.sin(p) * rz,
          ];
          const a = v(t0, p0);
          const b = v(t1, p0);
          const c = v(t1, p1);
          const d = v(t0, p1);
          if (smooth) {
            const sn = (pt) => vec3Normalize([(pt[0] - cx) / rx, (pt[1] - cy) / ry, (pt[2] - cz) / rz]);
            this.pushVertex(a, sn(a), color, emissive, spec);
            this.pushVertex(b, sn(b), color, emissive, spec);
            this.pushVertex(c, sn(c), color, emissive, spec);
            this.pushVertex(a, sn(a), color, emissive, spec);
            this.pushVertex(c, sn(c), color, emissive, spec);
            this.pushVertex(d, sn(d), color, emissive, spec);
          } else {
            this.addQuad(a, b, c, d, color, emissive, spec);
          }
        }
      }
    },
    toBuffers() {
      return {
        positions: new Float32Array(this.pos),
        normals: new Float32Array(this.norm),
        colors: new Float32Array(this.col),
        emissives: new Float32Array(this.emi),
        specs: new Float32Array(this.spec),
        count: this.pos.length / 3,
      };
    },
  };
}

function buildSkyDomeMesh() {
  const pos = [];
  const latSegs = 20;
  const lonSegs = 32;
  const push = (t, p) => {
    pos.push(Math.sin(t) * Math.cos(p), Math.cos(t), Math.sin(t) * Math.sin(p));
  };
  for (let la = 0; la < latSegs; la++) {
    const t0 = (la / latSegs) * Math.PI;
    const t1 = ((la + 1) / latSegs) * Math.PI;
    for (let lo = 0; lo < lonSegs; lo++) {
      const p0 = (lo / lonSegs) * Math.PI * 2;
      const p1 = ((lo + 1) / lonSegs) * Math.PI * 2;
      push(t0, p0);
      push(t0, p1);
      push(t1, p1);
      push(t0, p0);
      push(t1, p1);
      push(t1, p0);
    }
  }
  return { positions: new Float32Array(pos), count: pos.length / 3 };
}

function buildTerrainMesh() {
  const w = window.ECC.WORLD_CONFIG;
  const segs = w.gridSegments;
  const half = w.halfSize;
  const step = w.size / segs;

  const hGrid = [];
  const nGrid = [];
  const cGrid = [];
  for (let gz = 0; gz <= segs; gz++) {
    const rowH = [];
    const rowN = [];
    const rowC = [];
    const z = -half + gz * step;
    for (let gx = 0; gx <= segs; gx++) {
      const x = -half + gx * step;
      const y = window.ECC.sampleTerrainHeight(x, z);
      const n = window.ECC.sampleTerrainNormal(x, z);
      const rv = window.ECC.sampleRiverFactor(x, z);
      const c = window.ECC.sampleBiomeColor(x, y, z, n[1], rv);
      rowH.push(y);
      rowN.push(n);
      rowC.push(c);
    }
    hGrid.push(rowH);
    nGrid.push(rowN);
    cGrid.push(rowC);
  }

  const pos = [];
  const norm = [];
  const col = [];
  const emi = [];
  const spec = [];
  const pushV = (gx, gz) => {
    const x = -half + gx * step;
    const z = -half + gz * step;
    const y = hGrid[gz][gx];
    const n = nGrid[gz][gx];
    const c = cGrid[gz][gx];
    pos.push(x, y, z);
    norm.push(n[0], n[1], n[2]);
    col.push(c[0], c[1], c[2]);
    emi.push(0, 0, 0);
    spec.push(y > 205 ? 0.25 : 0.04);
  };

  for (let gz = 0; gz < segs; gz++) {
    for (let gx = 0; gx < segs; gx++) {
      pushV(gx, gz);
      pushV(gx, gz + 1);
      pushV(gx + 1, gz + 1);
      pushV(gx, gz);
      pushV(gx + 1, gz + 1);
      pushV(gx + 1, gz);
    }
  }
  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(norm),
    colors: new Float32Array(col),
    emissives: new Float32Array(emi),
    specs: new Float32Array(spec),
    count: pos.length / 3,
  };
}

function buildWaterMesh() {
  const half = window.ECC.WORLD_CONFIG.halfSize + 1000;
  const segs = 68;
  const step = (half * 2) / segs;
  const pos = [];
  const push = (x, z) => {
    pos.push(x, window.ECC.WORLD_CONFIG.seaLevel, z);
  };
  for (let gz = 0; gz < segs; gz++) {
    const z0 = -half + gz * step;
    const z1 = z0 + step;
    for (let gx = 0; gx < segs; gx++) {
      const x0 = -half + gx * step;
      const x1 = x0 + step;
      push(x0, z0);
      push(x0, z1);
      push(x1, z1);
      push(x0, z0);
      push(x1, z1);
      push(x1, z0);
    }
  }
  return { positions: new Float32Array(pos), count: pos.length / 3 };
}

function buildRunwayMesh() {
  const mb = createMeshBuilder();
  const r = window.ECC.RUNWAY_SPEC;
  const y = r.elevation + 0.14;
  const asphalt = [0.16, 0.17, 0.21];
  const shoulder = [0.24, 0.23, 0.20];
  const white = [0.92, 0.90, 0.84];
  const amberGlow = [1.0, 0.72, 0.28];
  const greenGlow = [0.22, 1.0, 0.56];
  const redGlow = [1.0, 0.28, 0.20];

  // Gravel shoulder apron + dark asphalt runway strip.
  mb.addBox(r.centerX, r.elevation + 0.04, r.centerZ, r.width + 16, 0.18, r.length + 34, shoulder, null, 0.05);
  mb.addBox(r.centerX, y, r.centerZ, r.width, 0.22, r.length, asphalt, null, 0.18);

  // Threshold zebra piano keys (both ends).
  for (let i = -3; i <= 3; i++) {
    const kx = r.centerX + i * 4.4;
    mb.addBox(kx, y + 0.13, r.thresholdSouthZ - 16, 2.2, 0.06, 22, white, null, 0.1);
    mb.addBox(kx, y + 0.13, r.thresholdNorthZ + 16, 2.2, 0.06, 22, white, null, 0.1);
  }
  // Centerline dashes.
  for (let z = r.thresholdNorthZ + 44; z <= r.thresholdSouthZ - 44; z += 28) {
    mb.addBox(r.centerX, y + 0.13, z, 1.2, 0.06, 13, white, null, 0.1);
  }

  // Runway edge beacon lights (lit warm amber/white) & green/red threshold bars.
  for (let z = r.thresholdNorthZ; z <= r.thresholdSouthZ; z += 36) {
    mb.addBox(r.centerX - r.width * 0.5 - 1.5, y + 0.65, z, 1.1, 1.3, 1.1, [0.25, 0.25, 0.3], null, 0.2);
    mb.addSphere(r.centerX - r.width * 0.5 - 1.5, y + 1.5, z, 0.9, 0.9, 0.9, 5, 6, amberGlow, [1.25, 0.85, 0.32], 0.3);
    mb.addBox(r.centerX + r.width * 0.5 + 1.5, y + 0.65, z, 1.1, 1.3, 1.1, [0.25, 0.25, 0.3], null, 0.2);
    mb.addSphere(r.centerX + r.width * 0.5 + 1.5, y + 1.5, z, 0.9, 0.9, 0.9, 5, 6, amberGlow, [1.25, 0.85, 0.32], 0.3);
  }
  for (let i = -3; i <= 3; i++) {
    const lx = r.centerX + i * 5.2;
    mb.addSphere(lx, y + 1.2, r.thresholdSouthZ + 2, 0.85, 0.85, 0.85, 4, 6, greenGlow, [0.35, 1.25, 0.62], 0.3);
    mb.addSphere(lx, y + 1.2, r.thresholdNorthZ - 2, 0.85, 0.85, 0.85, 4, 6, redGlow, [1.25, 0.26, 0.18], 0.3);
  }

  // Approach guide lights leading into RWY 02 from the south.
  for (let step = 1; step <= 5; step++) {
    const az = r.thresholdSouthZ + step * 34;
    const ay = Math.max(window.ECC.sampleTerrainHeight(r.centerX, az), r.elevation - 2) + 2.2;
    mb.addSphere(r.centerX, ay, az, 1.25, 1.25, 1.25, 4, 6, [1.0, 0.85, 0.6], [1.4, 1.05, 0.55], 0.2);
  }

  // Corrugated hangar with warm glowing interior bay door.
  mb.addBox(r.hangarX, r.elevation + 8, r.hangarZ, 30, 16, 26, [0.58, 0.55, 0.52], null, 0.25);
  mb.addBox(r.hangarX, r.elevation + 16.8, r.hangarZ, 33, 2.2, 29, [0.46, 0.22, 0.18], null, 0.2);
  mb.addBox(r.hangarX - 15.1, r.elevation + 6.0, r.hangarZ, 0.6, 10, 17, [1.0, 0.72, 0.34], [1.1, 0.68, 0.22], 0.1);

  // Airfield control tower with glowing teal glass cab and rotating amber beacon top.
  mb.addBox(r.towerX, r.elevation + 15, r.towerZ, 9, 30, 9, [0.76, 0.73, 0.68], null, 0.15);
  mb.addBox(r.towerX, r.elevation + 32, r.towerZ, 13, 6, 13, [0.35, 0.78, 0.88], [0.4, 0.95, 1.05], 0.8);
  mb.addBox(r.towerX, r.elevation + 36, r.towerZ, 14.5, 2, 14.5, [0.22, 0.25, 0.30], null, 0.3);
  mb.addSphere(r.towerX, r.elevation + 39, r.towerZ, 1.5, 1.5, 1.5, 5, 6, amberGlow, [1.6, 0.9, 0.2], 0.3);

  // Tapered orange-and-white striped windsock mast.
  mb.addCylinderY(r.windsockX, r.elevation, r.elevation + 11.5, r.windsockZ, 0.32, 0.22, 6, [0.80, 0.80, 0.84], null, 0.3, true);
  mb.addBeam([r.windsockX, r.elevation + 11.2, r.windsockZ], [r.windsockX + 2.2, r.elevation + 10.9, r.windsockZ], 0.82, [0.96, 0.32, 0.14], [0.22, 0.05, 0.01], 0.1);
  mb.addBeam([r.windsockX + 2.2, r.elevation + 10.9, r.windsockZ], [r.windsockX + 4.1, r.elevation + 10.6, r.windsockZ], 0.66, [0.96, 0.94, 0.90], null, 0.1);
  mb.addBeam([r.windsockX + 4.1, r.elevation + 10.6, r.windsockZ], [r.windsockX + 5.8, r.elevation + 10.2, r.windsockZ], 0.46, [0.96, 0.32, 0.14], [0.22, 0.05, 0.01], 0.1);

  return mb.toBuffers();
}

function buildTownAndLandmarksMesh(landmarks) {
  const mb = createMeshBuilder();
  const winGlow = [1.0, 0.74, 0.32];
  const winEmi = [1.25, 0.82, 0.26];

  // Harbor town buildings with pitched roofs and lit evening windows.
  for (let i = 0; i < landmarks.buildings.length; i++) {
    const b = landmarks.buildings[i];
    mb.addBox(b.x, b.y + b.h * 0.5, b.z, b.w, b.h, b.d, b.wallColor, null, 0.08, b.rotY);
    if (b.pitched) {
      mb.addBox(b.x, b.y + b.h + 1.8, b.z, b.w + 1.6, 3.4, b.d + 1.6, b.roofColor, null, 0.12, b.rotY);
      mb.addBox(b.x, b.y + b.h + 3.9, b.z, b.w * 0.62, 2.2, b.d + 1.0, b.roofColor, null, 0.12, b.rotY);
    } else {
      mb.addBox(b.x, b.y + b.h + 0.8, b.z, b.w + 0.8, 1.6, b.d + 0.8, b.roofColor, null, 0.18, b.rotY);
    }
    // Glowing window bands wrapping front/back/sides.
    const rows = b.h > 18 ? 3 : b.h > 11 ? 2 : 1;
    for (let r = 0; r < rows; r++) {
      if ((b.litSeed + r * 0.37) % 1 < 0.22) continue;
      const wy = b.y + 4.0 + r * 5.2;
      if (wy < b.y + b.h - 2) {
        mb.addBox(b.x, wy, b.z, b.w + 0.35, 1.6, b.d * 0.62, winGlow, winEmi, 0.4, b.rotY);
        mb.addBox(b.x, wy, b.z, b.w * 0.62, 1.6, b.d + 0.35, winGlow, winEmi, 0.4, b.rotY);
      }
    }
  }

  // Wooden harbor piers with warm dock bollards.
  for (let i = 0; i < landmarks.piers.length; i++) {
    const p = landmarks.piers[i];
    mb.addBox(p.x, p.y, p.z, p.length, 1.2, p.width, [0.36, 0.26, 0.19], null, 0.08);
    mb.addSphere(p.x - p.length * 0.46, p.y + 2.4, p.z, 0.9, 0.9, 0.9, 4, 5, winGlow, [1.4, 0.88, 0.30], 0.2);
  }

  // Anchored sailboats catching golden twilight light.
  for (let i = 0; i < landmarks.boats.length; i++) {
    const bt = landmarks.boats[i];
    const s = bt.scale;
    mb.addBox(bt.x, bt.y + 0.8 * s, bt.z, 5.2 * s, 1.6 * s, 12 * s, [0.92, 0.90, 0.86], null, 0.35, bt.rotY);
    mb.addBox(bt.x, bt.y + 2.2 * s, bt.z, 3.0 * s, 1.8 * s, 4.6 * s, [1.0, 0.78, 0.42], [0.85, 0.55, 0.18], 0.3, bt.rotY);
    mb.addCylinderY(bt.x, bt.y + 2.2 * s, bt.y + 13 * s, bt.z, 0.22 * s, 0.12 * s, 5, [0.75, 0.73, 0.70], null, 0.3, false);
    mb.addBox(bt.x, bt.y + 8.0 * s, bt.z - 2.1 * s, 0.35 * s, 8.6 * s, 4.2 * s, [0.98, 0.90, 0.76], [0.14, 0.10, 0.06], 0.08, bt.rotY);
  }

  // Red steel arch bridge spanning the river estuary with smooth parabolic trusses.
  const br = window.ECC.BRIDGE_SPEC;
  const bridgeRed = [0.78, 0.23, 0.17];
  const cableCol = [0.88, 0.84, 0.78];
  const deckCol = [0.19, 0.21, 0.26];
  mb.addBox(br.x, br.deckY, br.z, br.width, 2.6, br.length, deckCol, null, 0.22);
  mb.addBox(br.x, br.deckY + 1.45, br.z, 0.9, 0.15, br.length - 8, [0.95, 0.82, 0.42], [0.22, 0.18, 0.06], 0.1);
  // Concrete abutment piers anchoring into estuary banks.
  mb.addBox(br.x, 7.5, br.z - 98, 26, 28, 16, [0.56, 0.54, 0.50], null, 0.08);
  mb.addBox(br.x, 7.5, br.z + 98, 26, 28, 16, [0.56, 0.54, 0.50], null, 0.08);
  // Twin smooth arched chords + cross bracing + vertical suspender cables + warm amber deck lamps.
  const segs = 18;
  for (let side = -1; side <= 1; side += 2) {
    const sx = br.x + side * (br.width * 0.46);
    for (let s = 0; s < segs; s++) {
      const t0 = -1 + (s / segs) * 2;
      const t1 = -1 + ((s + 1) / segs) * 2;
      const z0 = br.z + t0 * (br.length * 0.42);
      const z1 = br.z + t1 * (br.length * 0.42);
      const y0 = br.deckY + (1 - t0 * t0) * 42;
      const y1 = br.deckY + (1 - t1 * t1) * 42;
      mb.addBeam([sx, y0, z0], [sx, y1, z1], 1.55, bridgeRed, [0.10, 0.02, 0.01], 0.42);
      if (s % 2 === 1) {
        mb.addBeam([sx, br.deckY + 1.0, z0], [sx, y0, z0], 0.36, cableCol, null, 0.45);
        mb.addSphere(sx, br.deckY + 3.4, z0, 0.9, 0.9, 0.9, 4, 5, winGlow, [1.5, 0.92, 0.30], 0.25);
        if (side === -1 && y0 > br.deckY + 22) {
          const sxR = br.x + br.width * 0.46;
          mb.addBeam([sx, y0, z0], [sxR, y0, z0], 0.65, bridgeRed, null, 0.4);
        }
      }
    }
  }

  // Iconic red-and-white striped coastal lighthouse on the rocky headland.
  const lh = window.ECC.LIGHTHOUSE_SPEC;
  const lhBaseY = Math.max(12, window.ECC.sampleTerrainHeight(lh.x, lh.z) - 2);
  const bands = 5;
  const bandH = lh.height / bands;
  for (let b = 0; b < bands; b++) {
    const t0 = b / bands;
    const t1 = (b + 1) / bands;
    const r0 = lerp(lh.radius, lh.radius * 0.58, t0);
    const r1 = lerp(lh.radius, lh.radius * 0.58, t1);
    const col = b % 2 === 0 ? [0.94, 0.91, 0.86] : [0.80, 0.22, 0.18];
    mb.addCylinderY(lh.x, lhBaseY + b * bandH, lhBaseY + (b + 1) * bandH, lh.z, r0, r1, 14, col, null, 0.22, false);
  }
  const topY = lhBaseY + lh.height;
  mb.addCylinderY(lh.x, topY, topY + 2.2, lh.z, lh.radius * 0.78, lh.radius * 0.78, 14, [0.22, 0.24, 0.28], null, 0.3, true);
  mb.addCylinderY(lh.x, topY + 2.2, topY + 10.5, lh.z, lh.radius * 0.52, lh.radius * 0.52, 12, [1.0, 0.86, 0.45], [2.2, 1.55, 0.65], 0.6, true);
  mb.addCylinderY(lh.x, topY + 10.5, topY + 17.5, lh.z, lh.radius * 0.62, 0.4, 12, [0.76, 0.20, 0.16], null, 0.35, true);
  // Keeper's cottage beside lighthouse.
  mb.addBox(lh.x + 19, lhBaseY + 4.5, lh.z + 6, 16, 9, 13, [0.90, 0.86, 0.78], null, 0.1);
  mb.addBox(lh.x + 19, lhBaseY + 10.2, lh.z + 6, 17.6, 2.8, 14.6, [0.74, 0.22, 0.18], null, 0.14);
  mb.addBox(lh.x + 19, lhBaseY + 4.5, lh.z + 12.6, 8, 2.2, 0.6, winGlow, winEmi, 0.2);

  return mb.toBuffers();
}

function buildPineForestMesh(landmarks) {
  const mb = createMeshBuilder();
  for (let i = 0; i < landmarks.trees.length; i++) {
    const t = landmarks.trees[i];
    const h = t.height;
    const r = t.radius;
    mb.addCylinderY(t.x, t.y, t.y + h * 0.3, t.z, r * 0.2, r * 0.14, 5, [0.30, 0.20, 0.14], null, 0.02, false);
    const greenA = [0.11 + t.tint * 0.06, 0.24 + t.tint * 0.09, 0.14 + t.tint * 0.04];
    const greenB = [0.15 + t.tint * 0.07, 0.31 + t.tint * 0.09, 0.16 + t.tint * 0.04];
    const greenC = [0.21 + t.tint * 0.08, 0.37 + t.tint * 0.10, 0.19 + t.tint * 0.05];
    mb.addCylinderY(t.x, t.y + h * 0.24, t.y + h * 0.62, t.z, r * 1.05, 0.1, 6, greenA, null, 0.03, false);
    mb.addCylinderY(t.x, t.y + h * 0.48, t.y + h * 0.84, t.z, r * 0.82, 0.1, 6, greenB, null, 0.03, false);
    mb.addCylinderY(t.x, t.y + h * 0.68, t.y + h * 1.05, t.z, r * 0.56, 0.08, 6, greenC, null, 0.04, false);
  }
  return mb.toBuffers();
}

function buildAircraftParts() {
  // Sculpted EC-7 Lantern coastal mailplane — nose faces -Z, wingspan along X, tail at +Z.
  const airframe = createMeshBuilder();
  const vermilion = [0.84, 0.22, 0.16];
  const cream = [0.95, 0.88, 0.74];
  const slate = [0.22, 0.25, 0.32];
  const brass = [0.82, 0.64, 0.32];
  const glass = [0.18, 0.34, 0.46];

  // Tapered sculpted fuselage sections.
  airframe.addCylinderZ(0, 0.08, -3.5, -2.1, 0.92, 1.08, 12, brass, null, 0.72, true);
  airframe.addCylinderZ(0, 0.08, -2.1, 0.2, 1.08, 1.06, 12, vermilion, null, 0.55, false);
  airframe.addCylinderZ(0, 0.12, 0.2, 2.2, 1.06, 0.76, 12, cream, null, 0.48, false);
  airframe.addCylinderZ(0, 0.18, 2.2, 4.1, 0.76, 0.36, 10, vermilion, null, 0.5, true);

  // Cream livery racing stripes & glowing brass mail emblem box along mid fuselage.
  airframe.addBox(0, -0.02, 0.9, 2.2, 0.30, 1.9, cream, null, 0.42);
  airframe.addBox(0, 0.22, -2.85, 0.6, 0.22, 1.05, slate, null, 0.65);

  // Sculpted high-visibility main wings with subtle dihedral and ivory tips.
  for (let side = -1; side <= 1; side += 2) {
    // Inner wing box
    airframe.addBox(side * 2.4, 0.42, -0.55, 3.6, 0.26, 2.05, cream, null, 0.45, 0);
    // Outer wing taper
    airframe.addBox(side * 4.85, 0.52, -0.35, 1.75, 0.20, 1.55, vermilion, null, 0.48, side * 0.08);
    // Wing struts bracing cabin
    airframe.addBox(side * 1.45, -0.18, -0.65, 0.16, 1.35, 0.22, slate, null, 0.45, 0);
    // Glowing wingtip navigation lights (Red Port -X, Green Starboard +X)
    const tipColor = side < 0 ? [1.0, 0.22, 0.18] : [0.22, 1.0, 0.55];
    const tipEmit = side < 0 ? [2.2, 0.35, 0.22] : [0.35, 2.2, 0.95];
    airframe.addSphere(side * 5.75, 0.55, -0.3, 0.24, 0.24, 0.28, 6, 8, tipColor, tipEmit, 0.6);
  }

  // Horizontal stabilizer & vertical tail fin with mail courier emblem glow strip.
  airframe.addBox(0, 0.45, 3.55, 4.1, 0.18, 1.15, cream, null, 0.45);
  airframe.addBox(0, 1.25, 3.55, 0.22, 1.75, 1.38, vermilion, null, 0.5);
  airframe.addBox(0, 1.72, 3.45, 0.28, 0.35, 1.18, cream, null, 0.4);
  // White tail anti-collision beacon.
  airframe.addSphere(0, 2.18, 3.92, 0.19, 0.19, 0.19, 5, 6, [1.0, 0.96, 0.85], [2.4, 2.2, 1.6], 0.5);

  // Greenhouse cockpit glass canopy and framing.
  airframe.addSphere(0, 0.92, -0.25, 0.84, 0.68, 1.68, 8, 12, glass, [0.18, 0.30, 0.44], 0.95);
  // Illuminated amber & cyan avionics cockpit instrument panel glowing clearly inside the canopy!
  airframe.addBox(0, 0.88, -1.02, 1.12, 0.42, 0.24, [0.12, 0.15, 0.20], null, 0.2);
  airframe.addBox(-0.34, 0.90, -0.88, 0.32, 0.20, 0.10, [0.25, 0.95, 1.0], [0.55, 1.95, 2.3], 0.8);
  airframe.addBox(0.0, 0.90, -0.88, 0.30, 0.22, 0.10, [1.0, 0.72, 0.26], [2.2, 1.35, 0.38], 0.8);
  airframe.addBox(0.34, 0.90, -0.88, 0.26, 0.18, 0.10, [0.35, 1.0, 0.62], [0.55, 1.95, 0.95], 0.8);
  // Pilot silhouette shoulders & helmet inside canopy.
  airframe.addBox(0, 0.78, 0.08, 0.58, 0.45, 0.36, [0.22, 0.16, 0.12], null, 0.15);
  airframe.addSphere(0, 1.18, 0.08, 0.24, 0.26, 0.24, 6, 8, [0.92, 0.85, 0.72], null, 0.3);

  // Twin bright amber/warm-white landing lamps on leading edge wing roots.
  airframe.addSphere(-1.15, 0.36, -1.55, 0.20, 0.18, 0.16, 5, 6, [1.0, 0.94, 0.78], [2.5, 2.1, 1.4], 0.4);
  airframe.addSphere(1.15, 0.36, -1.55, 0.20, 0.18, 0.16, 5, 6, [1.0, 0.94, 0.78], [2.5, 2.1, 1.4], 0.4);

  // Retractable landing gear struts & rubber wheels.
  const gear = createMeshBuilder();
  for (let side = -1; side <= 1; side += 2) {
    gear.addBox(side * 1.38, -0.88, -1.05, 0.18, 1.5, 0.24, slate, null, 0.5);
    gear.addCylinderZ(side * 1.38, -1.62, -1.25, -0.85, 0.42, 0.42, 10, [0.10, 0.10, 0.12], null, 0.15, true);
    // Wheel fairing pant
    gear.addBox(side * 1.38, -1.50, -1.05, 0.36, 0.38, 1.15, vermilion, null, 0.45);
  }
  gear.addBox(0, -0.52, 3.65, 0.12, 0.72, 0.16, slate, null, 0.4);
  gear.addCylinderZ(0, -0.92, 3.52, 3.78, 0.22, 0.22, 8, [0.10, 0.10, 0.12], null, 0.15, true);

  // Spinning propeller blades + spinner cone.
  const prop = createMeshBuilder();
  prop.addCylinderZ(0, 0.08, -3.55, -4.18, 0.42, 0.08, 10, brass, null, 0.85, true);
  prop.addBox(0, 0.08, -3.72, 0.24, 3.4, 0.08, [0.16, 0.14, 0.14], null, 0.45);
  prop.addBox(0, 0.08, -3.72, 3.4, 0.24, 0.08, [0.16, 0.14, 0.14], null, 0.45);
  prop.addBox(0, 1.56, -3.72, 0.25, 0.36, 0.09, [0.98, 0.80, 0.24], [0.4, 0.28, 0.05], 0.35);
  prop.addBox(0, -1.40, -3.72, 0.25, 0.36, 0.09, [0.98, 0.80, 0.24], [0.4, 0.28, 0.05], 0.35);

  return {
    airframe: airframe.toBuffers(),
    gear: gear.toBuffers(),
    prop: prop.toBuffers(),
  };
}

function buildRingMesh(radius, tubeRadius, color, emissive) {
  const mb = createMeshBuilder();
  const segs = 28;
  const ringSides = 6;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    for (let j = 0; j < ringSides; j++) {
      const b0 = (j / ringSides) * Math.PI * 2;
      const b1 = ((j + 1) / ringSides) * Math.PI * 2;
      const pt = (a, b) => {
        const rr = radius + Math.cos(b) * tubeRadius;
        return [Math.cos(a) * rr, Math.sin(a) * rr, Math.sin(b) * tubeRadius];
      };
      mb.addQuad(pt(a0, b0), pt(a1, b0), pt(a1, b1), pt(a0, b1), color, emissive, 0.7);
    }
  }
  // Cardinal beacon chevron fins making each target ring unmistakable from afar.
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2;
    const fx = Math.cos(a) * (radius + tubeRadius * 1.4);
    const fy = Math.sin(a) * (radius + tubeRadius * 1.4);
    mb.addBox(fx, fy, 0, k % 2 === 0 ? 7.5 : 3.2, k % 2 === 0 ? 3.2 : 7.5, 4.0, color, emissive, 0.6);
  }
  return mb.toBuffers();
}

function buildCloudDeckMesh() {
  const mb = createMeshBuilder();
  const rng = createSeededRng(7741);
  // Smooth sunlit golden-hour cumulus decks with radial normals so clouds feel fluffy, never faceted.
  const cloudWarm = [1.0, 0.88, 0.78];
  const cloudEmi = [0.72, 0.44, 0.38];
  for (let i = 0; i < 15; i++) {
    const cx = -1450 + rng() * 2900;
    const cy = 325 + rng() * 140;
    const cz = -1500 + rng() * 2800;
    const puffs = 4 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      mb.addSphere(
        cx + (rng() - 0.5) * 165,
        cy + (rng() - 0.5) * 16,
        cz + (rng() - 0.5) * 100,
        66 + rng() * 68,
        12 + rng() * 11,
        42 + rng() * 48,
        8,
        12,
        cloudWarm,
        cloudEmi,
        0.0,
        true
      );
    }
  }
  return mb.toBuffers();
}

function buildLightBeamFxMesh(length, endRadius, rgb) {
  const pos = [];
  const col = [];
  const segs = 16;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    pos.push(0, 0, 0);
    col.push(rgb[0], rgb[1], rgb[2], 0.42);
    pos.push(Math.cos(a0) * endRadius, Math.sin(a0) * endRadius, -length);
    col.push(rgb[0], rgb[1], rgb[2], 0.0);
    pos.push(Math.cos(a1) * endRadius, Math.sin(a1) * endRadius, -length);
    col.push(rgb[0], rgb[1], rgb[2], 0.0);
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col), count: pos.length / 3 };
}

function buildGroundShadowFxMesh() {
  const pos = [];
  const col = [];
  const segs = 16;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    pos.push(0, 0, 0);
    col.push(0.05, 0.05, 0.08, 0.42);
    pos.push(Math.cos(a0) * 6.4, 0, Math.sin(a0) * 4.8);
    col.push(0.05, 0.05, 0.08, 0.0);
    pos.push(Math.cos(a1) * 6.4, 0, Math.sin(a1) * 4.8);
    col.push(0.05, 0.05, 0.08, 0.0);
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col), count: pos.length / 3 };
}

function buildPropDiscFxMesh() {
  const pos = [];
  const col = [];
  const segs = 20;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    pos.push(0, 0.08, -3.72);
    col.push(0.95, 0.88, 0.72, 0.16);
    pos.push(Math.cos(a0) * 1.72, 0.08 + Math.sin(a0) * 1.72, -3.72);
    col.push(0.95, 0.80, 0.48, 0.06);
    pos.push(Math.cos(a1) * 1.72, 0.08 + Math.sin(a1) * 1.72, -3.72);
    col.push(0.95, 0.80, 0.48, 0.06);
  }
  return { positions: new Float32Array(pos), colors: new Float32Array(col), count: pos.length / 3 };
}

window.ECC.createMeshBuilder = createMeshBuilder;
window.ECC.buildSkyDomeMesh = buildSkyDomeMesh;
window.ECC.buildTerrainMesh = buildTerrainMesh;
window.ECC.buildWaterMesh = buildWaterMesh;
window.ECC.buildRunwayMesh = buildRunwayMesh;
window.ECC.buildTownAndLandmarksMesh = buildTownAndLandmarksMesh;
window.ECC.buildPineForestMesh = buildPineForestMesh;
window.ECC.buildAircraftParts = buildAircraftParts;
window.ECC.buildRingMesh = buildRingMesh;
window.ECC.buildCloudDeckMesh = buildCloudDeckMesh;
window.ECC.buildLightBeamFxMesh = buildLightBeamFxMesh;
window.ECC.buildGroundShadowFxMesh = buildGroundShadowFxMesh;
window.ECC.buildPropDiscFxMesh = buildPropDiscFxMesh;
