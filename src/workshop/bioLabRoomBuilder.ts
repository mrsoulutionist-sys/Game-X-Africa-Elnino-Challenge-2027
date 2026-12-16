import * as THREE from 'three';
import {
  BIO_INGREDIENTS,
  BIO_RECIPES,
  type BioAlertType,
  type BioIngredientId,
  type CraftedRemedyItem,
  type GardenPodSlot,
} from './bioLabData';
import type { AABB } from './kitchenRoomBuilder';
import type { WorkshopMaterials } from './materials';

export type BioLabTargetKind =
  | 'mixing_bench'
  | 'kitchen_door'
  | 'garden_door'
  | 'compost_door'
  | null;

export type BioLabAnchorKey = Exclude<BioLabTargetKind, null>;

export interface BioLabRoomHandle {
  group: THREE.Group;
  colliders: AABB[];
  anchors: Record<BioLabAnchorKey, THREE.Vector3>;
  interactableObjects: THREE.Object3D[];
  setDoorOpenFactors: (
    kitchenOpen: number,
    gardenOpen: number,
    compostOpen: number
  ) => void;
  setBioLabState: (
    pods: GardenPodSlot[],
    craftedRemedy: CraftedRemedyItem | null,
    unlockedRemedies: BioAlertType[]
  ) => void;
  update: (time: number) => void;
  dispose: () => void;
}

