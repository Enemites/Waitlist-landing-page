import * as THREE from "three";
import type { PlayId } from "../CasualReel";

export type MotionBeat = "arrive" | "signal" | "choose" | "outcome";

export interface WorldController {
  update: (t: number, beat: MotionBeat, choice: string | null) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smoothstep = (edge0: number, edge1: number, x: number) => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

/* ============================================================================
 * Shared Studio Environment & Crisp Procedural Textures
 * ============================================================================ */

function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x3b82f6);

  const panelGeo = new THREE.PlaneGeometry(14, 14);
  const addPanel = (
    color: number,
    intensity: number,
    pos: [number, number, number],
    rot: [number, number, number]
  ) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(...pos);
    mesh.rotation.set(...rot);
    envScene.add(mesh);
  };

  // Controlled specular highlights without washing out shadows
  addPanel(0xfff5dc, 1.55, [9, 11, 8], [-Math.PI / 4, Math.PI / 4, 0]);
  addPanel(0x38bdf8, 0.95, [-10, 6, -4], [0, Math.PI / 2, 0]);
  addPanel(0x1e293b, 0.4, [0, -9, 0], [-Math.PI / 2, 0, 0]);
  addPanel(0xffffff, 1.2, [0, 12, -9], [Math.PI / 3, 0, 0]);

  const rt = pmrem.fromScene(envScene, 0.04);
  panelGeo.dispose();
  envScene.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.Material) {
      o.material.dispose();
    }
  });
  pmrem.dispose();
  return rt.texture;
}

function makeSkyTexture(stops: [number, string][]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [offset, color] of stops) grad.addColorStop(offset, color);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCheckerTexture(c1: string, c2: string, grout: string, cells = 8): THREE.CanvasTexture {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const step = size / cells;
  ctx.fillStyle = grout;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
      ctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function makeWindowFacadeTexture(wallColor: string, frameColor: string, rows = 4, cols = 3): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle crisp architectural cornices
  ctx.fillStyle = "rgba(15, 23, 42, 0.14)";
  ctx.fillRect(0, 0, 256, 12);
  ctx.fillRect(0, 240, 256, 16);

  const cellW = 256 / cols;
  const cellH = 224 / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const wx = col * cellW + cellW * 0.25;
      const wy = 18 + r * cellH + cellH * 0.2;
      const ww = cellW * 0.5;
      const wh = cellH * 0.58;
      // Deep shadow recess
      ctx.fillStyle = frameColor;
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      // Warm glowing amber or deep twilight blue window glass
      ctx.fillStyle = (r * 3 + col) % 2 === 0 ? "#ffb703" : "#1e3a5f";
      ctx.fillRect(wx, wy, ww, wh);
      // Crisp bright sill
      ctx.fillStyle = "#fff8ee";
      ctx.fillRect(wx - 5, wy + wh, ww + 10, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeTrackTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  // Rich hot-wheels tangerine-orange stunt plastic
  ctx.fillStyle = "#f95700";
  ctx.fillRect(0, 0, 512, 512);

  // Inner darker race-groove band for depth
  ctx.fillStyle = "#e04800";
  ctx.fillRect(58, 0, 396, 512);
  ctx.fillStyle = "#ff6d1f";
  ctx.fillRect(76, 0, 360, 512);

  // Bold high-contrast red/white & cyan racing curbs
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? "#ffffff" : "#00d4ff";
    ctx.fillRect(0, y, 42, 64);
    ctx.fillRect(470, y, 42, 64);
  }

  // Center dashed white stripe
  ctx.fillStyle = "#ffffff";
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(247, y, 18, 34);
  }

  // Glowing electric-cyan boost chevrons
  ctx.fillStyle = "#00f5ff";
  for (let i = 0; i < 2; i++) {
    const cy = 128 + i * 256;
    ctx.beginPath();
    ctx.moveTo(256, cy - 48);
    ctx.lineTo(390, cy + 16);
    ctx.lineTo(390, cy + 52);
    ctx.lineTo(256, cy - 12);
    ctx.lineTo(122, cy + 52);
    ctx.lineTo(122, cy + 16);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 4.5);
  tex.anisotropy = 8;
  return tex;
}

function makeDieFaceTexture(pips: number): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff8eb";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#d4c3a3";
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 242, 242);

  const coords: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [[0.28, 0.28], [0.72, 0.72]],
    3: [[0.26, 0.26], [0.5, 0.5], [0.74, 0.74]],
    4: [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]],
    5: [[0.26, 0.26], [0.74, 0.26], [0.5, 0.5], [0.26, 0.74], [0.74, 0.74]],
    6: [[0.28, 0.24], [0.72, 0.24], [0.28, 0.5], [0.72, 0.5], [0.28, 0.76], [0.72, 0.76]],
  };
  ctx.fillStyle = pips === 1 ? "#dc2626" : "#0f172a";
  for (const [px, py] of coords[pips] ?? coords[5]) {
    ctx.beginPath();
    ctx.arc(px * 256, py * 256, pips === 1 ? 32 : 22, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWoodGrainTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#c98344";
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 42; i++) {
    ctx.fillStyle = i % 2 === 0 ? "rgba(120, 53, 15, 0.14)" : "rgba(255, 220, 175, 0.1)";
    ctx.fillRect(0, i * 12.5, 512, 6 + (i % 3) * 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createPuffyCloud(scale = 1, tint = 0xffffff): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: tint,
    roughness: 0.88,
    metalness: 0.0,
  });
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 0.75],
    [-0.65, -0.1, 0.1, 0.55],
    [0.68, -0.08, -0.05, 0.58],
    [0.2, 0.25, 0.12, 0.52],
    [-0.25, 0.18, -0.1, 0.48],
  ];
  const geo = new THREE.SphereGeometry(1, 16, 12);
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(r * 1.15, r * 0.82, r * 0.9);
    group.add(m);
  }
  group.scale.setScalar(scale);
  return group;
}

/* ============================================================================
 * WORLD 1: GRAVITY BAKERY — Lush Sunlit Zero-G Nintendo-Style Pastry Island
 * ============================================================================ */
