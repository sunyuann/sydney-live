import * as THREE from "three";

export interface HarbourSceneHandle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Call each frame with elapsed seconds. */
  tick: (elapsed: number, dt: number) => void;
  resize: (width: number, height: number) => void;
  dispose: () => void;
}

function makeOperaShells(): THREE.Group {
  const group = new THREE.Group();
  const shellMat = new THREE.MeshStandardMaterial({
    color: 0xf2f6fa,
    roughness: 0.35,
    metalness: 0.08,
    emissive: 0xb8c8d8,
    emissiveIntensity: 0.12,
  });

  const shells = [
    { x: -1.1, z: 0.2, s: 1.15, ry: 0.15 },
    { x: 0.05, z: 0.35, s: 1.35, ry: -0.05 },
    { x: 1.2, z: 0.15, s: 1.05, ry: -0.2 },
    { x: -0.45, z: -0.55, s: 0.85, ry: 0.35 },
    { x: 0.7, z: -0.45, s: 0.9, ry: -0.28 },
  ];

  for (const s of shells) {
    const geo = new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.52);
    const mesh = new THREE.Mesh(geo, shellMat);
    mesh.scale.set(s.s * 1.1, s.s * 0.95, s.s * 1.35);
    mesh.position.set(s.x, 0.15, s.z);
    mesh.rotation.y = s.ry;
    mesh.rotation.x = -0.12;
    group.add(mesh);
  }

  const podium = new THREE.Mesh(
    new THREE.CylinderGeometry(2.4, 2.6, 0.35, 48),
    new THREE.MeshStandardMaterial({
      color: 0xd8dde4,
      roughness: 0.55,
      metalness: 0.05,
    }),
  );
  podium.position.y = -0.05;
  group.add(podium);

  group.position.set(4.2, 0.2, -1.5);
  group.scale.setScalar(0.95);
  return group;
}

function makeHarbourBridge(): THREE.Group {
  const group = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({
    color: 0x4a5a68,
    roughness: 0.45,
    metalness: 0.55,
    emissive: 0x1a2834,
    emissiveIntensity: 0.15,
  });
  const warm = new THREE.MeshStandardMaterial({
    color: 0xc4a882,
    roughness: 0.4,
    metalness: 0.35,
    emissive: 0x664422,
    emissiveIntensity: 0.2,
  });

  // Deck
  const deck = new THREE.Mesh(new THREE.BoxGeometry(14, 0.18, 1.1), steel);
  deck.position.set(0, 1.15, 0);
  group.add(deck);

  // Arch as torus half
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(5.2, 0.16, 12, 64, Math.PI),
    warm,
  );
  arch.rotation.z = Math.PI;
  arch.rotation.y = Math.PI / 2;
  arch.position.set(0, 1.15, 0);
  group.add(arch);

  // Hangers
  for (let i = -5; i <= 5; i++) {
    if (i === 0) continue;
    const t = i / 5.5;
    const archY = 1.15 + Math.sqrt(Math.max(0, 1 - t * t)) * 5.0;
    const hanger = new THREE.Mesh(
      new THREE.CylinderGeometry(0.03, 0.03, Math.max(0.2, archY - 1.15), 6),
      steel,
    );
    hanger.position.set(i * 1.15, (archY + 1.15) / 2, 0);
    group.add(hanger);
  }

  // Pylons
  for (const x of [-6.6, 6.6]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.4, 0.7), steel);
    pylon.position.set(x, 1.1, 0);
    group.add(pylon);
  }

  group.position.set(-5.5, 0, 3.5);
  group.rotation.y = 0.55;
  return group;
}

function makeWater(): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const material = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uColorDeep: { value: new THREE.Color("#071018") },
      uColorShallow: { value: new THREE.Color("#143048") },
      uGlow: { value: new THREE.Color("#2a6a88") },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float w = sin(pos.x * 0.35 + uTime * 0.7) * 0.08
                + cos(pos.y * 0.28 + uTime * 0.55) * 0.06;
        pos.z += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColorDeep;
      uniform vec3 uColorShallow;
      uniform vec3 uGlow;
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;
      void main() {
        float rip = 0.5 + 0.5 * sin(vUv.x * 40.0 + uTime * 1.2)
                  * cos(vUv.y * 28.0 - uTime * 0.9);
        vec3 col = mix(uColorDeep, uColorShallow, rip * 0.35 + vWave * 2.0 + 0.35);
        float edge = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.75, vUv.y);
        col += uGlow * (0.08 + 0.06 * rip) * edge;
        gl_FragColor = vec4(col, 0.92);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(48, 36, 64, 48), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0;
  return { mesh, material };
}

