import * as THREE from "three";

/**
 * Harbour Bridge silhouette — upright steel arch spanning X, deck, pylons, hangers.
 */
export function makeHarbourBridge(): THREE.Group {
  const root = new THREE.Group();

  const steel = new THREE.MeshStandardMaterial({
    color: 0xa09078,
    roughness: 0.3,
    metalness: 0.8,
    emissive: 0x6a4018,
    emissiveIntensity: 0.5,
    side: THREE.DoubleSide,
  });

  const archR = 5.4;
  // Half-torus in XY plane (default) → spans X, peaks at +Y. No extra rotations.
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(archR, 0.22, 12, 72, Math.PI),
    steel,
  );
  arch.position.set(0, 0, 0);
  root.add(arch);

  const archInner = new THREE.Mesh(
    new THREE.TorusGeometry(archR - 0.45, 0.12, 10, 64, Math.PI),
    steel,
  );
  root.add(archInner);

  // Deck sits above the springing line
  const deckY = 1.15;
  const deck = new THREE.Mesh(new THREE.BoxGeometry(archR * 2 + 1.5, 0.16, 0.95), steel);
  deck.position.set(0, deckY, 0);
  root.add(deck);

  // Hangers from arch down to deck
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const angle = Math.PI * t;
    const x = Math.cos(angle) * archR;
    const yArch = Math.sin(angle) * archR;
    if (yArch <= deckY + 0.05) continue;
    const h = yArch - deckY;
    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, h, 6),
      steel,
    );
    post.position.set(x, deckY + h / 2, 0);
    root.add(post);
  }

  // Lattice chords along the arch
  for (let i = 1; i < 16; i++) {
    const t = i / 16;
    const angle = Math.PI * t;
    const x = Math.cos(angle) * (archR - 0.2);
    const y = Math.sin(angle) * (archR - 0.2);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.07, 0.07), steel);
    brace.position.set(x, y, 0);
    brace.rotation.z = angle - Math.PI / 2;
    root.add(brace);
  }

  // Pylons
  for (const side of [-1, 1] as const) {
    const px = side * (archR + 0.15);
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.85, 3.6, 1.25), steel);
    pylon.position.set(px, 1.8, 0);
    root.add(pylon);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.28, 1.45), steel);
    cap.position.set(px, 3.7, 0);
    root.add(cap);
  }

  // Ground the whole group so minY = 0
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  root.position.y -= box.min.y;

  return root;
}