function buildGravityBakery(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  scene.background = makeSkyTexture([
    [0.0, "#0284c7"],
    [0.34, "#38bdf8"],
    [0.68, "#fdba74"],
    [1.0, "#fb7185"],
  ]);

  camera.fov = 38;
  camera.position.set(0.25, 4.9, 13.4);
  camera.lookAt(0, 0.45, 0);

  // Rich high-contrast sunlit lighting (deep warm shadows, NOT milky!)
  const hemi = new THREE.HemisphereLight(0xbae6fd, 0xc2410c, 0.62);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.75);
  sun.position.set(7.5, 13, 8.5);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 30;
  sun.shadow.camera.left = -6;
  sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 6;
  sun.shadow.camera.bottom = -6;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0xff4d94, 0.85);
  rim.position.set(-8, 4, -7);
  scene.add(rim);

  const world = new THREE.Group();
  world.position.y = -0.15;
  scene.add(world);

  // 1. Floating Sunlit Checkered Bakery Island
  const tileTex = makeCheckerTexture("#fff5e6", "#f4a261", "#d97742", 8);
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(3.25, 2.95, 0.46, 36),
    [
      new THREE.MeshStandardMaterial({ color: 0xe76f51, roughness: 0.45 }),
      new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.35, metalness: 0.04 }),
      new THREE.MeshStandardMaterial({ color: 0xb54428, roughness: 0.65 }),
    ]
  );
  floor.position.y = -1.6;
  floor.receiveShadow = true;
  world.add(floor);

  const trim = new THREE.Mesh(
    new THREE.TorusGeometry(3.26, 0.14, 14, 48),
    new THREE.MeshStandardMaterial({ color: 0x14b8a6, roughness: 0.25, metalness: 0.1 })
  );
  trim.rotation.x = Math.PI / 2;
  trim.position.y = -1.38;
  trim.receiveShadow = true;
  world.add(trim);

  const baseCone = new THREE.Mesh(
    new THREE.ConeGeometry(2.9, 1.9, 24),
    new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.72 })
  );
  baseCone.rotation.x = Math.PI;
  baseCone.position.y = -2.75;
  world.add(baseCone);

  // Striped Café Awning + Cozy Retro Mint Oven
  const counter = new THREE.Mesh(
    new THREE.BoxGeometry(3.1, 1.05, 1.15),
    new THREE.MeshStandardMaterial({ color: 0xffe8d6, roughness: 0.42 })
  );
  counter.position.set(0, -0.85, -1.45);
  counter.castShadow = true;
  counter.receiveShadow = true;
  world.add(counter);

  const counterTop = new THREE.Mesh(
    new THREE.BoxGeometry(3.32, 0.16, 1.32),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.32 })
  );
  counterTop.position.set(0, -0.27, -1.45);
  counterTop.castShadow = true;
  counterTop.receiveShadow = true;
  world.add(counterTop);

  const ovenBody = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 1.02, 1.14),
    new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.26, metalness: 0.15 })
  );
  ovenBody.position.set(0, -0.84, -1.36);
  ovenBody.castShadow = true;
  world.add(ovenBody);

  const ovenGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.5, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0xffb703,
      emissive: 0xf97316,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    })
  );
  ovenGlass.position.set(0, -0.88, -0.78);
  world.add(ovenGlass);

  // 2. HERO CENTERPIECE: Giant Golden Baked Soufflé in Striped Fluted Ramekin!
  const souffleGroup = new THREE.Group();
  souffleGroup.position.set(0, 1.45, 0.25);
  world.add(souffleGroup);

  const ramekinMat = new THREE.MeshPhysicalMaterial({
    color: 0xfffaf2,
    roughness: 0.18,
    clearcoat: 0.85,
  });
  const ramekin = new THREE.Mesh(new THREE.CylinderGeometry(1.02, 0.84, 0.84, 28), ramekinMat);
  ramekin.castShadow = true;
  ramekin.receiveShadow = true;
  souffleGroup.add(ramekin);

  const ribGeo = new THREE.CapsuleGeometry(0.06, 0.58, 6, 8);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const rib = new THREE.Mesh(ribGeo, ramekinMat);
    rib.position.set(Math.cos(a) * 0.94, 0, Math.sin(a) * 0.94);
    rib.castShadow = true;
    souffleGroup.add(rib);
  }

  const band = new THREE.Mesh(
    new THREE.TorusGeometry(1.01, 0.055, 10, 32),
    new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.22 })
  );
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.34;
  souffleGroup.add(band);

  // Rich caramelized golden-brown baked soufflé crown
  const soufflePuff = new THREE.Mesh(
    new THREE.SphereGeometry(1.0, 28, 20),
    new THREE.MeshStandardMaterial({ color: 0xe69538, roughness: 0.52 })
  );
  soufflePuff.scale.set(1.02, 0.84, 1.02);
  soufflePuff.position.y = 0.64;
  soufflePuff.castShadow = true;
  souffleGroup.add(soufflePuff);

  const souffleTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.84, 24, 16),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.42 })
  );
  souffleTop.scale.set(1.04, 0.42, 1.04);
  souffleTop.position.y = 1.18;
  souffleTop.castShadow = true;
  souffleGroup.add(souffleTop);

  // Glossy red strawberry + vibrant green mint leaf + melting butter pat!
  const berry = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 0.38, 16),
    new THREE.MeshPhysicalMaterial({ color: 0xe11d48, roughness: 0.14, clearcoat: 1 })
  );
  berry.rotation.x = Math.PI;
  berry.position.set(0.18, 1.62, 0.15);
  berry.castShadow = true;
  souffleGroup.add(berry);

  const leaf = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.35 })
  );
  leaf.scale.set(1.3, 0.25, 0.7);
  leaf.position.set(0.32, 1.72, 0.16);
  leaf.rotation.z = -0.35;
  souffleGroup.add(leaf);

  const butterPat = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.13, 0.32),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.22 })
  );
  butterPat.position.set(-0.22, 1.5, -0.05);
  butterPat.rotation.set(0.18, 0.45, -0.14);
  butterPat.castShadow = true;
  souffleGroup.add(butterPat);

  // 3. Vibrant Glossy Sprinkled Donuts (framed cleanly INSIDE the card bounds!)
  const makeDonut = (icingHex: number, sprinkleColors: number[], scale = 1) => {
    const g = new THREE.Group();
    const dough = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.22, 20, 32),
      new THREE.MeshStandardMaterial({ color: 0xc97b36, roughness: 0.5 })
    );
    dough.castShadow = true;
    g.add(dough);

    const icing = new THREE.Mesh(
      new THREE.TorusGeometry(0.48, 0.232, 18, 32),
      new THREE.MeshPhysicalMaterial({
        color: icingHex,
        roughness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    icing.scale.set(1, 1, 0.82);
    icing.position.z = 0.05;
    icing.castShadow = true;
    g.add(icing);

    const sprGeo = new THREE.CapsuleGeometry(0.025, 0.08, 4, 6);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.15;
      const r = 0.38 + (i % 3) * 0.095;
      const spr = new THREE.Mesh(
        sprGeo,
        new THREE.MeshStandardMaterial({
          color: sprinkleColors[i % sprinkleColors.length],
          roughness: 0.2,
        })
      );
      spr.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.22);
      spr.rotation.set(0.3, 0.4, a + i);
      g.add(spr);
    }
    g.scale.setScalar(scale);
    return g;
  };

  const floaters: {
    obj: THREE.Object3D;
    base: [number, number, number];
    amp: number;
    speed: number;
    phase: number;
    spin: [number, number, number];
  }[] = [];

  // Positioned tightly around the soufflé so all donuts are 100% visible without edge cropping!
  const donut1 = makeDonut(0xec4899, [0xffffff, 0xfde047, 0x38bdf8, 0x4ade80], 0.94);
  world.add(donut1);
  floaters.push({ obj: donut1, base: [-1.22, 2.75, 0.45], amp: 0.22, speed: 1.3, phase: 0.4, spin: [0.45, 0.65, 0.2] });

  const donut2 = makeDonut(0x10b981, [0xf43f5e, 0xfde047, 0xffffff], 0.88);
  world.add(donut2);
  floaters.push({ obj: donut2, base: [1.28, 2.55, 0.15], amp: 0.24, speed: 1.15, phase: 2.1, spin: [-0.35, 0.55, 0.3] });

  const donut3 = makeDonut(0x6d28d9, [0xfde047, 0xf472b6, 0x38bdf8], 0.78);
  world.add(donut3);
  floaters.push({ obj: donut3, base: [-1.18, 0.32, 1.05], amp: 0.2, speed: 1.5, phase: 3.8, spin: [0.5, -0.4, 0.25] });

  // 4. Chunky Golden Croissant
  const croissant = new THREE.Group();
  const croisMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.34 });
  for (let i = -2; i <= 2; i++) {
    const a = i * 0.42;
    const seg = new THREE.Mesh(new THREE.SphereGeometry(0.32 - Math.abs(i) * 0.05, 16, 14), croisMat);
    seg.position.set(Math.sin(a) * 0.66, 0, Math.cos(a) * 0.38 - 0.36);
    seg.scale.set(1.05, 0.85, 1.25);
    seg.castShadow = true;
    croissant.add(seg);
  }
  world.add(croissant);
  floaters.push({ obj: croissant, base: [1.18, 0.35, 1.05], amp: 0.22, speed: 1.4, phase: 1.2, spin: [0.3, 0.45, -0.3] });

  // 5. Cobalt Ceramic Teacup floating top-center-right
  const cup = new THREE.Group();
  const cupMat = new THREE.MeshPhysicalMaterial({ color: 0x0284c7, roughness: 0.12, clearcoat: 1 });
  const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.24, 0.46, 22), cupMat);
  cupBody.castShadow = true;
  cup.add(cupBody);
  const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.045, 10, 18), cupMat);
  cupHandle.position.set(0.33, 0.02, 0);
  cup.add(cupHandle);
  const teaDisk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.3, 0.04, 18),
    new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.15 })
  );
  teaDisk.position.y = 0.2;
  cup.add(teaDisk);
  world.add(cup);
  floaters.push({ obj: cup, base: [0.35, 3.55, -0.3], amp: 0.18, speed: 1.25, phase: 4.5, spin: [0.25, 0.7, 0.15] });

  // Sparkling golden sugar stars
  const sparkles: THREE.Mesh[] = [];
  const starGeo = new THREE.OctahedronGeometry(0.1, 0);
  const starMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.85,
    roughness: 0.2,
  });
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Mesh(starGeo, starMat);
    const a = (i / 14) * Math.PI * 2;
    const rad = 1.25 + (i % 3) * 0.55;
    s.position.set(Math.cos(a) * rad, 0.5 + (i % 5) * 0.65, Math.sin(a) * rad);
    world.add(s);
    sparkles.push(s);
  }

  const clouds = [
    createPuffyCloud(1.3, 0xffffff),
    createPuffyCloud(1.0, 0xffe4cc),
  ];
  clouds[0].position.set(-4.2, 3.3, -6.5);
  clouds[1].position.set(4.5, 3.8, -7.2);
  clouds.forEach((c) => scene.add(c));

  let smoothLift = 0;
  let smoothSpin = 0;

  return {
    update(t: number, beat: MotionBeat, choice: string | null) {
      const targetLift =
        beat === "outcome" && choice === "zip"
          ? -0.8
          : beat === "outcome"
          ? 0.65
          : beat === "choose"
          ? 0.38
          : beat === "signal"
          ? 0.24
          : 0;
      const targetSpin = beat === "outcome" ? 0.55 : beat === "choose" ? 0.25 : 0;
      smoothLift = lerp(smoothLift, targetLift, 0.05);
      smoothSpin = lerp(smoothSpin, targetSpin, 0.05);

      world.rotation.y = Math.sin(t * 0.35) * 0.2 + smoothSpin;

      souffleGroup.position.y = 1.45 + smoothLift + Math.sin(t * 1.65) * 0.2;
      souffleGroup.rotation.z = Math.sin(t * 1.1) * 0.12;
      souffleGroup.rotation.y = t * 0.42;

      for (const f of floaters) {
        f.obj.position.set(
          f.base[0] + Math.sin(t * 0.8 + f.phase) * 0.11,
          f.base[1] + smoothLift * 1.1 + Math.sin(t * f.speed + f.phase) * f.amp,
          f.base[2] + Math.cos(t * 0.7 + f.phase) * 0.1
        );
        f.obj.rotation.x = t * f.spin[0] + f.phase;
        f.obj.rotation.y = t * f.spin[1];
        f.obj.rotation.z = t * f.spin[2];
      }

      sparkles.forEach((s, i) => {
        s.rotation.y = t * 2 + i;
        s.rotation.x = t * 1.5;
      });

      clouds[0].position.x = -4.2 + Math.sin(t * 0.22) * 0.7;
      clouds[1].position.x = 4.5 + Math.cos(t * 0.18) * 0.8;

      camera.position.x = 0.25 + Math.sin(t * 0.36) * 0.45;
      camera.position.y = 4.9 + Math.cos(t * 0.3) * 0.18;
      camera.lookAt(0, 0.72 + smoothLift * 0.3, 0);
    },
  };
}

