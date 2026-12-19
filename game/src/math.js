// Ember Coast Courier — deterministic math, vectors, matrices, and procedural noise.
(function (root) {
  root.ECC = root.ECC || {};
})(window);

function createSeededRng(seed) {
  let state = seed >>> 0;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

function radToDeg(rad) {
  return (rad * 180) / Math.PI;
}

function wrapAngle(rad) {
  let a = rad % (Math.PI * 2);
  if (a > Math.PI) a -= Math.PI * 2;
  if (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function headingDegFromYaw(yawRad) {
  // In world coordinates: -Z is North (0 deg), +X is East (90 deg).
  const deg = (radToDeg(yawRad) % 360 + 360) % 360;
  return deg;
}

function vec3(x, y, z) {
  return [x || 0, y || 0, z || 0];
}

function vec3Add(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function vec3Sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function vec3Scale(a, s) {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function vec3Dot(a, b) {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function vec3Cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function vec3Length(a) {
  return Math.hypot(a[0], a[1], a[2]);
}

function vec3Normalize(a) {
  const len = Math.hypot(a[0], a[1], a[2]);
  if (len < 1e-6) return [0, 1, 0];
  return [a[0] / len, a[1] / len, a[2] / len];
}

function mat4Identity() {
  const m = new Float32Array(16);
  m[0] = 1;
  m[5] = 1;
  m[10] = 1;
  m[15] = 1;
  return m;
}

function mat4Multiply(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    out[col * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[col * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[col * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[col * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4Perspective(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad * 0.5);
  const nf = 1.0 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

function mat4LookAt(eye, target, up) {
  const zAxis = vec3Normalize(vec3Sub(eye, target));
  const xAxis = vec3Normalize(vec3Cross(up, zAxis));
  const yAxis = vec3Cross(zAxis, xAxis);
  const m = new Float32Array(16);
  m[0] = xAxis[0];
  m[1] = yAxis[0];
  m[2] = zAxis[0];
  m[3] = 0;
  m[4] = xAxis[1];
  m[5] = yAxis[1];
  m[6] = zAxis[1];
  m[7] = 0;
  m[8] = xAxis[2];
  m[9] = yAxis[2];
  m[10] = zAxis[2];
  m[11] = 0;
  m[12] = -vec3Dot(xAxis, eye);
  m[13] = -vec3Dot(yAxis, eye);
  m[14] = -vec3Dot(zAxis, eye);
  m[15] = 1;
  return m;
}

function mat4Translate(x, y, z) {
  const m = mat4Identity();
  m[12] = x;
  m[13] = y;
  m[14] = z;
  return m;
}

function mat4Scale(sx, sy, sz) {
  const m = mat4Identity();
  m[0] = sx;
  m[5] = sy;
  m[10] = sz;
  return m;
}

function mat4RotateX(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const m = mat4Identity();
  m[5] = c;
  m[6] = s;
  m[9] = -s;
  m[10] = c;
  return m;
}

function mat4RotateY(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const m = mat4Identity();
  m[0] = c;
  m[2] = -s;
  m[8] = s;
  m[10] = c;
  return m;
}

function mat4RotateZ(rad) {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  const m = mat4Identity();
  m[0] = c;
  m[1] = s;
  m[4] = -s;
  m[5] = c;
  return m;
}

function mat4FromAircraftBasis(x, y, z, yawRad, pitchRad, rollRad) {
  // Yaw = 0 faces -Z; positive yaw turns right (+X); positive pitch noses up; positive roll banks right wing down.
  const t = mat4Translate(x, y, z);
  const ry = mat4RotateY(-yawRad);
  const rx = mat4RotateX(pitchRad);
  const rz = mat4RotateZ(-rollRad);
  return mat4Multiply(mat4Multiply(t, ry), mat4Multiply(rx, rz));
}

function aircraftForwardVector(yawRad, pitchRad) {
  const cp = Math.cos(pitchRad);
  return [
    Math.sin(yawRad) * cp,
    Math.sin(pitchRad),
    -Math.cos(yawRad) * cp,
  ];
}

function projectWorldToScreen(worldPos, viewProj, width, height) {
  const x = worldPos[0];
  const y = worldPos[1];
  const z = worldPos[2];
  const cx = viewProj[0] * x + viewProj[4] * y + viewProj[8] * z + viewProj[12];
  const cy = viewProj[1] * x + viewProj[5] * y + viewProj[9] * z + viewProj[13];
  const cz = viewProj[2] * x + viewProj[6] * y + viewProj[10] * z + viewProj[14];
  const cw = viewProj[3] * x + viewProj[7] * y + viewProj[11] * z + viewProj[15];
  if (cw <= 0.1) {
    return { x: (cx < 0 ? 1 : -1) * width, y: (cy > 0 ? 1 : -1) * height, behind: true, ndcZ: 2 };
  }
  const ndcX = cx / cw;
  const ndcY = cy / cw;
  return {
    x: (ndcX * 0.5 + 0.5) * width,
    y: (0.5 - ndcY * 0.5) * height,
    behind: false,
    ndcZ: cz / cw,
  };
}

function hash2D(ix, iz) {
  const h = Math.sin(ix * 127.1 + iz * 311.7) * 43758.5453123;
  return h - Math.floor(h);
}

function valueNoise2D(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2D(ix, iz);
  const b = hash2D(ix + 1, iz);
  const c = hash2D(ix, iz + 1);
  const d = hash2D(ix + 1, iz + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}

function fbm2D(x, z, octaves) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  const count = octaves || 4;
  for (let i = 0; i < count; i++) {
    value += amp * valueNoise2D(x * freq, z * freq);
    norm += amp;
    amp *= 0.5;
    freq *= 2.04;
  }
  return value / norm;
}

function ridgeNoise2D(x, z, octaves) {
  let value = 0;
  let amp = 0.55;
  let freq = 1;
  let norm = 0;
  const count = octaves || 4;
  for (let i = 0; i < count; i++) {
    const n = 1.0 - Math.abs(valueNoise2D(x * freq, z * freq) * 2.0 - 1.0);
    value += amp * n * n;
    norm += amp;
    amp *= 0.48;
    freq *= 2.07;
  }
  return value / norm;
}

window.ECC.createSeededRng = createSeededRng;
window.ECC.clamp = clamp;
window.ECC.lerp = lerp;
window.ECC.smoothstep = smoothstep;
window.ECC.degToRad = degToRad;
window.ECC.radToDeg = radToDeg;
window.ECC.wrapAngle = wrapAngle;
window.ECC.headingDegFromYaw = headingDegFromYaw;
window.ECC.vec3 = vec3;
window.ECC.vec3Add = vec3Add;
window.ECC.vec3Sub = vec3Sub;
window.ECC.vec3Scale = vec3Scale;
window.ECC.vec3Dot = vec3Dot;
window.ECC.vec3Cross = vec3Cross;
window.ECC.vec3Length = vec3Length;
window.ECC.vec3Normalize = vec3Normalize;
window.ECC.mat4Identity = mat4Identity;
window.ECC.mat4Multiply = mat4Multiply;
window.ECC.mat4Perspective = mat4Perspective;
window.ECC.mat4LookAt = mat4LookAt;
window.ECC.mat4Translate = mat4Translate;
window.ECC.mat4Scale = mat4Scale;
window.ECC.mat4RotateX = mat4RotateX;
window.ECC.mat4RotateY = mat4RotateY;
window.ECC.mat4RotateZ = mat4RotateZ;
window.ECC.mat4FromAircraftBasis = mat4FromAircraftBasis;
window.ECC.aircraftForwardVector = aircraftForwardVector;
window.ECC.projectWorldToScreen = projectWorldToScreen;
window.ECC.valueNoise2D = valueNoise2D;
window.ECC.fbm2D = fbm2D;
window.ECC.ridgeNoise2D = ridgeNoise2D;
