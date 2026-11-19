import * as THREE from "three";

export interface HarbourSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Call each frame with elapsed seconds. */
  tick: (elapsed: number, dt: number) => void;
  /** 0–1 progress through the cinematic swoop (for UI fade timing). */
  getProgress: () => number;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

/** Opera House–like shells from elongated half-ellipsoids (procedural, no external assets). */
function makeOperaShells(): THREE.Group {
  const group = new THREE.Group();

  // StandardMaterial keeps SwiftShader / software-GL paths stable.
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.28,
    metalness: 0.08,
    emissive: 0xd0e4f8,
    emissiveIntensity: 0.22,
  });

  const ribMat = new THREE.MeshStandardMaterial({
    color: 0xe8eef4,
    roughness: 0.4,
    metalness: 0.1,
    emissive: 0xa8c0d8,
    emissiveIntensity: 0.08,
  });

  // Side-by-side sail clusters — recognisable Opera House silhouette
  const sails: Array<{
    x: number;
    z: number;
    sx: number;
    sy: number;
    sz: number;
    ry: number;
    rx: number;
  }> = [
    { x: -1.35, z: 0.35, sx: 1.05, sy: 1.55, sz: 1.85, ry: 0.22, rx: -0.08 },
    { x: -0.15, z: 0.55, sx: 1.25, sy: 1.95, sz: 2.15, ry: 0.02, rx: -0.1 },
    { x: 1.15, z: 0.3, sx: 1.0, sy: 1.45, sz: 1.75, ry: -0.25, rx: -0.08 },
    { x: -0.75, z: -0.55, sx: 0.85, sy: 1.15, sz: 1.35, ry: 0.4, rx: -0.05 },
    { x: 0.55, z: -0.45, sx: 0.95, sy: 1.25, sz: 1.45, ry: -0.32, rx: -0.05 },
  ];

  for (const s of sails) {
    // Hemisphere deformed into a sail
    const geo = new THREE.SphereGeometry(
      1,
      48,
      24,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.5,
    );
    const mesh = new THREE.Mesh(geo, shellMat);
    mesh.scale.set(s.sx, s.sy, s.sz);
    mesh.position.set(s.x, 0.02, s.z);
    mesh.rotation.set(s.rx, s.ry, 0);
    mesh.castShadow = true;
    group.add(mesh);

    // Subtle rib line along the sail ridge
    const rib = new THREE.Mesh(
      new THREE.TorusGeometry(0.92, 0.018, 6, 48, Math.PI),
      ribMat,
    );
    rib.scale.set(s.sx * 0.95, s.sy * 0.9, s.sz * 0.95);
    rib.position.set(s.x, 0.05, s.z);
    rib.rotation.set(s.rx + Math.PI / 2, s.ry, 0);
    group.add(rib);
  }

  const podiumMat = new THREE.MeshStandardMaterial({
    color: 0xc8d0da,
    roughness: 0.55,
    metalness: 0.08,
  });
  const podium = new THREE.Mesh(
    new THREE.CylinderGeometry(2.85, 3.05, 0.28, 64),
    podiumMat,
  );
  podium.position.y = -0.08;
  podium.receiveShadow = true;
  group.add(podium);

  // Soft ground glow under the sails
  const underGlow = new THREE.Mesh(
    new THREE.CircleGeometry(3.2, 48),
    new THREE.MeshBasicMaterial({
      color: 0x88b8e0,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    }),
  );
  underGlow.rotation.x = -Math.PI / 2;
  underGlow.position.y = 0.01;
  group.add(underGlow);

  group.position.set(4.6, 0.25, -1.2);
  group.scale.setScalar(1.05);
  return group;
}

