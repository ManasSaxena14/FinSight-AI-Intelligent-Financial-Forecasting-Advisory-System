import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { prefersReducedMotion } from '../lib/motion';

/**
 * Mounts a WebGL scene into `containerRef` and runs it efficiently:
 * - pixel ratio capped (default 1.75) and canvas sized by ResizeObserver
 * - render loop paused when the canvas is off-screen or the tab is hidden
 * - reduced-motion users get a single static frame
 * - everything disposed on unmount
 * - `controller.refresh()` draws one frame when the loop is not running
 *
 * `create({ renderer, scene, camera, width, height, pointer })` must return
 * { update?(time, delta), resize?(w, h), dispose?() }.
 * Returns a ref holding the live controller so callers can poke uniforms.
 */
export function useThreeScene(containerRef, create, { fov = 40, cameraZ = 6, maxDpr = 1.75, deps = [], onUnsupported } = {}) {
  const controllerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    } catch {
      container.dataset.webgl = 'unsupported';
      onUnsupported?.();
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 100);
    camera.position.set(0, 0, cameraZ);

    // Pointer in normalised device coords, eased by each scene as it likes.
    const pointer = { x: 0, y: 0, clientX: -9999, clientY: -9999 };
    const onPointer = (e) => {
      pointer.clientX = e.clientX;
      pointer.clientY = e.clientY;
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', onPointer, { passive: true });

    const rect = container.getBoundingClientRect();
    const controller = create({
      renderer, scene, camera, pointer,
      width: Math.max(1, rect.width), height: Math.max(1, rect.height),
    }) || {};
    controllerRef.current = controller;

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (!width || !height) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      controller.resize?.(width, height);
      if (!running) renderer.render(scene, camera);
    };

    const reduced = prefersReducedMotion();
    const clock = new THREE.Clock();
    let running = false;
    let visible = true;
    let frame = 0;

    const loop = () => {
      frame = requestAnimationFrame(loop);
      const delta = Math.min(clock.getDelta(), 0.05);
      controller.update?.(clock.elapsedTime, delta);
      renderer.render(scene, camera);
    };
    const start = () => {
      if (running || reduced || !visible || document.hidden) return;
      running = true;
      clock.getDelta();
      loop();
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
    };

    const ro = new ResizeObserver(resize);
    ro.observe(container);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start(); else stop();
    }, { threshold: 0 });
    io.observe(container);
    const onVisibility = () => (document.hidden ? stop() : start());
    document.addEventListener('visibilitychange', onVisibility);

    controller.refresh = () => {
      if (running) return;
      controller.update?.(clock.elapsedTime || 2.5, 0);
      renderer.render(scene, camera);
    };

    resize();
    if (reduced) {
      controller.update?.(2.5, 0);
      renderer.render(scene, camera);
    } else {
      start();
    }

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointer);
      controller.dispose?.();
      scene.traverse((obj) => {
        obj.geometry?.dispose?.();
        const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
        mats.forEach((m) => m.dispose?.());
      });
      renderer.dispose();
      renderer.forceContextLoss?.();
      renderer.domElement.remove();
      controllerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return controllerRef;
}
