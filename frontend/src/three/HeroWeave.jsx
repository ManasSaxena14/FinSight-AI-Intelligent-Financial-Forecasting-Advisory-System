import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { AHEAD, clamp, curveAt, DAYS, ease, PAST, span, threadGeometry } from '../components/landing/thread';
import { inr } from '../lib/format';
import { gsap } from '../lib/motion';
import { useThreeScene } from './useThreeScene';
import { buildField, buildWeave } from './weave';

const FAN_VERTEX = /* glsl */ `
  attribute vec2 aUv;
  varying vec2 vUv2;
  void main() { vUv2 = aUv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const FAN_FRAGMENT = /* glsl */ `
  uniform float uReveal, uTime, uLayer;
  varying vec2 vUv2;
  void main() {
    if (vUv2.x > uReveal) discard;
    float edge = 1.0 - abs(vUv2.y);
    float scan = 0.5 + 0.5 * sin(vUv2.x * 46.0 - uTime * 2.4);
    vec3 col = mix(vec3(0.49, 0.65, 1.0), vec3(0.90, 0.78, 0.53), edge);
    float a = (0.05 + 0.20 * pow(edge, 1.6) + 0.07 * scan * edge) * uLayer;
    a += smoothstep(0.06, 0.0, edge) * 0.45 * uLayer;
    a += smoothstep(uReveal - 0.05, uReveal, vUv2.x) * 0.35 * step(uReveal, 0.99) * uLayer;
    gl_FragColor = vec4(col, a);
  }
