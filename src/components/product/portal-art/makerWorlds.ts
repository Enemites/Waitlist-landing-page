import * as THREE from "three";

export type MakerPlaceId =
  | "bonsai"
  | "reef"
  | "clockwork"
  | "canyon"
  | "pinball"
  | "glacier"
  | "prism";

export type MakerMomentId =
  | "sunset"
  | "festival"
  | "blackout"
  | "snow"
  | "storm"
  | "flood"
  | "fog";

export interface MakerWorldController {
  update: (t: number) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

const TAU = Math.PI * 2;

/* ============================================================================
 * Shared Studio Helpers
 * ============================================================================ */

function createMakerEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x334155);
  const geo = new THREE.PlaneGeometry(14, 14);
  const add = (hex: number, mult: number, p: [number, number, number], r: [number, number, number]) => {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex).multiplyScalar(mult),
        side: THREE.DoubleSide,
      })
    );
    m.position.set(...p);
    m.rotation.set(...r);
    envScene.add(m);
  };
  add(0xfff4dc, 1.5, [9, 11, 8], [-Math.PI / 4, Math.PI / 4, 0]);
  add(0x38bdf8, 0.9, [-10, 6, -4], [0, Math.PI / 2, 0]);
  add(0xffffff, 1.15, [0, 12, -8], [Math.PI / 3, 0, 0]);
  const rt = pmrem.fromScene(envScene, 0.04);
  geo.dispose();
  envScene.traverse((o) => {
    if (o instanceof THREE.Mesh && o.material instanceof THREE.Material) o.material.dispose();
  });
  pmrem.dispose();
  return rt.texture;
}

function makeSkyTexture(stops: [number, string][]): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 512;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [off, col] of stops) g.addColorStop(off, col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePuffyCloud(scale = 1, color = 0xffffff): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.88 });
  const geo = new THREE.SphereGeometry(1, 14, 12);
  const puffs: [number, number, number, number][] = [
    [0, 0, 0, 0.72],
    [-0.6, -0.08, 0.08, 0.52],
    [0.64, -0.06, -0.04, 0.56],
    [0.18, 0.24, 0.08, 0.48],
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.scale.set(r * 1.15, r * 0.8, r * 0.9);
    g.add(m);
  }
  g.scale.setScalar(scale);
  return g;
}

interface MomentRig {
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  rim: THREE.DirectionalLight;
  updateMoment: (t: number) => void;
}

