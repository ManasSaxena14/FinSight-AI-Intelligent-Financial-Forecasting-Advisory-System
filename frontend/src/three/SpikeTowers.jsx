import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { gsap, prefersReducedMotion } from '../lib/motion';
import { useThreeScene } from './useThreeScene';
import { towerMaterial } from './weave';

/** Bars in 3D that rise when seen; the last one breaks away in coral with sparks. */
export default function SpikeTowers({ data, className = '', label }) {
  const ref = useRef(null);
  const [flat, setFlat] = useState(false);
  const controller = useThreeScene(ref, ({ scene, camera, pointer }) => {
    const world = new THREE.Group();
    scene.add(world);
    const max = Math.max(...data.map(([, v]) => v));
    const gap = 1.5;
    const geometry = new THREE.BoxGeometry(0.92, 1, 0.92);
    geometry.translate(0, 0.5, 0);
    const towers = data.map(([, v], i) => {
      const hot = i === data.length - 1;
      const material = towerMaterial(hot ? '#f07a7a' : '#7ea6ff');
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.x = (i - (data.length - 1) / 2) * gap;
      mesh.scale.y = 0.001;
      world.add(mesh);
      const mirrorMaterial = towerMaterial(hot ? '#3a1a1d' : '#1a2640');
      mirrorMaterial.transparent = true;
      const mirror = new THREE.Mesh(geometry, mirrorMaterial);
      mirror.position.x = mesh.position.x;
      mirror.scale.y = -0.001;
      world.add(mirror);
      return { mesh, mirror, h: (v / max) * 4.6, hot };
    });
    const grid = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: /* glsl */ `varying vec2 vU; void main(){ vec2 c = fract(vU * 60.0) - 0.5; float d = smoothstep(0.13, 0.04, length(c)); float f = smoothstep(0.42, 0.05, length(vU - 0.5)); gl_FragColor = vec4(0.45, 0.58, 0.85, d * f * 0.4); }`,
    }));
    grid.rotation.x = -Math.PI / 2;
    world.add(grid);

    const sparks = 260;
    const seed = new Float32Array(sparks * 3);
    for (let i = 0; i < sparks * 3; i += 1) seed[i] = Math.random();
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparks * 3), 3));
    sg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 3));
    const sparkUniforms = { uTime: { value: 0 }, uOn: { value: 0 }, uOrigin: { value: new THREE.Vector3() } };
    const points = new THREE.Points(sg, new THREE.ShaderMaterial({
      uniforms: sparkUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `attribute vec3 aSeed; uniform float uTime, uOn; uniform vec3 uOrigin; varying float vA; void main(){ float t = fract(uTime * (0.16 + aSeed.x * 0.18) + aSeed.y); float a = aSeed.z * 6.283; float r = 0.25 + t * (0.3 + aSeed.x * 0.9); vec3 p = uOrigin + vec3(cos(a) * r, t * 2.2 * (0.4 + aSeed.x), sin(a) * r); vA = (1.0 - t) * uOn; vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = (3.0 + aSeed.z * 5.0) * (12.0 / -mv.z); }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(1.0, 0.7, 0.6, smoothstep(0.5, 0.0, d) * vA); }',
    }));
    points.frustumCulled = false;
    world.add(points);

    const aim = { x: 0 };
    const reduced = prefersReducedMotion();
    const grow = () => {
      towers.forEach((t, i) => gsap.to(t.mesh.scale, { y: t.h, duration: reduced ? 0 : t.hot ? 1.7 : 1.1, delay: reduced ? 0 : i * 0.11 + (t.hot ? 0.25 : 0), ease: t.hot ? 'elastic.out(1, 0.6)' : 'expo.out' }));
      gsap.to(sparkUniforms.uOn, { value: 1, duration: 0.8, delay: 1.2 });
    };
    if (reduced) towers.forEach((t) => { t.mesh.scale.y = t.h; });
    return {
      grow,
      resize(w, h) {
        const back = Math.max(1, 1.5 / (w / h));
        camera.position.set(0, 3.6 * back, 13 * back);
        camera.lookAt(0, 2.3, 0);
      },
      update(time) {
        aim.x += (pointer.x * 0.3 - aim.x) * 0.05;
        world.rotation.y = -0.28 + aim.x + Math.sin(time * 0.3) * 0.06;
        towers.forEach((t) => {
          t.mirror.scale.y = -t.mesh.scale.y * 0.5;
          t.mesh.material.uniforms.uTime.value = time;
          if (t.hot) t.mesh.material.uniforms.uGlow.value = 0.5 + Math.sin(time * 2.4) * 0.3;
        });
        const hot = towers.at(-1);
        sparkUniforms.uOrigin.value.set(hot.mesh.position.x, hot.mesh.scale.y, 0);
        sparkUniforms.uTime.value = time;
      },
    };
  }, { fov: 36, onUnsupported: () => setFlat(true) });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { controller.current?.grow?.(); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el);
    return () => io.disconnect();
  }, [controller]);

  if (flat) {
    const max = Math.max(...data.map(([, v]) => v));
    return <div className={`flex items-end gap-3 ${className}`} role="img" aria-label={label}>{data.map(([m, v], i) => <div key={m} className={`flex-1 rounded-t-lg ${i === data.length - 1 ? 'bg-neg' : 'bg-link'}`} style={{ height: `${(v / max) * 90}%` }} />)}</div>;
  }
  return <div ref={ref} className={className} role="img" aria-label={label} />;
}
