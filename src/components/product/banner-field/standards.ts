import * as THREE from "three";
import { COLUMNS, ROWS, standardPose, follow, drape } from "./cloth";
import { ATLAS, VEGA, type Battle, type Side } from "./battle";

function weave(side: Side) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const fabric = side === ATLAS ? "#ffbd42" : "#bd3427";
  ctx.fillStyle = fabric;
  ctx.fillRect(0, 0, 384, 256);
  const thread = side === ATLAS ? "#502610" : "#ffdfa1";
  ctx.fillStyle = thread;
  for (const y of [10, 21, 233, 241]) ctx.fillRect(0, y, 384, y === 10 || y === 241 ? 5 : 2);
  ctx.fillRect(361, 0, 6, 256);
  ctx.fillRect(353, 0, 2, 256);
  // A sun and a crescent woven into the fabric, with no lettering.
  ctx.save();
  ctx.translate(218, 128);
  ctx.beginPath();
  if (side === ATLAS) {
    ctx.arc(0, 0, 43, 0, 2 * Math.PI);
    ctx.fill();
    for (let ray = 0; ray < 16; ray++) {
      ctx.rotate(Math.PI / 8);
      ctx.beginPath();
      ctx.moveTo(51, -6);
      ctx.lineTo(ray % 2 ? 70 : 82, 0);
      ctx.lineTo(51, 6);
      ctx.fill();
    }
  } else {
    ctx.rotate(-Math.PI / 5);
    ctx.arc(0, 0, 72, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = fabric;
    ctx.beginPath();
    ctx.arc(0, -32, 63, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = thread;
    ctx.fill(new Path2D("M0 -60 Q4 -22 28 -20 Q4 -18 0 12 Q-4 -18 -28 -20 Q-4 -22 0 -60"));
  }
  ctx.restore();
  ctx.globalCompositeOperation = "destination-out";
  ctx.fill(new Path2D("M0 2 L90 125 L0 254Z"));
  for (let y = 0; y < 256; y++) ctx.fillRect(0, y, Math.sin(y * 68) * 5 + 7, 1);
  return new THREE.CanvasTexture(canvas);
}

// A company carries a single long standard. Wind runs from the hoist to
// the forked free edge. Shade the ridges using the deformed fabric normal.
export function addStandards(scene: THREE.Scene, battle: Battle) {
  const cloths = [weave(ATLAS), weave(VEGA)];
  const poses = battle.companies.map(standardPose);
  const velocity = battle.companies.map(() => new THREE.Vector2());
  const panels = battle.companies.map(() => {
    const panel = new THREE.PlaneGeometry(1, 1, COLUMNS, ROWS);
    const positions = panel.attributes.position;
    if (positions instanceof THREE.BufferAttribute) positions.setUsage(THREE.DynamicDrawUsage);
    panel.boundingSphere = new THREE.Sphere(new THREE.Vector3(-1.9, 3, 0), 3);
    return panel;
  });
  const staff = new THREE.CylinderGeometry(0.047, 0.067, 4.5, 7);
  const spike = new THREE.OctahedronGeometry(0.17);
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2916, metalness: 0.23 });
  const gilt = new THREE.MeshStandardMaterial({ color: 0xffda84, metalness: 0.32, roughness: 0.25 });
  const groups = battle.companies.map((company, i) => {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(staff, wood);
    pole.position.y = 2.25;
    const tip = new THREE.Mesh(spike, gilt);
    tip.position.y = 4.65;
    tip.scale.y = 2.3;
    const material = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { pattern: { value: cloths[company.side] } },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vLocal;
        void main(){
          vUv=uv;
          vLocal=position;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }
      `,
      fragmentShader: `
        uniform sampler2D pattern;
        varying vec2 vUv;
        varying vec3 vLocal;
        void main(){
          vec4 c=texture2D(pattern,vUv);
          if(c.a<.55) discard;
          vec3 n=normalize(cross(dFdx(vLocal),dFdy(vLocal)));
          float light=.82+.33*n.x+.12*n.y+.15*vUv.y;
          gl_FragColor=vec4(c.rgb*light+vec3(.12,.07,.03)*abs(n.x),1.);
        }
      `,
    });
    const flag = new THREE.Mesh(panels[i], material);
    group.add(pole, tip, flag);
    scene.add(group);
    return group;
  });
  return {
    // Keyboard focus follows the cloth itself without drawing any UI over the scene.
    focus(index: number | null) {
      groups.forEach((group, i) => group.scale.setScalar(i === index ? 1.15 : 1));
    },
    update(dt: number, reduced: boolean) {
      for (const v of velocity) v.set(0, 0);
      for (const unit of battle.units) {
        velocity[unit.company].x += unit.vx;
        velocity[unit.company].y += unit.vy;
      }
      battle.companies.forEach((company, i) => {
        const group = groups[i];
        const pose = poses[i];
        const v = velocity[i].divideScalar(Math.max(1, company.size));
        follow(pose, company, v.x, v.y, dt);
        if (reduced) {
          pose.phase = 0;
          pose.tension = 0;
          pose.lean = 0;
        }
        group.visible = company.size >= 6;
        group.position.set(pose.x, 0, pose.z);
        group.rotation.set(0, -pose.heading, pose.lean, "YXZ");
        const pos = panels[i].attributes.position;
        drape(pos.array as Float32Array, pose);
        pos.needsUpdate = true;
      });
    },
    pick(raycaster: THREE.Raycaster) {
      // The top of a tall flag can project onto the next rank behind it.
      return battle.companies.find(
        (company, i) =>
          company.side === ATLAS && groups[i].visible && raycaster.intersectObject(groups[i], true).length > 0,
      );
    },
    dispose() {
      cloths.forEach((texture) => texture.dispose());
    },
  };
}
