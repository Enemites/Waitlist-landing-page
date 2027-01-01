import * as THREE from "three";
import { addScarabs } from "./scarabs";
import { addStandards } from "./standards";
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
export function mountField(
  canvas: HTMLCanvasElement,
  options: { reduced: boolean; onStatus: (status: FieldStatus) => void },
): FieldHandle | null {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  if (!renderer.getContext()) return null;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 160);
  const sun = new THREE.DirectionalLight(0xffe6b4, 2.6);
  sun.position.set(14, 17, -19);
  scene.add(new THREE.HemisphereLight(0xffe4bc, 0x51402c, 1.5), sun);

  const battle = new Battle();
  const moveScarabs = addScarabs(scene, battle);
  const standards = addStandards(scene, battle);
  let squareView = false;
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();

  const ribbon = (color: THREE.Color) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(80 * 18), 3));
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    material.toneMapped = false;
    const mesh = new THREE.Mesh(geo, material);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const routes = battle.companies.map((c) => ribbon(new THREE.Color(c.side === ATLAS ? "#ffda87" : "#f77f5f")));

  const mark = new THREE.Mesh(
    new THREE.RingGeometry(1.58, 1.7, 72),
    new THREE.MeshBasicMaterial({ color: ATLAS_CLOTH, transparent: true, opacity: 0.0, side: THREE.DoubleSide }),
  );
  mark.rotation.x = -Math.PI / 2;
  mark.position.y = 0.03;
  scene.add(mark);

  let width = 1,
    height = 1;
  let frame = 0,
    last = 0,
    visible = true,
    elapsed = 0,
    pending = 0;
  let drawing = false;
  let draft: Point[] = [];
  let chosen: Company | null = null;
  let keyboard = false;
  let selected = 1;
  let cursor: Point = { x: 0, y: 0 };
  let hint = "Draw a line from an Atlas company.";
  let dirty = true;

  const publish = () => {
    options.onStatus({
      phase: battle.phase,
      atlas: battle.count(ATLAS),
      vega: battle.count(VEGA),
      orders: battle.orders,
      winner: battle.winner,
      hint:
        battle.phase === "won"
          ? battle.winner === ATLAS
            ? "Atlas holds the field."
            : "Vega holds the field."
          : battle.phase === "reform"
            ? "The companies are standing up again."
            : hint,
    });
  };

  const placeCamera = () => {
    const aspect = width / Math.max(height, 1);
    camera.aspect = aspect;
    const narrow = aspect < 1.4;
    squareView = narrow;
    camera.fov = narrow ? 37 : 26;
    camera.position.set(narrow ? -12 : -25, narrow ? 43 : 30, narrow ? 54 : 53);
    camera.lookAt(0, 1.9, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };

  const resize = () => {
    dirty = true;
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, rect.width);
    height = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    placeCamera();
  };

  const toField = (event: PointerEvent) => {
    dirty = true;
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    if (!raycaster.ray.intersectPlane(groundPlane, hit)) return null;
    return { x: hit.x, y: hit.z };
  };

  const atlasAt = (at: Point) => {
    const banner = standards.pick(raycaster);
    if (banner) return banner;
    const company = battle.nearest(ATLAS, at);
    if (!company) return null;
    return Math.hypot(company.cx - at.x, company.cy - at.y) < 6.5 ? company : null;
  };

  // Trim the route behind the company. Sample the full remaining length
  // of long strokes, including the endpoint, within a fixed vertex budget.
  const writeLine = (mesh: THREE.Mesh, path: Point[] | null, travelled: number) => {
    const geo = mesh.geometry;
    if (!path || path.length < 2) {
      geo.setDrawRange(0, 0);
      return;
    }
    let start = 0;
    while (start < path.length - 1 && travelled > 0) {
      const a = path[start],
        b = path[start + 1];
      const distance = Math.hypot(b.x - a.x, b.y - a.y);
      if (travelled < distance) break;
      travelled -= distance;
      start++;
    }
    const last = path.length - 1;
    const segments = Math.min(80, last - start);
    const pos = geo.getAttribute("position") as THREE.BufferAttribute;
    let v = 0,
      ax = 0,
      az = 0,
      bx = 0,
      bz = 0;
    for (let i = 0; i <= segments && segments > 0; i++) {
      const index = start + Math.round((i * (last - start)) / segments);
      let { x, y } = path[index];
      const prev = path[Math.max(start, index - 1)],
        next = path[Math.min(last, index + 1)];
      const dx = next.x - prev.x,
        dy = next.y - prev.y;
      const length = Math.hypot(dx, dy) || 1;
      if (i === 0) {
        const d = Math.hypot(path[start + 1].x - x, path[start + 1].y - y) || 1;
        x += ((path[start + 1].x - x) * travelled) / d;
        y += ((path[start + 1].y - y) * travelled) / d;
      }
      const radius = (squareView ? 0.19 : 0.105) / length;
      const cx = x - dy * radius,
        cz = y + dx * radius;
      const ex = x + dy * radius,
        ez = y - dx * radius;
      if (i > 0) {
        pos.setXYZ(v++, ax, 0.03, az);
        pos.setXYZ(v++, cx, 0.03, cz);
        pos.setXYZ(v++, bx, 0.03, bz);
        pos.setXYZ(v++, cx, 0.03, cz);
        pos.setXYZ(v++, ex, 0.03, ez);
        pos.setXYZ(v++, bx, 0.03, bz);
      }
      ax = cx;
      az = cz;
      bx = ex;
      bz = ez;
    }
    pos.needsUpdate = true;
    geo.setDrawRange(0, v);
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
    draft = [{ x: chosen.cx, y: chosen.cy }];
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
    const hover = atlasAt(at);
    canvas.style.cursor = hover ? "crosshair" : "default";
    if (hover) {
      mark.material.opacity = 0.55;
      mark.position.set(hover.cx, 0.03, hover.cy);
    } else if (!drawing) mark.material.opacity = 0;
  };
  const onLeave = () => {
    if (drawing || keyboard) return;
    dirty = true;
    mark.material.opacity = 0;
  };
  const onUp = (event: PointerEvent) => {
    if (!drawing || !chosen) {
      drawing = false;
      return;
    }
    drawing = false;
    const at = toField(event);
    if (at) draft.push(at);
    if (event.type !== "pointercancel" && draft.length >= 2) commit(chosen, draft);
    draft = [];
    chosen = null;
    mark.material.opacity = 0;
  };

  const onKey = (event: KeyboardEvent) => {
    if (!event.key.startsWith("Arrow") && !["Enter", " "].includes(event.key)) return;
    dirty = true;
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
      const aim =
        Math.hypot(cursor.x - company.cx, cursor.y - company.cy) < 1.2
          ? { x: company.cx + 16, y: company.cy }
          : cursor;
      commit(company, [aim]);
    }
  };

  // Aiming forward needs a key that is not already choosing a company.
  const onAim = (event: KeyboardEvent) => {
    if (event.key !== "a" && event.key !== "d" && event.key !== "A" && event.key !== "D") return;
    event.preventDefault();
    dirty = true;
    keyboard = true;
    const step = event.shiftKey ? 2.4 : 1.2;
    cursor.x += event.key.toLowerCase() === "d" ? step : -step;
    cursor.x = Math.max(-FIELD.x, Math.min(FIELD.x, cursor.x));
    mark.material.opacity = 0.9;
    mark.position.set(cursor.x, 0.03, cursor.y);
  };

  const sync = (time: number, dt = 0) => {
    moveScarabs(dt, canvas.height, options.reduced);
    standards.update(options.reduced ? 0 : time, camera);

    battle.companies.forEach((c, i) => {
      if (drawing && c === chosen) writeLine(routes[i], draft, 0);
      else writeLine(routes[i], c.path, c.travelled);
    });
    mark.scale.setScalar(keyboard ? 1 : 2.75);
    if (keyboard && battle.phase === "field") {
      const company = battle.companies[selected];
      mark.material.opacity = 0.8;
      mark.position.set(
        cursor.x === 0 && cursor.y === 0 ? company.cx : cursor.x,
        0.03,
        cursor.x === 0 && cursor.y === 0 ? company.cy : cursor.y,
      );
    } else if (battle.phase !== "field") {
      mark.material.opacity = 0;
    }
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (!visible || document.hidden) {
      last = now;
      return;
    }
    const idle = battle.phase === "field" && !battle.orders;
    if (idle && options.reduced && !dirty) {
      last = now;
      return;
    }
    if (!dirty && now - last < 1000 / (idle ? 30 : 60) - 1) return;
    dirty = false;
    const dt = Math.min(0.25, last ? (now - last) / 1000 : 0.016);
    last = now;
    elapsed += dt;
    const phaseBeforeStep = battle.phase;
    if (!idle || !options.reduced) {
      pending += dt * (options.reduced ? 2.4 : 1.15);
      let steps = 0;
      while (pending >= 1 / 30 && steps < 12) {
        battle.step(1 / 30);
        pending -= 1 / 30;
        steps++;
      }
    }
    sync(elapsed, dt);
    renderer.render(scene, camera);
    const scoreTick = Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4);
    if (phaseBeforeStep !== battle.phase || (!idle && scoreTick)) publish();
  };

  const observer = new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      dirty = true;
    },
    { rootMargin: "80px" },
  );
  const ro = new ResizeObserver(resize);
  observer.observe(canvas);
  ro.observe(canvas);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerleave", onLeave);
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
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("keydown", onKey);
      canvas.removeEventListener("keydown", onAim);
      standards.dispose();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Points) {
          if (object instanceof THREE.InstancedMesh) object.dispose();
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
