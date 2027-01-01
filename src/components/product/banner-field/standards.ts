import * as THREE from "three";
import { ATLAS, VEGA, type Battle, type Side } from "./battle";

function weave(side: Side) {
  const canvas = document.createElement("canvas");
  canvas.width = 384;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = side === ATLAS ? "#ffbd42" : "#e33c23";
  ctx.fillRect(0, 0, 384, 256);
  const thread = side === ATLAS ? "#502610" : "#ffdfa1";
  ctx.fillStyle = thread;
  for (const y of [10, 21, 233, 241]) ctx.fillRect(0, y, 384, y === 10 || y === 241 ? 5 : 2);
  ctx.fillRect(361, 0, 6, 256);
  ctx.fillRect(353, 0, 2, 256);
  ctx.save();
  ctx.translate(143, 56);
  ctx.scale(4.5, 4.5);
  ctx.fill(
    new Path2D(
      side === ATLAS ? "M1 27 16 2l15 25h-7L16 13 8 27Zm11 0 4-7 4 7Z" : "M0 6h7l9 13 9-13h7L16 30Zm11 0h10l-5 8Z",
    ),
  );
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
  const clock = { value: 0 };
  const flagGeo = new THREE.PlaneGeometry(3.55, 2.36, 24, 10);
  flagGeo.translate(-1.775, 3.14, 0);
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
      uniforms: { pattern: { value: cloths[company.side] }, clock, offset: { value: i * 2.4 } },
      vertexShader: `
        uniform float clock;
        uniform float offset;
        varying vec2 vUv;
        varying vec3 vLocal;
        void main(){
          vUv=uv;
          float t = clock*3.6 + offset;
          float freeEdge = 1.-uv.x;
          float wave = freeEdge*9.-t+uv.y*1.25;
          vec3 p=position;
          p.z += (.36*sin(wave)+.13*sin(wave*2.25+t*.27))*freeEdge;
          p.y += freeEdge*(.21*sin(wave*.78)-.24+.09*sin(t*1.7+uv.y));
          p.x += freeEdge*(.19+.13*sin(wave));
          vLocal=p;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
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
          float light=.84+.31*n.x+.12*n.y+.12*vUv.y;
          gl_FragColor=vec4(c.rgb*light+vec3(.12,.07,.03)*abs(n.x),1.);
        }
      `,
    });
    const flag = new THREE.Mesh(flagGeo, material);
    group.add(pole, tip, flag);
    scene.add(group);
    return group;
  });
  return {
    update(time: number, camera: THREE.Camera) {
      clock.value = time;
      battle.companies.forEach((company, i) => {
        const group = groups[i];
        group.visible = company.size >= 6;
        const x = company.cx - 1.3 * Math.cos(company.heading);
        const z = company.cy - 1.3 * Math.sin(company.heading);
        group.position.set(x, 0, z);
        group.rotation.y = Math.atan2(camera.position.x - x, camera.position.z - z) + 0.18;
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