/* ============================================================================
 * WORLD 2: FOLDING CITY — Monument Valley × Inception Living Origami Island
 * ============================================================================ */
function buildFoldingCity(scene: THREE.Scene, camera: THREE.PerspectiveCamera, wide: boolean) {
  scene.background = makeSkyTexture([
    [0.0, "#1e3a8a"],
    [0.32, "#0284c7"],
    [0.64, "#38bdf8"],
    [0.86, "#fb923c"],
    [1.0, "#f43f5e"],
  ]);

  camera.fov = wide ? 36 : 38;

  // Dynamic wide-mode framing: computes exact horizontal offset from current aspect ratio
  // so the hero Folding City sits dead-center at screen x = 70% (NDC +0.40) inside the hero center card!
  const getWideOffsetX = () => {
    if (!wide) return 0;
    const dist = 16.6;
    const halfH = dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfW = halfH * camera.aspect;
    // Place world x=0 at screen x=70% (NDC +0.40) on desktop; centered on narrow screens
    const targetNdcX = camera.aspect > 1.15 ? 0.4 : 0;
    return -targetNdcX * halfW;
  };

  camera.position.set(getWideOffsetX(), wide ? 5.6 : 5.4, wide ? 16.6 : 13.8);
  camera.lookAt(getWideOffsetX(), 0.75, 0);

  // Rich dramatic Monument Valley lighting (crisp warm sunlight + deep cobalt bounce shadows!)
  const hemi = new THREE.HemisphereLight(0x93c5fd, 0x312e81, 0.58);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff0cc, 2.85);
  sun.position.set(9, 15, 9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 36;
  sun.shadow.camera.left = -9;
  sun.shadow.camera.right = 9;
  sun.shadow.camera.top = 9;
  sun.shadow.camera.bottom = -9;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0xfb7185, 0.95);
  rim.position.set(-10, 5, -7);
  scene.add(rim);

  // Rich saturated architectural materials
  const ivoryMat = new THREE.MeshStandardMaterial({ color: 0xfff5e4, roughness: 0.46 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe8cfb4, roughness: 0.52 });
  const coralMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.3 });
  const tealMat = new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.32 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.52 });
  const goldGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });
  const facadeTex1 = makeWindowFacadeTexture("#f8ede0", "#475569", 4, 3);
  const facadeTex2 = makeWindowFacadeTexture("#f7c9b6", "#7c2d12", 3, 2);
  const facadeMat1 = new THREE.MeshStandardMaterial({ map: facadeTex1, roughness: 0.45 });
  const facadeMat2 = new THREE.MeshStandardMaterial({ map: facadeTex2, roughness: 0.45 });

  const makeCypress = (h = 0.85) => {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, h * 0.25, 8),
      new THREE.MeshStandardMaterial({ color: 0x6b3a24, roughness: 0.8 })
    );
    trunk.position.y = h * 0.12;
    g.add(trunk);
    const leaves = new THREE.Mesh(new THREE.ConeGeometry(h * 0.28, h * 0.82, 10), emeraldMat);
    leaves.position.y = h * 0.58;
    leaves.castShadow = true;
    g.add(leaves);
    return g;
  };

  // Main Hero Floating City Diorama (scaled crisply so the entire lighthouse + beam sit cleanly inside the center card!)
  const cityRoot = new THREE.Group();
  cityRoot.position.set(0, wide ? -0.42 : -0.1, 0);
  cityRoot.scale.setScalar(wide ? 0.76 : 0.88);
  cityRoot.rotation.y = -Math.PI / 4;
  scene.add(cityRoot);

  // 1. Stepped floating stone plinth & luminous turquoise waterfall pool
  const plinthTop = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.44, 3.4), ivoryMat);
  plinthTop.position.y = -0.22;
  plinthTop.receiveShadow = true;
  plinthTop.castShadow = true;
  cityRoot.add(plinthTop);

  const plinthMid = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.52, 2.7), sandMat);
  plinthMid.position.y = -0.68;
  plinthMid.castShadow = true;
  cityRoot.add(plinthMid);

  const plinthBase = new THREE.Mesh(new THREE.ConeGeometry(1.88, 1.9, 4), navyMat);
  plinthBase.rotation.y = Math.PI / 4;
  plinthBase.rotation.x = Math.PI;
  plinthBase.position.y = -1.85;
  cityRoot.add(plinthBase);

  const pool = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.08, 1.5),
    new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, roughness: 0.08, clearcoat: 1 })
  );
  pool.position.set(0.35, 0.03, 0.35);
  cityRoot.add(pool);

  // 2. Central Tower + Full Red-and-Ivory Lighthouse with Rotating Volumetric Beam!
  const towerBase = new THREE.Mesh(new THREE.BoxGeometry(1.22, 1.65, 1.22), facadeMat1);
  towerBase.position.set(-0.62, 0.82, -0.62);
  towerBase.castShadow = true;
  towerBase.receiveShadow = true;
  cityRoot.add(towerBase);

  const lighthouse = new THREE.Group();
  lighthouse.position.set(-0.62, 1.65, -0.62);
  cityRoot.add(lighthouse);

  const lh1 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.65, 18), ivoryMat);
  lh1.position.y = 0.32;
  lh1.castShadow = true;
  lighthouse.add(lh1);

  const lh2 = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.36, 0.52, 18), coralMat);
  lh2.position.y = 0.9;
  lh2.castShadow = true;
  lighthouse.add(lh2);

  const lh3 = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.38, 18), ivoryMat);
  lh3.position.y = 1.35;
  lighthouse.add(lh3);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.34, 16), goldGlowMat);
  lantern.position.y = 1.7;
  lighthouse.add(lantern);

  const dome = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.44, 18), coralMat);
  dome.position.y = 2.08;
  dome.castShadow = true;
  lighthouse.add(dome);

  // Volumetric golden rotating lighthouse beam!
  const beamGroup = new THREE.Group();
  beamGroup.position.y = 1.7;
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beamGeo = new THREE.ConeGeometry(0.75, 4.2, 18, 1, true);
  const beam1 = new THREE.Mesh(beamGeo, beamMat);
  beam1.rotation.z = Math.PI / 2;
  beam1.position.x = 2.1;
  beamGroup.add(beam1);
  const beam2 = new THREE.Mesh(beamGeo, beamMat);
  beam2.rotation.z = -Math.PI / 2;
  beam2.position.x = -2.1;
  beamGroup.add(beam2);
  lighthouse.add(beamGroup);

  // 3. FOLDING WING A (Right Street Block — hinges smoothly 0° <-> 86° like Inception!)
  const foldWingA = new THREE.Group();
  foldWingA.position.set(1.7, 0, 0);
  cityRoot.add(foldWingA);

  const streetA = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.3, 2.1), ivoryMat);
  streetA.position.set(0.88, -0.15, 0);
  streetA.castShadow = true;
  streetA.receiveShadow = true;
  foldWingA.add(streetA);

  const hingeA = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.18, 12), tealMat);
  hingeA.rotation.x = Math.PI / 2;
  foldWingA.add(hingeA);

  const houseA1 = new THREE.Mesh(new THREE.BoxGeometry(0.78, 1.1, 0.8), facadeMat2);
  houseA1.position.set(1.05, 0.55, -0.4);
  houseA1.castShadow = true;
  foldWingA.add(houseA1);

  const roofA1 = new THREE.Mesh(new THREE.ConeGeometry(0.65, 0.52, 4), coralMat);
  roofA1.rotation.y = Math.PI / 4;
  roofA1.position.set(1.05, 1.35, -0.4);
  roofA1.castShadow = true;
  foldWingA.add(roofA1);

  const houseA2 = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.74, 0.68), ivoryMat);
  houseA2.position.set(0.88, 0.37, 0.48);
  houseA2.castShadow = true;
  foldWingA.add(houseA2);

  const roofA2 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, 0.76), tealMat);
  roofA2.position.set(0.88, 0.8, 0.48);
  foldWingA.add(roofA2);

  const treeA = makeCypress(0.82);
  treeA.position.set(0.32, 0, -0.55);
  foldWingA.add(treeA);

  // 4. FOLDING WING B (Front Staircase Terrace)
  const foldWingB = new THREE.Group();
  foldWingB.position.set(0, 0, 1.7);
  cityRoot.add(foldWingB);

  const streetB = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.28, 1.5), sandMat);
  streetB.position.set(0, -0.14, 0.75);
  streetB.castShadow = true;
  streetB.receiveShadow = true;
  foldWingB.add(streetB);

  const hingeB = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.06, 12), coralMat);
  hingeB.rotation.z = Math.PI / 2;
  foldWingB.add(hingeB);

  for (let s = 0; s < 5; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.16, 0.22), ivoryMat);
    step.position.set(-0.34, 0.08 + s * 0.14, 0.2 + s * 0.22);
    step.castShadow = true;
    foldWingB.add(step);
  }

  const archPillar1 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.18), coralMat);
  archPillar1.position.set(0.52, 0.42, 0.88);
  archPillar1.castShadow = true;
  foldWingB.add(archPillar1);
  const archPillar2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.85, 0.18), coralMat);
  archPillar2.position.set(0.52, 0.42, 0.3);
  archPillar2.castShadow = true;
  foldWingB.add(archPillar2);
  const archTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.84), ivoryMat);
  archTop.position.set(0.52, 0.9, 0.59);
  archTop.castShadow = true;
  foldWingB.add(archTop);

  // 5. Miniature Red Tram gliding along viaduct!
  const tramRail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 3.4), navyMat);
  tramRail.position.set(-1.45, 0.45, 0.25);
  cityRoot.add(tramRail);

  const tram = new THREE.Group();
  const tramBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.82), coralMat);
  tramBody.castShadow = true;
  tram.add(tramBody);
  const tramWin = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.62), goldGlowMat);
  tramWin.position.y = 0.06;
  tram.add(tramWin);
  tram.position.set(-1.45, 0.72, 0);
  cityRoot.add(tram);

  // 6. Monument-Valley Explorer Character
  const explorer = new THREE.Group();
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.48, 14), ivoryMat);
  cloak.position.y = 0.24;
  cloak.castShadow = true;
  explorer.add(cloak);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), navyMat);
  head.position.y = 0.54;
  explorer.add(head);
  const hat = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.28, 14), coralMat);
  hat.position.y = 0.72;
  explorer.add(hat);
  explorer.position.set(0.52, 0.02, -0.52);
  cityRoot.add(explorer);

  const t1 = makeCypress(0.95);
  t1.position.set(1.1, 0, -1.1);
  cityRoot.add(t1);
  const t2 = makeCypress(0.75);
  t2.position.set(-1.05, 0, 1.1);
  cityRoot.add(t2);

  // 7. Wide-mode Left-Side Satellite Islands (revealed smoothly when scrolling!)
  const satellites: THREE.Group[] = [];
  if (wide) {
    const satConfigs: [number, number, number, number][] = [
      [-6.8, 0.5, -1.6, 0.82],
      [-4.6, -1.5, 1.2, 0.56],
      [-8.2, 2.4, -4.2, 0.66],
    ];
    for (const [sx, sy, sz, sc] of satConfigs) {
      const sat = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.35, 2.0), ivoryMat);
      top.castShadow = true;
      top.receiveShadow = true;
      sat.add(top);
      const under = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.5, 4), navyMat);
      under.rotation.x = Math.PI;
      under.rotation.y = Math.PI / 4;
      under.position.y = -0.9;
      sat.add(under);
      const bld = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.15, 0.85), facadeMat2);
      bld.position.set(0, 0.72, 0);
      bld.castShadow = true;
      sat.add(bld);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.52, 4), tealMat);
      rf.rotation.y = Math.PI / 4;
      rf.position.set(0, 1.52, 0);
      sat.add(rf);
      const tr = makeCypress(0.82);
      tr.position.set(0.65, 0.16, 0.55);
      sat.add(tr);
      sat.position.set(sx, sy, sz);
      sat.scale.setScalar(sc);
      sat.rotation.y = -Math.PI / 4;
      scene.add(sat);
      satellites.push(sat);
    }
  }

  const clouds = [
    createPuffyCloud(1.5, 0xffffff),
    createPuffyCloud(1.2, 0xffe8d6),
  ];
  clouds[0].position.set(-5.6, 3.6, -7.2);
  clouds[1].position.set(3.8, 4.2, -7.8);
  clouds.forEach((c) => scene.add(c));

  let foldMix = 0.45;

  return {
    update(t: number, beat: MotionBeat, choice: string | null) {
      const autoWave = smoothstep(0.15, 0.85, (Math.sin(t * 0.75 + 0.6) + 1) * 0.5);
      const targetFold =
        beat === "choose"
          ? 0.95
          : beat === "outcome" && choice === "wave"
          ? 1.0
          : beat === "outcome" && choice === "read"
          ? 0.15
          : autoWave * 0.85;
      foldMix = lerp(foldMix, targetFold, 0.055);

      foldWingA.rotation.z = foldMix * (Math.PI * 0.46);
      foldWingB.rotation.x = -Math.sin(t * 0.65 + 1.4) * 0.32 - (beat === "choose" ? 0.52 : 0.15);

      beamGroup.rotation.y = t * 1.15;
      tram.position.z = Math.sin(t * 0.85) * 1.1;
      explorer.position.y = 0.02 + Math.abs(Math.sin(t * 3.2)) * 0.12;
      explorer.rotation.y = Math.sin(t * 0.9) * 0.6;

      cityRoot.position.y = (wide ? -0.42 : -0.1) + Math.sin(t * 0.9) * 0.12;
      cityRoot.rotation.y = -Math.PI / 4 + Math.sin(t * 0.3) * 0.14 + (beat === "outcome" ? 0.36 : 0);

      satellites.forEach((sat, i) => {
        sat.position.y += Math.sin(t * 0.85 + i * 1.7) * 0.0025;
      });

      clouds[0].position.x = -5.6 + Math.sin(t * 0.18) * 0.9;
      clouds[1].position.x = 3.8 + Math.cos(t * 0.15) * 0.8;

      const cx = getWideOffsetX();
      camera.position.x = cx + Math.sin(t * 0.28) * 0.28;
      camera.position.y = (wide ? 5.6 : 5.4) + Math.cos(t * 0.24) * 0.16;
      camera.lookAt(cx, wide ? 0.55 : 0.72, 0);
    },
  };
}

