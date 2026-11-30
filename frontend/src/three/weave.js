import * as THREE from 'three';
import { traceKolam } from '../lib/kolam';

/** Weave ramp, shared by every scene: champagne, sapphire, jade, slate and back. */
const FEATHER = /* glsl */ `
  vec3 feather(float t) {
    t = fract(t) * 4.0;
    vec3 a = vec3(0.90, 0.78, 0.53); // champagne
    vec3 b = vec3(0.49, 0.65, 1.00); // sapphire
    vec3 c = vec3(0.37, 0.81, 0.66); // jade
    vec3 d = vec3(0.62, 0.68, 0.80); // slate
    if (t < 1.0) return mix(a, b, smoothstep(0.0, 1.0, t));
    if (t < 2.0) return mix(b, c, smoothstep(0.0, 1.0, t - 1.0));
    if (t < 3.0) return mix(c, d, smoothstep(0.0, 1.0, t - 2.0));
    return mix(d, a, smoothstep(0.0, 1.0, t - 3.0));
  }
`;

const VERTEX = /* glsl */ `
  uniform sampler2D uPath;
  uniform float uTime, uMorph, uRadius, uSway, uPulse, uLoop;
  attribute float aT, aA;
  varying float vT, vPulse;
  varying vec3 vN, vView;
  vec3 at(float t) {
    float u = uLoop > 0.5 && uMorph < 0.001 ? fract(t) : clamp(t, 0.0005, 0.9995);
    vec3 a = texture2D(uPath, vec2(u, 0.25)).xyz;
    vec3 b = texture2D(uPath, vec2(u, 0.75)).xyz;
    float k = clamp(uMorph * 1.55 - u * 0.55, 0.0, 1.0);
    k = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    vec3 p = mix(a, b, k);
    float slack = sin(k * 3.14159);
    p.y += slack * sin(u * 34.0 + uTime * 1.6) * uSway;
    p.z += slack * cos(u * 27.0 + uTime * 1.3) * uSway * 1.6;
    return p;
  }
  void main() {
    float e = 0.0016;
    vec3 p = at(aT);
    vec3 tan = normalize(at(aT + e) - at(aT - e) + vec3(1e-5));
    vec3 n = normalize(cross(tan, vec3(0.0, 0.0, 1.0)) + vec3(0.0, 1e-5, 0.0));
    vec3 b = cross(n, tan);
    float run = fract(aT * 3.0 - uTime * 0.16);
    vPulse = pow(1.0 - run, 14.0) * min(uPulse, 1.5);
    vec3 off = n * cos(aA) + b * sin(aA);
    vec3 pos = p + off * uRadius * (1.0 + vPulse * 0.28);
    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    vN = normalize(normalMatrix * off);
    vView = normalize(-mv.xyz);
    vT = aT;
    gl_Position = projectionMatrix * mv;
  }
`;

const LINE_FRAGMENT = /* glsl */ `
  ${FEATHER}
  uniform float uTime, uReveal, uEnergy, uDim;
  varying float vT, vPulse;
  varying vec3 vN, vView;
  void main() {
    float lit = step(vT, uReveal);
    float facing = max(dot(vN, vView), 0.0);
    float rim = pow(1.0 - facing, 2.2);
    vec3 hue = feather(vT * 1.0 + uTime * 0.035);
    float key = max(dot(vN, normalize(vec3(-0.35, 0.75, 0.6))), 0.0);
    vec3 col = hue * (0.30 + 0.60 * key) + hue * rim * 0.55 + vec3(1.0) * pow(key, 16.0) * 0.55;
    col += (hue * 0.6 + 0.15) * vPulse * (0.4 + 0.3 * uEnergy);
    float head = smoothstep(uReveal - 0.02, uReveal, vT) * step(uReveal, 0.998);
    col += vec3(1.0, 0.95, 0.88) * head * 1.1;
    vec3 off = vec3(0.14, 0.17, 0.24) * (0.5 + 0.6 * key) + vec3(0.10, 0.13, 0.19) * rim;
    gl_FragColor = vec4(mix(off, col, lit) * uDim, 1.0);
  }
`;

