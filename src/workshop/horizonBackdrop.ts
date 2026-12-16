import * as THREE from 'three';

export interface HorizonBackdropHandle {
  group: THREE.Group;
  update: (time: number) => void;
  dispose: () => void;
}

/**
 * Layered outdoor horizon backdrop placed outside courtyard fences so the solid sky
 * is broken up with indigenous trees, shrubs, Table Mountain / Cape silhouettes, and drifting clouds.
 */
export function createHorizonBackdrop(): HorizonBackdropHandle {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x5d442d,
    roughness: 0.9,
    metalness: 0.0,
  });
  const canopyDeepMat = new THREE.MeshStandardMaterial({
    color: 0x2f6b3c,
    roughness: 0.82,
    metalness: 0.0,
  });
  const canopyMidMat = new THREE.MeshStandardMaterial({
    color: 0x418248,
    roughness: 0.8,
    metalness: 0.0,
  });
  const canopyBrightMat = new THREE.MeshStandardMaterial({
    color: 0x5ca156,
    roughness: 0.78,
    metalness: 0.0,
  });
  const shrubMat = new THREE.MeshStandardMaterial({
    color: 0x3b7a42,
    roughness: 0.85,
  });
  const mountainFarMat = new THREE.MeshStandardMaterial({
    color: 0x5a7284,
    roughness: 0.95,
    metalness: 0.0,
  });
  const mountainMidMat = new THREE.MeshStandardMaterial({
    color: 0x4a635e,
    roughness: 0.94,
    metalness: 0.0,
  });
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xf8fbff,
    emissive: 0xe6eff8,
    emissiveIntensity: 0.28,
    roughness: 0.95,
    metalness: 0.0,
    transparent: true,
    opacity: 0.9,
  });

  disposables.push(
    trunkMat,
    canopyDeepMat,
    canopyMidMat,
    canopyBrightMat,
    shrubMat,
    mountainFarMat,
    mountainMidMat,
    cloudMat
  );

  // 1. Distant Table Mountain & Cape Mountain Range Silhouettes (North & Side flanks)
  const addRidgePeak = (
    topR: number,
    botR: number,
    h: number,
    segs: number,
    x: number,
    y: number,
    z: number,
    scaleX: number,
    scaleZ: number,
    mat: THREE.Material
  ) => {
    const geom = new THREE.CylinderGeometry(topR, botR, h, segs);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(scaleX, 1, scaleZ);
    group.add(mesh);
  };

  // Central iconic flat-topped Table Mountain mass
  addRidgePeak(7.4, 11.2, 6.8, 8, -0.5, 3.2, -29.0, 1.55, 0.44, mountainFarMat);
  // Devil's Peak (east shoulder)
  addRidgePeak(0.65, 5.6, 7.6, 7, 11.2, 3.6, -27.2, 1.25, 0.54, mountainFarMat);
  // Lion's Head & Signal Hill (west shoulder)
  addRidgePeak(0.55, 4.8, 6.6, 7, -12.4, 3.1, -26.5, 1.15, 0.52, mountainFarMat);
  // Foothill ridge band
  addRidgePeak(12.2, 15.8, 3.2, 9, 1.0, 1.45, -22.5, 1.55, 0.36, mountainMidMat);
  // Western & Eastern Cape hills breaking side horizons
  addRidgePeak(1.0, 6.8, 5.2, 7, -23.5, 2.3, -10.5, 0.72, 1.45, mountainFarMat);
  addRidgePeak(1.1, 7.2, 5.5, 7, 24.5, 2.4, -9.2, 0.75, 1.55, mountainFarMat);

  // 2. Tall Leafy Indigenous Trees (Acacia & Yellowwood clusters outside expanded enclosures)
  const treePositions: Array<[number, number, number, 'acacia' | 'yellowwood']> = [
    [-10.4, -9.8, 1.22, 'acacia'],
    [-4.8, -11.4, 1.35, 'yellowwood'],
    [2.4, -12.0, 1.38, 'acacia'],
    [9.8, -10.2, 1.28, 'yellowwood'],
    [-12.2, -3.5, 1.24, 'yellowwood'],
    [-11.6, 4.2, 1.12, 'acacia'],
    [14.4, -4.8, 1.22, 'acacia'],
    [14.6, 4.6, 1.18, 'yellowwood'],
    [-9.2, 10.2, 1.15, 'acacia'],
    [9.4, 10.6, 1.2, 'yellowwood'],
  ];

  const treeCanopies: Array<{ mesh: THREE.Object3D; baseRotZ: number; phase: number }> = [];

  treePositions.forEach(([tx, tz, scale, kind], idx) => {
    const tree = new THREE.Group();
    tree.position.set(tx, 0, tz);
    tree.scale.setScalar(scale);

    const trunkH = kind === 'acacia' ? 2.4 : 2.8;
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.24, trunkH, 8),
      trunkMat
    );
    trunk.position.y = trunkH * 0.5;
    trunk.castShadow = true;
    tree.add(trunk);

    const crownGroup = new THREE.Group();
    crownGroup.position.y = trunkH;

    if (kind === 'acacia') {
      // Wide layered flat-topped African fever-tree / acacia canopy
      const matsArr = [canopyDeepMat, canopyMidMat, canopyBrightMat];
      [
        [0, 0.35, 0, 1.55, 0.48],
        [-0.85, 0.1, 0.35, 1.05, 0.4],
        [0.88, 0.16, -0.3, 1.1, 0.42],
        [0.15, 0.58, 0.18, 1.15, 0.38],
      ].forEach(([cx, cy, cz, rx, ry], cIdx) => {
        const puff = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1, 1),
          matsArr[(idx + cIdx) % matsArr.length]
        );
        puff.scale.set(rx, ry, rx * 0.88);
        puff.position.set(cx, cy, cz);
        puff.castShadow = true;
        crownGroup.add(puff);
      });
    } else {
      // Tall rounded indigenous yellowwood canopy
      [
        [0, 0.7, 0, 1.15, 1.25],
        [-0.65, 0.25, 0.35, 0.88, 0.85],
        [0.62, 0.35, -0.25, 0.92, 0.9],
        [0.1, 1.35, 0.05, 0.82, 0.78],
      ].forEach(([cx, cy, cz, r, ry], cIdx) => {
        const puff = new THREE.Mesh(
          new THREE.DodecahedronGeometry(1, 1),
          cIdx % 2 === 0 ? canopyMidMat : canopyBrightMat
        );
        puff.scale.set(r, ry, r * 0.94);
        puff.position.set(cx, cy, cz);
        puff.castShadow = true;
        crownGroup.add(puff);
      });
    }

    tree.add(crownGroup);
    group.add(tree);
    treeCanopies.push({ mesh: crownGroup, baseRotZ: 0, phase: idx * 0.85 });
  });

  // 3. Green Shrub Clusters Right Behind North, West & South Perimeter Fences
  const shrubCoords: Array<[number, number, number]> = [
    [-5.8, -7.65, 0.78],
    [-3.4, -7.75, 0.92],
    [-1.1, -7.62, 0.84],
    [1.2, -7.72, 0.88],
    [3.5, -7.65, 0.8],
    [5.8, -7.75, 0.95],
    [-7.65, -4.8, 0.84],
    [-7.72, -1.8, 0.94],
    [-7.65, 1.6, 0.82],
    [-7.68, 4.8, 0.86],
    [7.68, -6.2, 0.84],
    [7.68, 6.2, 0.82],
  ];
  shrubCoords.forEach(([sx, sz, s], i) => {
    const bush = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.55 * s, 1),
      i % 2 === 0 ? shrubMat : canopyMidMat
    );
    bush.scale.set(1.25, 0.85, 1.15);
    bush.position.set(sx, 0.38 * s, sz);
    group.add(bush);
  });

  // 4. Soft Drifting Clouds Breaking Up the Blue Sky
  const clouds: Array<{ mesh: THREE.Group; baseX: number; speed: number; range: number }> = [];
  const cloudLayouts: Array<[number, number, number, number, number]> = [
    [-13.5, 11.4, -23.5, 1.4, 0.22],
    [-2.0, 12.6, -25.5, 1.6, 0.16],
    [11.5, 10.8, -22.2, 1.3, 0.26],
    [17.5, 12.1, -13.5, 1.25, 0.19],
    [-17.5, 11.6, -11.5, 1.3, 0.21],
  ];

  cloudLayouts.forEach(([cx, cy, cz, sc, spd], i) => {
    const cg = new THREE.Group();
    cg.position.set(cx, cy, cz);
    cg.scale.setScalar(sc);
    [
      [0, 0, 0, 1.35, 0.68, 0.95],
      [-1.05, -0.14, 0.1, 0.95, 0.56, 0.82],
      [1.08, -0.12, -0.05, 1.0, 0.58, 0.85],
      [0.2, 0.32, 0.05, 0.88, 0.52, 0.75],
    ].forEach(([px, py, pz, sx, sy, sz]) => {
      const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), cloudMat);
      puff.scale.set(sx, sy, sz);
      puff.position.set(px, py, pz);
      cg.add(puff);
    });
    group.add(cg);
    clouds.push({ mesh: cg, baseX: cx, speed: spd, range: 6 + (i % 3) * 2.5 });
  });

  const update = (time: number) => {
    for (let i = 0; i < clouds.length; i++) {
      const c = clouds[i];
      c.mesh.position.x = c.baseX + Math.sin(time * 0.06 * c.speed + i * 1.4) * c.range;
      c.mesh.position.y += Math.sin(time * 0.35 + i) * 0.0008;
    }
    for (let i = 0; i < treeCanopies.length; i++) {
      const t = treeCanopies[i];
      t.mesh.rotation.z = t.baseRotZ + Math.sin(time * 0.9 + t.phase) * 0.025;
    }
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    disposables.forEach((d) => d.dispose());
  };

  return { group, update, dispose };
}
