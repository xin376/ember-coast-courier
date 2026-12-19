// Ember Coast Courier — golden-hour GLSL ES 1.00 shaders (sky dome, lit PBR-style world, water, FX).
(function (root) {
  root.ECC = root.ECC || {};
})(window);

const SKY_VERT_SHADER = `
  precision highp float;
  attribute vec3 aPos;
  uniform mat4 uViewProj;
  uniform vec3 uCamPos;
  varying vec3 vDir;
  void main() {
    vDir = normalize(aPos);
    gl_Position = uViewProj * vec4(uCamPos + aPos * 2600.0, 1.0);
  }
`;

const SKY_FRAG_SHADER = `
  precision highp float;
  varying vec3 vDir;
  uniform vec3 uSunDir;
  uniform float uTime;

  float hash2(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash2(i);
    float b = hash2(i + vec2(1.0, 0.0));
    float c = hash2(i + vec2(0.0, 1.0));
    float d = hash2(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, -0.25, 1.0);
    float ht = clamp(h, 0.0, 1.0);

    vec3 zenith = vec3(0.09, 0.13, 0.30);
    vec3 midSky = vec3(0.38, 0.24, 0.44);
    vec3 coral  = vec3(0.88, 0.43, 0.34);
    vec3 amber  = vec3(1.00, 0.72, 0.38);
    vec3 col = mix(coral, midSky, smoothstep(0.06, 0.34, ht));
    col = mix(col, zenith, smoothstep(0.28, 0.78, ht));
    col = mix(amber, col, smoothstep(0.0, 0.16, ht));

    // Sun scatter and glowing golden disc.
    vec3 sunDir = normalize(uSunDir);
    float sunDot = max(dot(dir, sunDir), 0.0);
    float mieBroad = pow(sunDot, 5.0) * 0.42;
    float mieTight = pow(sunDot, 38.0) * 0.55;
    float sunDisc = smoothstep(0.9968, 0.9986, sunDot);
    col += vec3(1.0, 0.56, 0.26) * mieBroad;
    col += vec3(1.0, 0.79, 0.44) * mieTight;
    col = mix(col, vec3(1.0, 0.96, 0.84), sunDisc);

    // High-altitude sunlit dusk cirrus bands.
    if (dir.y > 0.025) {
      vec2 cloudUv = dir.xz / (dir.y + 0.14) * 1.45 + vec2(uTime * 0.008, -uTime * 0.004);
      float c1 = noise2(cloudUv * 1.4);
      float c2 = noise2(cloudUv * 3.1 + vec2(4.2, -1.9));
      float cirrus = smoothstep(0.50, 0.82, c1 * 0.65 + c2 * 0.35);
      cirrus *= smoothstep(0.03, 0.18, dir.y) * smoothstep(0.86, 0.26, dir.y);
      vec3 cloudTint = mix(vec3(0.84, 0.46, 0.44), vec3(1.0, 0.80, 0.52), pow(sunDot, 2.0));
      col = mix(col, cloudTint, cirrus * 0.54);
    }

    // Subtle twilight zenith stars.
    if (dir.y > 0.22) {
      vec2 sUv = floor(dir.xz / (dir.y + 0.01) * 120.0);
      float st = hash2(sUv);
      float starMask = smoothstep(0.994, 0.999, st) * smoothstep(0.24, 0.65, dir.y);
      float twinkle = 0.75 + 0.25 * sin(uTime * 2.2 + st * 90.0);
      col += vec3(0.92, 0.95, 1.0) * starMask * twinkle * 0.7;
    }

    // Warm lower horizon below sea level for clean reflections.
    if (dir.y < 0.0) {
      col = mix(col, vec3(0.24, 0.17, 0.28), smoothstep(0.0, -0.22, dir.y));
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

const WORLD_VERT_SHADER = `
  precision highp float;
  attribute vec3 aPos;
  attribute vec3 aNormal;
  attribute vec3 aColor;
  attribute vec3 aEmissive;
  attribute float aSpec;

  uniform mat4 uModel;
  uniform mat4 uViewProj;

  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vEmissive;
  varying float vSpec;

  void main() {
    vec4 wp = uModel * vec4(aPos, 1.0);
    vWorldPos = wp.xyz;
    vNormal = normalize(mat3(uModel) * aNormal);
    vColor = aColor;
    vEmissive = aEmissive;
    vSpec = aSpec;
    gl_Position = uViewProj * wp;
  }
