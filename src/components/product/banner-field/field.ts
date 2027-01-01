/*
 * The banner field. A dusk grass plain, two lines of companies, each banner a tall cloth on a pole.
 * The visitor draws a line on the ground; the nearest Atlas company follows it. Vega answers on the
 * same ground. References: Ghost of Tsushima (wind, dusk, vertical banners), Total War: Three Kingdoms
 * and Manor Lords (a company read as a block of banners), Ultimate General: Gettysburg (the plan is a
 * line drawn on the field).
 */
import * as THREE from "three";
import { ATLAS, Battle, FIELD, VEGA, type Company, type Point, type Side } from "./battle";

export type FieldStatus = {
  phase: Battle["phase"];
  atlas: number;
  vega: number;
  orders: number;
  winner: Side | null;
  hint: string;
};

export type FieldHandle = {
  dispose: () => void;
  reform: () => void;
  status: () => FieldStatus;
};

const ATLAS_CLOTH = new THREE.Color("#efbd70");
const VEGA_CLOTH = new THREE.Color("#ef7c62");
const PAGE = new THREE.Color("#0b0c0e");

const CLOTH_W = 0.72;
const CLOTH_H = 2.15;
const POLE_H = 3.05;

function grassTexture() {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = hash(x, y) * 0.55 + hash(x * 0.37, y * 0.41) * 0.45;
      const blade = hash(x * 1.7, y * 0.2) > 0.78 ? 28 : 0;
      const i = (y * size + x) * 4;
      image.data[i] = 48 + n * 22 + blade * 0.4;
      image.data[i + 1] = 52 + n * 24 + blade * 0.5;
      image.data[i + 2] = 34 + n * 12;
      image.data[i + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(18, 10);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function hash(x: number, y: number) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
}

function clothGeometry() {
  const geo = new THREE.PlaneGeometry(CLOTH_W, CLOTH_H, 3, 8);
  geo.translate(CLOTH_W * 0.5 + 0.02, CLOTH_H * 0.5 + 0.55, 0);
  return geo;
}


export function mountField(
  canvas: HTMLCanvasElement,
  options: { reduced: boolean; onStatus: (status: FieldStatus) => void },
): FieldHandle | null {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  if (!renderer.getContext()) return null;
  renderer.setClearColor(PAGE, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(new THREE.Color("#1a1612"), 70, 140);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 160);

  const hemi = new THREE.HemisphereLight(0xe2d0aa, 0x2a2218, 1.05);
  const sun = new THREE.DirectionalLight(0xffd7a0, 1.7);
  sun.position.set(-18, 16, 10);
  const fill = new THREE.DirectionalLight(0x6d7c88, 0.28);
  fill.position.set(12, 8, -14);
  scene.add(hemi, sun, fill);

  const groundMap = grassTexture();
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(220, 160, 1, 1),
    new THREE.MeshStandardMaterial({ map: groundMap, color: 0xb7b48a, roughness: 0.95, metalness: 0 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = false;
  scene.add(ground);

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(90, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: { uTop: { value: new THREE.Color("#090a0c") }, uHorizon: { value: new THREE.Color("#3d2c1c") } },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop; uniform vec3 uHorizon; varying vec3 vP; void main(){ float h = smoothstep(-2.0, 22.0, vP.y); gl_FragColor = vec4(mix(uHorizon, uTop, h), 1.0); }`,
    }),
  );
  scene.add(sky);

  const battle = new Battle();
  const count = battle.units.length;
  const poles = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.032, 0.042, POLE_H, 5),
    new THREE.MeshStandardMaterial({ color: 0x3a3126, roughness: 0.78 }),
    count,
  );
  poles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(poles);
  const arms = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.86, 0.04, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x3a3126, roughness: 0.78 }),
    count,
  );
  arms.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(arms);

  const clothGeo = clothGeometry();
  const tints = new Float32Array(count);
  const phases = new Float32Array(count);
  const leans = new Float32Array(count);
  clothGeo.setAttribute("aTint", new THREE.InstancedBufferAttribute(tints, 1));
  clothGeo.setAttribute("aPhase", new THREE.InstancedBufferAttribute(phases, 1));
  clothGeo.setAttribute("aLean", new THREE.InstancedBufferAttribute(leans, 1));
  const clothUniforms = {
    uTime: { value: 0 },
    uWind: { value: options.reduced ? 0 : 1 },
    uAtlas: { value: ATLAS_CLOTH },
    uVega: { value: VEGA_CLOTH },
  };
  const clothMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0,
    side: THREE.DoubleSide,
  });
  clothMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = clothUniforms.uTime;
    shader.uniforms.uWind = clothUniforms.uWind;
    shader.uniforms.uAtlas = clothUniforms.uAtlas;
    shader.uniforms.uVega = clothUniforms.uVega;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float aTint;
        attribute float aPhase;
        attribute float aLean;
        uniform float uTime;
        uniform float uWind;
        varying float vBannerTint;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vBannerTint = aTint;
        float rise = clamp((position.y - 0.55) / ${CLOTH_H.toFixed(2)}, 0.0, 1.0);
        transformed.x += (sin(uTime * 2.4 + aPhase + position.y * 3.4) * 0.08 + sin(uTime * 1.2 + aPhase) * 0.03) * rise * uWind;
        transformed.z += cos(uTime * 1.7 + aPhase + position.x * 3.0) * 0.05 * rise * uWind;
        transformed.x += aLean * rise * 0.2;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform vec3 uAtlas;
        uniform vec3 uVega;
        varying float vBannerTint;`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        diffuseColor.rgb = mix(uAtlas, uVega, vBannerTint);`);
  };
  const cloth = new THREE.InstancedMesh(clothGeo, clothMaterial, count);
  cloth.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  cloth.frustumCulled = false;
  scene.add(cloth);

  const standards = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.22, 0.7, 5),
    new THREE.MeshStandardMaterial({ color: 0xd8c7a4, roughness: 0.45 }),
    battle.companies.length,
  );
  scene.add(standards);

  const shades = new THREE.InstancedMesh(
    new THREE.CircleGeometry(4.6, 20),
    new THREE.MeshBasicMaterial({ color: 0x070806, transparent: true, opacity: 0.38, depthWrite: false }),
    battle.companies.length,
  );
  scene.add(shades);

  const dummy = new THREE.Object3D();
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();

  const ribbon = (color: THREE.Color) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(80 * 18), 3));
    const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false });
    material.toneMapped = false;
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const line = ribbon(new THREE.Color("#f0c27a"));
  const reply = ribbon(new THREE.Color("#f08a70"));

  const mark = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.72, 40),
    new THREE.MeshBasicMaterial({ color: ATLAS_CLOTH, transparent: true, opacity: 0.0, side: THREE.DoubleSide }),
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.03;
  scene.add(mark);

  let width = 1, height = 1;
  let frame = 0, last = 0, visible = true, elapsed = 0, pending = 0;
  let drawing = false;
  let draft: Point[] = [];
  let chosen: Company | null = null;
  let hover: Company | null = null;
  let keyboard = false;
  let selected = 1;
  let cursor: Point = { x: 0, y: 0 };
  let hint = "Draw a line from an Atlas company.";
  const drawn: { side: Side; path: Point[]; until: number }[] = [];

  battle.onOrder = (company) => {
    if (!company.path) return;
    drawn.push({ side: company.side, path: company.path.map((p) => ({ ...p })), until: elapsed + 8 });
    hint = company.side === ATLAS ? "Atlas is moving. Vega is reading the line." : hint;
  };

  const publish = () => {
    options.onStatus({
      phase: battle.phase,
      atlas: battle.count(ATLAS),
      vega: battle.count(VEGA),
      orders: battle.orders,
      winner: battle.winner,
      hint: battle.phase === "won"
        ? battle.winner === ATLAS ? "Atlas holds the field." : "Vega holds the field."
        : battle.phase === "reform" ? "The companies are standing up again." : hint,
    });
  };

  const placeCamera = () => {
    const aspect = width / Math.max(height, 1);
    camera.aspect = aspect;
    const narrow = width < 720 || aspect < 1.15;
    camera.fov = narrow ? 50 : 37;
    camera.position.set(narrow ? -22 : -27, narrow ? 28 : 18.5, narrow ? 44 : 30);
    camera.lookAt(narrow ? -2.5 : 0, 1.1, 0);
    camera.updateProjectionMatrix();
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    placeCamera();
  };

  const toField = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
    return { x: hit.x, y: hit.z };
  };

  const atlasAt = (at: Point) => {
    const company = battle.nearest(ATLAS, at);
    if (!company) return null;
    return Math.hypot(company.cx - at.x, company.cy - at.y) < 6.5 ? company : null;
  };

  const writeLine = (mesh: THREE.Mesh, path: Point[]) => {
    const geo = mesh.geometry;
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    const n = Math.min(path.length, 80);
    if (n < 2) { geo.setDrawRange(0, 0); return; }
    const side = (i: number) => {
      const prev = path[Math.max(0, i - 1)];
      const next = path[Math.min(n - 1, i + 1)];
      const dx = next.x - prev.x, dy = next.y - prev.y;
      const len = Math.hypot(dx, dy) || 1;
      return { x: (-dy / len) * 0.46, y: (dx / len) * 0.46 };
    };
    let v = 0;
    for (let i = 0; i < n - 1; i++) {
      const a = path[i], b = path[i + 1];
      const sa = side(i), sb = side(i + 1);
      const quad = [
        a.x + sa.x, 0.07, a.y + sa.y, b.x + sb.x, 0.07, b.y + sb.y, a.x - sa.x, 0.07, a.y - sa.y,
        b.x + sb.x, 0.07, b.y + sb.y, b.x - sb.x, 0.07, b.y - sb.y, a.x - sa.x, 0.07, a.y - sa.y,
      ];
      for (const value of quad) pos.array[v++] = value;
    }
    pos.needsUpdate = true;
    geo.setDrawRange(0, (n - 1) * 6);
  };

  const commit = (company: Company, path: Point[]) => {
    if (battle.phase === "won") battle.reform();
    if (battle.phase !== "field") return;
    battle.order(company, path);
    hint = "Atlas is moving. Vega is reading the line.";
    publish();
  };

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    const at = toField(event);
    if (!at) return;
    canvas.setPointerCapture(event.pointerId);
    keyboard = false;
    if (battle.phase === "won") {
      battle.reform();
      hint = "Draw a line from an Atlas company.";
      publish();
    }
    chosen = atlasAt(at) ?? battle.nearest(ATLAS, at);
    if (!chosen) return;
    drawing = true;
    draft = [{ x: chosen.cx, y: chosen.cy }, at];
    mark.material.opacity = 0.85;
    mark.position.set(chosen.cx, 0.03, chosen.cy);
  };
  const onMove = (event: PointerEvent) => {
    const at = toField(event);
    if (!at) return;
    if (drawing && chosen) {
      const lastPoint = draft[draft.length - 1];
      if (Math.hypot(at.x - lastPoint.x, at.y - lastPoint.y) > 0.45) draft.push(at);
      return;
    }
    hover = atlasAt(at);
    canvas.style.cursor = hover ? "crosshair" : "default";
    if (hover) {
      mark.material.opacity = 0.55;
      mark.position.set(hover.cx, 0.03, hover.cy);
    } else if (!drawing) mark.material.opacity = 0;
  };
  const onUp = (event: PointerEvent) => {
    if (!drawing || !chosen) { drawing = false; return; }
    drawing = false;
    const at = toField(event);
    if (at) draft.push(at);
    if (draft.length >= 2) commit(chosen, draft);
    draft = [];
    chosen = null;
    mark.material.opacity = 0;
  };

  const onKey = (event: KeyboardEvent) => {
    keyboard = true;
    const atlas = battle.companies.filter((c) => c.side === ATLAS);
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      selected = (selected + (event.key === "ArrowRight" ? 1 : atlas.length - 1)) % atlas.length;
      const company = atlas[selected];
      cursor = { x: company.cx, y: company.cy };
      mark.material.opacity = 0.85;
      mark.position.set(company.cx, 0.03, company.cy);
      hint = "Arrow keys aim the line. Enter sends the company.";
      publish();
    } else if (event.key.startsWith("Arrow")) {
      event.preventDefault();
      const step = event.shiftKey ? 2.4 : 1.2;
      if (event.key === "ArrowUp") cursor.y -= step;
      if (event.key === "ArrowDown") cursor.y += step;
      if (event.key === "ArrowUp" || event.key === "ArrowDown") {
        cursor.y = Math.max(-FIELD.y, Math.min(FIELD.y, cursor.y));
      }
      mark.material.opacity = 0.9;
      mark.position.set(cursor.x, 0.03, cursor.y);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (battle.phase === "won") {
        battle.reform();
        hint = "Draw a line from an Atlas company.";
        publish();
        return;
      }
      const company = atlas[selected];
      if (!company) return;
      const aim = Math.hypot(cursor.x - company.cx, cursor.y - company.cy) < 1.2
        ? { x: company.cx + 16, y: company.cy }
        : cursor;
      commit(company, [aim]);
    }
  };

  // Aiming forward needs a key that is not already choosing a company.
  const onAim = (event: KeyboardEvent) => {
    if (event.key !== "a" && event.key !== "d" && event.key !== "A" && event.key !== "D") return;
    event.preventDefault();
    keyboard = true;
    const step = event.shiftKey ? 2.4 : 1.2;
    cursor.x += event.key.toLowerCase() === "d" ? step : -step;
    cursor.x = Math.max(-FIELD.x, Math.min(FIELD.x, cursor.x));
    mark.material.opacity = 0.9;
    mark.position.set(cursor.x, 0.03, cursor.y);
  };

  const sync = (time: number) => {
    battle.units.forEach((unit, i) => {
      const yaw = Math.atan2(camera.position.x - unit.x, camera.position.z - unit.y);
      dummy.position.set(unit.x, POLE_H * 0.5, unit.y);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      dummy.rotation.set(0, yaw, 0);
      dummy.position.set(unit.x, POLE_H - 0.08, unit.y);
      dummy.updateMatrix();
      arms.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 0;
      dummy.updateMatrix();
      cloth.setMatrixAt(i, dummy.matrix);
      tints[i] = unit.tint;
      phases[i] = i * 0.37;
      leans[i] = unit.engaged ? 0.4 : Math.min(1, Math.hypot(unit.vx, unit.vy) / 4);
    });
    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    cloth.instanceMatrix.needsUpdate = true;
    (cloth.geometry.getAttribute("aTint") as THREE.InstancedBufferAttribute).needsUpdate = true;
    (cloth.geometry.getAttribute("aLean") as THREE.InstancedBufferAttribute).needsUpdate = true;
    battle.companies.forEach((company, i) => {
      dummy.position.set(company.cx, POLE_H + 0.55, company.cy);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(company.size > 8 ? 1 : 0.001);
      dummy.updateMatrix();
      standards.setMatrixAt(i, dummy.matrix);
    });
    standards.instanceMatrix.needsUpdate = true;
    battle.companies.forEach((company, i) => {
      dummy.position.set(company.cx, 0.02, company.cy);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.setScalar(company.size > 8 ? 1 : 0.001);
      dummy.updateMatrix();
      shades.setMatrixAt(i, dummy.matrix);
    });
    shades.instanceMatrix.needsUpdate = true;

    const live = drawn.filter((item) => item.until > time);
    drawn.length = 0;
    drawn.push(...live);
    const atlasLine = drawing ? draft : live.find((item) => item.side === ATLAS)?.path ?? [];
    const vegaLine = live.find((item) => item.side === VEGA)?.path ?? [];
    writeLine(line, atlasLine);
    writeLine(reply, vegaLine);
    if (keyboard && battle.phase === "field") {
      const company = battle.companies[selected];
      mark.material.opacity = 0.8;
      mark.position.set(cursor.x === 0 && cursor.y === 0 ? company.cx : cursor.x, 0.03, cursor.x === 0 && cursor.y === 0 ? company.cy : cursor.y);
    } else if (battle.phase !== "field") {
      mark.material.opacity = 0;
    }
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (!visible || document.hidden) { last = now; return; }
    const dt = Math.min(0.25, last ? (now - last) / 1000 : 0.016);
    last = now;
    elapsed += dt;
    if (!options.reduced || battle.phase !== "field" || battle.orders > 0) {
      pending += dt * (options.reduced ? 2.4 : 1.15);
      let steps = 0;
      while (pending >= 1 / 30 && steps < 12) {
        battle.step(1 / 30);
        pending -= 1 / 30;
        steps++;
      }
    }
    clothUniforms.uTime.value = options.reduced ? 0 : elapsed;
    sync(elapsed);
    renderer.render(scene, camera);
    if (Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) publish();
  };

  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }, { rootMargin: "80px" });
  const ro = new ResizeObserver(resize);
  observer.observe(canvas);
  ro.observe(canvas);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointercancel", onUp);
  canvas.addEventListener("keydown", onKey);
  canvas.addEventListener("keydown", onAim);
  resize();
  sync(0);
  publish();
  frame = requestAnimationFrame(tick);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      ro.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("keydown", onKey);
      canvas.removeEventListener("keydown", onAim);
      groundMap.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.InstancedMesh) {
          object.geometry.dispose();
          const material = object.material;
          if (Array.isArray(material)) material.forEach((item) => item.dispose());
          else material.dispose();
        }
      });
      renderer.dispose();
    },
    reform() {
      battle.reform();
      hint = "Draw a line from an Atlas company.";
      publish();
    },
    status() {
      return {
        phase: battle.phase,
        atlas: battle.count(ATLAS),
        vega: battle.count(VEGA),
        orders: battle.orders,
        winner: battle.winner,
        hint,
      };
    },
  };
}
