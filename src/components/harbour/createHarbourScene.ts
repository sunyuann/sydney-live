import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

export interface HarbourSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  tick: (elapsed: number, dt: number) => void;
  getProgress: () => number;
  /** Pull the camera back / up before handing off to MapLibre. */
  beginDepart: () => Promise<void>;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

function makeWater(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uColorDeep: { value: new THREE.Color("#243040") },
      uColorMid: { value: new THREE.Color("#3a4a58") },
      uColorRim: { value: new THREE.Color("#d88848") },
      uSpec: { value: new THREE.Color("#ffe8b0") },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 0.22 + uTime * 0.45) * 0.05;
        float w2 = cos(pos.y * 0.18 + uTime * 0.35) * 0.035;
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
        float rip = 0.5 + 0.5 * sin(vUv.x * 48.0 + uTime * 0.9)
                  * cos(vUv.y * 36.0 - uTime * 0.7);
        float fres = pow(1.0 - abs(normalize(vWorld).y * 0.12 + 0.55), 2.0);
        vec3 col = mix(uColorDeep, uColorMid, rip * 0.35 + vWave * 2.0 + 0.28);
        col = mix(col, uColorRim, fres * 0.5 + rip * 0.14);
        float spark = smoothstep(0.7, 0.95, rip);
        col += uSpec * spark * 0.4;
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(70, 50, 80, 60),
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
      uTop: { value: new THREE.Color("#241828") },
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
        float band = exp(-pow((h + 0.02) * 4.5, 2.0));
        col += uGlow * band * 0.75;
        col += uWarm * exp(-pow((h + 0.08) * 8.0, 2.0)) * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), mat);
}

function makeLandMasses(): THREE.Group {
  const group = new THREE.Group();
  const land = new THREE.MeshStandardMaterial({
    color: 0x3a3228,
    roughness: 0.88,
    metalness: 0.04,
    emissive: 0x2a1810,
    emissiveIntensity: 0.15,
  });
  const north = new THREE.Mesh(new THREE.BoxGeometry(28, 0.55, 10), land);
  north.position.set(-1, 0.05, -10);
  group.add(north);
  const south = new THREE.Mesh(new THREE.BoxGeometry(22, 0.45, 8), land);
  south.position.set(1, 0.02, 8.5);
  group.add(south);
  const point = new THREE.Mesh(
    new THREE.CylinderGeometry(3.2, 3.6, 0.35, 32),
    new THREE.MeshStandardMaterial({
      color: 0x4a4034,
      roughness: 0.82,
      metalness: 0.05,
      emissive: 0x3a2010,
      emissiveIntensity: 0.18,
    }),
  );
  point.position.set(5.2, 0.12, 0.8);
  group.add(point);
  return group;
}

/**
 * Subtle harbour ferries only — no road cars.
 * Elongated hull + cabin so they read as boats from the Opera/Bridge vantage.
 */
function makeFerries(): THREE.Group {
  const group = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xe8ddd0,
    roughness: 0.45,
    metalness: 0.08,
    emissive: 0xffa060,
    emissiveIntensity: 0.14,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0xf2ebe2,
    roughness: 0.4,
    metalness: 0.06,
    emissive: 0xffb070,
    emissiveIntensity: 0.1,
  });
  // Open-water lanes south of the Bridge / west of Bennelong Point
  const lanes = [
    { cx: 0.8, cz: 4.6, rx: 5.4, rz: 1.35, speed: 0.09, phase: 0.2 },
    { cx: -1.2, cz: 5.8, rx: 6.2, rz: 1.55, speed: 0.07, phase: 2.4 },
    { cx: 2.0, cz: 3.6, rx: 4.6, rz: 1.1, speed: 0.11, phase: 4.1 },
  ];
  for (const lane of lanes) {
    const ferry = new THREE.Group();
    // Long thin hull — unmistakably a boat, not a car box
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.16, 0.34),
      hullMat,
    );
    const bow = new THREE.Mesh(
      new THREE.ConeGeometry(0.17, 0.38, 4),
      hullMat,
    );
    bow.rotation.z = -Math.PI / 2;
    bow.position.set(0.78, 0, 0);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.2, 0.28),
      cabinMat,
    );
    cabin.position.set(-0.12, 0.16, 0);
    ferry.add(hull, bow, cabin);
    ferry.userData = lane;
    group.add(ferry);
  }
  return group;
}