function makeHarbourBridge(): THREE.Group {
  const group = new THREE.Group();

  const steel = new THREE.MeshStandardMaterial({
    color: 0x3d4a58,
    roughness: 0.38,
    metalness: 0.72,
    emissive: 0x15202c,
    emissiveIntensity: 0.2,
  });
  const warmSteel = new THREE.MeshStandardMaterial({
    color: 0xb8976a,
    roughness: 0.32,
    metalness: 0.55,
    emissive: 0x5a3a18,
    emissiveIntensity: 0.28,
  });
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xffe2b0,
    emissive: 0xffb060,
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.16, 1.25), steel);
  deck.position.set(0, 1.35, 0);
  deck.castShadow = true;
  group.add(deck);

  // Lower roadway hint
  const lower = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.08, 0.95), steel);
  lower.position.set(0, 1.05, 0);
  group.add(lower);

  // Twin arch rails
  for (const zOff of [-0.28, 0.28]) {
    const arch = new THREE.Mesh(
      new THREE.TorusGeometry(5.6, 0.11, 10, 96, Math.PI),
      warmSteel,
    );
    arch.rotation.z = Math.PI;
    arch.rotation.y = Math.PI / 2;
    arch.position.set(0, 1.35, zOff);
    arch.castShadow = true;
    group.add(arch);
  }

  // Cross braces + hangers
  for (let i = -6; i <= 6; i++) {
    const t = i / 6.2;
    const archY = 1.35 + Math.sqrt(Math.max(0, 1 - t * t)) * 5.4;
    const x = i * 1.1;

    const hanger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, Math.max(0.15, archY - 1.35), 6),
      steel,
    );
    hanger.position.set(x, (archY + 1.35) / 2, 0);
    group.add(hanger);

    if (i % 2 === 0 && Math.abs(i) < 6) {
      const brace = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, 0.04, 0.55),
        warmSteel,
      );
      brace.position.set(x, archY - 0.15, 0);
      group.add(brace);
    }

    // Deck lights
    if (i % 2 === 0) {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), lightMat);
      lamp.position.set(x, 1.48, 0.55);
      group.add(lamp);
    }
  }

  for (const x of [-7.2, 7.2]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.9, 0.9), steel);
    pylon.position.set(x, 1.35, 0);
    pylon.castShadow = true;
    group.add(pylon);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.2, 1.05), warmSteel);
    cap.position.set(x, 2.85, 0);
    group.add(cap);
  }

  group.position.set(-5.8, 0, 3.8);
  group.rotation.y = 0.52;
  return group;
}

function makeWater(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uColorDeep: { value: new THREE.Color("#050d18") },
      uColorMid: { value: new THREE.Color("#0c2238") },
      uColorRim: { value: new THREE.Color("#1a4a68") },
      uSpec: { value: new THREE.Color("#c8e4ff") },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      varying vec3 vWorld;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w1 = sin(pos.x * 0.28 + uTime * 0.55) * 0.07;
        float w2 = cos(pos.y * 0.22 + uTime * 0.42) * 0.05;
        float w3 = sin((pos.x + pos.y) * 0.45 + uTime * 0.9) * 0.025;
        pos.z += w1 + w2 + w3;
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
        float rip = 0.5 + 0.5 * sin(vUv.x * 55.0 + uTime * 1.1)
                  * cos(vUv.y * 38.0 - uTime * 0.85);
        float fres = pow(1.0 - abs(normalize(vWorld).y * 0.15 + 0.55), 2.0);
        vec3 col = mix(uColorDeep, uColorMid, rip * 0.4 + vWave * 2.2 + 0.3);
        col = mix(col, uColorRim, fres * 0.35);
        // Specular sparkle bands (sunset skim)
        float spark = smoothstep(0.72, 0.95, rip) * 0.35;
        col += uSpec * spark * (0.15 + 0.1 * sin(uTime + vUv.x * 10.0));
        float alpha = 0.94;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(56, 42, 96, 72),
    material,
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0;
  mesh.receiveShadow = true;
  return { mesh, material };
}

