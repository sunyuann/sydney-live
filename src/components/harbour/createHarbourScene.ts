import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { harbourLayout } from "@/lib/harbourGeo";
import { makeFerries } from "./makeFerries";

export interface HarbourSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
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
      uColorDeep: { value: new THREE.Color("#243848") },
      uColorMid: { value: new THREE.Color("#3a5060") },
      uColorRim: { value: new THREE.Color("#e09048") },
      uSpec: { value: new THREE.Color("#ffe8b8") },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 0.012 + uTime * 0.4) * 0.35;
        float w2 = cos(pos.y * 0.01 + uTime * 0.32) * 0.25;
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
        float rip = 0.5 + 0.5 * sin(vUv.x * 40.0 + uTime * 0.8)
                  * cos(vUv.y * 32.0 - uTime * 0.65);
        float fres = pow(1.0 - abs(normalize(vWorld).y * 0.1 + 0.55), 2.0);
        vec3 col = mix(uColorDeep, uColorMid, rip * 0.3 + 0.25);
        col = mix(col, uColorRim, fres * 0.5 + rip * 0.12);
        col += uSpec * smoothstep(0.72, 0.96, rip) * 0.4;
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
  // Harbour is ~2km across in local frame
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2800, 2200, 100, 80),
    material,
  );
  mesh.rotation.x = -Math.PI / 2;
  return { mesh, material };
}

function makeSkyGradient(): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color("#2a1828") },
      uHorizon: { value: new THREE.Color("#ff9a48") },
      uGlow: { value: new THREE.Color("#ffd080") },
      uWarm: { value: new THREE.Color("#ff7048") },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uGlow;
      uniform vec3 uWarm;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = mix(uHorizon, uTop, smoothstep(-0.05, 0.55, h));
        col += uGlow * exp(-pow((h + 0.02) * 4.5, 2.0)) * 0.75;
        col += uWarm * exp(-pow((h + 0.08) * 8.0, 2.0)) * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(3500, 32, 16), mat);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function warmKeepTextures(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    for (const m of mats) {
      if (!m) continue;
      // FrontSide — DoubleSide on this dense photogrammetry reads as shards
      m.side = THREE.FrontSide;
      if (m.map) {
        m.map.colorSpace = THREE.SRGBColorSpace;
        m.map.anisotropy = 4;
      }
      // Soft golden catch — do not wipe albedo / maps
      if ("emissive" in m && m.emissive) {
        (m.emissive as THREE.Color).setHex(0xffa050);
        m.emissiveIntensity = Math.max(
          Math.min(m.emissiveIntensity ?? 0, 0.2),
          0.08,
        );
      }
      // Source roughness=0 → blown specular; keep sails readable
      if ("roughness" in m) {
        m.roughness = Math.max(m.roughness as number, 0.35);
      }
      if ("envMapIntensity" in m) {
        m.envMapIntensity = 1.05;
      }
      m.needsUpdate = true;
    }
  });
}

function applyWarmSteel(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.material = new THREE.MeshStandardMaterial({
      color: 0x9a8870,
      roughness: 0.34,
      metalness: 0.72,
      emissive: 0x5a3818,
      emissiveIntensity: 0.4,
      side: THREE.DoubleSide,
    });
  });
}

/**
 * Ground a model (minY=0) and return size after optional uniform scale.
 */
function groundAndScale(
  root: THREE.Object3D,
  uniformScale: number,
): THREE.Vector3 {
  root.scale.setScalar(uniformScale);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;
  root.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
}

async function loadGltf(url: string): Promise<THREE.Group> {
  const draco = new DRACOLoader();
  draco.setDecoderPath("/draco/");
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  const gltf = await loader.loadAsync(url);
  draco.dispose();
  return gltf.scene;
}

/**
 * Harbour vignette — Trepanier Opera + upright Bridge on real Sydney
 * lat/lng (Circular Quay framing). Ferries only. Free GLBs are geo-correct
 * placeholders, not photoreal (see ATTRIBUTION / photoreal blocker).
 */