function applyMomentAtmosphere(
  scene: THREE.Scene,
  defaultSky: [number, string][],
  moment: MakerMomentId
): MomentRig {
  const skyMap: Record<MakerMomentId, [number, string][]> = {
    sunset: [
      [0.0, "#0284c7"],
      [0.34, "#f472b6"],
      [0.68, "#fb923c"],
      [1.0, "#fef08a"],
    ],
    festival: [
      [0.0, "#0f172a"],
      [0.4, "#312e81"],
      [0.75, "#7c3aed"],
      [1.0, "#f43f5e"],
    ],
    blackout: [
      [0.0, "#020617"],
      [0.5, "#0f172a"],
      [1.0, "#1e293b"],
    ],
    snow: [
      [0.0, "#1d4ed8"],
      [0.45, "#60a5fa"],
      [0.82, "#dbeafe"],
      [1.0, "#f8fafc"],
    ],
    storm: [
      [0.0, "#0f172a"],
      [0.42, "#1e3a5f"],
      [0.78, "#475569"],
      [1.0, "#64748b"],
    ],
    flood: defaultSky,
    fog: [
      [0.0, "#475569"],
      [0.45, "#94a3b8"],
      [0.85, "#cbd5e1"],
      [1.0, "#e2e8f0"],
    ],
  };

  // Keep each world's signature sky when flood, otherwise blend into the moment's mood
  scene.background = makeSkyTexture(moment === "flood" ? defaultSky : skyMap[moment]);

  const hemi = new THREE.HemisphereLight(0xbae6fd, 0x334155, 0.65);
  const sun = new THREE.DirectionalLight(0xfff4dc, 2.5);
  sun.position.set(7, 12, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 32;
  sun.shadow.camera.left = -7;
  sun.shadow.camera.right = 7;
  sun.shadow.camera.top = 7;
  sun.shadow.camera.bottom = -7;
  sun.shadow.bias = -0.0005;

  const rim = new THREE.DirectionalLight(0x38bdf8, 0.9);
  rim.position.set(-8, 5, -6);

  scene.add(hemi, sun, rim);

  // Moment-specific real 3D lighting & physical weather props!
  let floodPlane: THREE.Mesh | null = null;
  let searchSpot: THREE.SpotLight | null = null;
  const weatherMeshes: { mesh: THREE.Mesh; base: [number, number, number]; speed: number; phase: number }[] = [];

  if (moment === "sunset") {
    sun.color.setHex(0xffb454);
    sun.intensity = 2.9;
    sun.position.set(11, 5.5, 6);
    hemi.color.setHex(0xfda4af);
    hemi.groundColor.setHex(0x4c1d95);
    hemi.intensity = 0.72;
    rim.color.setHex(0xf43f5e);
    rim.intensity = 1.25;
  } else if (moment === "festival") {
    sun.color.setHex(0xfde047);
    sun.intensity = 1.85;
    hemi.color.setHex(0xc084fc);
    hemi.groundColor.setHex(0x9d174d);
    hemi.intensity = 0.78;
    rim.color.setHex(0x38bdf8);
    rim.intensity = 1.4;
    // Floating glowing warm sky lanterns rising in 3D!
    const lGeo = new THREE.CylinderGeometry(0.14, 0.1, 0.24, 10);
    const lColors = [0xfef08a, 0xff758f, 0x38bdf8, 0xfb923c];
    for (let i = 0; i < 14; i++) {
      const col = lColors[i % lColors.length];
      const m = new THREE.Mesh(
        lGeo,
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.0, roughness: 0.2 })
      );
      const bx = -4.2 + (i % 7) * 1.4;
      const by = -1.5 + Math.floor(i / 7) * 3.0;
      const bz = -2.4 + (i % 3) * 1.6;
      m.position.set(bx, by, bz);
      scene.add(m);
      weatherMeshes.push({ mesh: m, base: [bx, by, bz], speed: 0.45 + (i % 3) * 0.18, phase: i * 1.1 });
    }
  } else if (moment === "blackout") {
    sun.color.setHex(0x60a5fa);
    sun.intensity = 0.65;
    hemi.color.setHex(0x1e3a8a);
    hemi.groundColor.setHex(0x020617);
    hemi.intensity = 0.48;
    rim.color.setHex(0x38bdf8);
    rim.intensity = 1.25;
    // Dramatic sweeping 3D flashlight spotlight!
    searchSpot = new THREE.SpotLight(0xfff4cc, 48, 28, Math.PI / 5, 0.45, 1.2);
    searchSpot.position.set(0, 7, 7);
    searchSpot.target.position.set(0, 0.4, 0);
    scene.add(searchSpot, searchSpot.target);
  } else if (moment === "snow") {
    sun.color.setHex(0xf0f9ff);
    sun.intensity = 2.45;
    hemi.color.setHex(0xe0f2fe);
    hemi.groundColor.setHex(0x3b82f6);
    hemi.intensity = 0.85;
    rim.color.setHex(0x93c5fd);
    const sGeo = new THREE.IcosahedronGeometry(0.08, 0);
    const sMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(sGeo, sMat);
      const bx = -4.6 + ((i * 1.73) % 9.2);
      const by = -1.2 + ((i * 1.37) % 5.6);
      const bz = -2.0 + ((i * 2.11) % 4.5);
      m.position.set(bx, by, bz);
      scene.add(m);
      weatherMeshes.push({ mesh: m, base: [bx, by, bz], speed: 0.75 + (i % 4) * 0.2, phase: i * 0.7 });
    }
  } else if (moment === "storm") {
    sun.color.setHex(0x93c5fd);
    sun.intensity = 1.35;
    hemi.color.setHex(0x475569);
    hemi.groundColor.setHex(0x0f172a);
    hemi.intensity = 0.6;
    rim.color.setHex(0x38bdf8);
    rim.intensity = 1.65;
    scene.fog = new THREE.FogExp2(0x1e293b, 0.028);
  } else if (moment === "flood") {
    sun.color.setHex(0xfff7e6);
    sun.intensity = 2.55;
    hemi.color.setHex(0x7dd3fc);
    hemi.groundColor.setHex(0x0e7490);
    hemi.intensity = 0.72;
    // Translucent turquoise rising 3D flood water plane!
    floodPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0x06b6d4,
        roughness: 0.08,
        metalness: 0.1,
        clearcoat: 1,
        transparent: true,
        opacity: 0.62,
      })
    );
    floodPlane.rotation.x = -Math.PI / 2;
    floodPlane.position.y = -0.35;
    scene.add(floodPlane);
  } else if (moment === "fog") {
    sun.color.setHex(0xf8fafc);
    sun.intensity = 2.1;
    hemi.color.setHex(0xe2e8f0);
    hemi.groundColor.setHex(0x64748b);
    hemi.intensity = 0.85;
    scene.fog = new THREE.FogExp2(0xcbd5e1, 0.068);
  }

  return {
    sun,
    hemi,
    rim,
    updateMoment(t: number) {
      if (moment === "festival") {
        for (const item of weatherMeshes) {
          item.mesh.position.y = ((item.base[1] + t * item.speed + 2) % 6.2) - 1.4;
          item.mesh.position.x = item.base[0] + Math.sin(t * 1.1 + item.phase) * 0.35;
        }
      } else if (moment === "snow") {
        for (const item of weatherMeshes) {
          const span = 6.0;
          const y = 4.2 - (((item.base[1] + t * item.speed) % span + span) % span);
          item.mesh.position.y = y;
          item.mesh.position.x = item.base[0] + Math.sin(t * 1.4 + item.phase) * 0.4;
        }
      } else if (moment === "blackout" && searchSpot) {
        searchSpot.target.position.set(Math.sin(t * 1.15) * 2.2, 0.35 + Math.cos(t * 0.85) * 0.7, 0);
        searchSpot.target.updateMatrixWorld();
      } else if (moment === "storm") {
        const flash = Math.sin(t * 3.7) * Math.sin(t * 11.3) > 0.88 ? 4.8 : 1.35;
        sun.intensity = flash;
      } else if (moment === "flood" && floodPlane) {
        floodPlane.position.y = -0.32 + Math.sin(t * 1.6) * 0.12;
      }
    },
  };
}

/* ============================================================================
 * PLACE 1: CLOUD BONSAI — Zen Floating Sakura Rock Shrine
 * ============================================================================ */