function makeLand(): THREE.Group {
  const group = new THREE.Group();
  const landMat = new THREE.MeshStandardMaterial({
    color: 0x0e1620,
    roughness: 0.92,
    metalness: 0.04,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0x1a2836,
    roughness: 0.7,
    metalness: 0.1,
  });

  const north = new THREE.Mesh(new THREE.BoxGeometry(26, 0.7, 9), landMat);
  north.position.set(-1, 0.05, -9.5);
  north.receiveShadow = true;
  group.add(north);

  const foreshore = new THREE.Mesh(new THREE.BoxGeometry(28, 0.2, 1.2), edgeMat);
  foreshore.position.set(-1, 0.35, -5.2);
  group.add(foreshore);

  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x2a3848,
    roughness: 0.45,
    metalness: 0.35,
    emissive: 0x152030,
    emissiveIntensity: 0.35,
  });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd090,
    emissive: 0xffa040,
    emissiveIntensity: 0.55,
    roughness: 0.4,
  });

  const towers = [
    { x: 1.6, z: -7.4, w: 0.95, h: 3.6, d: 0.95 },
    { x: 3.0, z: -6.8, w: 0.75, h: 4.6, d: 0.75 },
    { x: 0.1, z: -7.0, w: 1.15, h: 2.7, d: 0.95 },
    { x: 4.3, z: -7.7, w: 0.65, h: 3.1, d: 0.65 },
    { x: -1.4, z: -7.2, w: 0.85, h: 2.4, d: 0.85 },
    { x: 2.2, z: -8.5, w: 0.7, h: 2.9, d: 0.7 },
  ];
  for (const t of towers) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), towerMat);
    m.position.set(t.x, t.h / 2 + 0.35, t.z);
    m.castShadow = true;
    group.add(m);
    // Tiny window band glow
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(t.w * 0.7, t.h * 0.15, t.d * 1.02),
      windowMat,
    );
    win.position.set(t.x, t.h * 0.55 + 0.35, t.z);
    group.add(win);
  }

  const south = new THREE.Mesh(new THREE.BoxGeometry(11, 0.4, 5.5), landMat);
  south.position.set(4.8, 0.05, -0.3);
  south.receiveShadow = true;
  group.add(south);

  return group;
}

function makeAmbientTraffic(): THREE.Group {
  const group = new THREE.Group();
  const ferryMat = new THREE.MeshStandardMaterial({
    color: 0xf2f6fa,
    emissive: 0xffd0a0,
    emissiveIntensity: 0.75,
    roughness: 0.35,
  });
  const wakeMat = new THREE.MeshBasicMaterial({
    color: 0xa8d0e8,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  const carMat = new THREE.MeshStandardMaterial({
    color: 0xffe8b8,
    emissive: 0xffb048,
    emissiveIntensity: 1.1,
    roughness: 0.3,
  });

  for (let i = 0; i < 4; i++) {
    const ferry = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.28), ferryMat);
    ferry.add(hull);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.16, 0.22),
      ferryMat,
    );
    cabin.position.set(-0.05, 0.16, 0);
    ferry.add(cabin);
    const wake = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.25), wakeMat);
    wake.rotation.x = -Math.PI / 2;
    wake.position.set(0.55, -0.05, 0);
    ferry.add(wake);
    ferry.userData = { kind: "ferry", phase: i * 1.7, radius: 3.2 + i * 0.95 };
    group.add(ferry);
  }

  for (let i = 0; i < 12; i++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.06), carMat);
    car.userData = { kind: "car", phase: i * 0.55, lane: i % 2 };
    group.add(car);
  }

  return group;
}

