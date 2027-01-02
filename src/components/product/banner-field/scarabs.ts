import * as THREE from "three";
import type { Battle } from "./battle";

// The shell, collar, eyes and articulated legs share one instanced draw.
// Local +X points forward. A leg vertex stores its tripod and joint weight.
function scarabGeometry() {
  const position: number[] = [],
    normal: number[] = [],
    detail: number[] = [];
  const indices: number[] = [];
  const black = 0,
    enamel = 1,
    brass = 2,
    eye = 3;
  function add(geo: THREE.BufferGeometry, finish: number, tripod = 0, ankle = 0) {
    const offset = position.length / 3;
    const p = geo.getAttribute("position");
    position.push(...p.array);
    normal.push(...geo.getAttribute("normal").array);
    for (let i = 0; i < p.count; i++)
      detail.push(finish, tripod, ankle ? THREE.MathUtils.clamp((0.44 - p.getY(i)) / 0.44, 0, 1) : 0);
    const index = geo.getIndex()!;
    for (let i = 0; i < index.count; i++) indices.push(index.getX(i) + offset);
    geo.dispose();
  }
  function oval(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    finish: number,
    segments = 8,
  ) {
    add(new THREE.SphereGeometry(1, segments, 5).scale(rx, ry, rz).translate(x, y, z), finish);
  }
  function taper(a: THREE.Vector3, b: THREE.Vector3, r: number, end: number, finish: number, tripod = 0) {
    const axis = b.clone().sub(a);
    const piece = new THREE.CylinderGeometry(end, r, axis.length(), 4, 1, true);
    piece.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()));
    const middle = a.clone().lerp(b, 0.5);
    add(piece.translate(middle.x, middle.y, middle.z), finish, tripod, 1);
  }
  oval(-0.05, 0.34, 0, 0.54, 0.24, 0.365, black);
  oval(0.36, 0.39, 0, 0.22, 0.21, 0.275, black);
  oval(0.22, 0.53, 0, 0.21, 0.19, 0.36, brass);
  oval(0.24, 0.55, 0, 0.2, 0.195, 0.33, enamel);
  for (const side of [-1, 1]) {
    // Paired elytra and a bright leading edge.
    oval(-0.21, 0.48, side * 0.19, 0.387, 0.268, 0.17, enamel, 10);
    oval(0.51, 0.46, side * 0.17, 0.062, 0.046, 0.075, eye, 5);
    const hook = new THREE.Vector3(0.68, 0.25, side * 0.24);
    taper(new THREE.Vector3(0.37, 0.31, side * 0.16), hook, 0.085, 0.057, brass);
    taper(hook, new THREE.Vector3(0.78, 0.47, side * 0.135), 0.057, 0.004, brass);
    for (const leg of [-1, 0, 1]) {
      const tripod = side * (leg === 0 ? -1 : 1);
      const root = new THREE.Vector3(0.29 * leg, 0.3, side * 0.21);
      const knee = new THREE.Vector3(0.42 * leg, 0.435, side * 0.485);
      const foot = new THREE.Vector3(0.53 * leg, 0.015, side * (leg === 0 ? 0.64 : 0.57));
      taper(root, knee, 0.064, 0.057, brass, tripod);
      taper(knee, foot, 0.08, 0.016, black, tripod);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(indices);
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute("detail", new THREE.Float32BufferAttribute(detail, 3));
  return geometry;
}

export function addScarabs(scene: THREE.Scene, battle: Battle) {
  const count = battle.units.length;
  const motion = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(
    THREE.DynamicDrawUsage,
  );
  const geometry = scarabGeometry();
  geometry.setAttribute("motion", motion);
  const armor = new THREE.ShaderMaterial({
    vertexShader: `
      attribute vec3 detail;
      attribute vec4 motion;
      varying vec3 vLocal;
      varying vec3 vNormalW;
      varying vec3 vView;
      varying vec3 vDetail;
      void main(){
        vec3 p = position;
        float stepPhase = motion.y;
        float stride = motion.z;
        float tripod = detail.y;
        float lift = max(0.,sin(stepPhase)*tripod);
        // Swing forwards in the air, push backwards while planted.
        p.x -= cos(stepPhase)*tripod*stride*detail.z*.24;
        p.y += lift*stride*detail.z*.18;
        p.y += sin(stepPhase*2.)*.034*stride*(1.-detail.z);
        vec4 world = instanceMatrix * vec4(p,1.);
        vLocal = position;
        vView = cameraPosition - world.xyz;
        vNormalW = mat3(instanceMatrix)*normal;
        vDetail = vec3(detail.x,motion.x,motion.w);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      varying vec3 vLocal;
      varying vec3 vNormalW;
      varying vec3 vView;
      varying vec3 vDetail;
      void main(){
        vec3 N = normalize(vNormalW);
        vec3 V = normalize(vView);
        vec3 L = normalize(vec3(.65,.66,-.85));
        vec3 team = mix(vec3(1.,.635,.12),vec3(.99,.215,.105),vDetail.y);
        vec3 paint = vDetail.x < .5 ? vec3(.085,.08,.102) :
          vDetail.x < 1.5 ? team : vec3(.74,.48,.24);
        if (vDetail.x==1.) {
          // Inlaid chevron across both halves of the shell.
          float band = abs(vLocal.x+.15+abs(vLocal.z)*.46);
          paint *= .43+.57*smoothstep(.012,.052,abs(vLocal.z));
          paint = mix(paint,vec3(.105,.062,.05),1.-smoothstep(.027,.06,band));
        }
        float sun = max(0.,dot(N,L));
        float rim = pow(1.-max(0.,dot(N,V)),3.);
        float hot = max(0.,dot(N,normalize(L+V)));
        vec3 base = paint*(.35+.36*N.y+.74*sun);
        vec3 glint = vec3(1.,.84,.53)*(pow(hot,18.)*.72+rim*sun*.77);
        vec3 reflection = vec3(.14,.16,.22)*smoothstep(.36,.62,reflect(-V,N).y);
        vec3 color = base + glint + reflection;
        if(vDetail.x>2.5) color = vec3(1.,.96,.68);
        gl_FragColor = vec4(mix(color,vec3(1.,.86,.48),vDetail.z),1.);
      }
    `,
  });
  const beetles = new THREE.InstancedMesh(geometry, armor, count);
  beetles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  beetles.frustumCulled = false;
  scene.add(beetles);

  // Satin bronze picks up a diffuse reflection of each enamel shell.
  // Share the transform and colour buffers with the bodies, including during
  // a change of allegiance. The reflection falls behind the contact shadow.
  const ground = new THREE.PlaneGeometry(3.6, 4.5);
  ground.setAttribute("motion", motion);
  const reflections = new THREE.InstancedMesh(
    ground,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute vec4 motion;
        varying vec2 vUv;
        varying float tint;
        void main(){
          vUv=uv;
          tint=motion.x;
          vec3 p=instanceMatrix[3].xyz;
          vec3 towardEye=normalize(vec3(cameraPosition.x,0.,cameraPosition.z));
          p+=towardEye*(.84-position.y)+vec3(towardEye.z,0.,-towardEye.x)*position.x;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }
      `,
      fragmentShader: `
        varying vec2 vUv;
        varying float tint;
        void main(){
          vec2 d=(vUv-.5)*2.;
          float a=dot(d,d);
          float reflection=.108*exp(-a*9.)+.029*(1.-smoothstep(.0,1.,a));
          vec3 shell=mix(vec3(1.,.61,.15),vec3(.98,.22,.12),tint);
          gl_FragColor=vec4(shell,reflection);
        }
      `,
    }),
    count,
  );
  reflections.instanceMatrix = beetles.instanceMatrix;
  reflections.frustumCulled = false;
  reflections.renderOrder = -3;
  scene.add(reflections);

  const shadows = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(2.5, 1.48),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv = uv;
        gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }
    `,
      fragmentShader: `
      varying vec2 vUv;
      void main(){
        float foot = length((vUv-vec2(.72,.5))*vec2(3.4,1.6));
        float shadow = length((vUv-.5)*2.);
        float opacity = .60*(1.-smoothstep(.22,1.,foot))+.38*(1.-smoothstep(.22,1.,shadow));
        gl_FragColor = vec4(.077,.043,.028,min(.95,opacity));
      }
    `,
    }),
    count,
  );
  shadows.frustumCulled = false;
  shadows.renderOrder = -2;
  scene.add(shadows);

  const dust = new THREE.BufferGeometry();
  const positions = new THREE.BufferAttribute(new Float32Array(count * 3), 3);
  const intensity = new THREE.BufferAttribute(new Float32Array(count), 1);
  dust.setAttribute("position", positions);
  dust.setAttribute("strength", intensity);
  const clouds = new THREE.Points(
    dust,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { pixels: { value: 1 } },
      vertexShader: `
      attribute float strength;
      uniform float pixels;
      varying float density;
      void main(){
        vec4 p = modelViewMatrix*vec4(position,1.);
        density = strength;
        gl_Position = projectionMatrix*p;
        gl_PointSize = pixels/max(1.,-p.z);
      }
    `,
      fragmentShader: `
      varying float density;
      void main(){
        float falloff = 1.-smoothstep(.0,.5,length(gl_PointCoord-.5));
        gl_FragColor=vec4(.73,.67,.61,density*falloff);
      }
    `,
    }),
  );
  clouds.frustumCulled = false;
  clouds.renderOrder = 1;
  scene.add(clouds);

  const facing = battle.units.map((u) => battle.companies[u.company].heading);
  const phase = battle.units.map((_, i) => i * 2.4);
  const body = new THREE.Object3D();
  return (dt: number, pixels: number, reduced: boolean, remaining: number) => {
    clouds.material.uniforms.pixels.value = pixels * 6;
    clouds.visible = !reduced;
    const turn = 1 - Math.exp(-dt * 9);
    battle.units.forEach((unit, i) => {
      const heading = battle.companies[unit.company].heading;
      const speed = Math.hypot(unit.vx, unit.vy);
      // Face the path while travelling, then settle into the company's heading.
      // Blend steering into the march rather than snapping between headings
      // whenever a unit slows or makes contact.
      const steer = THREE.MathUtils.smoothstep(speed, 0.35, 1.8) * (unit.engaged ? 0.2 : 1);
      const turnTo = Math.atan2(unit.vy, unit.vx) - heading;
      const target = heading + steer * Math.atan2(Math.sin(turnTo), Math.cos(turnTo));
      const diff = target - facing[i];
      facing[i] += turn * Math.atan2(Math.sin(diff), Math.cos(diff));
      const stride = Math.min(1, speed * 0.62 + (unit.engaged ? 0.45 : 0));
      phase[i] += dt * (speed * 5.6 + stride * 8);
      motion.setXYZW(
        i,
        unit.tint,
        phase[i],
        reduced ? 0 : stride,
        reduced ? 0 : Math.max(0, 1 - unit.turned * 2.4),
      );
      // Project only the unconsumed fraction of the fixed simulation tick.
      const x = unit.x + remaining * unit.vx;
      const z = unit.y + remaining * unit.vy;
      const drift = (phase[i] * 0.036) % 1;
      positions.setXYZ(i, x - unit.vx * drift * 0.4, 0.16 + drift * 0.58, z - unit.vy * drift * 0.4);
      intensity.setX(i, stride * 0.095 * Math.sin(drift * Math.PI));
      body.position.set(x, 0, z);
      body.rotation.set(0, -facing[i], 0, "YXZ");
      body.scale.setScalar(0.96 + 0.06 * Math.sin(i * 81));
      body.updateMatrix();
      beetles.setMatrixAt(i, body.matrix);
      body.position.set(x - 0.3, 0.009, z + 0.46);
      body.rotation.set(-Math.PI / 2, 1.01, 0, "YXZ");
      body.scale.setScalar(1);
      body.updateMatrix();
      shadows.setMatrixAt(i, body.matrix);
    });
    positions.needsUpdate = intensity.needsUpdate = true;
    motion.needsUpdate = true;
    beetles.instanceMatrix.needsUpdate = true;
    shadows.instanceMatrix.needsUpdate = true;
  };
}
