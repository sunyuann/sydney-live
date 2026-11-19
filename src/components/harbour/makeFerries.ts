import * as THREE from "three";

/** Ferry silhouette — long hull, cabin, funnel (reads at harbour metre scale). */
export function makeBoat(): THREE.Group {
  const boat = new THREE.Group();

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xd8cfc0,
    roughness: 0.48,
    metalness: 0.08,
    emissive: 0xb86830,
    emissiveIntensity: 0.16,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0xf0ebe2,
    roughness: 0.4,
    metalness: 0.05,
    emissive: 0xffa060,
    emissiveIntensity: 0.12,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x2a6a7a,
    roughness: 0.45,
    metalness: 0.15,
    emissive: 0x1a4050,
    emissiveIntensity: 0.2,
  });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.16, 0.42), hullMat);
  hull.position.y = 0.08;

  const sheer = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 0.38), hullMat);
  sheer.position.y = 0.18;

  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.45, 7), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.scale.set(1, 1, 0.7);
  bow.position.set(0.9, 0.1, 0);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.28, 0.32), cabinMat);
  cabin.position.set(-0.05, 0.36, 0);

  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.3), cabinMat);
  bridge.position.set(0.28, 0.52, 0);

  const funnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.06, 0.22, 8),
    accentMat,
  );
  funnel.position.set(0.05, 0.62, 0);

  boat.add(hull, sheer, bow, cabin, bridge, funnel);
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
    boat.scale.setScalar(1.15);
    group.add(boat);
  }
  return group;
}
