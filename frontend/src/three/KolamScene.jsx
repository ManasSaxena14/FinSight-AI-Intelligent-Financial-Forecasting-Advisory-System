import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { bounds, gridDots } from '../lib/kolam';
import { gsap, prefersReducedMotion } from '../lib/motion';
import Kolam from '../components/Kolam';
import { useThreeScene } from './useThreeScene';
import { buildWeave } from './weave';

/**
 * A woven 3D kolam that fits its box.
 *  - `progress` (0..1) draws the line, `energy` (0..1) makes it livelier
 *  - `radii` sizes each bead, `lit` lights the first n beads
 *  - `onHover(index | -1)` reports the bead under the pointer
 *  - `leaving` dives the camera through it
 * Falls back to the flat drawing where WebGL is unavailable.
 */
export default function KolamScene({
  dots, cols = 5, rows = 4, radii, progress = 1, energy = 0.35, lit, lean = -0.32, spin = 0.16, leaving = false, fit = 1.16, onHover, className = '', label,
}) {
  const ref = useRef(null);
  const [flat, setFlat] = useState(false);
  const points = useMemo(() => dots || gridDots(cols, rows), [dots, cols, rows]);
  const signature = `${points.map((p) => `${p.x},${p.y}`).join('|')}#${(radii || []).map((r) => r.toFixed(3)).join(',')}`;
  const hoverRef = useRef(onHover);
  useEffect(() => { hoverRef.current = onHover; });

  const controller = useThreeScene(ref, ({ scene, camera, pointer, renderer }) => {
    const b = bounds(points);
    const cx = (b.minX + b.maxX) / 2;
    const cy = (b.minY + b.maxY) / 2;
    const w = b.maxX - b.minX + 1.1;
    const h = b.maxY - b.minY + 1.1;
    const weave = buildWeave(points, { ox: -cx, oy: -cy, radii, along: Math.min(1400, 60 * points.length) });
    const world = new THREE.Group();
    world.add(weave.group);
    scene.add(world);

    const reduced = prefersReducedMotion();
    const state = { reveal: reduced ? progress : 0, energy, dive: 0 };
    weave.base.forEach((d, i) => {
      if (reduced) d.grow = 1;
      else gsap.to(d, { grow: 1, duration: 0.7, delay: 0.1 + i * 0.012, ease: 'back.out(2)' });
    });

    const ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    const hit = new THREE.Vector3();
    const ndc = new THREE.Vector2();
    let hovered = -1;
    let dist = 8;
    const aim = new THREE.Vector2();
    const canvas = renderer.domElement;

    const pick = () => {
      const r = canvas.getBoundingClientRect();
      const inside = pointer.clientX >= r.left && pointer.clientX <= r.right && pointer.clientY >= r.top && pointer.clientY <= r.bottom;
      let next = -1;
      if (inside) {
        ndc.set(((pointer.clientX - r.left) / r.width) * 2 - 1, -((pointer.clientY - r.top) / r.height) * 2 + 1);
        ray.setFromCamera(ndc, camera);
        const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(world.quaternion);
        plane.setFromNormalAndCoplanarPoint(normal, world.position);
        if (ray.ray.intersectPlane(plane, hit)) {
          world.worldToLocal(hit);
          let best = 0.2;
          weave.base.forEach((d, i) => {
            const q = (d.x - hit.x) ** 2 + (d.y - hit.y) ** 2;
            if (q < best) { best = q; next = i; }
          });
        }
      }
      if (next !== hovered) { hovered = next; weave.setHover(next); hoverRef.current?.(next); }
    };

    return {
      set(next) {
        if (next.progress !== undefined) {
          if (reduced) state.reveal = next.progress;
          else gsap.to(state, { reveal: next.progress, duration: state.reveal < 0.01 ? 2.2 : 1.1, ease: 'power3.inOut', overwrite: 'auto' });
        }
        if (next.energy !== undefined) gsap.to(state, { energy: next.energy, duration: 0.8, overwrite: 'auto' });
        if (next.lit !== undefined) weave.setLit(next.lit);
        if (next.leaving) gsap.to(state, { dive: 1, duration: 0.9, ease: 'expo.in' });
      },
      resize(width, height) {
        const aspect = width / height;
        const tan = Math.tan((camera.fov * Math.PI) / 360);
        dist = Math.max(h / 2 / tan, w / 2 / (tan * aspect)) * fit + spin * 1.6 + 0.4;
      },
      update(time) {
        if (hoverRef.current) pick();
        aim.x += (pointer.x - aim.x) * 0.05;
        aim.y += (pointer.y - aim.y) * 0.05;
        world.rotation.x = lean - aim.y * 0.16 + Math.sin(time * 0.5) * 0.03;
        world.rotation.y = aim.x * 0.3 + Math.sin(time * 0.32) * spin;
        camera.position.set(0, 0, dist * (1 - state.dive * 1.15));
        weave.uniforms.uReveal.value = state.reveal >= 0.999 ? 1.01 : state.reveal;
        weave.uniforms.uEnergy.value = state.energy;
        weave.uniforms.uPulse.value = 0.55 + state.energy * 1.6;
        weave.update(time * (0.7 + state.energy));
      },
      dispose: () => weave.dispose(),
    };
  }, { fov: 34, cameraZ: 8, deps: [signature], onUnsupported: () => setFlat(true) });

  useEffect(() => {
    controller.current?.set({ progress, energy, lit: lit ?? points.length, leaving });
    controller.current?.refresh?.();
  }, [controller, progress, energy, lit, leaving, signature, points.length]);

  if (flat) return <div className={`grid place-items-center ${className}`}><Kolam dots={points} progress={progress} draw lit={lit} className="max-h-full w-full text-link" label={label} /></div>;
  return <div ref={ref} className={className} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
