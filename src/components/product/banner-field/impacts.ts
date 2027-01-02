import * as THREE from "three";
import type { Battle } from "./battle";

// A few short-lived brass sparks at first contact. A stationary front
// produces no spray, even when the two sides remain locked together.
export function addImpacts(scene: THREE.Scene, battle: Battle) {
  const particles = Array.from({ length: 96 }, () => ({
    x: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    age: 1,
  }));
  const geometry = new THREE.BufferGeometry();
  const lines = new THREE.BufferAttribute(new Float32Array(particles.length * 6), 3);
  lines.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", lines);
  const sparks = new THREE.LineSegments(
    geometry,
    new THREE.LineBasicMaterial({
      color: 0xffdd91,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  sparks.frustumCulled = false;
  scene.add(sparks);
  const touching = battle.units.map(() => false);
  let cursor = 0;
  return (dt: number) => {
    battle.units.forEach((unit, i) => {
      const strike = unit.engaged && !touching[i];
      touching[i] = unit.engaged;
      if (!strike || Math.hypot(unit.vx, unit.vy) < 1.55) return;
      const heading = battle.companies[unit.company].heading;
      for (let j = 0; j < 4; j++) {
        const p = particles[cursor++ % particles.length];
        const angle = cursor * 2.4;
        p.x = unit.x + Math.cos(heading) * 0.9;
        p.z = unit.y + Math.sin(heading) * 0.9;
        p.vx = Math.cos(angle) * 4;
        p.vy = 5 + Math.sin(angle * 3) * 2;
        p.vz = Math.sin(angle) * 4;
        p.age = 0;
      }
    });
    let count = 0;
    for (const p of particles) {
      if (p.age > 0.32) continue;
      const t = p.age;
      const tail = Math.max(0, t - 0.045 * (1 - t / 0.32));
      lines.setXYZ(count++, p.x + p.vx * tail, 0.57 + (p.vy - 14 * tail) * tail, p.z + p.vz * tail);
      lines.setXYZ(count++, p.x + p.vx * t, 0.57 + (p.vy - 14 * t) * t, p.z + p.vz * t);
      p.age += dt;
    }
    geometry.setDrawRange(0, count);
    if (count) lines.needsUpdate = true;
  };
}