/* ============================================================================
 * WORLD 3: TURBO TOYBOX — Dramatic Mario-Kart × Toy Story Low-Angle Stunt Jump
 * ============================================================================ */
function buildTurboToybox(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  scene.background = makeSkyTexture([
    [0.0, "#1d4ed8"],
    [0.36, "#0ea5e9"],
    [0.7, "#38bdf8"],
    [0.9, "#fde047"],
    [1.0, "#fb923c"],
  ]);

  // Dramatic heroic 3/4 pursuit camera looking straight up the orange stunt jump!
  camera.fov = 42;
  camera.position.set(0.15, 2.45, 7.6);
  camera.lookAt(0, 1.35, -1.2);

  // Rich high-contrast sunlit toyroom lighting
  const hemi = new THREE.HemisphereLight(0x93c5fd, 0x9a3412, 0.62);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff5dc, 2.8);
  sun.position.set(6, 12, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 28;
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0x00f5ff, 1.15);
  rim.position.set(-7, 5, -6);
  scene.add(rim);

  const world = new THREE.Group();
  scene.add(world);

  // 1. Rich Warm Oak Wooden Desk Surface
  const woodTex = makeWoodGrainTexture();
  const desk = new THREE.Mesh(
    new THREE.BoxGeometry(14, 0.8, 16),
    new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.45 })
  );
  desk.position.set(0, -0.45, -1.5);
  desk.receiveShadow = true;
  world.add(desk);

  // 2. Giant Glossy LEGO-Style Interlocking Toy Bricks framing left & right!
  const makeToyBrick = (color: number, wUnits: number, dUnits: number) => {
    const g = new THREE.Group();
    const mat = new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    });
    const bw = wUnits * 0.62;
    const bd = dUnits * 0.62;
    const bh = 0.72;
    const body = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const studGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.14, 16);
    for (let ix = 0; ix < wUnits; ix++) {
      for (let iz = 0; iz < dUnits; iz++) {
        const stud = new THREE.Mesh(studGeo, mat);
        stud.position.set(
          (ix - (wUnits - 1) / 2) * 0.62,
          bh / 2 + 0.07,
          (iz - (dUnits - 1) / 2) * 0.62
        );
        stud.castShadow = true;
        g.add(stud);
      }
    }
    return g;
  };

  const brickRed = makeToyBrick(0xef4444, 2, 2);
  brickRed.position.set(-2.2, 0.35, -1.6);
  brickRed.rotation.y = 0.32;
  world.add(brickRed);

  const brickYellow = makeToyBrick(0xfacc15, 2, 2);
  brickYellow.position.set(-2.1, 1.08, -1.6);
  brickYellow.rotation.y = -0.14;
  world.add(brickYellow);

  const brickBlue = makeToyBrick(0x2563eb, 2, 2);
  brickBlue.position.set(2.25, 0.35, -1.9);
  brickBlue.rotation.y = -0.28;
  world.add(brickBlue);

  const brickGreen = makeToyBrick(0x16a34a, 2, 2);
  brickGreen.position.set(2.2, 1.08, -1.85);
  brickGreen.rotation.y = 0.18;
  world.add(brickGreen);

  // 3. Oversized Chunky 3D Toy Die right beside the foreground ramp!
  const dieMats = [1, 2, 3, 4, 5, 6].map(
    (n) =>
      new THREE.MeshPhysicalMaterial({
        map: makeDieFaceTexture(n),
        roughness: 0.18,
        clearcoat: 0.8,
      })
  );
  const die = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), dieMats);
  die.position.set(-1.95, 0.56, 1.85);
  die.rotation.set(0.08, 0.52, -0.06);
  die.castShadow = true;
  die.receiveShadow = true;
  world.add(die);

  // 4. Giant Yellow #2 Wooden Pencil resting diagonally on right side!
  const pencil = new THREE.Group();
  const penShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 4.4, 6),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 })
  );
  penShaft.rotation.z = Math.PI / 2;
  penShaft.castShadow = true;
  pencil.add(penShaft);
  const penTip = new THREE.Mesh(
    new THREE.ConeGeometry(0.18, 0.52, 6),
    new THREE.MeshStandardMaterial({ color: 0xf4c99b, roughness: 0.6 })
  );
  penTip.rotation.z = -Math.PI / 2;
  penTip.position.x = 2.46;
  pencil.add(penTip);
  const penLead = new THREE.Mesh(
    new THREE.ConeGeometry(0.065, 0.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
  );
  penLead.rotation.z = -Math.PI / 2;
  penLead.position.x = 2.66;
  pencil.add(penLead);
  const penFerrule = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.19, 0.26, 12),
    new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.2, metalness: 0.85 })
  );
  penFerrule.rotation.z = Math.PI / 2;
  penFerrule.position.x = -2.32;
  pencil.add(penFerrule);
  const penEraser = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, 0.32, 12),
    new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.6 })
  );
  penEraser.rotation.z = Math.PI / 2;
  penEraser.position.x = -2.58;
  pencil.add(penEraser);
  pencil.position.set(1.85, 0.22, 1.35);
  pencil.rotation.y = 0.85;
  world.add(pencil);

  // 5. Sweeping Orange Stunt Track running straight from foreground UP into a sky jump!
  const trackCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.35, 0.12, 4.6),
    new THREE.Vector3(-0.18, 0.22, 2.2),
    new THREE.Vector3(0.05, 0.55, 0.2),
    new THREE.Vector3(0.12, 1.48, -1.6),
    new THREE.Vector3(0.0, 2.55, -3.2),
  ]);

  const trackTex = makeTrackTexture();
  const segs = 48;
  const halfW = 1.02;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= segs; i++) {
    const u = i / segs;
    const pt = trackCurve.getPoint(u);
    const tan = trackCurve.getTangent(u).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const bank = Math.sin(u * Math.PI) * 0.14;
    right.applyAxisAngle(tan, bank);

    const leftPt = pt.clone().addScaledVector(right, -halfW);
    const rightPt = pt.clone().addScaledVector(right, halfW);
    positions.push(leftPt.x, leftPt.y, leftPt.z, rightPt.x, rightPt.y, rightPt.z);
    uvs.push(0, u, 1, u);
    if (i < segs) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const trackGeo = new THREE.BufferGeometry();
  trackGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  trackGeo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  trackGeo.setIndex(indices);
  trackGeo.computeVertexNormals();

  const trackMesh = new THREE.Mesh(
    trackGeo,
    new THREE.MeshPhysicalMaterial({
      map: trackTex,
      roughness: 0.24,
      clearcoat: 0.55,
      side: THREE.DoubleSide,
    })
  );
  trackMesh.castShadow = true;
  trackMesh.receiveShadow = true;
  world.add(trackMesh);

  // Glowing Neon Cyan Stunt Gate Arch framing the jump crest!
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(1.52, 0.13, 14, 36, Math.PI),
    new THREE.MeshStandardMaterial({
      color: 0x00f5ff,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.8,
      roughness: 0.15,
    })
  );
  arch.position.set(0.08, 1.48, -1.6);
  world.add(arch);

  // 6. TWO CHUNKY GLOSSY STYLIZED 3D STUNT BUGGIES!
  const makeBuggy = (bodyHex: number, accentHex: number) => {
    const car = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({
      color: bodyHex,
      roughness: 0.1,
      metalness: 0.18,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
    });
    const accent = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.22 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.82 });
    const hubMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2, metalness: 0.7 });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 1.36), paint);
    chassis.position.y = 0.3;
    chassis.castShadow = true;
    car.add(chassis);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.24, 0.44), accent);
    nose.position.set(0, 0.25, 0.78);
    car.add(nose);

    const cabin = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 14), accent);
    cabin.position.set(0, 0.6, -0.04);
    cabin.scale.set(0.95, 0.85, 1.05);
    cabin.castShadow = true;
    car.add(cabin);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 16, 12),
      new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.06, clearcoat: 1 })
    );
    visor.position.set(0, 0.62, 0.16);
    visor.scale.set(1.05, 0.62, 0.7);
    car.add(visor);

    // Tall rear stunt spoiler + uprights
    const wing = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.1, 0.28), accent);
    wing.position.set(0, 0.78, -0.62);
    wing.rotation.x = 0.22;
    wing.castShadow = true;
    car.add(wing);

    const wheelGeo = new THREE.CylinderGeometry(0.27, 0.27, 0.24, 18);
    const hubGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.26, 12);
    const wheels: THREE.Mesh[] = [];
    const wheelPos: [number, number, number][] = [
      [-0.49, 0.27, 0.46],
      [0.49, 0.27, 0.46],
      [-0.51, 0.29, -0.46],
      [0.51, 0.29, -0.46],
    ];
    for (const [wx, wy, wz] of wheelPos) {
      const wMesh = new THREE.Mesh(wheelGeo, tireMat);
      wMesh.rotation.z = Math.PI / 2;
      wMesh.position.set(wx, wy, wz);
      wMesh.castShadow = true;
      const hub = new THREE.Mesh(hubGeo, hubMat);
      wMesh.add(hub);
      car.add(wMesh);
      wheels.push(wMesh);
    }

    // Twin glowing cyan turbo flame exhausts!
    const flameMat = new THREE.MeshBasicMaterial({ color: 0x00f5ff, transparent: true, opacity: 0.95 });
    const flameGeo = new THREE.ConeGeometry(0.14, 0.85, 12);
    const flameL = new THREE.Mesh(flameGeo, flameMat);
    flameL.rotation.x = -Math.PI / 2;
    flameL.position.set(-0.22, 0.32, -1.04);
    car.add(flameL);
    const flameR = new THREE.Mesh(flameGeo, flameMat);
    flameR.rotation.x = -Math.PI / 2;
    flameR.position.set(0.22, 0.32, -1.04);
    car.add(flameR);

    return { car, wheels, flames: [flameL, flameR] };
  };

  const buggy1 = makeBuggy(0xe11d48, 0xfde047);
  world.add(buggy1.car);

  const buggy2 = makeBuggy(0x059669, 0xffffff);
  world.add(buggy2.car);

  // 7. Spinning Golden Collectible Stars arcing cleanly through the sky above the jump!
  const stars: THREE.Mesh[] = [];
  const starMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    emissive: 0xea580c,
    emissiveIntensity: 0.45,
    roughness: 0.14,
    metalness: 0.85,
    clearcoat: 1,
  });
  const starGeo = new THREE.OctahedronGeometry(0.32, 0);
  for (let i = 0; i < 4; i++) {
    const s = new THREE.Mesh(starGeo, starMat);
    const angle = (i - 1.5) * 0.42;
    s.position.set(Math.sin(angle) * 1.15, 3.15 + Math.cos(angle) * 0.55, -2.5 - i * 0.25);
    s.scale.set(1, 1.25, 0.45);
    s.castShadow = true;
    world.add(s);
    stars.push(s);
  }

  const clouds = [createPuffyCloud(1.3, 0xffffff), createPuffyCloud(1.0, 0xfff7ed)];
  clouds[0].position.set(-4.2, 4.6, -7.5);
  clouds[1].position.set(4.4, 4.2, -8.2);
  clouds.forEach((c) => scene.add(c));

  let turboBoost = 1;

  return {
    update(t: number, beat: MotionBeat, choice: string | null) {
      const targetBoost = beat === "outcome" ? 1.9 : beat === "choose" ? 1.5 : beat === "signal" ? 1.25 : 1;
      turboBoost = lerp(turboBoost, targetBoost, 0.06);

      // Fast scrolling boost chevrons along the track!
      trackTex.offset.y = -(t * 1.75 * turboBoost) % 1;

      // Hero candy-red buggy charging up the stunt ramp & hopping airborne!
      const u1 = 0.52 + Math.sin(t * 1.55 * turboBoost) * 0.2;
      const p1 = trackCurve.getPoint(u1);
      const t1 = trackCurve.getTangent(u1);
      const hop1 = Math.max(0, Math.sin(t * 3.1)) * (beat === "outcome" ? 0.58 : 0.22);
      buggy1.car.position.set(p1.x - 0.12, p1.y + 0.04 + hop1, p1.z);
      buggy1.car.lookAt(p1.clone().add(t1));
      buggy1.car.rotation.z += Math.sin(t * 2.2) * 0.1;
      const fLen = 0.85 + Math.sin(t * 30) * 0.35 + (turboBoost - 1) * 0.8;
      buggy1.flames.forEach((fl) => fl.scale.set(1, fLen, 1));
      buggy1.wheels.forEach((w) => (w.rotation.x += 0.3 * turboBoost));

      // Emerald rival buggy drafting closely behind on the right lane!
      const u2 = Math.max(0.14, u1 - 0.28 + Math.cos(t * 1.3) * 0.04);
      const p2 = trackCurve.getPoint(u2);
      const t2 = trackCurve.getTangent(u2);
      buggy2.car.position.set(p2.x + 0.34, p2.y + 0.04, p2.z);
      buggy2.car.lookAt(p2.clone().add(t2));
      buggy2.flames.forEach((fl) => fl.scale.set(0.85, 0.75 + Math.cos(t * 25) * 0.25, 0.85));
      buggy2.wheels.forEach((w) => (w.rotation.x += 0.28 * turboBoost));

      stars.forEach((s, i) => {
        s.rotation.y = t * 2.8 + i * 0.9;
      });

      const tilt = choice === "build" && beat === "outcome" ? 0.15 : 0;
      camera.position.x = 0.15 + Math.sin(t * 0.55) * 0.45;
      camera.position.y = 2.45 + Math.cos(t * 0.48) * 0.16;
      camera.lookAt(0, 1.45, -1.2);
      camera.rotation.z += tilt;
    },
  };
}