function buildCloudBonsai(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  camera.fov = 38;
  camera.position.set(0.4, 3.6, 8.8);
  camera.lookAt(0, 0.7, 0);

  const root = new THREE.Group();
  root.position.y = -0.2;
  scene.add(root);

  // Floating mossy rock island
  const moss = new THREE.Mesh(
    new THREE.CylinderGeometry(2.6, 2.35, 0.42, 24),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.65 })
  );
  moss.position.y = -0.5;
  moss.receiveShadow = true;
  moss.castShadow = true;
  root.add(moss);

  const rock = new THREE.Mesh(
    new THREE.ConeGeometry(2.35, 2.0, 9),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.85 })
  );
  rock.rotation.x = Math.PI;
  rock.position.y = -1.7;
  root.add(rock);

  // Shimmering koi pond inlay
  const pond = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 0.95, 0.06, 20),
    new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, roughness: 0.08, clearcoat: 1 })
  );
  pond.position.set(0.85, -0.28, 0.55);
  root.add(pond);

  // Tiny orange koi orbiting in pond
  const koi = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.06, 0.16, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.25 })
  );
  koi.rotation.z = Math.PI / 2;
  root.add(koi);

  // Iconic Vermilion Torii Gate!
  const torii = new THREE.Group();
  const vermMat = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.3 });
  const darkCapMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 });
  const p1 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.9, 12), vermMat);
  p1.position.set(-0.68, 0.65, 0);
  p1.castShadow = true;
  const p2 = p1.clone();
  p2.position.x = 0.68;
  const beamLower = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.13, 0.16), vermMat);
  beamLower.position.y = 1.25;
  beamLower.castShadow = true;
  const beamUpper = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 0.22), vermMat);
  beamUpper.position.y = 1.62;
  beamUpper.castShadow = true;
  const cap = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.09, 0.28), darkCapMat);
  cap.position.y = 1.75;
  torii.add(p1, p2, beamLower, beamUpper, cap);
  torii.position.set(0.75, -0.25, -0.45);
  torii.rotation.y = -0.38;
  root.add(torii);

  // Sculpted Twisting Bonsai Tree + Chunky Sakura Blossom Canopy!
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 });
  const trunk1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 1.25, 10), trunkMat);
  trunk1.position.set(-0.85, 0.25, -0.15);
  trunk1.rotation.z = -0.28;
  trunk1.castShadow = true;
  root.add(trunk1);

  const trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 1.15, 10), trunkMat);
  trunk2.position.set(-0.42, 1.1, -0.1);
  trunk2.rotation.z = 0.42;
  trunk2.castShadow = true;
  root.add(trunk2);

  const sakuraColors = [0xf472b6, 0xf9a8d4, 0xec4899, 0xfbcfe8];
  const canopy = new THREE.Group();
  const puffs: [number, number, number, number][] = [
    [-0.95, 1.85, -0.15, 0.92],
    [-0.08, 2.02, 0.05, 0.78],
    [-1.55, 1.45, 0.18, 0.65],
    [-0.55, 2.38, -0.22, 0.68],
    [0.35, 1.65, 0.28, 0.56],
    [-0.9, 1.55, 0.52, 0.58],
  ];
  puffs.forEach(([x, y, z, r], i) => {
    const m = new THREE.Mesh(
      new THREE.IcosahedronGeometry(r, 1),
      new THREE.MeshStandardMaterial({ color: sakuraColors[i % sakuraColors.length], roughness: 0.55 })
    );
    m.position.set(x, y, z);
    m.scale.set(1.12, 0.82, 1.0);
    m.castShadow = true;
    canopy.add(m);
  });
  root.add(canopy);

  // Glowing Japanese Stone Lantern
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
  const lantern = new THREE.Group();
  const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.52, 8), stoneMat);
  lPost.position.y = 0.26;
  const lGlow = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.24, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.2 })
  );
  lGlow.position.y = 0.62;
  const lRoof = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 4), stoneMat);
  lRoof.rotation.y = Math.PI / 4;
  lRoof.position.y = 0.86;
  lantern.add(lPost, lGlow, lRoof);
  lantern.position.set(-0.25, -0.3, 1.1);
  root.add(lantern);

  // Drifting pink sakura petals
  const petals: { m: THREE.Mesh; x: number; y: number; z: number; p: number }[] = [];
  const petalGeo = new THREE.PlaneGeometry(0.14, 0.1);
  const petalMat = new THREE.MeshBasicMaterial({ color: 0xfbcfe8, side: THREE.DoubleSide });
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(petalGeo, petalMat);
    const x = -2.2 + (i % 6) * 0.9;
    const y = 0.2 + Math.floor(i / 6) * 1.1;
    const z = -0.8 + (i % 4) * 0.65;
    m.position.set(x, y, z);
    root.add(m);
    petals.push({ m, x, y, z, p: i * 0.9 });
  }

  const c1 = makePuffyCloud(1.15, 0xffffff);
  c1.position.set(-3.6, 2.2, -4.5);
  const c2 = makePuffyCloud(0.95, 0xffe4e6);
  c2.position.set(3.8, 2.6, -5.2);
  scene.add(c1, c2);

  return {
    sky: [
      [0.0, "#0284c7"],
      [0.42, "#38bdf8"],
      [0.78, "#fbcfe8"],
      [1.0, "#fff1f2"],
    ] as [number, string][],
    update(t: number) {
      root.position.y = -0.2 + Math.sin(t * 0.95) * 0.12;
      root.rotation.y = Math.sin(t * 0.35) * 0.24;
      canopy.rotation.z = Math.sin(t * 1.2) * 0.035;
      koi.position.set(0.85 + Math.cos(t * 1.4) * 0.48, -0.22, 0.55 + Math.sin(t * 1.4) * 0.48);
      koi.rotation.y = -t * 1.4;
      for (const pt of petals) {
        pt.m.position.x = pt.x + ((t * 0.55 + pt.p) % 4.2) - 1.4;
        pt.m.position.y = pt.y + Math.sin(t * 1.8 + pt.p) * 0.35;
        pt.m.rotation.set(t * 2 + pt.p, t * 1.4, pt.p);
      }
      camera.position.x = 0.4 + Math.sin(t * 0.32) * 0.45;
      camera.lookAt(0, 0.72, 0);
    },
  };
}

/* ============================================================================
 * PLACE 2: NEON CORAL EXPRESS — Vibrant Yellow Mini-Sub & Glowing Reef Canyon
 * ============================================================================ */