const GLOW_FRAGMENT = /* glsl */ `
  ${FEATHER}
  uniform float uTime, uReveal, uEnergy, uDim;
  varying float vT, vPulse;
  varying vec3 vN, vView;
  void main() {
    if (vT > uReveal) discard;
    float f = pow(max(dot(vN, vView), 0.0), 3.0);
    vec3 hue = feather(vT * 1.0 + uTime * 0.035);
    float a = f * (0.06 + 0.08 * uEnergy + vPulse * 0.3) * uDim;
    gl_FragColor = vec4(hue, a);
  }
`;

const half = THREE.DataUtils.toHalfFloat;

/**
 * Sample one strand in 3D. At every crossing the line passes over, then under,
 * so the weave is real and not a flat drawing.
 */
function sampleWeave({ segments }, count, { unit, ox, oy, depth }) {
  const pts = [];
  let crossing = 0;
  const steps = 14;
  segments.forEach((g) => {
    // Anchors on an open side sit exactly half a tile from a dot on one axis.
    const open = (x, y) => Math.abs((Math.abs(x * 2) % 1)) < 1e-6 && Math.abs((Math.abs(y * 2) % 1)) < 1e-6;
    const z0 = open(g[0], g[1]) ? (crossing % 2 ? -1 : 1) : 0;
    const endOpen = open(g[6], g[7]);
    if (endOpen) crossing += 1;
    const z1 = endOpen ? (crossing % 2 ? -1 : 1) : 0;
    for (let k = 0; k < steps; k += 1) {
      const t = k / steps;
      const u = 1 - t;
      const s = t * t * (3 - 2 * t);
      pts.push(new THREE.Vector3(
        (u * u * u * g[0] + 3 * u * u * t * g[2] + 3 * u * t * t * g[4] + t * t * t * g[6]) * unit + ox,
        -((u * u * u * g[1] + 3 * u * u * t * g[3] + 3 * u * t * t * g[5] + t * t * t * g[7]) * unit + oy),
        (z0 + (z1 - z0) * s) * depth,
      ));
    }
  });
  const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
  curve.arcLengthDivisions = Math.min(4000, pts.length * 2);
  return curve.getSpacedPoints(count - 1);
}