`;

const WORLD_FRAG_SHADER = `
  precision highp float;
  varying vec3 vWorldPos;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vEmissive;
  varying float vSpec;

  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  void main() {
    vec3 N = normalize(vNormal);
    vec3 L = normalize(uSunDir);
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 H = normalize(L + V);

    float ndl = max(dot(N, L), 0.0);
    float wrap = max((dot(N, L) + 0.35) / 1.35, 0.0);

    // Golden-hour sun key + twilight blue-violet hemisphere fill.
    vec3 skyFill = vec3(0.28, 0.30, 0.48);
    vec3 groundBounce = vec3(0.22, 0.16, 0.14);
    vec3 hemi = mix(groundBounce, skyFill, N.y * 0.5 + 0.5);

    vec3 rimCol = vec3(0.96, 0.60, 0.34);
    float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * (0.20 + 0.35 * max(dot(-L, V), 0.0));

    float shininess = mix(10.0, 56.0, vSpec);
    float spec = pow(max(dot(N, H), 0.0), shininess) * vSpec * (0.28 + 0.72 * ndl);

    vec3 lit = vColor * (hemi * 0.92 + uSunColor * (ndl * 1.12 + wrap * 0.22))
             + uSunColor * spec * 1.15
             + rimCol * rim * (0.28 + vSpec * 0.45)
             + vEmissive;

    // Distance atmospheric perspective haze tinted toward dusk horizon.
    float dist = length(vWorldPos - uCamPos);
    float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 1.38));
    fogFactor = clamp(fogFactor, 0.0, 0.88);
    vec3 horizonGlow = mix(uFogColor, vec3(0.96, 0.58, 0.35), pow(max(dot(-V, L), 0.0), 3.2) * 0.68);
    vec3 finalCol = mix(lit, horizonGlow, fogFactor);

    // Subtle filmic curve for rich golden highlights without blowing out.
    finalCol = finalCol / (finalCol + vec3(0.95));
    finalCol = pow(clamp(finalCol * 1.24, 0.0, 1.0), vec3(0.92));

    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

const WATER_VERT_SHADER = `
  precision highp float;
  attribute vec3 aPos;
  uniform mat4 uViewProj;
  uniform float uTime;
  varying vec3 vWorldPos;
  void main() {
    vec3 p = aPos;
    p.y += sin(p.x * 0.025 + uTime * 1.15) * 0.32 + cos(p.z * 0.032 - uTime * 0.85) * 0.24;
    vWorldPos = p;
    gl_Position = uViewProj * vec4(p, 1.0);
  }
`;

const WATER_FRAG_SHADER = `
  precision highp float;
  varying vec3 vWorldPos;
  uniform vec3 uCamPos;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uTime;

  void main() {
    float wx = sin(vWorldPos.x * 0.068 + uTime * 1.45) * 0.055 + sin(vWorldPos.z * 0.11 - uTime * 1.9) * 0.035;
    float wz = cos(vWorldPos.z * 0.075 + uTime * 1.2) * 0.055 + cos(vWorldPos.x * 0.13 + uTime * 1.6) * 0.03;
    vec3 N = normalize(vec3(wx, 1.0, wz));
    vec3 V = normalize(uCamPos - vWorldPos);
    vec3 L = normalize(uSunDir);
    vec3 R = reflect(-V, N);

    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
    vec3 deepWater = vec3(0.06, 0.15, 0.26);
    vec3 shallowReflect = mix(vec3(0.28, 0.24, 0.42), vec3(0.95, 0.56, 0.36), clamp(1.0 - R.y * 2.2, 0.0, 1.0));
    vec3 col = mix(deepWater, shallowReflect, clamp(0.18 + fresnel * 0.82, 0.0, 0.94));

    // Molten golden sunset shimmer trail across the bay.
    float specBroad = pow(max(dot(R, L), 0.0), 22.0) * 0.55;
    float specSharp = pow(max(dot(R, L), 0.0), 190.0) * 1.85;
    col += uSunColor * (specBroad + specSharp);

    // Subtle estuary river tone slightly inland.
    float riverTint = smoothstep(-260.0, -40.0, vWorldPos.x);
    col = mix(col, mix(col, vec3(0.14, 0.28, 0.34), 0.35), riverTint);

    float dist = length(vWorldPos - uCamPos);
    float fogFactor = clamp(1.0 - exp(-pow(dist * uFogDensity, 1.38)), 0.0, 0.88);
    vec3 horizonGlow = mix(uFogColor, vec3(0.96, 0.58, 0.35), pow(max(dot(-V, L), 0.0), 3.2) * 0.68);
    col = mix(col, horizonGlow, fogFactor);
    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 0.90);
  }
`;

const FX_VERT_SHADER = `
  precision highp float;
  attribute vec3 aPos;
  attribute vec4 aColor;
  uniform mat4 uModel;
  uniform mat4 uViewProj;
  varying vec4 vColor;
  void main() {
    vColor = aColor;
    gl_Position = uViewProj * (uModel * vec4(aPos, 1.0));
  }
`;

const FX_FRAG_SHADER = `
  precision highp float;
  varying vec4 vColor;
  uniform float uAlphaScale;
  void main() {
    gl_FragColor = vec4(vColor.rgb, vColor.a * uAlphaScale);
  }
`;

window.ECC.SKY_VERT_SHADER = SKY_VERT_SHADER;
window.ECC.SKY_FRAG_SHADER = SKY_FRAG_SHADER;
window.ECC.WORLD_VERT_SHADER = WORLD_VERT_SHADER;
window.ECC.WORLD_FRAG_SHADER = WORLD_FRAG_SHADER;
window.ECC.WATER_VERT_SHADER = WATER_VERT_SHADER;
window.ECC.WATER_FRAG_SHADER = WATER_FRAG_SHADER;
window.ECC.FX_VERT_SHADER = FX_VERT_SHADER;
window.ECC.FX_FRAG_SHADER = FX_FRAG_SHADER;