function makeLand(): THREE.Group {
  const group = new THREE.Group();
  const landMat = new THREE.MeshStandardMaterial({
    color: 0x121a24,
    roughness: 0.9,
    metalness: 0.05,
  });

  // North shore
  const north = new THREE.Mesh(new THREE.BoxGeometry(22, 0.6, 8), landMat);
  north.position.set(-2, 0.1, -9);
  group.add(north);

  // CBD massing (soft blocks, not noisy)
  const towerMat = new THREE.MeshStandardMaterial({
    color: 0x3a4a5c,
    roughness: 0.55,
    metalness: 0.25,
    emissive: 0x1a2430,
    emissiveIntensity: 0.25,
  });
  const towers = [
    { x: 1.5, z: -7.2, w: 0.9, h: 3.2, d: 0.9 },
    { x: 2.8, z: -6.6, w: 0.7, h: 4.1, d: 0.7 },
    { x: 0.2, z: -6.8, w: 1.1, h: 2.4, d: 0.9 },
    { x: 4.0, z: -7.5, w: 0.6, h: 2.8, d: 0.6 },
    { x: -1.2, z: -7.0, w: 0.8, h: 2.1, d: 0.8 },
  ];
  for (const t of towers) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), towerMat);
    m.position.set(t.x, t.h / 2 + 0.3, t.z);
    group.add(m);
  }

  // South foreshore under Opera
  const south = new THREE.Mesh(new THREE.BoxGeometry(10, 0.45, 5), landMat);
  south.position.set(4.5, 0.05, -0.5);
  group.add(south);

  return group;
}

function makeAmbientTraffic(): THREE.Group {
  const group = new THREE.Group();
  const ferryMat = new THREE.MeshStandardMaterial({
    color: 0xf0f4f8,
    emissive: 0xffcc88,
    emissiveIntensity: 0.65,
    roughness: 0.4,
  });
  const carMat = new THREE.MeshStandardMaterial({
    color: 0xffe0a0,
    emissive: 0xffaa44,
    emissiveIntensity: 0.9,
    roughness: 0.35,
  });

  for (let i = 0; i < 3; i++) {
    const ferry = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.22), ferryMat);
    ferry.userData = { kind: "ferry", phase: i * 2.1, radius: 3.5 + i * 0.8 };
    group.add(ferry);
  }

  for (let i = 0; i < 8; i++) {
    const car = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.06), carMat);
    car.userData = { kind: "car", phase: i * 0.7, t: i / 8 };
    group.add(car);
  }

  return group;
}

export function createHarbourScene(
  canvas: HTMLCanvasElement,
): HarbourSceneHandle {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x060b14, 0.028);
  scene.background = new THREE.Color(0x060b14);

  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);
  camera.position.set(11, 5.5, 12);

  const hemi = new THREE.HemisphereLight(0x8ab0d0, 0x0a1018, 0.55);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffc090, 1.15);
  key.position.set(-8, 10, 4);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x6ec8ff, 0.35);
  fill.position.set(6, 4, -4);
  scene.add(fill);
  const rim = new THREE.PointLight(0x3ddebf, 1.2, 30);
  rim.position.set(4, 2.5, 2);
  scene.add(rim);

  const { mesh: water, material: waterMat } = makeWater();
  scene.add(water);
  scene.add(makeLand());
  scene.add(makeOperaShells());
  scene.add(makeHarbourBridge());
  const traffic = makeAmbientTraffic();
  scene.add(traffic);

  // Soft horizon glow disc
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(18, 64),
    new THREE.MeshBasicMaterial({
      color: 0x1a3050,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.02;
  scene.add(glow);

  const lookTarget = new THREE.Vector3(0.5, 0.8, 0.5);

  const tick = (elapsed: number, _dt: number) => {
    waterMat.uniforms.uTime.value = elapsed;

    // Gentle camera roam — harbour vignette
    const roam = elapsed * 0.12;
    camera.position.x = 10.5 + Math.sin(roam) * 1.4;
    camera.position.y = 5.2 + Math.sin(roam * 0.7) * 0.35;
    camera.position.z = 11.5 + Math.cos(roam * 0.85) * 1.1;
    lookTarget.set(
      0.4 + Math.sin(roam * 0.5) * 0.3,
      0.9,
      0.2 + Math.cos(roam * 0.4) * 0.25,
    );
    camera.lookAt(lookTarget);

    for (const child of traffic.children) {
      const { kind, phase, radius, t } = child.userData as {
        kind: string;
        phase: number;
        radius?: number;
        t?: number;
      };
      if (kind === "ferry" && radius != null) {
        const a = elapsed * 0.22 + phase;
        child.position.set(
          Math.cos(a) * radius - 1,
          0.12,
          Math.sin(a) * radius * 0.55 + 2,
        );
        child.rotation.y = -a + Math.PI / 2;
      } else if (kind === "car" && t != null) {
        const u = (t + elapsed * 0.04) % 1;
        child.position.set(-6.5 + u * 13, 1.35, 3.5 + Math.sin(u * Math.PI) * 0.15);
      }
    }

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

  return { renderer, scene, camera, tick, resize, dispose };
}