`;

/**
 * Landing hero in 3D. Fills its positioned parent; the weave is laid over the
 * `boxRef` element pixel for pixel, so the DOM decides where it goes.
 */
const HeroWeave = forwardRef(function HeroWeave({ boxRef, onUnsupported, className = '' }, ref) {
  const mountRef = useRef(null);
  const axisRef = useRef(null);
  const labelRef = useRef(null);
  const progress = useRef(0);
  const [frame, setFrame] = useState(null);
  const [hover, setHover] = useState(-1);

  useEffect(() => {
    let timer;
    const measure = () => {
      const a = mountRef.current?.getBoundingClientRect();
      const b = boxRef.current?.getBoundingClientRect();
      if (!a || !b || !b.width) return;
      const next = { W: Math.round(a.width), H: Math.round(a.height), x: Math.round(b.left - a.left), y: Math.round(b.top - a.top), w: Math.round(b.width), h: Math.round(b.height) };
      setFrame((f) => (f && Object.keys(next).every((k) => f[k] === next[k]) ? f : next));
    };
    const later = () => { clearTimeout(timer); timer = setTimeout(measure, 160); };
    measure();
    document.fonts?.ready.then(measure);
    const ro = new ResizeObserver(later);
    ro.observe(mountRef.current);
    ro.observe(boxRef.current);
    return () => { clearTimeout(timer); ro.disconnect(); };
  }, [boxRef]);

  const geo = useMemo(() => (frame ? threadGeometry(frame.w, frame.h, 8) : null), [frame]);
  const introDone = useRef(false);

  const controller = useThreeScene(mountRef, ({ scene, camera, pointer, renderer }) => {
    if (!frame || !geo) return {};
    const { W, H, x: bx, y: by } = frame;
    const px = (x) => bx + x - W / 2;
    const py = (y) => H / 2 - by - y;

    const radii = geo.dots.map((d) => (DAYS[d.i][0] ? 0.055 + Math.sqrt(Math.min(DAYS[d.i][0], 6000) / 6000) * 0.115 : 0.034));
    const pivot = new THREE.Vector3(px(geo.w / 2), py(geo.h / 2), 0);
    const world = new THREE.Group();
    world.position.copy(pivot);
    scene.add(world);
    const inner = new THREE.Group();
    inner.position.copy(pivot).multiplyScalar(-1);
    world.add(inner);

    const weave = buildWeave(geo.dots, {
      unit: geo.unit, ox: bx + geo.ox - W / 2, oy: by + geo.oy - H / 2,
      radius: geo.wide ? 0.034 : 0.042, depth: 0.1, radii, along: 2600, around: 9,
      target: (count) => Array.from({ length: count }, (_, i) => { const [x, y] = curveAt(geo.past, i / (count - 1)); return new THREE.Vector3(px(x), py(y), 0); }),
      dotTargets: geo.dots.map((_, i) => { const m = Math.min(PAST.length - 1, Math.floor((i / 30) * PAST.length)); return { x: px(geo.past[m][0]), y: py(geo.past[m][1]), r: geo.wide ? 8 : 6 }; }),
    });
    inner.add(weave.group);

    // Forecast fan: five translucent sheets in depth.
    const last = geo.past.at(-1);
    const xs = [last[0], ...geo.ahead.map((a) => a.x)];
    const hi = [last[1], ...geo.ahead.map((a) => a.hi)];
    const lo = [last[1], ...geo.ahead.map((a) => a.lo)];
    const steps = 48;
    const at = (list, t) => { const f = t * (list.length - 1); const i = Math.min(list.length - 2, Math.floor(f)); return list[i] + (list[i + 1] - list[i]) * (f - i); };
    const fanMaterials = [];
    for (let layer = 0; layer < 4; layer += 1) {
      const pos = [];
      const uv = [];
      const index = [];
      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        const x = px(at(xs, t));
        const mid = (at(hi, t) + at(lo, t)) / 2;
        const squeeze = 1 - layer * 0.22;
        pos.push(x, py(mid + (at(hi, t) - mid) * squeeze), layer * 10 * t, x, py(mid + (at(lo, t) - mid) * squeeze), layer * 10 * t);
        uv.push(t, 1, t, -1);
        if (i < steps) { const k = i * 2; index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(index);
      const m = new THREE.ShaderMaterial({ uniforms: { uReveal: { value: 0 }, uTime: { value: 0 }, uLayer: { value: layer === 0 ? 1 : 0.55 } }, vertexShader: FAN_VERTEX, fragmentShader: FAN_FRAGMENT, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      fanMaterials.push(m);
      inner.add(new THREE.Mesh(g, m));
    }
    const beadGeo = new THREE.SphereGeometry(1, 24, 18);
    const beads = geo.ahead.map((a) => {
      const mesh = new THREE.Mesh(beadGeo, new THREE.MeshBasicMaterial({ color: '#f0d8a8' }));
      mesh.position.set(px(a.x), py(a.y), 6);
      mesh.scale.setScalar(0.001);
      inner.add(mesh);
      return mesh;
    });
    const dashMaterial = new THREE.MeshBasicMaterial({ color: '#e6c788' });
    const dashes = [];
    for (let i = 1; i < 34; i += 1) {
      const t = i / 34;
      const mesh = new THREE.Mesh(beadGeo, dashMaterial);
      mesh.position.set(px(at(xs, t)), py(at([last[1], ...geo.ahead.map((a) => a.y)], t)), 4);
      mesh.userData.t = t;
      mesh.scale.setScalar(0.001);
      inner.add(mesh);
      dashes.push(mesh);
    }

    const field = buildField({ w: W * 1.5, h: H * 1.4, gap: geo.wide ? 44 : 34, size: geo.wide ? 2.4 : 2, z: -160, tint: 0.75 });
    scene.add(field.points);

    const first = !introDone.current;
    introDone.current = true;
    const state = { reveal: first ? 0 : 1.01, dolly: first ? 0.55 : 0, spin: first ? 0.5 : 0 };
    weave.base.forEach((d, i) => { if (first) gsap.to(d, { grow: 1, duration: 0.9, delay: 0.15 + i * 0.022, ease: 'back.out(2.4)' }); else d.grow = 1; });
    if (first) {
      gsap.to(state, { dolly: 0, spin: 0, duration: 2.4, ease: 'expo.out' });
      gsap.to(state, { reveal: 1.01, duration: 2.6, delay: 0.5, ease: 'power2.inOut' });
    }

    const aim = { x: 0, y: 0 };
    const spot = { x: -9999, y: -9999 };
    let hovered = -1;
    let baseZ = 1000;
    return {
      resize(w, h) {
        camera.near = 10;
        camera.far = 6000;
        baseZ = h / 2 / Math.tan((camera.fov * Math.PI) / 360);
        camera.updateProjectionMatrix();
      },
      update(time) {
        const p = progress.current;
        const loose = span(p, 0.1, 0.72);
        const ahead = span(p, 0.66, 0.94);
        aim.x += (pointer.x - aim.x) * 0.05;
        aim.y += (pointer.y - aim.y) * 0.05;
        const free = 1 - loose;
        world.rotation.y = (aim.x * 0.16 + Math.sin(time * 0.35) * 0.05) * free + state.spin;
        world.rotation.x = (-aim.y * 0.12 - 0.1 + Math.sin(time * 0.5) * 0.025) * free - state.spin * 0.6;
        camera.position.z = baseZ * (1 + state.dolly);
        weave.uniforms.uMorph.value = loose;
        weave.uniforms.uReveal.value = state.reveal;
        weave.uniforms.uEnergy.value = 0.35 + Math.sin(Math.min(1, loose) * Math.PI) * 0.6;
        weave.uniforms.uSway.value = geo.unit * 0.22;
        weave.update(time);
        fanMaterials.forEach((m) => { m.uniforms.uReveal.value = ease(ahead); m.uniforms.uTime.value = time; });
        beads.forEach((m, i) => { const t = clamp(ahead * 1.6 - (i + 1) / 3 * 0.6); m.scale.setScalar(0.001 + t * (geo.wide ? 9 : 7) * (1 + Math.sin(time * 2 + i) * 0.06)); });
        dashes.forEach((m) => { m.scale.setScalar(0.001 + (ahead > m.userData.t ? 2.4 : 0)); });

        const r = renderer.domElement.getBoundingClientRect();
        const mx = pointer.clientX - r.left;
        const my = pointer.clientY - r.top;
        const tx = mx - W / 2;
        const ty = H / 2 - my;
        if (spot.x < -5000) { spot.x = tx; spot.y = ty; }
        spot.x += (tx - spot.x) * 0.1;
        spot.y += (ty - spot.y) * 0.1;
        field.uniforms.uPointer.value.set(spot.x, spot.y);
        field.uniforms.uTime.value = time;

        let next = -1;
        if (p < 0.04 && state.reveal > 0.9) {
          let best = (geo.unit * 0.36) ** 2;
          geo.dots.forEach((d, i) => { const q = (bx + d.px - mx) ** 2 + (by + d.py - my) ** 2; if (q < best) { best = q; next = i; } });
        }
        if (next !== hovered) { hovered = next; weave.setHover(next); setHover(next); }
      },
      dispose: () => weave.dispose(),
    };
  }, { fov: 32, cameraZ: 1000, maxDpr: 1.75, deps: [frame], onUnsupported });

  const overlay = (p) => {
    if (axisRef.current) axisRef.current.style.opacity = span(p, 0.5, 0.75);
    if (labelRef.current) {
      const t = span(p, 0.84, 1);
      labelRef.current.style.opacity = t;
      labelRef.current.style.transform = `translateY(${(1 - t) * 14}px)`;
    }
  };
  useEffect(() => { overlay(progress.current); });

  useImperativeHandle(ref, () => ({
    setProgress(p) { progress.current = p; overlay(p); controller.current?.refresh?.(); },
  }));

  const day = hover >= 0 && geo ? geo.dots[hover] : null;
  return (
    <>
      <div ref={mountRef} aria-hidden="true" className={className} />
      {geo && (
        <div className="pointer-events-none absolute z-10" style={{ left: frame.x, top: frame.y, width: frame.w, height: frame.h }}>
          <svg width={frame.w} height={frame.h} className="absolute inset-0 overflow-visible text-[13px]" aria-hidden="true">
            <g ref={axisRef} style={{ opacity: 0 }}>
              {geo.past.map(([x, , m], i) => ((geo.wide || (i % 2 === 0 && i < PAST.length - 1)) ? <text key={m} x={x} y={geo.h - 8} textAnchor="middle" fill="var(--color-fg-muted)">{m}</text> : null))}
              {geo.ahead.map((a, i) => ((geo.wide || i !== 1) ? <text key={a.m} x={a.x} y={geo.h - 8} textAnchor="middle" fill="var(--color-kesar)">{a.m}</text> : null))}
            </g>
            <g ref={labelRef} style={{ opacity: 0 }}>
              <text x={geo.ahead[0].x - 6} y={geo.ahead[0].hi - 34} textAnchor={geo.wide ? 'middle' : 'end'} className="figure text-[22px]" fill="var(--color-fg)">{inr(AHEAD[0][1])}</text>
              <text x={geo.ahead[0].x - 6} y={geo.ahead[0].hi - 13} textAnchor={geo.wide ? 'middle' : 'end'} className="num text-[13px]" fill="var(--color-fg-muted)">{inr(AHEAD[0][2])} to {inr(AHEAD[0][3])}</text>
            </g>
          </svg>
          {day && (
            <div className="pop-in absolute -translate-x-1/2 whitespace-nowrap rounded-ctl border border-line-strong bg-surface px-3 py-1.5 text-sm text-fg floating"
              style={{ left: clamp(day.px, 80, geo.w - 80), top: day.py - geo.unit * 0.5 - 22 }}>
              <span className="text-fg-muted">{day.i + 1} Nov</span>{' '}
              <span className="num font-semibold">{DAYS[day.i][0] ? `${inr(DAYS[day.i][0])} ${DAYS[day.i][1]}` : 'nothing spent'}</span>
            </div>
          )}
        </div>
      )}
    </>
  );
});

export default HeroWeave;