function buildNeonReef(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  camera.fov = 40;
  camera.position.set(0.2, 1.95, 8.2);
  camera.lookAt(0, 0.55, 0);

  const root = new THREE.Group();
  scene.add(root);

  // Sandy coral seabed mound
  const seabed = new THREE.Mesh(
    new THREE.CylinderGeometry(3.5, 4.2, 1.0, 24),
    new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.75 })
  );
  seabed.position.y = -1.6;
  seabed.receiveShadow = true;
  root.add(seabed);

  // Vibrant sculpted tube corals & glowing sea anemones!
  const makeCoralCluster = (hex: number, emissiveHex: number, x: number, z: number, sc = 1) => {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({
      color: hex,
      emissive: emissiveHex,
      emissiveIntensity: 0.55,
      roughness: 0.35,
    });
    const tubes: [number, number, number, number][] = [
      [0, 0.6, 0, 0.22],
      [-0.28, 0.45, 0.14, 0.16],
      [0.3, 0.5, -0.1, 0.18],
      [0.08, 0.38, 0.28, 0.14],
    ];
    for (const [tx, th, tz, tr] of tubes) {
      const m = new THREE.Mesh(new THREE.CapsuleGeometry(tr, th, 6, 10), mat);
      m.position.set(tx, th * 0.6, tz);
      m.rotation.z = -tx * 0.45;
      m.castShadow = true;
      g.add(m);
    }
    g.position.set(x, -1.15, z);
    g.scale.setScalar(sc);
    root.add(g);
    return g;
  };

  makeCoralCluster(0xff4d8d, 0xf43f5e, -1.95, -0.6, 1.35);
  makeCoralCluster(0x2dd4bf, 0x06b6d4, 1.9, -0.9, 1.25);
  makeCoralCluster(0xa855f7, 0x7c3aed, -1.25, 1.15, 0.9);
  makeCoralCluster(0xfb923c, 0xea580c, 1.55, 0.95, 1.05);

  // Giant glowing pearl clam on the seabed
  const clamShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 16, 12, 0, TAU, 0, Math.PI / 2),
    new THREE.MeshPhysicalMaterial({ color: 0xf472b6, roughness: 0.25, clearcoat: 0.8 })
  );
  clamShell.position.set(0.2, -1.05, 1.05);
  clamShell.rotation.x = Math.PI;
  root.add(clamShell);
  const pearl = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 18, 16),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xbae6fd, emissiveIntensity: 1.3, roughness: 0.1 })
  );
  pearl.position.set(0.2, -0.95, 1.05);
  root.add(pearl);

  // HERO: Chunky Pixar-Style Canary Yellow Explorer Mini-Submarine!
  const sub = new THREE.Group();
  sub.position.set(0, 0.9, 0);
  root.add(sub);

  const subYellow = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    roughness: 0.14,
    metalness: 0.15,
    clearcoat: 1.0,
  });
  const subRed = new THREE.MeshStandardMaterial({ color: 0xe11d48, roughness: 0.25 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    roughness: 0.06,
    clearcoat: 1,
  });

  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(0.76, 1.15, 14, 24), subYellow);
  hull.rotation.z = Math.PI / 2;
  hull.castShadow = true;
  sub.add(hull);

  // Big round glass nose viewport
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.64, 20, 16), glassMat);
  dome.position.set(0.82, 0.05, 0);
  sub.add(dome);

  const domeRing = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.07, 10, 28), subRed);
  domeRing.rotation.y = Math.PI / 2;
  domeRing.position.set(0.68, 0.05, 0);
  sub.add(domeRing);

  // Periscope tower on top
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.55, 16), subRed);
  tower.position.set(-0.08, 0.85, 0);
  tower.castShadow = true;
  sub.add(tower);

  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 10), subYellow);
  scope.position.set(-0.08, 1.25, 0);
  sub.add(scope);

  // Headlight beam cone!
  const beam = new THREE.Mesh(
    new THREE.ConeGeometry(0.75, 2.8, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.rotation.z = Math.PI / 2;
  beam.position.set(2.2, 0.05, 0);
  sub.add(beam);

  // Spinning rear propeller!
  const prop = new THREE.Group();
  prop.position.set(-1.38, 0, 0);
  const bladeGeo = new THREE.BoxGeometry(0.08, 0.62, 0.16);
  const b1 = new THREE.Mesh(bladeGeo, subRed);
  const b2 = new THREE.Mesh(bladeGeo, subRed);
  b2.rotation.x = Math.PI / 2;
  prop.add(b1, b2);
  sub.add(prop);

  // Rising glossy bubbles & tiny glowing clownfish school
  const bubbles: { m: THREE.Mesh; x: number; z: number; sp: number; ph: number }[] = [];
  const bubGeo = new THREE.SphereGeometry(0.1, 12, 10);
  const bubMat = new THREE.MeshPhysicalMaterial({ color: 0xe0f2fe, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.72 });
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Mesh(bubGeo, bubMat);
    const sc = 0.55 + (i % 4) * 0.35;
    m.scale.setScalar(sc);
    const x = -2.2 + (i % 6) * 0.85;
    const z = -1.0 + (i % 3) * 0.9;
    root.add(m);
    bubbles.push({ m, x, z, sp: 0.65 + (i % 3) * 0.25, ph: i * 0.8 });
  }

  const fish: THREE.Mesh[] = [];
  const fishMat = new THREE.MeshStandardMaterial({ color: 0xff6b1a, emissive: 0xea580c, emissiveIntensity: 0.4, roughness: 0.3 });
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.32, 8), fishMat);
    f.rotation.z = -Math.PI / 2;
    root.add(f);
    fish.push(f);
  }

  return {
    sky: [
      [0.0, "#0284c7"],
      [0.36, "#0369a1"],
      [0.72, "#0e7490"],
      [1.0, "#082f49"],
    ] as [number, string][],
    update(t: number) {
      sub.position.y = 0.95 + Math.sin(t * 1.55) * 0.22;
      sub.position.x = Math.sin(t * 0.65) * 0.35;
      sub.rotation.z = Math.cos(t * 1.55) * 0.07;
      sub.rotation.y = Math.sin(t * 0.45) * 0.26 - 0.18;
      prop.rotation.x = t * 9.5;

      for (const b of bubbles) {
        b.m.position.set(
          b.x + Math.sin(t * 1.4 + b.ph) * 0.18,
          ((t * b.sp + b.ph) % 4.5) - 1.1,
          b.z
        );
      }
      fish.forEach((f, i) => {
        const a = t * 1.1 + i * 1.25;
        f.position.set(Math.cos(a) * 2.1, 1.45 + Math.sin(a * 2) * 0.35, Math.sin(a) * 1.4 - 0.4);
        f.rotation.y = -a + Math.PI / 2;
      });
      camera.position.x = 0.2 + Math.sin(t * 0.35) * 0.4;
      camera.lookAt(0, 0.55, 0);
    },
  };
}