function fitModel(
  root: THREE.Object3D,
  targetSize: number,
  axis: "x" | "y" | "z" = "x",
): void {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const span = axis === "x" ? size.x : axis === "y" ? size.y : size.z;
  const s = targetSize / Math.max(span, 0.001);
  root.scale.multiplyScalar(s);
  root.updateMatrixWorld(true);
  box.setFromObject(root);
  const center = box.getCenter(new THREE.Vector3());
  root.position.x -= center.x;
  root.position.z -= center.z;
  root.position.y -= box.min.y;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

async function loadLandmarkModels(): Promise<{
  opera: THREE.Group;
  bridge: THREE.Group;
}> {
  const draco = new DRACOLoader();
  draco.setDecoderPath("/draco/");
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);

  const [operaGltf, bridgeGltf] = await Promise.all([
    loader.loadAsync("/models/opera-house.glb"),
    loader.loadAsync("/models/harbour-bridge.glb"),
  ]);

  const opera = operaGltf.scene;
  opera.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.material = new THREE.MeshStandardMaterial({
        color: 0xfff4e6,
        roughness: 0.28,
        metalness: 0.06,
        emissive: 0xffc090,
        emissiveIntensity: 0.28,
      });
    }
  });

  const bridge = bridgeGltf.scene;
  bridge.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.material = new THREE.MeshStandardMaterial({
        color: 0x6a5a4c,
        roughness: 0.38,
        metalness: 0.65,
        emissive: 0x4a3018,
        emissiveIntensity: 0.35,
      });
    }
  });

  draco.dispose();
  return { opera, bridge };
}

/**
 * Iconic Sydney Harbour vignette — CC-BY GLB landmarks under golden sunset.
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
  renderer.toneMappingExposure = 1.45;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3a2214, 0.012);
  scene.add(makeSkyGradient());

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 220);

  // Bright golden-hour rig — keep sails / steel readable, not silhouettes
  scene.add(new THREE.AmbientLight(0xffe0b8, 0.55));
  scene.add(new THREE.HemisphereLight(0xffe0b0, 0x2a1810, 0.85));
  const key = new THREE.DirectionalLight(0xffc070, 2.6);
  key.position.set(-12, 9, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffa070, 0.9);
  fill.position.set(10, 5, -4);
  scene.add(fill);
  const front = new THREE.DirectionalLight(0xffd090, 0.7);
  front.position.set(2, 6, 14);
  scene.add(front);
  const rim = new THREE.PointLight(0xffd080, 2.0, 48);
  rim.position.set(6, 4, 4);
  scene.add(rim);
  const warmBounce = new THREE.PointLight(0xff8050, 1.4, 55);
  warmBounce.position.set(-8, 3, 10);
  scene.add(warmBounce);

  const { mesh: water, material: waterMat } = makeWater();
  scene.add(water);
  scene.add(makeLandMasses());
  const ferries = makeFerries();
  scene.add(ferries);

  const { opera, bridge } = await loadLandmarkModels();

  fitModel(opera, 3.6, "y");
  opera.position.set(5.2, 0.18, 0.9);
  opera.rotation.y = -0.65;
  scene.add(opera);

  fitModel(bridge, 18, "x");
  bridge.rotation.y = Math.PI / 2;
  bridge.position.set(-3.0, 0.05, -1.2);
  scene.add(bridge);

  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(26, 64),
    new THREE.MeshBasicMaterial({
      color: 0xd87838,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.02;
  scene.add(glow);

  const camFrom = new THREE.Vector3(13, 10, 15);
  const camHold = new THREE.Vector3(9.2, 3.8, 11.2);
  const camDepart = new THREE.Vector3(16, 14, 20);
  const lookFrom = new THREE.Vector3(0.5, 1.4, 0);
  const lookHold = new THREE.Vector3(1.4, 1.0, -0.1);
  const lookDepart = new THREE.Vector3(0.2, 0.4, -0.5);
  const look = new THREE.Vector3();
  const camPos = new THREE.Vector3().copy(camFrom);

  let progress = 0;
  let departT = 0;
  let departing = false;
  let departResolve: (() => void) | null = null;
  const SWOOP_DURATION = 6.4;
  const DEPART_DURATION = 1.65;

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
        const roam = (elapsed - SWOOP_DURATION) * 0.08;
        camPos.set(
          camHold.x + Math.sin(roam) * 0.35,
          camHold.y + Math.sin(roam * 0.6) * 0.1,
          camHold.z + Math.cos(roam * 0.75) * 0.28,
        );
      }
      look.lerpVectors(lookFrom, lookHold, e);
      camera.position.copy(camPos);
      camera.lookAt(look);
    }

    // Ferries stay on the harbour — elliptical water lanes only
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
      // Tangent of the ellipse → yaw so the bow leads
      const dx = -Math.sin(a) * rx;
      const dz = Math.cos(a) * rz;
      ferry.position.set(
        x,
        0.12 + Math.sin(elapsed * 1.4 + phase) * 0.025,
        z,
      );
      ferry.rotation.y = Math.atan2(dx, dz);
    }

    rim.intensity = 1.85 + Math.sin(elapsed * 0.55) * 0.2;
    warmBounce.intensity = 1.25 + Math.sin(elapsed * 0.4 + 1) * 0.15;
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
      // Snap hold so depart starts from a stable frame
      camPos.copy(camHold);
      look.copy(lookHold);
      departResolve = resolve;
      // Safety: resolve even if the loop stalls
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
