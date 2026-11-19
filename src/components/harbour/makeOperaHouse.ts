import * as THREE from "three";

/**
 * Stylised Opera House — deep extruded sail profiles in a cascade.
 * Side silhouette matches the iconic shell; depth makes them solid volumes.
 */
export function makeOperaHouse(): THREE.Group {
  const root = new THREE.Group();

  const pearl = new THREE.MeshStandardMaterial({
    color: 0xfff8f0,
    roughness: 0.16,
    metalness: 0.02,
    emissive: 0xffb060,
    emissiveIntensity: 0.36,
    side: THREE.FrontSide,
  });

  const stone = new THREE.MeshStandardMaterial({
    color: 0xd8c8b0,
    roughness: 0.7,
    metalness: 0.04,
    emissive: 0x8a6030,
    emissiveIntensity: 0.2,
  });

  // Stepped podium
  for (const [w, h, d, y] of [
    [4.8, 0.14, 3.1, 0.07],
    [4.15, 0.12, 2.6, 0.2],
    [3.5, 0.12, 2.2, 0.32],
  ] as const) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stone);
    step.position.set(0.15, y, 0.1);
    root.add(step);
  }

  /** One sail from a side-profile curve, extruded for shell thickness. */
  function makeSail(height: number, width: number, depth: number): THREE.Mesh {
    const shape = new THREE.Shape();
    // Iconic shell side silhouette: base → tip → trailing edge → base
    shape.moveTo(0, 0);
    shape.bezierCurveTo(
      width * 0.08,
      height * 0.35,
      width * 0.18,
      height * 0.7,
      width * 0.12,
      height,
    ); // tip
    shape.bezierCurveTo(
      width * 0.45,
      height * 0.85,
      width * 0.85,
      height * 0.4,
      width,
      0,
    );
    shape.lineTo(0, 0);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.2,
      bevelSize: depth * 0.15,
      bevelSegments: 3,
      curveSegments: 28,
    });
    geo.translate(0, 0, -depth / 2);
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, pearl);
  }

  // Two cascades of overlapping sails
  const concert = [
    { h: 2.5, w: 1.7, d: 0.95, x: -1.35, z: -0.3, yaw: 0.12 },
    { h: 2.15, w: 1.45, d: 0.85, x: -0.45, z: -0.1, yaw: 0.04 },
    { h: 1.75, w: 1.2, d: 0.75, x: 0.35, z: 0.1, yaw: -0.04 },
    { h: 1.35, w: 0.95, d: 0.65, x: 1.0, z: 0.25, yaw: -0.1 },
  ];
  const theatre = [
    { h: 1.95, w: 1.35, d: 0.8, x: -1.0, z: 0.55, yaw: 0.18 },
    { h: 1.55, w: 1.1, d: 0.7, x: -0.2, z: 0.75, yaw: 0.08 },
    { h: 1.15, w: 0.85, d: 0.6, x: 0.5, z: 0.9, yaw: -0.02 },
  ];

  for (const s of [...concert, ...theatre]) {
    const sail = makeSail(s.h, s.w, s.d);
    sail.position.set(s.x, 0.38, s.z);
    sail.rotation.y = s.yaw;
    // Slight tip toward harbour
    sail.rotation.x = -0.12;
    root.add(sail);
  }

  return root;
}