/* ============================================================================
 * PLACE 3: CLOCKWORK OBSERVATORY — Brass Steampunk Gears & Orbiting Solar Orrery
 * ============================================================================ */
function buildClockworkObservatory(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  camera.fov = 38;
  camera.position.set(0.3, 3.3, 8.8);
  camera.lookAt(0, 0.85, 0);

  const root = new THREE.Group();
  root.position.y = -0.35;
  scene.add(root);

  const brassMat = new THREE.MeshPhysicalMaterial({ color: 0xf59e0b, roughness: 0.2, metalness: 0.85, clearcoat: 0.6 });
  const copperMat = new THREE.MeshPhysicalMaterial({ color: 0xd97706, roughness: 0.28, metalness: 0.8 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.38 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45 });

  // Stepped marble observatory base
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.6, 0.55, 24), marbleMat);
  base.position.y = -0.6;
  base.receiveShadow = true;
  root.add(base);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.38, 0.1, 12, 36), brassMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.32;
  root.add(ring);

  // Interlocking Rotating Brass Gears!
  const makeGear = (radius: number, teeth: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 0.16, 24), mat);
    disk.castShadow = true;
    g.add(disk);
    const toothGeo = new THREE.BoxGeometry(0.22, 0.18, 0.22);
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * TAU;
      const tMesh = new THREE.Mesh(toothGeo, mat);
      tMesh.position.set(Math.cos(a) * (radius + 0.08), 0, Math.sin(a) * (radius + 0.08));
      tMesh.rotation.y = -a;
      g.add(tMesh);
    }
    return g;
  };

  const gear1 = makeGear(1.15, 14, brassMat);
  gear1.position.set(-1.3, 0.05, 0.6);
  root.add(gear1);

  const gear2 = makeGear(0.85, 10, copperMat);
  gear2.position.set(1.35, 0.15, 0.5);
  gear2.rotation.x = 0.28;
  root.add(gear2);

  const gearBack = makeGear(1.45, 16, copperMat);
  gearBack.position.set(0, 1.4, -1.35);
  gearBack.rotation.x = Math.PI / 2;
  root.add(gearBack);

  // Split Observatory Dome with Telescope peering out
  const domeLeft = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 20, 16, 0, Math.PI * 0.85, 0, Math.PI / 2),
    navyMat
  );
  domeLeft.position.set(-0.15, -0.32, -0.2);
  domeLeft.castShadow = true;
  root.add(domeLeft);

  const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 1.5, 16), brassMat);
  scope.position.set(0.35, 0.55, 0.15);
  scope.rotation.z = -0.65;
  scope.castShadow = true;
  root.add(scope);

  // HERO: Floating Glowing Golden Sun & Orbiting Ringed Planets Orrery!
  const orrery = new THREE.Group();
  orrery.position.set(0, 1.95, 0.1);
  root.add(orrery);

  const sunOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 22, 18),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.3, roughness: 0.1 })
  );
  orrery.add(sunOrb);

  // 3 Armillary Brass Rings
  const arm1 = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.045, 10, 40), brassMat);
  const arm2 = new THREE.Mesh(new THREE.TorusGeometry(1.65, 0.04, 10, 48), copperMat);
  arm2.rotation.x = Math.PI / 3;
  orrery.add(arm1, arm2);

  // Ringed Saturn planet orbiting
  const saturnPivot = new THREE.Group();
  const saturn = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 16, 14),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25 })
  );
  saturn.position.set(1.65, 0, 0);
  const satRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.46, 0.055, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.3 })
  );
  satRing.rotation.x = Math.PI / 2.4;
  saturn.add(satRing);
  saturnPivot.add(saturn);
  orrery.add(saturnPivot);

  // Coral moon orbiting inner ring
  const moonPivot = new THREE.Group();
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 14, 12),
    new THREE.MeshStandardMaterial({ color: 0xf43f5e, roughness: 0.3 })
  );
  moon.position.set(-1.15, 0.25, 0);
  moonPivot.add(moon);
  orrery.add(moonPivot);

  return {
    sky: [
      [0.0, "#090d1f"],
      [0.42, "#1e1b4b"],
      [0.78, "#312e81"],
      [1.0, "#4338ca"],
    ] as [number, string][],
    update(t: number) {
      gear1.rotation.y = t * 1.1;
      gear2.rotation.y = -t * 1.45;
      gearBack.rotation.z = t * 0.55;
      arm1.rotation.x = t * 0.65;
      arm1.rotation.y = t * 0.45;
      arm2.rotation.z = -t * 0.5;
      saturnPivot.rotation.y = t * 0.95;
      saturnPivot.rotation.z = 0.28;
      moonPivot.rotation.y = -t * 1.4;
      orrery.position.y = 1.95 + Math.sin(t * 1.2) * 0.1;
      camera.position.x = 0.3 + Math.sin(t * 0.32) * 0.4;
      camera.lookAt(0, 0.9, 0);
    },
  };
}

