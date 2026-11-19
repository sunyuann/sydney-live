import * as THREE from "three";

/** Ferry silhouette built from a clear side-profile shape. */
export function makeBoat(): THREE.Group {
  const boat = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xd2c6b4,
    roughness: 0.5,
    metalness: 0.08,
    emissive: 0xb86830,
    emissiveIntensity: 0.18,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0xe8e0d4,
    roughness: 0.42,
    metalness: 0.05,
    emissive: 0xffa060,
    emissiveIntensity: 0.14,
  });

  // Build hull as a tapered box stack so orientation is unambiguous
  const keel = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.1, 0.34), hullMat);
  keel.position.y = 0.05;

  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.4, 6), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.scale.set(1, 1, 0.65);
  bow.position.set(0.72, 0.07, 0);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.26), cabinMat);
  cabin.position.set(-0.05, 0.2, 0);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.04, 0.28), cabinMat);
  roof.position.set(-0.05, 0.3, 0);

  const funnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.05, 0.16, 8),
    cabinMat,
  );
  funnel.position.set(0.12, 0.4, 0);

  boat.add(keel, bow, cabin, roof, funnel);
  return boat;
}

export function makeFerries(): THREE.Group {
  const group = new THREE.Group();
  const lanes = [
    { cx: 0.4, cz: 5.0, rx: 5.8, rz: 1.5, speed: 0.075, phase: 0.5 },
    { cx: -1.5, cz: 6.2, rx: 6.4, rz: 1.7, speed: 0.055, phase: 2.7 },
    { cx: 2.1, cz: 4.0, rx: 4.8, rz: 1.2, speed: 0.09, phase: 4.4 },
  ];
  for (const lane of lanes) {
    const boat = makeBoat();
    boat.userData = lane;
    // Slightly larger so silhouette reads
    boat.scale.setScalar(1.15);
    group.add(boat);
  }
  return group;
}