/** Pack the resting path and the path it can be pulled into as one texture. */
function pathTexture(rest, target) {
  const n = rest.length;
  const data = new Uint16Array(n * 2 * 4);
  [rest, target || rest].forEach((list, row) => {
    for (let i = 0; i < n; i += 1) {
      const p = list[i];
      data.set([half(p.x), half(p.y), half(p.z), half(1)], (row * n + i) * 4);
    }
  });
  const tex = new THREE.DataTexture(data, n, 2, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function tubeGeometry(along, around) {
  const t = new Float32Array((along + 1) * around);
  const a = new Float32Array((along + 1) * around);
  const pos = new Float32Array((along + 1) * around * 3);
  const index = [];
  for (let i = 0; i <= along; i += 1) {
    for (let j = 0; j < around; j += 1) {
      const k = i * around + j;
      t[k] = i / along;
      a[k] = (j / around) * Math.PI * 2;
      if (i < along) {
        const n = (j + 1) % around;
        index.push(k, k + around, i * around + n, i * around + n, k + around, (i + 1) * around + n);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aT', new THREE.BufferAttribute(t, 1));
  g.setAttribute('aA', new THREE.BufferAttribute(a, 1));
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
}

const DOT_VERTEX = /* glsl */ `
  attribute float aLit, aSeed;
  uniform float uTime;
  varying vec3 vN, vView;
  varying float vLit;
  void main() {
    vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    vView = normalize(-mv.xyz);
    vLit = aLit * (0.88 + 0.12 * sin(uTime * 1.8 + aSeed * 40.0));
    gl_Position = projectionMatrix * mv;
  }
`;
const DOT_FRAGMENT = /* glsl */ `
  varying vec3 vN, vView;
  varying float vLit;
  void main() {
    float key = max(dot(vN, normalize(vec3(-0.35, 0.75, 0.6))), 0.0);
    float rim = pow(1.0 - max(dot(vN, vView), 0.0), 2.0);
    vec3 on = vec3(0.90, 0.78, 0.53) * (0.42 + 0.75 * key) + vec3(0.62, 0.72, 1.0) * rim * 0.6 + pow(key, 20.0) * 0.8;
    vec3 off = vec3(0.24, 0.28, 0.36) * (0.45 + 0.7 * key) + rim * 0.1;
    gl_FragColor = vec4(mix(off, on, clamp(vLit, 0.0, 1.0)), 1.0);
  }
`;

/**
 * A kolam woven in 3D: one lit tube per strand, beads for dots, soft glow.
 * Units are whatever `unit` says (pixels on the landing hero, 1 elsewhere).
 */
export function buildWeave(dots, { unit = 1, ox = 0, oy = 0, radius = 0.062, depth = 0.11, radii, target, dotTargets, along = 1100, around = 8, glow = true } = {}) {
  const group = new THREE.Group();
  const shared = {
    uTime: { value: 0 }, uMorph: { value: 0 }, uReveal: { value: 1 }, uEnergy: { value: 0.35 },
    uSway: { value: unit * 0.14 }, uPulse: { value: 1 }, uDim: { value: 1 }, uLoop: { value: 1 },
  };
  const strands = traceKolam(dots);
  const total = strands.reduce((s, x) => s + x.segments.length, 0);
  strands.forEach((strand) => {
    const share = Math.max(0.12, strand.segments.length / total);
    const count = Math.max(256, Math.round(1600 * share));
    const rest = sampleWeave(strand, count, { unit, ox, oy, depth: depth * unit });
    const to = target?.(count);
    const uPath = { value: pathTexture(rest, to) };
    const geometry = tubeGeometry(Math.round(along * share), around);
    const make = (r, fragmentShader, extra = {}) => new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { ...shared, uPath, uRadius: { value: r * unit } }, vertexShader: VERTEX, fragmentShader, ...extra,
    }));
    const line = make(radius, LINE_FRAGMENT);
    line.frustumCulled = false;
    group.add(line);
    if (glow) {
      const halo = make(radius * 4.6, GLOW_FRAGMENT, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      halo.frustumCulled = false;
      halo.renderOrder = 2;
      group.add(halo);
    }
  });

  const geo = new THREE.IcosahedronGeometry(1, 3);
  const lit = new Float32Array(dots.length).fill(1);
  const seed = Float32Array.from(dots, (_, i) => (i * 0.618) % 1);
  geo.setAttribute('aLit', new THREE.InstancedBufferAttribute(lit, 1));
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
  const beads = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ uniforms: { uTime: shared.uTime }, vertexShader: DOT_VERTEX, fragmentShader: DOT_FRAGMENT }), dots.length);
  beads.frustumCulled = false;
  group.add(beads);

  const base = dots.map((d, i) => ({
    x: d.x * unit + ox, y: -(d.y * unit + oy), r: (radii?.[i] ?? 0.09) * unit,
    tx: dotTargets?.[i]?.x, ty: dotTargets?.[i]?.y, tr: dotTargets?.[i]?.r, grow: 0, lift: 0,
  }));
  const m = new THREE.Matrix4();
  let hovered = -1;
  let litCount = dots.length;

  const placeBeads = (time) => {
    base.forEach((b, i) => {
      const order = b.tx === undefined ? 0 : i / base.length;
      const k = b.tx === undefined ? 0 : THREE.MathUtils.smootherstep(shared.uMorph.value * 1.5 - order * 0.5, 0, 1);
      b.lift += ((i === hovered ? 1 : 0) - b.lift) * 0.16;
      const r = (b.r + ((b.tr ?? b.r) - b.r) * k) * b.grow * (1 + b.lift * 0.45);
      const bob = Math.sin(time * 1.4 + seed[i] * 20) * 0.03 * unit * (1 - k);
      m.makeScale(r, r, r);
      m.setPosition(b.x + ((b.tx ?? b.x) - b.x) * k, b.y + ((b.ty ?? b.y) - b.y) * k, bob + b.lift * unit * 0.22);
      beads.setMatrixAt(i, m);
      const want = i < litCount ? 1 : 0;
      lit[i] += (want - lit[i]) * 0.14;
    });
    beads.instanceMatrix.needsUpdate = true;
    geo.attributes.aLit.needsUpdate = true;
  };

  return {
    group, beads, uniforms: shared, base,
    setHover(i) { hovered = i; },
    setLit(n) { litCount = n; },
    update(time) { shared.uTime.value = time; placeBeads(time); },
    dispose() { group.traverse((o) => o.material?.uniforms?.uPath?.value?.dispose?.()); },
  };
}