export async function createHarbourScene(
  canvas: HTMLCanvasElement,
): Promise<HarbourSceneHandle> {
  const layout = harbourLayout();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.35;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3a2418, 0.00055);
  scene.add(makeSkyGradient());

  const camera = new THREE.PerspectiveCamera(42, 1, 1, 6000);

  // Golden-hour rig — key light hits white sails
  scene.add(new THREE.AmbientLight(0xffe8c8, 0.5));
  scene.add(new THREE.HemisphereLight(0xffe0b0, 0x2a1810, 0.65));
  const key = new THREE.DirectionalLight(0xffc070, 2.6);
  key.position.set(-400, 280, 220);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffe0b0, 0.95);
  fill.position.set(300, 180, 400);
  scene.add(fill);
  const front = new THREE.DirectionalLight(0xfff0d0, 0.85);
  front.position.set(80, 120, 500);
  scene.add(front);
  const rim = new THREE.PointLight(0xffd080, 1.8, 900);
  rim.position.set(layout.opera.x + 40, 80, layout.opera.z + 60);
  scene.add(rim);

  const { mesh: water, material: waterMat } = makeWater();
  scene.add(water);

  // Soft land plates — Rocks / Kirribilli / Quay — for geographic read
  const landMat = new THREE.MeshStandardMaterial({
    color: 0x3a3228,
    roughness: 0.9,
    metalness: 0.04,
    emissive: 0x2a1810,
    emissiveIntensity: 0.15,
  });
  const land = (x: number, z: number, w: number, d: number, y = 1.2) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, y, d), landMat);
    m.position.set(x, y / 2 - 0.2, z);
    scene.add(m);
  };
  // The Rocks / Dawes Point (south of bridge)
  land(layout.bridgeS.x + 40, layout.bridgeS.z + 120, 280, 220, 2.5);
  // Kirribilli / north shore
  land(layout.bridgeN.x + 60, layout.bridgeN.z - 80, 320, 200, 2.2);
  // Circular Quay foreshore
  land(layout.quay.x - 30, layout.quay.z + 40, 260, 160, 1.8);
  // Farm Cove / Domain side east of Opera
  land(layout.opera.x + 140, layout.opera.z + 80, 200, 180, 1.5);

  const [operaRoot, bridgeRoot] = await Promise.all([
    loadGltf("/models/opera-house.glb"),
    loadGltf("/models/harbour-bridge.glb"),
  ]);

  // ——— Opera House (Bennelong Point) ———
  // Raw photogrammetry ~34×3.65×20 (Opera + East Quay chunk). Scale so
  // sail height ≈ 55m; footprint is large — cameras stay outside the AABB.
  warmKeepTextures(operaRoot);
  const operaSize = groundAndScale(operaRoot, 55 / 3.65);
  const opera = new THREE.Group();
  opera.add(operaRoot);
  // Face harbour / Circular Quay (south-west vantage)
  opera.rotation.y = -0.28;
  opera.position.set(layout.opera.x, 0, layout.opera.z);
  scene.add(opera);

  // ——— Harbour Bridge (N–S span, real pylons) ———
  applyWarmSteel(bridgeRoot);
  // Model span along X ≈ 500 units → real ~511m
  groundAndScale(bridgeRoot, layout.bridgeSpanM / 500);
  const bridge = new THREE.Group();
  bridge.add(bridgeRoot);
  bridge.rotation.y = layout.bridgeYaw;
  bridge.position.set(layout.bridge.x, 0, layout.bridge.z);
  scene.add(bridge);

  // Ferries — open water between Quay, Opera, and Bridge
  const ferries = makeFerries();
  // Scale boats for metre scene (~25–35m ferries)
  for (const f of ferries.children) {
    f.scale.setScalar(28);
  }
  // Re-path ferries in harbour metres
  const ferryLanes = [
    {
      cx: (layout.quay.x + layout.opera.x) * 0.5,
      cz: (layout.quay.z + layout.opera.z) * 0.5 + 40,
      rx: 180,
      rz: 70,
      speed: 0.12,
      phase: 0.3,
    },
    {
      cx: (layout.opera.x + layout.bridge.x) * 0.45,
      cz: (layout.opera.z + layout.bridge.z) * 0.55,
      rx: 220,
      rz: 90,
      speed: 0.09,
      phase: 2.2,
    },
    {
      cx: layout.quay.x + 40,
      cz: layout.quay.z - 80,
      rx: 140,
      rz: 55,
      speed: 0.14,
      phase: 4.1,
    },
  ];
  ferries.children.forEach((child, i) => {
    child.userData = ferryLanes[i] ?? ferryLanes[0];
  });
  scene.add(ferries);

  // Soft golden skim on the water near Opera
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(380, 64),
    new THREE.MeshBasicMaterial({
      color: 0xd87838,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(layout.opera.x, 0.4, layout.opera.z);
  scene.add(glow);

  // Framing from Circular Quay water looking north: Bridge N–S on the
  // left (Dawes↔Milsons), Opera on the right (Bennelong), ~650m apart —
  // not a stacked collage. Stay south of the Opera AABB after scale.
  const southClear = layout.opera.z + operaSize.z * 0.55 + 80;
  const camFrom = new THREE.Vector3(
    layout.quay.x + 220,
    160,
    Math.max(layout.quay.z + 200, southClear + 120),
  );
  const camHold = new THREE.Vector3(
    layout.quay.x + 160,
    72,
    Math.max(layout.quay.z + 40, southClear),
  );
  const camDepart = new THREE.Vector3(
    layout.quay.x + 280,
    200,
    layout.quay.z + 360,
  );
  const lookFrom = new THREE.Vector3(
    layout.opera.x * 0.5 + layout.bridge.x * 0.5,
    45,
    layout.opera.z * 0.45 + layout.bridge.z * 0.55,
  );
  const lookHold = new THREE.Vector3(
    layout.opera.x * 0.62 + layout.bridge.x * 0.38,
    32,
    layout.opera.z * 0.55 + layout.bridge.z * 0.45,
  );
  const lookDepart = new THREE.Vector3(
    (layout.opera.x + layout.bridge.x) * 0.5,
    40,
    (layout.opera.z + layout.bridge.z) * 0.5,
  );
  const look = new THREE.Vector3();
  const camPos = new THREE.Vector3().copy(camFrom);

  let progress = 0;
  let departT = 0;
  let departing = false;
  let departResolve: (() => void) | null = null;
  const SWOOP_DURATION = 6.5;
  const DEPART_DURATION = 1.7;

  const tick = (elapsed: number, dt: number) => {
    waterMat.uniforms.uTime.value = elapsed;

    if (departing) {
      departT = Math.min(1, departT + dt / DEPART_DURATION);
      const e = easeInOutCubic(departT);
      camPos.lerpVectors(camHold, camDepart, e);
      look.lerpVectors(lookHold, lookDepart, e);
      camera.position.copy(camPos);
      camera.lookAt(look);
      if (departT >= 1 && departResolve) {
        const done = departResolve;
        departResolve = null;
        done();
      }
    } else {
      progress = Math.min(1, elapsed / SWOOP_DURATION);
      const e = easeInOutCubic(progress);
      camPos.lerpVectors(camFrom, camHold, e);
      if (progress >= 1) {
        const roam = (elapsed - SWOOP_DURATION) * 0.06;
        camPos.set(
          camHold.x + Math.sin(roam) * 8,
          camHold.y + Math.sin(roam * 0.5) * 2,
          camHold.z + Math.cos(roam * 0.7) * 6,
        );
      }
      look.lerpVectors(lookFrom, lookHold, e);
      camera.position.copy(camPos);
      camera.lookAt(look);
    }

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
      ferry.position.set(x, 1.2 + Math.sin(elapsed * 1.2 + phase) * 0.3, z);
      ferry.rotation.y = Math.atan2(dx, dz);
    }

    rim.intensity = 1.6 + Math.sin(elapsed * 0.45) * 0.2;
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
      camPos.copy(camHold);
      look.copy(lookHold);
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
    tick,
    getProgress: () => progress,
    beginDepart,
    resize,
    dispose,
  };
}