/* ============================================================================
 * Public Factory — Mounts a Three.js 3D World onto a Canvas with Full Cleanup
 * ============================================================================ */
export function mountThreeWorld(
  canvas: HTMLCanvasElement,
  world: PlayId,
  wide = false
): WorldController {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const envTex = createStudioEnvironment(renderer);
  scene.environment = envTex;
  scene.environmentIntensity = 0.48;

  const initW = Math.max(1, canvas.clientWidth || (wide ? 1280 : 360));
  const initH = Math.max(1, canvas.clientHeight || (wide ? 720 : 640));
  const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.1, 90);
  renderer.setSize(initW, initH, false);

  const impl =
    world === "rooftop"
      ? buildGravityBakery(scene, camera)
      : world === "archive"
      ? buildFoldingCity(scene, camera, wide)
      : buildTurboToybox(scene, camera);

  return {
    update(t: number, beat: MotionBeat, choice: string | null) {
      impl.update(t, beat, choice);
      renderer.render(scene, camera);
    },
    resize(width: number, height: number) {
      const w = Math.max(1, width);
      const h = Math.max(1, height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    },
    dispose() {
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat) continue;
            for (const val of Object.values(mat)) {
              if (val instanceof THREE.Texture) val.dispose();
            }
            mat.dispose();
          }
        }
      });
      if (scene.background instanceof THREE.Texture) scene.background.dispose();
      envTex.dispose();
      renderer.dispose();
    },
  };
}