/**
 * Pulli field: a sheet of dots that swells under the pointer and drifts on its
 * own. `w`/`h` are in world units.
 */
export function buildField({ w, h, gap, size = 2, z = 0, tint = 0.55 }) {
  const cols = Math.ceil(w / gap) + 1;
  const rows = Math.ceil(h / gap) + 1;
  const pos = new Float32Array(cols * rows * 3);
  for (let y = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1) pos.set([x * gap - w / 2, y * gap - h / 2, z], (y * cols + x) * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const uniforms = { uTime: { value: 0 }, uPointer: { value: new THREE.Vector2(-9999, -9999) }, uSize: { value: size }, uTint: { value: tint }, uSpan: { value: gap * 5 }, uDpr: { value: Math.min(window.devicePixelRatio || 1, 1.75) } };
  const material = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime, uSize, uSpan, uDpr;
      uniform vec2 uPointer;
      varying float vGlow, vMix;
      void main() {
        vec3 p = position;
        float wave = sin(p.x * 0.006 + uTime * 0.5) * cos(p.y * 0.008 - uTime * 0.35) + 0.6 * sin((p.x + p.y) * 0.004 - uTime * 0.28);
        float near = exp(-pow(distance(p.xy, uPointer) / uSpan, 2.0));
        p.z += wave * 14.0 + near * 60.0;
        vGlow = 0.10 + 0.12 * (wave * 0.5 + 0.5) + near * 0.9;
        vMix = clamp(wave * 0.5 + 0.5 + near * 0.6, 0.0, 1.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uDpr * (1.0 + near * 1.4 + wave * 0.25);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTint;
      varying float vGlow, vMix;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.15, d) * vGlow * uTint;
        vec3 col = mix(vec3(0.32, 0.44, 0.70), vec3(0.85, 0.75, 0.55), vMix);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  return { points: new THREE.Points(g, material), uniforms };
}

const TOWER_VERTEX = /* glsl */ `
  varying vec3 vN, vView;
  varying float vH;
  void main() {
    vH = position.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vView = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const TOWER_FRAGMENT = /* glsl */ `
  uniform vec3 uColor;
  uniform float uGlow, uTime;
  varying vec3 vN, vView;
  varying float vH;
  void main() {
    float key = max(dot(vN, normalize(vec3(-0.4, 0.8, 0.5))), 0.0);
    float rim = pow(1.0 - max(dot(vN, vView), 0.0), 2.0);
    float scan = smoothstep(0.02, 0.0, abs(fract(vH - uTime * 0.18) - 0.5) - 0.0) * 0.25;
    vec3 col = uColor * (0.14 + 0.5 * vH * vH + 0.45 * key) + uColor * rim * (0.5 + uGlow);
    col += uColor * smoothstep(0.93, 1.0, vH) * (0.5 + uGlow) + uColor * scan * (0.4 + uGlow);
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Lit tower material: brightest at the cap, faint scan rising through it. */
export function towerMaterial(color) {
  return new THREE.ShaderMaterial({ uniforms: { uColor: { value: new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace) }, uGlow: { value: 0.25 }, uTime: { value: 0 } }, vertexShader: TOWER_VERTEX, fragmentShader: TOWER_FRAGMENT });
}
