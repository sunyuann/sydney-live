import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { makeStylisedOpera } from "./makeStylisedOpera";
import { makeFerries } from "./makeFerries";

export interface HarbourSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  tick: (elapsed: number, dt: number) => void;
  getProgress: () => number;
  beginDepart: () => Promise<void>;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

function makeWater(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uColorDeep: { value: new THREE.Color("#0e1424") },
      uColorMid: { value: new THREE.Color("#1c2840") },
      uColorRim: { value: new THREE.Color("#ff6a58") },
      uSpec: { value: new THREE.Color("#ffb0d0") },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 0.014 + uTime * 0.45) * 0.35;
        float w2 = cos(pos.y * 0.012 + uTime * 0.35) * 0.22;
        pos.z += w1 + w2;
        vWave = w1 + w2;
        vec4 world = modelMatrix * vec4(pos, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorDeep;
      uniform vec3 uColorMid;
      uniform vec3 uColorRim;
      uniform vec3 uSpec;
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      varying vec3 vWorld;
      void main() {
        // Soft ripples — avoid blotchy magenta discs
        float rip = 0.5 + 0.5 * sin(vUv.x * 18.0 + uTime * 0.55)
                  * cos(vUv.y * 14.0 - uTime * 0.4);
        float band = 0.5 + 0.5 * sin((vUv.x + vUv.y) * 9.0 + uTime * 0.3);
        float fres = pow(clamp(1.0 - abs(normalize(vWorld).y * 0.1 + 0.45), 0.0, 1.0), 2.4);
        vec3 col = mix(uColorDeep, uColorMid, rip * 0.28 + band * 0.12);
        col = mix(col, uColorRim, fres * 0.42);
        col += uSpec * smoothstep(0.82, 0.98, rip) * 0.18;
        gl_FragColor = vec4(col, 0.96);
      }
    `,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 700, 80, 60),
    material,
  );
  mesh.rotation.x = -Math.PI / 2;
  return { mesh, material };
}

/** Cooler epic sunset — magenta / violet / orange (not mustard). */
function makeSkyGradient(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color("#2a0a3a") },
      uMid: { value: new THREE.Color("#8a2a78") },
      uHorizon: { value: new THREE.Color("#ff5a40") },
      uGlow: { value: new THREE.Color("#ff5848") },
      uViolet: { value: new THREE.Color("#a030c8") },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      uniform vec3 uViolet;
      varying vec3 vPos;
      void main() {
        vec3 n = normalize(vPos);
        float h = n.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.08, 0.22, h));
        col = mix(col, uZenith, smoothstep(0.15, 0.72, h));
        col += uGlow * exp(-pow((h + 0.04) * 5.5, 2.0)) * 0.85;
        col += uViolet * exp(-pow((h - 0.25) * 3.2, 2.0)) * 0.35;
        // Slight azimuth warmth toward -X (west sun)
        float az = smoothstep(0.2, 1.0, -n.x);
        col += uGlow * az * 0.12 * (1.0 - smoothstep(0.0, 0.5, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(1200, 48, 24), mat);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Interactive stylised harbour — Opera hero, epic cool sunset,
 * OrbitControls drag orbit. Clearly model / CGI, not video.
 */
export async function createHarbourScene(
  canvas: HTMLCanvasElement,
): Promise<HarbourSceneHandle> {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x2a1028, 0.0011);
  scene.add(makeSkyGradient());

  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 3000);

  // Cool epic sunset lighting
  scene.add(new THREE.AmbientLight(0xffd0e8, 0.35));
  scene.add(new THREE.HemisphereLight(0xffa0c8, 0x1a1028, 0.55));
  const key = new THREE.DirectionalLight(0xff7a50, 2.4);
  key.position.set(-180, 90, 40);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xc060ff, 0.7);
  fill.position.set(120, 60, 160);
  scene.add(fill);
  const rim = new THREE.PointLight(0xff60a0, 1.6, 400);
  rim.position.set(40, 50, 80);
  scene.add(rim);

  const { mesh: water, material: waterMat } = makeWater();
  scene.add(water);

  // Soft land plates — dark quay massing (behind / beside Opera)
  const landMat = new THREE.MeshStandardMaterial({
    color: 0x221c28,
    roughness: 0.9,
    metalness: 0.04,
    emissive: 0x2a1420,
    emissiveIntensity: 0.14,
  });
  const landE = new THREE.Mesh(new THREE.BoxGeometry(140, 2.2, 100), landMat);
  landE.position.set(110, 0.8, 50);
  scene.add(landE);
  const landW = new THREE.Mesh(new THREE.BoxGeometry(90, 2, 70), landMat);
  landW.position.set(-90, 0.6, 45);
  scene.add(landW);

  const opera = makeStylisedOpera();
  opera.position.set(0, 0, 0);
  // Keep shells facing SE camera (silhouette readable)
  opera.rotation.y = 0.08;
  scene.add(opera);

  // Ferries — keep small so Opera stays the hero
  const ferries = makeFerries();
  for (const f of ferries.children) {
    f.scale.setScalar(12);
  }
  const ferryLanes = [
    { cx: -55, cz: 85, rx: 100, rz: 40, speed: 0.12, phase: 0.4 },
    { cx: 60, cz: 70, rx: 80, rz: 32, speed: 0.09, phase: 2.1 },
    { cx: 15, cz: 110, rx: 60, rz: 26, speed: 0.14, phase: 4.0 },
  ];
  ferries.children.forEach((child, i) => {
    child.userData = ferryLanes[i] ?? ferryLanes[0];
  });
  scene.add(ferries);

  // Orbit — user can gently drag around the model
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = 80;
  controls.maxDistance = 260;
  controls.minPolarAngle = Math.PI * 0.3;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.4;
  controls.target.set(0, 24, 0);
  // Slightly elevated SE view — sail silhouettes face the camera
  camera.position.set(70, 55, 145);
  controls.update();

  let progress = 1;
  let departT = 0;
  let departing = false;
  let departResolve: (() => void) | null = null;
  const DEPART_DURATION = 1.5;
  const camHold = camera.position.clone();
  const lookHold = controls.target.clone();
  const camDepart = new THREE.Vector3(160, 140, 220);
  const lookDepart = new THREE.Vector3(0, 30, 0);

  const tick = (elapsed: number, dt: number) => {
    waterMat.uniforms.uTime.value = elapsed;
    rim.intensity = 1.4 + Math.sin(elapsed * 0.5) * 0.25;

    for (const ferry of ferries.children) {
      const { cx, cz, rx, rz, speed, phase } = ferry.userData as {
        cx: number;
        cz: number;
        rx: number;
        rz: number;
        speed: number;
        phase: number;
      };
      const a = elapsed * speed + phase;
      const x = cx + Math.cos(a) * rx;
      const z = cz + Math.sin(a) * rz;
      const dx = -Math.sin(a) * rx;
      const dz = Math.cos(a) * rz;
      ferry.position.set(x, 1.1 + Math.sin(elapsed * 1.1 + phase) * 0.25, z);
      ferry.rotation.y = Math.atan2(dx, dz);
    }

    if (departing) {
      controls.autoRotate = false;
      controls.enabled = false;
      departT = Math.min(1, departT + dt / DEPART_DURATION);
      const e = easeInOutCubic(departT);
      camera.position.lerpVectors(camHold, camDepart, e);
      controls.target.lerpVectors(lookHold, lookDepart, e);
      camera.lookAt(controls.target);
      if (departT >= 1 && departResolve) {
        const done = departResolve;
        departResolve = null;
        done();
      }
    } else {
      controls.update();
    }

    renderer.render(scene, camera);
  };

  const beginDepart = () =>
    new Promise<void>((resolve) => {
      if (departing) {
        resolve();
        return;
      }
      departing = true;
      departT = 0;
      camHold.copy(camera.position);
      lookHold.copy(controls.target);
      departResolve = resolve;
      window.setTimeout(() => {
        if (departResolve) {
          const done = departResolve;
          departResolve = null;
          done();
        }
      }, DEPART_DURATION * 1000 + 400);
    });

  const resize = (width: number, height: number) => {
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  };

  const dispose = () => {
    controls.dispose();
    renderer.dispose();
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m.dispose();
      }
    });
  };

  return {
    renderer,
    scene,
    camera,
    controls,
    tick,
    getProgress: () => progress,
    beginDepart,
    resize,
    dispose,
  };
}
