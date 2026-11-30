import { useRef } from 'react';
import { useThreeScene } from './useThreeScene';
import { buildField } from './weave';

/** Full-bleed living dot grid behind the app. Swells under the pointer. */
export default function PulliField({ className = '', gap = 46, tint = 0.5 }) {
  const ref = useRef(null);
  useThreeScene(ref, ({ scene, camera, pointer, renderer }) => {
    const field = buildField({ w: 2800, h: 1800, gap, size: 2.2, tint });
    scene.add(field.points);
    const view = { w: 1, h: 1 };
    const at = { x: -9999, y: -9999 };
    return {
      resize(w, h) {
        view.w = w; view.h = h;
        camera.far = 4000;
        camera.position.z = h / 2 / Math.tan((camera.fov * Math.PI) / 360);
        camera.updateProjectionMatrix();
      },
      update(time) {
        const r = renderer.domElement.getBoundingClientRect();
        const x = pointer.clientX - r.left - view.w / 2;
        const y = -(pointer.clientY - r.top - view.h / 2);
        if (at.x < -5000) { at.x = x; at.y = y; }
        at.x += (x - at.x) * 0.08;
        at.y += (y - at.y) * 0.08;
        field.uniforms.uPointer.value.set(at.x, at.y);
        field.uniforms.uTime.value = time;
        field.points.rotation.x = -0.08 + pointer.y * 0.03;
        field.points.rotation.y = pointer.x * 0.04;
      },
    };
  }, { fov: 45, cameraZ: 900, maxDpr: 1.5 });
  return <div ref={ref} aria-hidden="true" className={`pointer-events-none ${className}`} />;
}