/* ============================================================================
 * PLACE 4: CANYON MONORAIL — Sun-Baked Desert Mesa & Chrome-Turquoise Bullet Train
 * ============================================================================ */
function buildCanyonMonorail(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  camera.fov = 40;
  camera.position.set(0.35, 3.0, 8.8);
  camera.lookAt(0, 0.75, 0);

  const root = new THREE.Group();
  root.position.y = -0.35;
  scene.add(root);

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.78 });
  const mesaMat = new THREE.MeshStandardMaterial({ color: 0xd9532f, roughness: 0.72 });
  const mesaDarkMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.78 });
  const cactusMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });

  // Desert floor plateau
  const ground = new THREE.Mesh(new THREE.BoxGeometry(10, 0.9, 8), sandMat);
  ground.position.y = -1.2;
  ground.receiveShadow = true;
  root.add(ground);

  // Iconic layered red-rock desert mesas left & right!
  const mesaL = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.75, 2.2, 7), mesaMat);
  mesaL.position.set(-2.35, 0.3, -1.2);
  mesaL.castShadow = true;
  mesaL.receiveShadow = true;
  root.add(mesaL);

  const mesaR = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.95, 2.8, 8), mesaDarkMat);
  mesaR.position.set(2.45, 0.6, -1.4);
  mesaR.castShadow = true;
  mesaR.receiveShadow = true;
  root.add(mesaR);

  // Stylized Saguaro Cacti with pink desert blossoms
  const makeCactus = (x: number, z: number, sc = 1) => {
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.0, 6, 10), cactusMat);
    stem.position.y = 0.6;
    stem.castShadow = true;
    g.add(stem);
    const arm1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.45, 6, 8), cactusMat);
    arm1.position.set(0.28, 0.65, 0);
    arm1.rotation.z = -0.5;
    g.add(arm1);
    const arm2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.38, 6, 8), cactusMat);
    arm2.position.set(-0.26, 0.45, 0);
    arm2.rotation.z = 0.55;
    g.add(arm2);
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.3 })
    );
    bloom.position.y = 1.24;
    g.add(bloom);
    g.position.set(x, -0.75, z);
    g.scale.setScalar(sc);
    root.add(g);
  };
  makeCactus(-1.6, 1.15, 0.95);
  makeCactus(1.75, 1.05, 0.82);
  makeCactus(-0.4, -1.45, 0.78);

  // Elevated Concrete Monorail Viaduct Bridge!
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.45 });
  const railBeam = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.32, 0.58), concreteMat);
  railBeam.position.set(0, 0.88, 0.15);
  railBeam.castShadow = true;
  railBeam.receiveShadow = true;
  root.add(railBeam);

  for (const px of [-2.0, 0, 2.0]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.85, 0.48), concreteMat);
    pillar.position.set(px, -0.1, 0.15);
    pillar.castShadow = true;
    root.add(pillar);
  }

  // HERO: Sleek Retro-Futuristic Chrome & Turquoise Bullet Monorail!
  const train = new THREE.Group();
  train.position.set(0, 1.38, 0.15);
  root.add(train);

  const turqMat = new THREE.MeshPhysicalMaterial({ color: 0x06b6d4, roughness: 0.12, metalness: 0.25, clearcoat: 1 });
  const chromeMat = new THREE.MeshPhysicalMaterial({ color: 0xf8fafc, roughness: 0.1, metalness: 0.85, clearcoat: 1 });
  const winMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.4 });

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 2.3, 12, 20), chromeMat);
  body.rotation.z = Math.PI / 2;
  body.castShadow = true;
  train.add(body);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.2, 0.86), turqMat);
  stripe.position.y = -0.08;
  train.add(stripe);

  for (let i = -2; i <= 2; i++) {
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.88), winMat);
    w.position.set(i * 0.44, 0.12, 0);
    train.add(w);
  }

  // Sun disk blazing in upper canyon sky
  const sunDisk = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 20, 16),
    new THREE.MeshBasicMaterial({ color: 0xfef08a })
  );
  sunDisk.position.set(-2.5, 3.3, -5.5);
  scene.add(sunDisk);

  return {
    sky: [
      [0.0, "#0284c7"],
      [0.42, "#38bdf8"],
      [0.75, "#fdba74"],
      [1.0, "#fb923c"],
    ] as [number, string][],
    update(t: number) {
      // Smooth continuous monorail glide across the canyon!
      train.position.x = Math.sin(t * 0.95) * 1.9;
      camera.position.x = 0.35 + Math.sin(t * 0.35) * 0.45;
      camera.lookAt(0, 0.82, 0);
    },
  };
}

/* ============================================================================
 * PLACE 5: PIXEL PINBALL PLAZA — Glossy Giant Neon Arcade Pinball Playfield
 * ============================================================================ */