function createBioLabSignTexture(
  title: string,
  subtitle: string,
  accentHex = '#2dd4bf'
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 144);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 22px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(subtitle, 256, 54);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, 256, 112);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildBioLabRoom(
  mats: WorkshopMaterials,
  maxAnisotropy = 4
): BioLabRoomHandle {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const interactableObjects: THREE.Object3D[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  // Lab materials
  const labFloorMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.72,
    metalness: 0.04,
  });
  const labWallMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.85,
    metalness: 0.02,
  });
  const labTrimMat = new THREE.MeshStandardMaterial({
    color: 0x0f766e,
    roughness: 0.48,
    metalness: 0.14,
  });
  const shelfSteelMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.42,
    metalness: 0.65,
  });
  const shelfDeckMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.6,
    metalness: 0.25,
  });
  const glassJarMat = new THREE.MeshPhysicalMaterial({
    color: 0xe0f2fe,
    roughness: 0.12,
    metalness: 0.02,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const bioBenchBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  const craftedGlowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 1.35,
    roughness: 0.22,
    metalness: 0.15,
  });
  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });

  disposables.push(
    labFloorMat,
    labWallMat,
    labTrimMat,
    shelfSteelMat,
    shelfDeckMat,
    glassJarMat,
    bioBenchBeaconMat,
    craftedGlowMat,
    hitboxMat
  );

  // 1. Walk-in Room Enclosure (13.8m x 13.8m, Y[0, 3.6])
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 13.8), labFloorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(13.8, 13.8), mats.ceilingMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.y = 3.6;
  group.add(ceiling);

  // Subtle floor laboratory grid markings
  const centerZoneMat = new THREE.MeshBasicMaterial({
    color: 0x14b8a6,
    transparent: true,
    opacity: 0.12,
  });
  disposables.push(centerZoneMat);
  const centerMatPad = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 3.6), centerZoneMat);
  centerMatPad.rotation.x = -Math.PI * 0.5;
  centerMatPad.position.set(0, 0.004, -1.2);
  group.add(centerMatPad);

  const addWall = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;
    group.add(m);
  };

  // Perimeter walls
  addWall(13.9, 3.6, 0.16, 0, 1.8, -6.92, labWallMat); // North
  addWall(13.9, 3.6, 0.16, 0, 1.8, 6.82, labWallMat); // South
  addWall(0.16, 3.6, 13.9, -6.92, 1.8, -0.05, labWallMat); // West
  addWall(0.16, 3.6, 13.9, 6.92, 1.8, -0.05, labWallMat); // East

  // Teal Bio-Lab wainscoting strip around walls
  addWall(13.7, 0.14, 0.03, 0, 1.05, -6.83, labTrimMat);
  addWall(0.03, 0.14, 13.7, -6.83, 1.05, -0.05, labTrimMat);
  addWall(0.03, 0.14, 13.7, 6.83, 1.05, -0.05, labTrimMat);
  addWall(13.7, 0.14, 0.03, 0, 1.05, 6.73, labTrimMat);

  // Recessed LED ceiling light bars
  const ledStripMat = new THREE.MeshBasicMaterial({ color: 0xecfeff });
  disposables.push(ledStripMat);
  [-3.2, 0, 3.2].forEach((lx) => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 8.6), ledStripMat);
    bar.position.set(lx, 3.57, -0.4);
    group.add(bar);
  });

  // Wall Banner above North Rack
  const labBannerTex = createBioLabSignTexture(
    'DOOR 5 · NATURAL BIO LAB',
    'DIY BUG SPRAYER · TEA · MOISTURE LOCK',
    '#2dd4bf'
  );
  labBannerTex.anisotropy = maxAnisotropy;
  disposables.push(labBannerTex);
  const labBannerMat = new THREE.MeshBasicMaterial({ map: labBannerTex });
  disposables.push(labBannerMat);
  const labBanner = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.88), labBannerMat);
  labBanner.position.set(0, 2.82, -6.81);
  group.add(labBanner);

  // 2. South Wall Walk-Through Doors: Door 1 Kitchen (-3.8), Door 2 Garden (0), Door 3 Compost (+3.8)
  const buildBioSouthDoor = (
    xPos: number,
    title: string,
    sub: string,
    accentHex: string,
    portalHex: number
  ): THREE.Group => {
    const dGroup = new THREE.Group();
    dGroup.position.set(xPos, 0, 6.72);

    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.34, 0.24), mats.cabinetDarkMat);
    frameL.position.set(-0.62, 1.17, 0.02);
    dGroup.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.34, 0.24), mats.cabinetDarkMat);
    frameR.position.set(0.62, 1.17, 0.02);
    dGroup.add(frameR);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.24), mats.cabinetDarkMat);
    frameTop.position.set(0, 2.27, 0.02);
    dGroup.add(frameTop);

    const leafPivot = new THREE.Group();
    leafPivot.position.set(-0.56, 0, -0.02);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.18, 0.07), mats.cabinetMat);
    doorPanel.position.set(0.56, 1.12, 0);
    leafPivot.add(doorPanel);

    const doorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 1.12, 0.08),
      mats.pvcAcrylicWindowMat
    );
    doorGlass.position.set(0.56, 1.48, 0);
    leafPivot.add(doorGlass);

    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.08), mats.brassMat);
    doorHandle.position.set(0.98, 1.05, -0.06);
    leafPivot.add(doorHandle);
    dGroup.add(leafPivot);

    const signTex = createBioLabSignTexture(title, sub, accentHex);
    signTex.anisotropy = maxAnisotropy;
    disposables.push(signTex);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    disposables.push(signMat);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.38), signMat);
    sign.position.set(0, 2.62, -0.06);
    sign.rotation.y = Math.PI;
    dGroup.add(sign);

    const beaconMat = new THREE.MeshBasicMaterial({ color: portalHex, side: THREE.DoubleSide });
    disposables.push(beaconMat);
    const beacon = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.4, 28), beaconMat);
    beacon.rotation.x = -Math.PI * 0.5;
    beacon.position.set(0, 0.025, -0.52);
    dGroup.add(beacon);

    const padMat = new THREE.MeshBasicMaterial({
      color: portalHex,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
    });
    disposables.push(padMat);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.56), padMat);
    pad.rotation.x = -Math.PI * 0.5;
    pad.position.set(0, 0.02, -0.36);
    dGroup.add(pad);

    group.add(dGroup);
    return leafPivot;
  };

  const kitchenDoorPivot = buildBioSouthDoor(
    -3.8,
    'DOOR 1 · KITCHEN',
    'WALK THROUGH →',
    '#38bdf8',
    0x38bdf8
  );
  const gardenDoorPivot = buildBioSouthDoor(
    0,
    'DOOR 2 · GARDEN',
    'APPLY TO PODS & RACKS →',
    '#34d399',
    0x34d399
  );
  const compostDoorPivot = buildBioSouthDoor(
    3.8,
    'DOOR 3 · COMPOST',
    'WALK THROUGH →',
    '#fbbf24',
    0xfbbf24
  );

  // 3. Central Bio Lab Mixing Bench (x = 0, z = -1.2) — Selection-Based Interaction Point
  const benchGroup = new THREE.Group();
  benchGroup.position.set(0, 0, -1.2);
  group.add(benchGroup);
  colliders.push({ minX: -1.45, maxX: 1.45, minZ: -1.95, maxZ: -0.45 });

  const benchFrame = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.84, 1.25), mats.cabinetDarkMat);
  benchFrame.position.y = 0.42;
  benchFrame.castShadow = true;
  benchFrame.receiveShadow = true;
  benchGroup.add(benchFrame);

  const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.06, 1.35), mats.stainlessMat);
  benchTop.position.y = 0.87;
  benchTop.castShadow = true;
  benchTop.receiveShadow = true;
  benchGroup.add(benchTop);

  // Mixing flasks, mortar & pestle, digital scale on top of the bench
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.12, 18), mats.pvcMat);
  bowl.position.set(0, 0.96, 0);
  benchGroup.add(bowl);

  const flask1 = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.08, 0.22, 14), glassJarMat);
  flask1.position.set(-0.62, 1.01, -0.15);
  benchGroup.add(flask1);
  const flask2 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.075, 0.2, 14), glassJarMat);
  flask2.position.set(-0.42, 1.0, 0.12);
  benchGroup.add(flask2);

  // Crafted Remedy & DIY Bug Sprayer Bottle on Bench (glows bright emerald when crafted/unlocked!)
  const craftedDisplayGroup = new THREE.Group();
  craftedDisplayGroup.position.set(0.58, 0.9, 0.05);
  benchGroup.add(craftedDisplayGroup);

  const sprayerBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.085, 0.22, 16),
    craftedGlowMat
  );
  sprayerBody.position.y = 0.11;
  craftedDisplayGroup.add(sprayerBody);
  const sprayerNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.05, 0.06, 12), mats.pvcMat);
  sprayerNeck.position.y = 0.25;
  craftedDisplayGroup.add(sprayerNeck);
  const sprayerNozzle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.12), mats.brassMat);
  sprayerNozzle.position.set(0, 0.29, 0.03);
  craftedDisplayGroup.add(sprayerNozzle);

  const benchSignTex = createBioLabSignTexture(
    'MIXING BENCH · CRAFT',
    'PRESS E OR TAP TO SELECT RECIPE',
    '#2dd4bf'
  );
  benchSignTex.anisotropy = maxAnisotropy;
  disposables.push(benchSignTex);
  const benchSignMat = new THREE.MeshBasicMaterial({ map: benchSignTex });
  disposables.push(benchSignMat);
  const benchSign = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 0.42), benchSignMat);
  benchSign.position.set(0, 0.5, 0.64);
  benchGroup.add(benchSign);

  const benchBeacon = new THREE.Mesh(new THREE.RingGeometry(1.55, 1.66, 36), bioBenchBeaconMat);
  benchBeacon.rotation.x = -Math.PI * 0.5;
  benchBeacon.position.set(0, 0.015, 0);
  benchGroup.add(benchBeacon);

  const benchHitbox = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1.7, 1.5), hitboxMat);
  benchHitbox.position.set(0, 0.85, 0);
  benchHitbox.userData.bioLabTarget = 'mixing_bench';
  benchGroup.add(benchHitbox);
  interactableObjects.push(benchHitbox);

  // 4. Organized Ingredient Shelves (West, North, East) + Pulsing 3D Glowing Orbs per Ingredient
  const ingredientOrbMeshes = new Map<BioIngredientId, { orb: THREE.Mesh; mat: THREE.MeshBasicMaterial }>();

  const shelfZones: Array<{
    shelfKey: 'botanical' | 'liquid' | 'shield';
    title: string;
    accentHex: string;
    pos: [number, number, number];
    rotY: number;
    collider: AABB;
  }> = [
    {
      shelfKey: 'botanical',
      title: 'BOTANICAL ACTIVES',
      accentHex: '#f87171',
      pos: [-5.55, 0, -1.2],
      rotY: Math.PI * 0.5,
      collider: { minX: -6.15, maxX: -4.95, minZ: -3.2, maxZ: 0.8 },
    },
    {
      shelfKey: 'liquid',
      title: 'CARRIERS & SURFACTANTS',
      accentHex: '#38bdf8',
      pos: [0, 0, -5.65],
      rotY: 0,
      collider: { minX: -2.0, maxX: 2.0, minZ: -6.25, maxZ: -5.05 },
    },
    {
      shelfKey: 'shield',
      title: 'MOISTURE SHIELDS',
      accentHex: '#fbbf24',
      pos: [5.55, 0, -1.2],
      rotY: -Math.PI * 0.5,
      collider: { minX: 4.95, maxX: 6.15, minZ: -3.2, maxZ: 0.8 },
    },
  ];

  shelfZones.forEach((sz) => {
    colliders.push(sz.collider);
    const rackGrp = new THREE.Group();
    rackGrp.position.set(sz.pos[0], sz.pos[1], sz.pos[2]);
    rackGrp.rotation.y = sz.rotY;
    group.add(rackGrp);

    // 4 upright steel posts
    [
      [-1.7, -0.32],
      [1.7, -0.32],
      [-1.7, 0.32],
      [1.7, 0.32],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.05, 0.06), shelfSteelMat);
      post.position.set(px, 1.025, pz);
      post.castShadow = true;
      rackGrp.add(post);
    });

    // 2 shelves
    [0.82, 1.48].forEach((sy) => {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.48, 0.045, 0.68), shelfDeckMat);
      deck.position.set(0, sy, 0);
      deck.castShadow = true;
      deck.receiveShadow = true;
      rackGrp.add(deck);
    });

    // Rack Header Plaque
    const rTex = createBioLabSignTexture(sz.title, 'TAP TO MIX IN BIO LAB', sz.accentHex);
    rTex.anisotropy = maxAnisotropy;
    disposables.push(rTex);
    const rMat = new THREE.MeshBasicMaterial({ map: rTex });
    disposables.push(rMat);
    const rSign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.52), rMat);
    rSign.position.set(0, 2.26, 0.28);
    rackGrp.add(rSign);

    const shelfItems = BIO_INGREDIENTS.filter((ing) => ing.shelf === sz.shelfKey);
    shelfItems.forEach((ing, idx) => {
      const xOff =
        shelfItems.length === 1
          ? 0
          : (idx - (shelfItems.length - 1) / 2) * (shelfItems.length === 4 ? 0.84 : 1.05);

      const jarGroup = new THREE.Group();
      jarGroup.position.set(xOff, 1.505, 0);
      rackGrp.add(jarGroup);

      const swatchMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(ing.swatchHex),
        roughness: 0.45,
        metalness: 0.08,
      });
      disposables.push(swatchMat);

      // Ingredient contents inside glass jar
      const contents = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 14), swatchMat);
      contents.position.y = 0.12;
      jarGroup.add(contents);

      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.135, 0.3, 16), glassJarMat);
      jar.position.y = 0.16;
      jarGroup.add(jar);

      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 14), mats.darkMetalMat);
      lid.position.y = 0.33;
      jarGroup.add(lid);

      // Pulsing Glowing Indicator Orb above ingredient (active when matching an alert recipe)
      const orbMat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(ing.swatchHex),
        transparent: true,
        opacity: 0.92,
      });
      disposables.push(orbMat);
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 12), orbMat);
      orb.position.set(0, 0.5, 0);
      orb.visible = false;
      jarGroup.add(orb);
      ingredientOrbMeshes.set(ing.id, { orb, mat: orbMat });
    });

    // Clickable hitbox for shelf opens Bio Lab selection UI
    const rackHit = new THREE.Mesh(new THREE.BoxGeometry(3.5, 2.2, 0.85), hitboxMat);
    rackHit.position.set(0, 1.1, 0);
    rackHit.userData.bioLabTarget = 'mixing_bench';
    rackGrp.add(rackHit);
    interactableObjects.push(rackHit);
  });

  // State tracking for animations
  let activeAlertIngredientIds = new Set<BioIngredientId>();
  let hasAnyCraftedOrUnlocked = false;

  const setBioLabState = (
    pods: GardenPodSlot[],
    craftedRemedy: CraftedRemedyItem | null,
    unlockedRemedies: BioAlertType[]
  ) => {
    const needed = new Set<BioIngredientId>();
    pods.forEach((pod) => {
      if (pod.activeAlert) {
        const recipe = BIO_RECIPES[pod.activeAlert.alertType];
        recipe?.ingredients.forEach((id) => needed.add(id));
      }
    });
    activeAlertIngredientIds = needed;
    hasAnyCraftedOrUnlocked = Boolean(craftedRemedy) || unlockedRemedies.length > 0;
    craftedDisplayGroup.visible = true;
    craftedGlowMat.emissiveIntensity = hasAnyCraftedOrUnlocked ? 1.45 : 0.15;

    ingredientOrbMeshes.forEach(({ orb }, id) => {
      orb.visible = needed.has(id);
    });
  };

  const update = (time: number) => {
    const benchPulse = 1 + Math.sin(time * 3.4) * 0.03;
    benchBeacon.scale.set(benchPulse, benchPulse, 1);

    if (hasAnyCraftedOrUnlocked) {
      craftedGlowMat.emissiveIntensity = 1.1 + Math.sin(time * 4.5) * 0.45;
      craftedDisplayGroup.position.y = 0.9 + Math.sin(time * 2.4) * 0.015;
    } else {
      craftedGlowMat.emissiveIntensity = 0.12;
      craftedDisplayGroup.position.y = 0.9;
    }

    ingredientOrbMeshes.forEach(({ orb, mat }, id) => {
      if (!activeAlertIngredientIds.has(id)) return;
      const s = 1 + Math.sin(time * 5.2 + id.length) * 0.22;
      orb.scale.setScalar(s);
      orb.position.y = 0.5 + Math.sin(time * 3.6 + id.length) * 0.04;
      mat.opacity = 0.72 + Math.sin(time * 5.2) * 0.26;
    });
  };

  const setDoorOpenFactors = (
    kitchenOpen: number,
    gardenOpen: number,
    compostOpen: number
  ) => {
    kitchenDoorPivot.rotation.y = THREE.MathUtils.clamp(kitchenOpen, 0, 1) * 1.25;
    gardenDoorPivot.rotation.y = THREE.MathUtils.clamp(gardenOpen, 0, 1) * 1.25;
    compostDoorPivot.rotation.y = THREE.MathUtils.clamp(compostOpen, 0, 1) * 1.25;
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    disposables.forEach((d) => d.dispose());
  };

  return {
    group,
    colliders,
    anchors: {
      mixing_bench: new THREE.Vector3(0, 0, -1.2),
      kitchen_door: new THREE.Vector3(-3.8, 0, 6.28),
      garden_door: new THREE.Vector3(0, 0, 6.28),
      compost_door: new THREE.Vector3(3.8, 0, 6.28),
    },
    interactableObjects,
    setDoorOpenFactors,
    setBioLabState,
    update,
    dispose,
  };
}
