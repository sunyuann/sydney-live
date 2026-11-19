import * as THREE from "three";

/**
 * Premium CGI Opera — thin ceramic shells in a recognisable cascade.
 * Built as side-profile extrusions (iconic silhouette), thin depth, clearcoat.
 */
export function makeStylisedOpera(): THREE.Group {
  const root = new THREE.Group();

  const ceramic = new THREE.MeshPhysicalMaterial({
    color: 0xf9f5f0,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 0.9,
    clearcoatRoughness: 0.1,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xffb090),
    sheenRoughness: 0.25,
    emissive: new THREE.Color(0xff6848),
    emissiveIntensity: 0.09,
    side: THREE.DoubleSide,
  });

  const podiumMat = new THREE.MeshStandardMaterial({
    color: 0xb89570,
    roughness: 0.68,
    metalness: 0.1,
    emissive: new THREE.Color(0x3a2018),
    emissiveIntensity: 0.1,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a2038,
    roughness: 0.12,
    metalness: 0.2,
    transparent: true,
    opacity: 0.55,
    emissive: new THREE.Color(0xff5840),
    emissiveIntensity: 0.18,
  });

  for (const [w, h, d, y] of [
    [100, 2.6, 68, 1.2],
    [86, 2.2, 56, 3.3],
    [72, 2.0, 46, 5.2],
  ] as const) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), podiumMat);
    step.position.set(2, y, 4);
    root.add(step);
  }

  /** Iconic shell silhouette extruded thinly along local Z. */
  function makeSail(height: number, width: number, depth: number): THREE.Mesh {
    const shape = new THREE.Shape();
    // Classic Opera side profile: steep rise → tip → long belly down
    shape.moveTo(0, 0);
    shape.bezierCurveTo(
      width * 0.04,
      height * 0.22,
      width * 0.06,
      height * 0.55,
      width * 0.1,
      height * 0.98,
    );
    shape.bezierCurveTo(
      width * 0.14,
      height,
      width * 0.18,
      height * 0.96,
      width * 0.22,
      height * 0.9,
    );
    shape.bezierCurveTo(
      width * 0.5,
      height * 0.72,
      width * 0.82,
      height * 0.32,
      width,
      0,
    );
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.15,
      bevelSize: depth * 0.2,
      bevelSegments: 2,
      curveSegments: 48,
    });
    geo.translate(-width * 0.15, 0, -depth / 2);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, ceramic);
  }

  // Cascades spaced along local X — silhouette faces camera (±Z)
  const concert = [
    { h: 56, w: 42, d: 4.2, x: -28, z: -12, yaw: 0.18 },
    { h: 48, w: 36, d: 3.8, x: -10, z: -6, yaw: 0.1 },
    { h: 40, w: 30, d: 3.4, x: 6, z: 0, yaw: 0.02 },
    { h: 32, w: 24, d: 3.0, x: 20, z: 5, yaw: -0.06 },
  ];
  const restaurant = [
    { h: 38, w: 28, d: 3.5, x: -16, z: 12, yaw: 0.22 },
    { h: 30, w: 22, d: 3.1, x: 0, z: 16, yaw: 0.12 },
    { h: 22, w: 17, d: 2.7, x: 14, z: 19, yaw: 0.04 },
  ];

  for (const s of [...concert, ...restaurant]) {
    const sail = makeSail(s.h, s.w, s.d);
    sail.position.set(s.x, 6.0, s.z);
    sail.rotation.y = s.yaw;
    // Tip shells slightly toward harbour (camera)
    sail.rotation.x = -0.18;
    root.add(sail);
  }

  const glass = new THREE.Mesh(new THREE.BoxGeometry(40, 8, 14), glassMat);
  glass.position.set(0, 10, 14);
  glass.rotation.y = -0.06;
  root.add(glass);

  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(78, 48),
    new THREE.MeshBasicMaterial({
      color: 0xff5048,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.1;
  root.add(glow);

  return root;
}