function buildPixelPinball(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  camera.fov = 40;
  camera.position.set(0, 5.2, 6.9);
  camera.lookAt(0, 0.25, 0.2);

  const board = new THREE.Group();
  board.rotation.x = 0.22;
  scene.add(board);

  // Glossy dark arcade cabinet playfield with neon trim rails
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 0.36, 7.0),
    new THREE.MeshPhysicalMaterial({ color: 0x1e1b4b, roughness: 0.16, clearcoat: 0.9 })
  );
  deck.position.y = -0.2;
  deck.receiveShadow = true;
  board.add(deck);

  const railMat = new THREE.MeshStandardMaterial({
    color: 0x00f5ff,
    emissive: 0x06b6d4,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.52, 7.0), railMat);
  railL.position.set(-2.7, 0.14, 0);
  const railR = railL.clone();
  railR.position.x = 2.7;
  board.add(railL, railR);

  // 3 Giant Pulsing Neon Mushroom Bumpers!
  const makeBumper = (hex: number, x: number, z: number) => {
    const g = new THREE.Group();
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.56, 0.34, 20),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 })
    );
    base.position.y = 0.17;
    base.castShadow = true;
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.62, 0.28, 22),
      new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 1.15, roughness: 0.15 })
    );
    cap.position.y = 0.48;
    cap.castShadow = true;
    const starTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.08, 6),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.2 })
    );
    starTop.position.y = 0.64;
    g.add(base, cap, starTop);
    g.position.set(x, 0, z);
    board.add(g);
    return g;
  };

  const b1 = makeBumper(0xf43f5e, -1.25, -1.15);
  const b2 = makeBumper(0x22c55e, 1.25, -1.15);
  const b3 = makeBumper(0xfacc15, 0, 0.15);

  // Twin Chunky Arcade Yellow Flippers!
  const flipMat = new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.14, clearcoat: 1 });
  const flipL = new THREE.Group();
  flipL.position.set(-1.35, 0.22, 2.0);
  const flMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 1.0, 8, 12), flipMat);
  flMesh.rotation.z = Math.PI / 2;
  flMesh.position.x = 0.55;
  flMesh.castShadow = true;
  flipL.add(flMesh);
  board.add(flipL);

  const flipR = new THREE.Group();
  flipR.position.set(1.35, 0.22, 2.0);
  const frMesh = flMesh.clone();
  frMesh.position.x = -0.55;
  flipR.add(frMesh);
  board.add(flipR);

  // 2 Mirror-Chrome Steel Pinballs zipping around the playfield!
  const chromeBallMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.04,
    metalness: 1.0,
    clearcoat: 1,
  });
  const ball1 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 18), chromeBallMat);
  ball1.castShadow = true;
  const ball2 = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 18), chromeBallMat);
  ball2.castShadow = true;
  board.add(ball1, ball2);

  return {
    sky: [
      [0.0, "#1e1b4b"],
      [0.45, "#4c1d95"],
      [0.82, "#be185d"],
      [1.0, "#f43f5e"],
    ] as [number, string][],
    update(t: number) {
      // Lively bumper squash-and-pop!
      const s1 = 1 + Math.max(0, Math.sin(t * 5.2)) * 0.16;
      const s2 = 1 + Math.max(0, Math.sin(t * 5.2 + 2.1)) * 0.16;
      const s3 = 1 + Math.max(0, Math.sin(t * 5.2 + 4.2)) * 0.16;
      b1.scale.set(s1, 1, s1);
      b2.scale.set(s2, 1, s2);
      b3.scale.set(s3, 1, s3);

      // Flippers snapping up playfully
      flipL.rotation.y = -0.35 + Math.pow(Math.max(0, Math.sin(t * 3.1)), 6) * 0.72;
      flipR.rotation.y = 0.35 - Math.pow(Math.max(0, Math.sin(t * 3.1 + 1.4)), 6) * 0.72;

      // Pinballs zipping in figure-8 orbits between bumpers!
      ball1.position.set(Math.sin(t * 2.6) * 1.6, 0.32, Math.cos(t * 2.1) * 1.45 - 0.25);
      ball2.position.set(Math.cos(t * 2.2) * 1.45, 0.28, Math.sin(t * 2.8) * 1.25 - 0.55);

      camera.position.x = Math.sin(t * 0.4) * 0.45;
      camera.lookAt(0, 0.25, 0.2);
    },
  };
}

/* ============================================================================
 * PLACE 6: GLACIER GONDOLA — Crisp Alpine Snow Peaks & Crimson Cableway
 * ============================================================================ */
function buildGlacierGondola(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  camera.fov = 38;
  camera.position.set(0.25, 2.9, 8.9);
  camera.lookAt(0, 0.95, 0);

  const root = new THREE.Group();
  root.position.y = -0.35;
  scene.add(root);

  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 });
  const iceMat = new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.18, clearcoat: 0.9 });
  const pineMat = new THREE.MeshStandardMaterial({ color: 0x047857, roughness: 0.55 });

  // Faceted Alpine Snow Peaks framing left & right of a dramatic icy gorge!
  const peakL = new THREE.Mesh(new THREE.ConeGeometry(2.4, 3.8, 6), snowMat);
  peakL.position.set(-2.45, 0.65, -1.2);
  peakL.castShadow = true;
  peakL.receiveShadow = true;
  root.add(peakL);

  const peakR = new THREE.Mesh(new THREE.ConeGeometry(2.6, 4.3, 6), snowMat);
  peakR.position.set(2.55, 0.9, -1.5);
  peakR.castShadow = true;
  peakR.receiveShadow = true;
  root.add(peakR);

  const glacierBase = new THREE.Mesh(new THREE.BoxGeometry(9.5, 1.2, 6.5), iceMat);
  glacierBase.position.y = -1.6;
  glacierBase.receiveShadow = true;
  root.add(glacierBase);

  // Cute Cozy Alpine Timber Chalet with Glowing Warm Windows on the left ridge!
  const chalet = new THREE.Group();
  const cBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.65, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 })
  );
  cBody.castShadow = true;
  const cRoof = new THREE.Mesh(new THREE.ConeGeometry(0.84, 0.5, 4), snowMat);
  cRoof.rotation.y = Math.PI / 4;
  cRoof.position.y = 0.56;
  const cWin = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.24, 0.84),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 2.0 })
  );
  chalet.add(cBody, cRoof, cWin);
  chalet.position.set(-1.55, 0.2, 0.45);
  chalet.rotation.y = 0.35;
  root.add(chalet);

  // Frosted pine trees
  for (const [tx, ty, tz] of [[-2.3, -0.35, 0.9], [1.85, -0.1, 0.8], [1.25, -0.5, 1.1]]) {
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.15, 7), pineMat);
    p.position.set(tx, ty + 0.5, tz);
    p.castShadow = true;
    root.add(p);
  }

  // Diagonal Steel Cableway spanning the gorge!
  const cableStart = new THREE.Vector3(-4.2, 1.85, 0.4);
  const cableEnd = new THREE.Vector3(4.2, 3.05, 0.1);
  const cableCurve = new THREE.LineCurve3(cableStart, cableEnd);
  const cableMesh = new THREE.Mesh(
    new THREE.TubeGeometry(cableCurve, 8, 0.04, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 })
  );
  root.add(cableMesh);

  // HERO: Chunky Crimson-and-White Alpine Gondola Cabin!
  const gondola = new THREE.Group();
  root.add(gondola);

  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.65, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 })
  );
  arm.position.y = -0.32;
  gondola.add(arm);

  const cabinRed = new THREE.MeshPhysicalMaterial({ color: 0xe11d48, roughness: 0.14, clearcoat: 1 });
  const cabinBody = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.95, 0.88), cabinRed);
  cabinBody.position.y = -1.05;
  cabinBody.castShadow = true;
  gondola.add(cabinBody);

  const cabinStripe = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.18, 0.92), snowMat);
  cabinStripe.position.y = -1.35;
  gondola.add(cabinStripe);

  const cabinGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.42, 0.92),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 1.5, roughness: 0.12 })
  );
  cabinGlass.position.y = -0.92;
  gondola.add(cabinGlass);

  return {
    sky: [
      [0.0, "#0369a1"],
      [0.42, "#38bdf8"],
      [0.78, "#bae6fd"],
      [1.0, "#f0f9ff"],
    ] as [number, string][],
    update(t: number) {
      const u = 0.5 + Math.sin(t * 0.65) * 0.24;
      const pt = cableCurve.getPoint(u);
      gondola.position.copy(pt);
      gondola.rotation.z = Math.sin(t * 1.9) * 0.085;
      camera.position.x = 0.25 + Math.sin(t * 0.3) * 0.4;
      camera.lookAt(0, 1.0, 0);
    },
  };
}