function makeSkyGradient(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(80, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color("#050914") },
      uHorizon: { value: new THREE.Color("#1a3050") },
      uGlow: { value: new THREE.Color("#c87848") },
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
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = mix(uHorizon, uTop, smoothstep(-0.15, 0.65, h));
        float band = exp(-pow((h + 0.05) * 6.0, 2.0));
        col += uGlow * band * 0.45;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function createHarbourScene(
  canvas: HTMLCanvasElement,
): HarbourSceneHandle {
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
  // Soft shadows are nice on real GPUs; keep off for software-GL reliability.
  renderer.shadowMap.enabled = false;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x081018, 0.022);
  scene.add(makeSkyGradient());

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);

  const hemi = new THREE.HemisphereLight(0x9ab8d8, 0x080e16, 0.45);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffc090, 1.55);
  key.position.set(-10, 12, 5);
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x6ec8ff, 0.4);
  fill.position.set(8, 5, -6);
  scene.add(fill);

  const rim = new THREE.PointLight(0x3ddebf, 1.6, 36);
  rim.position.set(4.5, 3.2, 1.5);
  scene.add(rim);

  const warmBounce = new THREE.PointLight(0xff9a50, 0.9, 40);
  warmBounce.position.set(-4, 2.5, 6);
  scene.add(warmBounce);

  const { mesh: water, material: waterMat } = makeWater();
  scene.add(water);
  scene.add(makeLand());
  scene.add(makeOperaShells());
  scene.add(makeHarbourBridge());
  const traffic = makeAmbientTraffic();
  scene.add(traffic);

  // Soft horizon bloom disc
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(22, 64),
    new THREE.MeshBasicMaterial({
      color: 0x1a3858,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.015;
  scene.add(glow);

  // Camera path: high wide → iconic harbour frame → soft hold
  const camFrom = new THREE.Vector3(16, 9.5, 16);
  const camTo = new THREE.Vector3(10.2, 4.8, 11.5);
  const lookFrom = new THREE.Vector3(1.5, 1.5, 1);
  const lookTo = new THREE.Vector3(0.2, 0.95, 0.8);
  const look = new THREE.Vector3();
  let progress = 0;

  const SWOOP_DURATION = 6.5; // seconds to settle into hold

  const tick = (elapsed: number, _dt: number) => {
    waterMat.uniforms.uTime.value = elapsed;
    progress = Math.min(1, elapsed / SWOOP_DURATION);
    const e = easeInOutCubic(progress);

    camera.position.lerpVectors(camFrom, camTo, e);
    // Gentle residual roam once settled
    if (progress >= 1) {
      const roam = (elapsed - SWOOP_DURATION) * 0.1;
      camera.position.x = camTo.x + Math.sin(roam) * 0.55;
      camera.position.y = camTo.y + Math.sin(roam * 0.65) * 0.18;
      camera.position.z = camTo.z + Math.cos(roam * 0.8) * 0.4;
    }

    look.lerpVectors(lookFrom, lookTo, e);
    if (progress >= 1) {
      const roam = (elapsed - SWOOP_DURATION) * 0.1;
      look.x = lookTo.x + Math.sin(roam * 0.5) * 0.15;
      look.z = lookTo.z + Math.cos(roam * 0.4) * 0.12;
    }
    camera.lookAt(look);

    for (const child of traffic.children) {
      const data = child.userData as {
        kind: string;
        phase: number;
        radius?: number;
        lane?: number;
      };
      if (data.kind === "ferry" && data.radius != null) {
        const a = elapsed * 0.18 + data.phase;
        child.position.set(
          Math.cos(a) * data.radius - 0.5,
          0.14,
          Math.sin(a) * data.radius * 0.5 + 2.2,
        );
        child.rotation.y = -a + Math.PI / 2;
      } else if (data.kind === "car") {
        const u = ((data.phase + elapsed * 0.045) % 1 + 1) % 1;
        const laneZ = 3.55 + (data.lane ?? 0) * 0.22;
        child.position.set(-7.2 + u * 14.5, 1.52, laneZ);
      }
    }

    // Subtle light breathing
    rim.intensity = 1.45 + Math.sin(elapsed * 0.7) * 0.2;
    warmBounce.intensity = 0.8 + Math.sin(elapsed * 0.5 + 1) * 0.15;

    renderer.render(scene, camera);
  };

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
    resize,
    dispose,
  };
}
