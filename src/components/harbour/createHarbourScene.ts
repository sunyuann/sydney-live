import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { makeFerries } from "./makeFerries";
import { makeHarbourBridge } from "./makeBridge";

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
      uColorDeep: { value: new THREE.Color("#2c3c4c") },
      uColorMid: { value: new THREE.Color("#405868") },
      uColorRim: { value: new THREE.Color("#e89850") },
      uSpec: { value: new THREE.Color("#ffeac0") },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 0.22 + uTime * 0.45) * 0.045;
        float w2 = cos(pos.y * 0.18 + uTime * 0.35) * 0.03;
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
        col = mix(col, uColorRim, fres * 0.55 + rip * 0.16);
        float spark = smoothstep(0.72, 0.96, rip);
        col += uSpec * spark * 0.5;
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
        float band = exp(-pow((h + 0.02) * 4.5, 2.0));
        col += uGlow * band * 0.8;
        col += uWarm * exp(-pow((h + 0.08) * 8.0, 2.0)) * 0.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), mat);
}

function makeLandMasses(): THREE.Group {
  const group = new THREE.Group();
  const land = new THREE.MeshStandardMaterial({
    color: 0x4a3c2e,
    roughness: 0.88,
    metalness: 0.04,
    emissive: 0x3a2010,
    emissiveIntensity: 0.22,
  });
  const north = new THREE.Mesh(new THREE.BoxGeometry(28, 0.55, 10), land);
  north.position.set(-1, 0.05, -10);
  group.add(north);
  const south = new THREE.Mesh(new THREE.BoxGeometry(22, 0.45, 8), land);
  south.position.set(1, 0.02, 8.5);
  group.add(south);
  return group;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/** SOAR remesh — FrontSide pearl (DoubleSide showed interior as shards). */
async function loadOperaHouse(): Promise<THREE.Group> {
  const draco = new DRACOLoader();
  draco.setDecoderPath("/draco/");
  const loader = new GLTFLoader();
  loader.setDRACOLoader(draco);
  const gltf = await loader.loadAsync("/models/opera-house.glb");
  const opera = gltf.scene;
  opera.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.material = new THREE.MeshStandardMaterial({
      color: 0xfff6ea,
      roughness: 0.2,
      metalness: 0.03,
      emissive: 0xffb070,
      emissiveIntensity: 0.28,
      side: THREE.FrontSide,
    });
  });
  draco.dispose();

  // Scale by height so sail cluster dominates (not the footprint)
  opera.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(opera);
  const size = box.getSize(new THREE.Vector3());
  const s = 3.1 / Math.max(size.y, 0.001);
  opera.scale.multiplyScalar(s);
  opera.updateMatrixWorld(true);
  box.setFromObject(opera);
  const c = box.getCenter(new THREE.Vector3());
  opera.position.set(-c.x, -box.min.y, -c.z);
  return opera;
}

/**
 * Harbour vignette: almond sail Opera + Bridge arch under golden light.
 * Ferries on the water only — no road cars.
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
  renderer.toneMappingExposure = 1.55;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3a2418, 0.009);
  scene.add(makeSkyGradient());

  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 220);

  // Golden light that hits white sails
  scene.add(new THREE.AmbientLight(0xffe8c8, 0.72));
  scene.add(new THREE.HemisphereLight(0xffe0b0, 0x2a1810, 1.0));
  const key = new THREE.DirectionalLight(0xffc070, 3.8);
  key.position.set(-11, 8, 10);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffe0b0, 1.55);
  fill.position.set(8, 5, 12);
  scene.add(fill);
  const front = new THREE.DirectionalLight(0xfff0d0, 1.35);
  front.position.set(1, 3.5, 14);
  scene.add(front);
  const rim = new THREE.PointLight(0xffd080, 2.8, 48);
  rim.position.set(5.2, 3.5, 4);
  scene.add(rim);
  const warmBounce = new THREE.PointLight(0xff8050, 1.9, 55);
  warmBounce.position.set(-6, 2.5, 10);
  scene.add(warmBounce);

  const { mesh: water, material: waterMat } = makeWater();
  scene.add(water);
  scene.add(makeLandMasses());
  const ferries = makeFerries();
  scene.add(ferries);

  const opera = await loadOperaHouse();
  // Offset to Bennelong Point after fit-centering
  opera.position.x += 4.2;
  opera.position.z += 0.5;
  opera.rotation.y = -0.4;
  scene.add(opera);

  const bridge = makeHarbourBridge();
  bridge.scale.setScalar(0.95);
  bridge.position.set(-2.8, 0.02, -1.2);
  scene.add(bridge);

  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(28, 64),
    new THREE.MeshBasicMaterial({
      color: 0xd87838,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.02;
  scene.add(glow);

  // Match the preview camera that showed recognizable remesh sails
  const camFrom = new THREE.Vector3(12, 7, 14);
  const camHold = new THREE.Vector3(8.0, 2.9, 10.2);
  const camDepart = new THREE.Vector3(15, 11, 18);
  const lookFrom = new THREE.Vector3(1.5, 1.5, 0.2);
  const lookHold = new THREE.Vector3(2.4, 1.4, 0.2);
  const lookDepart = new THREE.Vector3(0.5, 0.5, -0.3);
  const look = new THREE.Vector3();
  const camPos = new THREE.Vector3().copy(camFrom);

  let progress = 0;
  let departT = 0;
  let departing = false;
  let departResolve: (() => void) | null = null;
  const SWOOP_DURATION = 6.0;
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
        const roam = (elapsed - SWOOP_DURATION) * 0.07;
        camPos.set(
          camHold.x + Math.sin(roam) * 0.25,
          camHold.y + Math.sin(roam * 0.55) * 0.06,
          camHold.z + Math.cos(roam * 0.7) * 0.18,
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
      ferry.position.set(
        x,
        0.08 + Math.sin(elapsed * 1.3 + phase) * 0.02,
        z,
      );
      ferry.rotation.y = Math.atan2(dx, dz);
    }

    rim.intensity = 2.5 + Math.sin(elapsed * 0.5) * 0.25;
    warmBounce.intensity = 1.7 + Math.sin(elapsed * 0.35 + 1) * 0.2;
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