/* ============================================================================
 * PLACE 7 (SECRET): THE MIRROR PRISM — Holographic Floating Crystal Cathedral
 * ============================================================================ */
function buildMirrorPrism(scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
  camera.fov = 38;
  camera.position.set(0, 2.2, 8.2);
  camera.lookAt(0, 0.4, 0);

  const root = new THREE.Group();
  scene.add(root);

  const prism = new THREE.Mesh(
    new THREE.OctahedronGeometry(1.45, 0),
    new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x7c3aed,
      emissiveIntensity: 0.75,
      roughness: 0.05,
      metalness: 0.35,
      clearcoat: 1,
    })
  );
  prism.position.y = 0.55;
  prism.scale.set(0.85, 1.38, 0.85);
  root.add(prism);

  const halo1 = new THREE.Mesh(
    new THREE.TorusGeometry(2.1, 0.06, 12, 48),
    new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xf59e0b, emissiveIntensity: 1.6 })
  );
  halo1.position.y = 0.55;
  const halo2 = new THREE.Mesh(
    new THREE.TorusGeometry(2.55, 0.05, 12, 48),
    new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xec4899, emissiveIntensity: 1.6 })
  );
  halo2.position.y = 0.55;
  root.add(halo1, halo2);

  const shards: THREE.Mesh[] = [];
  const shardMat = new THREE.MeshPhysicalMaterial({ color: 0x1e293b, roughness: 0.14, metalness: 0.85, clearcoat: 1 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const s = new THREE.Mesh(new THREE.TetrahedronGeometry(0.45), shardMat);
    s.position.set(Math.cos(a) * 2.8, -0.6 + (i % 3) * 0.7, Math.sin(a) * 2.2);
    root.add(s);
    shards.push(s);
  }

  return {
    sky: [
      [0.0, "#020617"],
      [0.45, "#1e1b4b"],
      [0.82, "#4c1d95"],
      [1.0, "#831843"],
    ] as [number, string][],
    update(t: number) {
      prism.rotation.y = t * 0.85;
      prism.position.y = 0.55 + Math.sin(t * 1.4) * 0.18;
      halo1.rotation.set(t * 0.7, t * 0.5, 0.4);
      halo2.rotation.set(-t * 0.55, t * 0.8, 1.1);
      shards.forEach((s, i) => {
        s.rotation.x = t * 0.8 + i;
        s.rotation.y = t * 0.6 + i;
      });
    },
  };
}

/* ============================================================================
 * Public Factory — Mounts a World Maker 3D Scene with Live Moment Atmosphere
 * ============================================================================ */
export function mountMakerWorld(
  canvas: HTMLCanvasElement,
  place: MakerPlaceId,
  moment: MakerMomentId
): MakerWorldController {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const envTex = createMakerEnvironment(renderer);
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;

  const initW = Math.max(1, canvas.clientWidth || 400);
  const initH = Math.max(1, canvas.clientHeight || 300);
  const camera = new THREE.PerspectiveCamera(38, initW / initH, 0.1, 80);
  renderer.setSize(initW, initH, false);

  const built =
    place === "bonsai"
      ? buildCloudBonsai(scene, camera)
      : place === "reef"
      ? buildNeonReef(scene, camera)
      : place === "clockwork"
      ? buildClockworkObservatory(scene, camera)
      : place === "canyon"
      ? buildCanyonMonorail(scene, camera)
      : place === "pinball"
      ? buildPixelPinball(scene, camera)
      : place === "glacier"
      ? buildGlacierGondola(scene, camera)
      : buildMirrorPrism(scene, camera);

  const momentRig = applyMomentAtmosphere(scene, built.sky, moment);

  return {
    update(t: number) {
      built.update(t);
      momentRig.updateMoment(t);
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
