import * as THREE from "three";
import { addImpacts } from "./impacts";
import { addScarabs } from "./scarabs";
import { addStandards } from "./standards";
import { ATLAS, Battle, COMPANIES, FIELD, type Company, type Point } from "./battle";
import { Choreography } from "./choreography";

export function mountField(canvas: HTMLCanvasElement, { reduced }: { reduced: boolean }) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });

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
  const impacts = reduced ? null : addImpacts(scene, battle);
  const standards = addStandards(scene, battle);
  const choreography = new Choreography(battle);
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();

  let frame = 0,
    last = 0,
    pending = 0;
  let visible = false,
    dirty = true;
  let selected = 1;
  let aim: Point | null = null;
  let drag: { id: number; company: Company; path: Point[] } | null = null;

  const placeCamera = (width: number, height: number) => {
    camera.aspect = width / height;
    const narrow = camera.aspect < 1.4;
    camera.fov = narrow ? 37 : 26;
    camera.position.set(narrow ? -12 : -25, narrow ? 43 : 30, narrow ? 54 : 53);
    camera.lookAt(0, 0.6, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  };

  const resize = () => {
    dirty = true;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(1, rect.width);
    const height = Math.max(1, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    renderer.setPixelRatio(dpr);
    renderer.setSize(width, height, false);
    placeCamera(width, height);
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

  // Only the units respond to gestures. No selection rings or route overlays.
  const direct = (company: Company, path: Point[]) => {
    if (battle.phase === "won") {
      choreography.restart();
      return;
    }
    if (battle.phase !== "field") return;
    const previous = battle.orders;
    battle.order(company, path);
    if (battle.orders > previous) choreography.takeControl();
  };

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const at = toField(event);
    if (!at) return;
    const company = standards.pick(raycaster) ?? battle.nearest(ATLAS, at);
    if (!company) return;
    canvas.setPointerCapture(event.pointerId);
    standards.focus(null);
    aim = null;
    drag = { id: event.pointerId, company, path: [{ x: company.cx, y: company.cy }] };
  };

  const onMove = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    const at = toField(event);
    const previous = drag.path[drag.path.length - 1];
    if (at && Math.hypot(at.x - previous.x, at.y - previous.y) > 0.45) drag.path.push(at);
  };

  const onUp = (event: PointerEvent) => {
    if (!drag || drag.id !== event.pointerId) return;
    const { company, path } = drag;
    drag = null;
    if (event.type === "pointercancel") return;
    const at = toField(event);
    if (at) path.push(at);
    if (path.length > 1) direct(company, path);
  };

  const onFocus = () => {
    if (canvas.matches(":focus-visible")) {
      standards.focus(selected);
      dirty = true;
    }
  };
  const onBlur = () => {
    standards.focus(null);
    aim = null;
    dirty = true;
  };

  const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const key = event.key.toLowerCase();
    if (!["arrowleft", "arrowright", "arrowup", "arrowdown", "a", "d", "enter", " "].includes(key)) return;
    event.preventDefault();
    dirty = true;
    if (key === "arrowleft" || key === "arrowright") {
      selected = (selected + (key === "arrowright" ? 1 : COMPANIES - 1)) % COMPANIES;
      aim = null;
      standards.focus(selected);
      return;
    }
    standards.focus(selected);
    const company = battle.companies[selected];
    if (key === "enter" || key === " ") {
      direct(company, [aim ?? { x: company.cx + 16, y: company.cy }]);
      aim = null;
      return;
    }
    const step = event.shiftKey ? 2.4 : 1.2;
    aim ??= { x: company.cx, y: company.cy };
    if (key === "a" || key === "d")
      aim.x = THREE.MathUtils.clamp(aim.x + (key === "d" ? step : -step), -FIELD.x, FIELD.x);
    if (key === "arrowup" || key === "arrowdown")
      aim.y = THREE.MathUtils.clamp(aim.y + (key === "arrowdown" ? step : -step), -FIELD.y, FIELD.y);
  };

  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    if (!visible || document.hidden) {
      last = now;
      return;
    }
    const still = reduced && battle.phase === "field" && !battle.orders;
    if (still && !dirty) {
      last = now;
      return;
    }
    if (!dirty && now - last < 1000 / 60 - 1) return;
    dirty = false;
    const dt = Math.min(0.15, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (!still) {
      if (!reduced) choreography.step(dt, Boolean(drag));
      pending += dt * (reduced ? 2.4 : 1);
      while (pending >= 1 / 30) {
        battle.step(1 / 30);
        pending -= 1 / 30;
      }
    }
    moveScarabs(dt, canvas.height, reduced, pending);
    impacts?.(dt);
    standards.update(dt, reduced);
    renderer.render(scene, camera);
    if (canvas.dataset.orders !== String(battle.orders)) canvas.dataset.orders = String(battle.orders);
  };

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    dirty = true;
    last = 0;
  });
  const ro = new ResizeObserver(resize);
  observer.observe(canvas);
  ro.observe(canvas);
  const controller = new AbortController();
  const events = { signal: controller.signal };
  canvas.addEventListener("pointerdown", onDown, events);
  canvas.addEventListener("pointermove", onMove, events);
  canvas.addEventListener("pointerup", onUp, events);
  canvas.addEventListener("pointercancel", onUp, events);
  canvas.addEventListener("keydown", onKey, events);
  canvas.addEventListener("focus", onFocus, events);
  canvas.addEventListener("blur", onBlur, events);
  resize();
  frame = requestAnimationFrame(tick);

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    ro.disconnect();
    controller.abort();
    standards.dispose();
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Points || object instanceof THREE.Line) {
        if (object instanceof THREE.InstancedMesh) object.dispose();
        object.geometry.dispose();
        const material = object.material;
        if (Array.isArray(material)) material.forEach((item) => item.dispose());
        else material.dispose();
      }
    });
    renderer.dispose();
  };
}
