import * as THREE from 'three';
import type { WorkshopMaterials } from './materials';
import {
  buildWorkshopWallSignage,
  createPropBrandPlaque,
  type DynamicSponsorController,
} from './sponsorSignage';
import {
  getStationLabel,
  type BuildStepId,
  type KitchenBuildOption,
  type TargetZoneId,
} from './steps';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ZoneAnchor {
  id: TargetZoneId;
  label: string;
  position: THREE.Vector3;
  interactRadius: number;
  beaconGroup: THREE.Group;
  beaconRing: THREE.Mesh;
  beaconArrow: THREE.Mesh;
}

export interface KitchenRoomHandle {
  group: THREE.Group;
  colliders: AABB[];
  targetZones: Record<TargetZoneId, ZoneAnchor>;
  doorAnchors: {
    garden: THREE.Vector3;
    compost: THREE.Vector3;
    biolab: THREE.Vector3;
  };
  interactableObjects: THREE.Object3D[];
  sinkWaterStream: THREE.Mesh;
  setDoorOpenFactors: (gardenOpen: number, compostOpen: number, biolabOpen?: number) => void;
  setActiveStepVisuals: (
    step: BuildStepId,
    isFillingSink: boolean,
    buildOption?: KitchenBuildOption
  ) => void;
  update: (time: number, isFillingSink: boolean) => void;
  dispose: () => void;
}

function tagTargetZone(obj: THREE.Object3D, zone: TargetZoneId): void {
  obj.userData.targetZone = zone;
  obj.traverse((child) => {
    child.userData.targetZone = zone;
  });
}

function addBox(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true
): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  parent.add(mesh);
  return mesh;
}

function createHacksawProp(mats: WorkshopMaterials): THREE.Group {
  const g = new THREE.Group();

  // Wooden cutting block underneath
  addBox(g, 0.24, 0.025, 0.14, 0, 0.0125, 0, mats.butcherBlockMat);

  const saw = new THREE.Group();
  saw.position.set(0, 0.045, 0);
  saw.rotation.y = 0.22;
  saw.rotation.x = Math.PI * 0.5;

  // Bow frame spine + uprights
  addBox(saw, 0.42, 0.018, 0.016, 0, 0.08, 0, mats.sawFrameMat);
  addBox(saw, 0.018, 0.1, 0.016, -0.2, 0.032, 0, mats.sawFrameMat);
  addBox(saw, 0.018, 0.08, 0.016, 0.2, 0.042, 0, mats.sawFrameMat);

  // Serrated steel blade
  addBox(saw, 0.39, 0.014, 0.003, 0, -0.01, 0, mats.chromeMat);

  // Ergonomic amber handle
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.11, 12), mats.sawGripMat);
  grip.position.set(0.245, 0.025, 0);
  grip.rotation.z = -0.35;
  grip.castShadow = true;
  saw.add(grip);

  // Wingnut tensioner
  const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.016, 8), mats.brassMat);
  nut.rotation.z = Math.PI * 0.5;
  nut.position.set(-0.22, -0.01, 0);
  saw.add(nut);

  g.add(saw);
  return g;
}

function createDrillProp(mats: WorkshopMaterials): THREE.Group {
  const g = new THREE.Group();

  // Rubber tool pad
  addBox(g, 0.28, 0.012, 0.2, 0, 0.006, 0, mats.matPadMat);

  const drill = new THREE.Group();
  drill.position.set(0, 0.012, 0);
  drill.rotation.y = -0.35;

  // Battery base seated flush
  addBox(drill, 0.11, 0.042, 0.075, 0, 0.021, 0, mats.darkMetalMat);

  // Pistol grip
  const grip = addBox(drill, 0.042, 0.125, 0.048, -0.01, 0.095, 0, mats.drillBodyMat);
  grip.rotation.z = -0.18;

  // Motor housing
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.038, 0.17, 14), mats.drillBodyMat);
  motor.rotation.z = Math.PI * 0.5;
  motor.position.set(0.01, 0.165, 0);
  motor.castShadow = true;
  drill.add(motor);

  // Chuck
  const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.055, 14), mats.darkMetalMat);
  chuck.rotation.z = Math.PI * 0.5;
  chuck.position.set(0.115, 0.165, 0);
  chuck.castShadow = true;
  drill.add(chuck);

  // Toothed hole-saw cup bit
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.029, 0.029, 0.045, 16, 1, true),
    mats.brassMat
  );
  cup.rotation.z = Math.PI * 0.5;
  cup.position.set(0.17, 0.165, 0);
  cup.castShadow = true;
  drill.add(cup);

  const arbor = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.07, 8), mats.chromeMat);
  arbor.rotation.z = Math.PI * 0.5;
  arbor.position.set(0.172, 0.165, 0);
  drill.add(arbor);

  g.add(drill);
  return g;
}

function createWicksAndCaddyProp(mats: WorkshopMaterials): THREE.Group {
  const g = new THREE.Group();

  // Wooden organizer tray
  addBox(g, 0.36, 0.02, 0.24, 0, 0.01, 0, mats.butcherBlockMat);

  // Jar of terracotta LECA clay pebbles
  const jar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.062, 0.13, 16),
    mats.pvcAcrylicWindowMat
  );
  jar.position.set(-0.09, 0.085, 0.02);
  g.add(jar);

  // LECA pebbles inside jar
  for (let i = 0; i < 14; i++) {
    const angle = i * 1.9;
    const rad = (i % 3) * 0.017;
    const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.014, 0), mats.lecaMat);
    pebble.position.set(
      -0.09 + Math.cos(angle) * rad,
      0.036 + Math.floor(i / 4) * 0.022,
      0.02 + Math.sin(angle) * rad
    );
    g.add(pebble);
  }

  // Coiled cotton capillary wicks bundle
  for (let w = 0; w < 4; w++) {
    const wick = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.007, 8, 18), mats.wickDryMat);
    wick.rotation.x = Math.PI * 0.5;
    wick.position.set(0.075, 0.028 + w * 0.014, -0.025);
    wick.castShadow = true;
    g.add(wick);
  }

  // Small seed packet box
  addBox(g, 0.085, 0.024, 0.11, 0.075, 0.032, 0.06, mats.leafMat);
  addBox(g, 0.06, 0.026, 0.04, 0.075, 0.033, 0.06, mats.seedMat);

  return g;
}

function createTowerBaseProp(mats: WorkshopMaterials): THREE.Group {
  const g = new THREE.Group();

  // Dark circular reservoir drum + crisp white top deck lid + center mounting collar
  const drum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.135, 0.09, 24),
    mats.darkMetalMat
  );
  drum.position.y = 0.045;
  drum.castShadow = true;
  g.add(drum);

  const deck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.158, 0.158, 0.015, 24),
    mats.pvcMat
  );
  deck.position.y = 0.097;
  deck.castShadow = true;
  g.add(deck);

  const collar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.074, 0.028, 20),
    mats.pvcMat
  );
  collar.position.y = 0.118;
  g.add(collar);

  return g;
}

function createTowerSupplyProp(mats: WorkshopMaterials, spongeMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  // Wooden organizer tray
  addBox(g, 0.38, 0.02, 0.25, 0, 0.01, 0, mats.butcherBlockMat);

  // Small tapered angled white cups + porous dark sponges
  for (let i = 0; i < 3; i++) {
    const cx = -0.105 + i * 0.085;
    const cup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.02, 0.058, 16, 1, true),
      mats.pvcMat
    );
    cup.position.set(cx, 0.048, -0.04);
    cup.rotation.x = 0.35;
    cup.castShadow = true;
    g.add(cup);

    const sponge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.026, 0.018, 0.042, 12),
      spongeMat
    );
    sponge.position.set(cx, 0.056, -0.036);
    sponge.rotation.x = 0.35;
    g.add(sponge);
  }

  // Extra dark cylindrical sponge plugs + seed packet
  for (let s = 0; s < 3; s++) {
    const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.036, 12), spongeMat);
    sp.position.set(-0.08 + s * 0.052, 0.038, 0.065);
    sp.castShadow = true;
    g.add(sp);
  }

  addBox(g, 0.085, 0.024, 0.1, 0.105, 0.032, 0.055, mats.leafMat);
  addBox(g, 0.058, 0.026, 0.04, 0.105, 0.033, 0.055, mats.seedMat);

  return g;
}

function createPitcherProp(mats: WorkshopMaterials): { group: THREE.Group; waterFill: THREE.Mesh } {
  const group = new THREE.Group();

  // Clear pitcher cylinder body
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.058, 0.19, 18, 1, true),
    mats.pvcAcrylicWindowMat
  );
  body.position.y = 0.098;
  group.add(body);

  // Pitcher base disk
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.008, 18), mats.pvcMat);
  base.position.y = 0.004;
  group.add(base);

  // Top rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.005, 8, 18), mats.pvcMat);
  rim.rotation.x = Math.PI * 0.5;
  rim.position.y = 0.192;
  group.add(rim);

  // Handle
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.048, 0.007, 8, 14, Math.PI),
    mats.pvcMat
  );
  handle.rotation.z = -Math.PI * 0.5;
  handle.position.set(0.066, 0.105, 0);
  group.add(handle);

  // Internal water level mesh (hidden until filled at sink)
  const waterFill = new THREE.Mesh(
    new THREE.CylinderGeometry(0.062, 0.054, 0.14, 16),
    mats.waterMat
  );
  waterFill.position.y = 0.078;
  waterFill.visible = false;
  group.add(waterFill);

  return { group, waterFill };
}

function createBeacon(x: number, y: number, z: number): {
  group: THREE.Group;
  ring: THREE.Mesh;
  arrow: THREE.Mesh;
} {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.85,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.24, 32), ringMat);
  ring.rotation.x = -Math.PI * 0.5;
  ring.position.y = 0.015;
  group.add(ring);

  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: 0x10b981,
    emissiveIntensity: 0.9,
    roughness: 0.3,
  });
  const arrow = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), arrowMat);
  arrow.position.y = 0.36;
  group.add(arrow);

  return { group, ring, arrow };
}

export function buildKitchenWorkshopRoom(
  mats: WorkshopMaterials,
  maxAnisotropy = 4,
  sponsorController?: DynamicSponsorController
): KitchenRoomHandle {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const interactableObjects: THREE.Object3D[] = [];
  const disposableExtras: Array<{ dispose: () => void }> = [];

  // Game X Africa Wall Branding & Modular Sponsor Slots
  const wallSignage = buildWorkshopWallSignage(maxAnisotropy, mats, sponsorController);
  group.add(wallSignage.group);
  disposableExtras.push(wallSignage);

  // 1. Floor & Ceiling (~2.1x Walkable Area: Main X[-6.7, 6.7], Z[-6.3, 6.3], Y[0, 3.45])
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 12.7), mats.floorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.set(0, 0, -0.04);
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 12.7), mats.ceilingMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.set(0, 3.45, -0.04);
  group.add(ceiling);

  // Walls (East wall opens via a 5.2m wide archway Z[-2.6, 2.6] into the Open Vertical Tower Bay)
  addBox(group, 13.5, 3.45, 0.14, 0, 1.725, -6.34, mats.wallMat, false, true); // North
  addBox(group, 13.5, 3.45, 0.14, 0, 1.725, 6.28, mats.wallMat, false, true); // South
  addBox(group, 0.14, 3.45, 12.7, -6.72, 1.725, -0.04, mats.wallMat, false, true); // West

  // Split East Wall flanking the 5.2m wide Open Vertical Bay archway (Z[-2.6, 2.6])
  addBox(group, 0.14, 3.45, 3.74, 6.72, 1.725, -4.47, mats.wallMat, false, true); // East North stub
  addBox(group, 0.14, 3.45, 3.74, 6.72, 1.725, 4.47, mats.wallMat, false, true); // East South stub
  addBox(group, 0.16, 0.72, 5.22, 6.72, 3.09, 0, mats.wallMat, false, true); // Archway header beam
  // Architectural archway trim posts & crossbar
  addBox(group, 0.18, 2.75, 0.14, 6.72, 1.375, -2.6, mats.cabinetDarkMat, false, true);
  addBox(group, 0.18, 2.75, 0.14, 6.72, 1.375, 2.6, mats.cabinetDarkMat, false, true);
  addBox(group, 0.2, 0.1, 5.34, 6.72, 2.74, 0, mats.cabinetDarkMat, false, true);

  colliders.push({ minX: 6.6, maxX: 6.84, minZ: -6.35, maxZ: -2.6 });
  colliders.push({ minX: 6.6, maxX: 6.84, minZ: 2.6, maxZ: 6.32 });

  // Illuminated Archway Sign above entrance to the Open Vertical Tower Bay
  const bayArchCanvas = document.createElement('canvas');
  bayArchCanvas.width = 768;
  bayArchCanvas.height = 144;
  const bctx = bayArchCanvas.getContext('2d')!;
  bctx.fillStyle = '#0f172a';
  bctx.fillRect(0, 0, 768, 144);
  bctx.strokeStyle = '#34d399';
  bctx.lineWidth = 6;
  bctx.strokeRect(8, 8, 752, 128);
  bctx.fillStyle = '#34d399';
  bctx.font = 'bold 24px ui-monospace, monospace';
  bctx.textAlign = 'center';
  bctx.fillText('ROOM 1 · OPTION 1 FABRICATION SPACE', 384, 52);
  bctx.fillStyle = '#ffffff';
  bctx.font = 'bold 42px system-ui, -apple-system, sans-serif';
  bctx.fillText('OPEN VERTICAL TOWER BAY →', 384, 108);
  const bayArchTex = new THREE.CanvasTexture(bayArchCanvas);
  bayArchTex.colorSpace = THREE.SRGBColorSpace;
  const bayArchMat = new THREE.MeshBasicMaterial({ map: bayArchTex });
  disposableExtras.push(bayArchTex, bayArchMat);
  const bayArchSign = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.52), bayArchMat);
  bayArchSign.position.set(6.58, 3.08, 0);
  bayArchSign.rotation.y = -Math.PI * 0.5;
  group.add(bayArchSign);

  // Open East Vertical Tower Bay Enclosure (X[6.72, 12.80], Z[-4.8, 4.8], Y[0, 3.45])
  const bayFloor = new THREE.Mesh(new THREE.PlaneGeometry(6.15, 9.7), mats.floorMat);
  bayFloor.rotation.x = -Math.PI * 0.5;
  bayFloor.position.set(9.76, 0, 0);
  bayFloor.receiveShadow = true;
  group.add(bayFloor);

  const bayCeiling = new THREE.Mesh(new THREE.PlaneGeometry(6.15, 9.7), mats.ceilingMat);
  bayCeiling.rotation.x = Math.PI * 0.5;
  bayCeiling.position.set(9.76, 3.45, 0);
  group.add(bayCeiling);

  // Emerald-bordered fabrication zone floor mat around Vertical Tower Pedestal
  const bayMatBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 3.8),
    new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.22 })
  );
  bayMatBorder.rotation.x = -Math.PI * 0.5;
  bayMatBorder.position.set(9.75, 0.004, 0);
  group.add(bayMatBorder);
  disposableExtras.push(bayMatBorder.material as THREE.Material);

  addBox(group, 0.14, 3.45, 9.8, 12.84, 1.725, 0, mats.wallMat, false, true); // Far East wall
  addBox(group, 6.2, 3.45, 0.14, 9.76, 1.725, -4.85, mats.wallMat, false, true); // Bay North wall
  addBox(group, 6.2, 3.45, 0.14, 9.76, 1.725, 4.85, mats.wallMat, false, true); // Bay South wall
  colliders.push({ minX: 12.7, maxX: 12.98, minZ: -4.9, maxZ: 4.9 });
  colliders.push({ minX: 6.72, maxX: 12.92, minZ: -4.98, maxZ: -4.72 });
  colliders.push({ minX: 6.72, maxX: 12.92, minZ: 4.72, maxZ: 4.98 });

  // Daylight Clerestory Window on Bay North Wall + Backsplashes
  addBox(group, 2.2, 1.2, 0.06, 9.75, 2.32, -4.77, mats.cabinetDarkMat, false, false);
  const bayWindowPane = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 1.04), mats.windowGlowMat);
  bayWindowPane.position.set(9.75, 2.32, -4.735);
  group.add(bayWindowPane);
  addBox(group, 4.4, 0.72, 0.025, 9.75, 1.26, -4.77, mats.tileMat, false, true); // Bay North tile
  addBox(group, 3.2, 0.92, 0.025, 9.75, 1.36, 4.77, mats.tileMat, false, true); // Bay South tile

  // Baseboards on South & open walls
  addBox(group, 13.4, 0.1, 0.03, 0, 0.05, 6.2, mats.cabinetDarkMat, false, true);
  addBox(group, 6.05, 0.1, 0.03, 9.76, 0.05, 4.76, mats.cabinetDarkMat, false, true);

  // Helper to build a South-wall walk-through door with swinging hinge pivot & floor portal glow
  const buildSouthWalkDoor = (
    xPos: number,
    topLabel: string,
    mainLabel: string,
    accentHex: string,
    glassColorHex: number
  ): THREE.Group => {
    const doorGroup = new THREE.Group();
    doorGroup.position.set(xPos, 0, 6.19);

    // Frame posts & header
    addBox(doorGroup, 0.12, 2.32, 0.14, -0.62, 1.16, 0, mats.cabinetDarkMat, false, true);
    addBox(doorGroup, 0.12, 2.32, 0.14, 0.62, 1.16, 0, mats.cabinetDarkMat, false, true);
    addBox(doorGroup, 1.36, 0.12, 0.14, 0, 2.26, 0, mats.cabinetDarkMat, false, true);

    // Swinging leaf pivoted on left hinge (x = -0.56)
    const leafPivot = new THREE.Group();
    leafPivot.position.set(-0.56, 0, -0.02);
    addBox(leafPivot, 1.12, 2.18, 0.06, 0.56, 1.12, 0, mats.cabinetMat, false, true);

    const doorGlassMat = new THREE.MeshBasicMaterial({
      color: glassColorHex,
      transparent: true,
      opacity: 0.48,
    });
    disposableExtras.push(doorGlassMat);
    const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.12), doorGlassMat);
    doorGlass.position.set(0.56, 1.48, -0.035);
    doorGlass.rotation.y = Math.PI;
    leafPivot.add(doorGlass);

    addBox(leafPivot, 0.14, 0.03, 0.07, 0.16, 1.05, -0.06, mats.brassMat, false, false);
    doorGroup.add(leafPivot);

    // Glowing floor walk-through threshold strip
    const matMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 0.56),
      new THREE.MeshBasicMaterial({
        color: glassColorHex,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    matMesh.rotation.x = -Math.PI * 0.5;
    matMesh.position.set(0, 0.015, -0.36);
    doorGroup.add(matMesh);
    disposableExtras.push(matMesh.material as THREE.Material);

    // Overhead illuminated plaque
    const exitCanvas = document.createElement('canvas');
    exitCanvas.width = 512;
    exitCanvas.height = 140;
    const ectx = exitCanvas.getContext('2d')!;
    ectx.fillStyle = '#0f172a';
    ectx.fillRect(0, 0, 512, 140);
    ectx.strokeStyle = accentHex;
    ectx.lineWidth = 6;
    ectx.strokeRect(8, 8, 496, 124);
    ectx.fillStyle = accentHex;
    ectx.font = 'bold 22px ui-monospace, monospace';
    ectx.textAlign = 'center';
    ectx.fillText(topLabel, 256, 48);
    ectx.fillStyle = '#ffffff';
    ectx.font = 'bold 38px system-ui, -apple-system, sans-serif';
    ectx.fillText(mainLabel, 256, 102);
    const exitTex = new THREE.CanvasTexture(exitCanvas);
    exitTex.colorSpace = THREE.SRGBColorSpace;
    const exitMat = new THREE.MeshBasicMaterial({ map: exitTex });
    disposableExtras.push(exitTex, exitMat);
    const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.34), exitMat);
    exitSign.position.set(0, 2.58, -0.04);
    exitSign.rotation.y = Math.PI;
    doorGroup.add(exitSign);

    group.add(doorGroup);
    return leafPivot;
  };

  // South-West Door -> Door 2: Garden Yard (x = -3.4, z = 6.19)
  const gardenDoorPivot = buildSouthWalkDoor(
    -3.4,
    'WALK THROUGH · DOOR 2',
    'GARDEN YARD →',
    '#34d399',
    0x86efac
  );

  // South-Center Door -> Door 3: Compost Station (x = +0.2, z = 6.19)
  const compostDoorPivot = buildSouthWalkDoor(
    0.2,
    'WALK THROUGH · DOOR 3',
    'COMPOST LAB →',
    '#fbbf24',
    0xfcd34d
  );

  // South-East Door -> Door 5: Bio Lab (x = +3.6, z = 6.19)
  const bioLabDoorPivot = buildSouthWalkDoor(
    3.6,
    'WALK THROUGH · DOOR 5',
    'BIO LAB →',
    '#2dd4bf',
    0x5eead4
  );

  // 2. Daylight Kitchen Window behind Sink (x = -2.2, z = -6.26) + Sunlit Potted Herbs Sill
  addBox(group, 1.85, 1.38, 0.06, -2.2, 1.98, -6.26, mats.cabinetDarkMat, false, false);
  const windowPane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.22), mats.windowGlowMat);
  windowPane.position.set(-2.2, 1.98, -6.225);
  group.add(windowPane);
  // Window mullions & warm timber window sill
  addBox(group, 0.035, 1.24, 0.02, -2.2, 1.98, -6.215, mats.wallMat, false, false);
  addBox(group, 1.72, 0.035, 0.02, -2.2, 1.98, -6.215, mats.wallMat, false, false);
  addBox(group, 1.92, 0.038, 0.16, -2.2, 1.3, -6.17, mats.butcherBlockMat, false, true);

  // Homely South African Props (Non-blocking background touches)
  const terracottaMat = new THREE.MeshStandardMaterial({ color: 0xc26541, roughness: 0.78 });
  const kettleEnamelMat = new THREE.MeshStandardMaterial({ color: 0xc94a38, roughness: 0.28, metalness: 0.25 });
  const wovenReedMat = new THREE.MeshStandardMaterial({ color: 0xc59a5b, roughness: 0.88 });
  const towelStripeMat = new THREE.MeshStandardMaterial({ color: 0xd97736, roughness: 0.86 });
  const towelCreamMat = new THREE.MeshStandardMaterial({ color: 0xf9eedb, roughness: 0.88 });
  const sunWashMat = new THREE.MeshBasicMaterial({
    color: 0xfff4e0,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  disposableExtras.push(terracottaMat, kettleEnamelMat, wovenReedMat, towelStripeMat, towelCreamMat, sunWashMat);

  // 3 terracotta potted herbs on the sunlit window sill (animated herb sprigs)
  const herbSprigs: THREE.Mesh[] = [];
  [-2.74, -2.2, -1.66].forEach((hx, hIdx) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.088, 12), terracottaMat);
    pot.position.set(hx, 1.363, -6.16);
    pot.castShadow = true;
    group.add(pot);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.01, 10), mats.substrateWetMat);
    soil.position.set(hx, 1.404, -6.16);
    group.add(soil);
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2 + hIdx;
      const sprig = new THREE.Mesh(
        new THREE.ConeGeometry(0.022, 0.085, 6),
        s % 2 === 0 ? mats.leafMat : mats.leafLightMat
      );
      sprig.position.set(hx + Math.cos(ang) * 0.022, 1.445, -6.16 + Math.sin(ang) * 0.022);
      sprig.rotation.z = Math.cos(ang) * 0.28;
      sprig.rotation.x = Math.sin(ang) * 0.28;
      sprig.userData.baseRotZ = sprig.rotation.z;
      group.add(sprig);
      herbSprigs.push(sprig);
    }
  });

  // Soft golden #FFF4E0 sunlight rays streaming diagonally across the room
  const sunBeam = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 4.8), sunWashMat);
  sunBeam.position.set(-1.85, 1.25, -4.15);
  sunBeam.rotation.x = -0.68;
  sunBeam.rotation.y = 0.14;
  sunBeam.raycast = () => {};
  group.add(sunBeam);

  const sunFloorPatch = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.0), sunWashMat);
  sunFloorPatch.rotation.x = -Math.PI * 0.5;
  sunFloorPatch.position.set(-1.8, 0.008, -3.5);
  sunFloorPatch.raycast = () => {};
  group.add(sunFloorPatch);

  // Enamel whistling kettle & 2 ceramic mugs on North-West counter corner (well clear of saw/sink)
  const kettleGroup = new THREE.Group();
  kettleGroup.position.set(-4.35, 0.905, -5.82);
  const kettleBody = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.105, 0.14, 16), kettleEnamelMat);
  kettleBody.position.y = 0.07;
  kettleBody.castShadow = true;
  kettleGroup.add(kettleBody);
  const kettleLid = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.028, 14), mats.chromeMat);
  kettleLid.position.y = 0.154;
  kettleGroup.add(kettleLid);
  const kettleHandle = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.011, 8, 14, Math.PI), mats.darkMetalMat);
  kettleHandle.position.y = 0.15;
  kettleGroup.add(kettleHandle);
  const kettleSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.09, 10), kettleEnamelMat);
  kettleSpout.position.set(0.098, 0.11, 0);
  kettleSpout.rotation.z = -0.75;
  kettleGroup.add(kettleSpout);
  const kettleSteamMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  disposableExtras.push(kettleSteamMat);
  const kettleSteamWisps: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), kettleSteamMat);
    wisp.position.set(0.13, 0.16 + i * 0.05, 0);
    kettleGroup.add(wisp);
    kettleSteamWisps.push(wisp);
  }
  group.add(kettleGroup);

  [-4.02, -3.86].forEach((mx, mIdx) => {
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.032, 0.082, 12),
      mIdx === 0 ? towelCreamMat : terracottaMat
    );
    mug.position.set(mx, 0.946, -5.94 + mIdx * 0.09);
    mug.castShadow = true;
    group.add(mug);
  });

  // Brass wall utensil rail & hanging wooden kitchen tools above North-West counter
  const utensilRail = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.72, 10), mats.brassMat);
  utensilRail.rotation.z = Math.PI * 0.5;
  utensilRail.position.set(-4.75, 1.56, -6.2);
  group.add(utensilRail);
  const hangingUtensils: THREE.Group[] = [];
  [-4.98, -4.76, -4.54].forEach((ux, uIdx) => {
    const uPivot = new THREE.Group();
    uPivot.position.set(ux, 1.55, -6.19);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.22, 6), mats.butcherBlockMat);
    stem.position.set(0, -0.11, 0);
    uPivot.add(stem);
    const head =
      uIdx === 1
        ? new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.072, 0.008), mats.butcherBlockMat)
        : new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), uIdx === 0 ? mats.butcherBlockMat : mats.stainlessMat);
    head.scale.y = uIdx === 1 ? 1 : 1.35;
    head.position.set(0, -0.24, 0);
    uPivot.add(head);
    group.add(uPivot);
    hangingUtensils.push(uPivot);
  });

  // Striped South African dish towel hanging on West counter apron (non-blocking)
  const towelBar = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.42, 8), mats.brassMat);
  towelBar.rotation.x = Math.PI * 0.5;
  towelBar.position.set(-5.68, 0.74, 2.35);
  group.add(towelBar);
  const dishTowelGroup = new THREE.Group();
  dishTowelGroup.position.set(-5.68, 0.73, 2.35);
  addBox(dishTowelGroup, 0.022, 0.34, 0.28, 0, -0.17, 0, towelCreamMat, false, true);
  addBox(dishTowelGroup, 0.025, 0.055, 0.28, 0, -0.25, 0, towelStripeMat, false, false);
  addBox(dishTowelGroup, 0.025, 0.035, 0.28, 0, -0.12, 0, towelStripeMat, false, false);
  group.add(dishTowelGroup);

  // Woven reed baskets tucked cleanly on open shelves & non-blocking SW corner
  const addWovenBasket = (bx: number, by: number, bz: number, rTop: number, rBot: number, h: number) => {
    const bGroup = new THREE.Group();
    bGroup.position.set(bx, by, bz);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, 14), wovenReedMat);
    body.position.y = h * 0.5;
    body.castShadow = true;
    bGroup.add(body);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rTop, 0.014, 6, 16), terracottaMat);
    rim.rotation.x = Math.PI * 0.5;
    rim.position.y = h;
    bGroup.add(rim);
    group.add(bGroup);
  };
  addWovenBasket(-6.45, 1.74, -2.0, 0.13, 0.1, 0.15);
  addWovenBasket(-6.45, 1.74, 0.65, 0.14, 0.11, 0.17);
  addWovenBasket(6.45, 1.74, 4.3, 0.13, 0.1, 0.15);
  addWovenBasket(-6.2, 0.0, 5.4, 0.24, 0.19, 0.34);

  // 3. Tiled Ceramic Patterned Backsplash Panels
  // North backsplash left & right of window + below window
  addBox(group, 3.2, 1.18, 0.025, -4.95, 1.49, -6.25, mats.tileMat, false, true);
  addBox(group, 5.0, 1.18, 0.025, 1.32, 1.49, -6.25, mats.tileMat, false, true);
  addBox(group, 1.88, 0.39, 0.025, -2.2, 1.095, -6.25, mats.tileMat, false, true);
  // West backsplash
  addBox(group, 0.025, 1.18, 8.56, -6.64, 1.49, -1.08, mats.tileMat, false, true);
  // South-East Kitchen backsplash (above relocated Option 2 wicks counter)
  addBox(group, 0.025, 1.18, 2.2, 6.64, 1.49, 4.3, mats.tileMat, false, true);

  // 4. North Counter Run (X[-6.55, 3.85], Z[-6.26, -5.36], top y = 0.90)
  addBox(group, 10.4, 0.08, 0.82, -1.35, 0.04, -5.84, mats.cabinetDarkMat); // toe-kick
  addBox(group, 10.4, 0.78, 0.86, -1.35, 0.47, -5.82, mats.cabinetMat); // base cabinet
  // Cabinet door accents along North counter
  for (let i = 0; i < 11; i++) {
    const cx = -6.0 + i * 0.92;
    addBox(group, 0.82, 0.64, 0.025, cx, 0.48, -5.385, mats.cabinetDarkMat, false, true);
    addBox(group, 0.018, 0.14, 0.025, cx + 0.28, 0.58, -5.365, mats.chromeMat, false, false);
  }
  // North Quartz Countertop split around recessed sink (sink opening X[-2.60, -1.80], Z[-6.08, -5.54])
  addBox(group, 3.95, 0.045, 0.92, -4.575, 0.882, -5.8, mats.quartzMat); // left of sink
  addBox(group, 5.65, 0.045, 0.92, 1.025, 0.882, -5.8, mats.quartzMat); // right of sink
  addBox(group, 0.82, 0.045, 0.2, -2.2, 0.882, -6.16, mats.quartzMat); // behind sink
  addBox(group, 0.82, 0.045, 0.2, -2.2, 0.882, -5.44, mats.quartzMat); // front rim of sink

  colliders.push({ minX: -6.62, maxX: 3.9, minZ: -6.34, maxZ: -5.3 });

  // Upper North Cabinets (flanking the daylight window)
  addBox(group, 2.4, 0.92, 0.42, -5.1, 2.55, -6.04, mats.cabinetMat);
  addBox(group, 3.8, 0.92, 0.42, 1.35, 2.55, -6.04, mats.cabinetMat);

  // 5. Stainless Steel Kitchen Sink & Gooseneck Faucet (x = -2.2, z = -5.8)
  const sinkGroup = new THREE.Group();
  sinkGroup.position.set(-2.2, 0.905, -5.8);
  // Sink rim
  addBox(sinkGroup, 0.84, 0.012, 0.56, 0, 0.004, 0, mats.stainlessMat);
  // Recessed basin walls & bottom
  addBox(sinkGroup, 0.78, 0.014, 0.5, 0, -0.17, 0, mats.stainlessMat); // bottom
  addBox(sinkGroup, 0.015, 0.17, 0.5, -0.385, -0.085, 0, mats.stainlessMat);
  addBox(sinkGroup, 0.015, 0.17, 0.5, 0.385, -0.085, 0, mats.stainlessMat);
  addBox(sinkGroup, 0.78, 0.17, 0.015, 0, -0.085, -0.245, mats.stainlessMat);
  addBox(sinkGroup, 0.78, 0.17, 0.015, 0, -0.085, 0.245, mats.stainlessMat);
  // Drain strainer
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.008, 16), mats.darkMetalMat);
  drain.position.set(0, -0.16, 0);
  sinkGroup.add(drain);

  // Faucet base & lever handle
  const faucetBase = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.04, 14), mats.chromeMat);
  faucetBase.position.set(0, 0.022, -0.29);
  sinkGroup.add(faucetBase);
  const faucetHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 10), mats.chromeMat);
  faucetHandle.rotation.z = -0.5;
  faucetHandle.position.set(0.075, 0.045, -0.29);
  sinkGroup.add(faucetHandle);

  // Curved Gooseneck Faucet (TubeGeometry)
  const gooseneckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.03, -0.29),
    new THREE.Vector3(0, 0.24, -0.29),
    new THREE.Vector3(0, 0.37, -0.21),
    new THREE.Vector3(0, 0.36, -0.08),
    new THREE.Vector3(0, 0.27, -0.04),
  ]);
  const gooseneck = new THREE.Mesh(new THREE.TubeGeometry(gooseneckCurve, 24, 0.014, 12, false), mats.chromeMat);
  gooseneck.castShadow = true;
  sinkGroup.add(gooseneck);

  // Animated tap water stream & ambient sink drip
  const sinkWaterStream = new THREE.Mesh(
    new THREE.CylinderGeometry(0.009, 0.014, 0.43, 12),
    mats.waterStreamMat
  );
  sinkWaterStream.position.set(0, 0.055, -0.04);
  sinkWaterStream.visible = false;
  sinkGroup.add(sinkWaterStream);

  const faucetDrip = new THREE.Mesh(
    new THREE.SphereGeometry(0.008, 8, 8),
    mats.waterStreamMat
  );
  faucetDrip.position.set(0, 0.25, -0.04);
  sinkGroup.add(faucetDrip);

  tagTargetZone(sinkGroup, 'sink');
  interactableObjects.push(sinkGroup);
  group.add(sinkGroup);

  // 6. Stainless Steel Refrigerator (X[4.25, 6.05], Z[-6.26, -5.3], height 2.18)
  const fridge = new THREE.Group();
  fridge.position.set(5.15, 0, -5.78);
  addBox(fridge, 1.66, 2.2, 0.9, 0, 1.1, 0, mats.stainlessMat);
  // Left & Right upper French doors
  addBox(fridge, 0.78, 1.4, 0.04, -0.4, 1.46, 0.46, mats.stainlessMat);
  addBox(fridge, 0.78, 1.4, 0.04, 0.4, 1.46, 0.46, mats.stainlessMat);
  // Lower freezer drawer
  addBox(fridge, 1.6, 0.68, 0.04, 0, 0.38, 0.46, mats.stainlessMat);
  // Vertical brushed chrome handles + horizontal freezer handle
  addBox(fridge, 0.024, 0.74, 0.035, -0.08, 1.4, 0.505, mats.chromeMat);
  addBox(fridge, 0.024, 0.74, 0.035, 0.08, 1.4, 0.505, mats.chromeMat);
  addBox(fridge, 0.92, 0.024, 0.035, 0, 0.62, 0.505, mats.chromeMat);
  // Water/ice recess
  addBox(fridge, 0.24, 0.34, 0.03, -0.4, 1.44, 0.472, mats.darkMetalMat);
  if (sponsorController) {
    const fridgePlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_fridge',
      width: 0.96,
      height: 0.3,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    fridgePlaque.position.set(0, 1.98, 0.488);
    fridge.add(fridgePlaque);
  }
  group.add(fridge);
  colliders.push({ minX: 4.22, maxX: 6.1, minZ: -6.34, maxZ: -5.24 });

  // 7. West Counter Run (X[-6.65, -5.68], Z[-5.36, 3.2], top y = 0.90)
  addBox(group, 0.84, 0.08, 8.56, -6.22, 0.04, -1.08, mats.cabinetDarkMat);
  addBox(group, 0.88, 0.78, 8.56, -6.2, 0.47, -1.08, mats.cabinetMat);
  addBox(group, 0.94, 0.045, 8.56, -6.17, 0.882, -1.08, mats.quartzMat);
  for (let i = 0; i < 8; i++) {
    const cz = -4.8 + i * 1.04;
    addBox(group, 0.025, 0.64, 0.9, -5.75, 0.48, cz, mats.cabinetDarkMat, false, true);
    addBox(group, 0.025, 0.14, 0.018, -5.73, 0.58, cz + 0.3, mats.chromeMat, false, false);
  }
  // Open oak workshop shelf on West wall
  addBox(group, 0.34, 0.038, 4.4, -6.48, 1.72, -0.7, mats.butcherBlockMat);
  colliders.push({ minX: -6.68, maxX: -5.64, minZ: -5.4, maxZ: 3.25 });

  // 8. South-East Kitchen Counter Run for Option 2 Wicks & Seed Caddy (X[5.68, 6.65], Z[3.15, 5.45])
  addBox(group, 0.84, 0.08, 2.3, 6.22, 0.04, 4.3, mats.cabinetDarkMat);
  addBox(group, 0.88, 0.78, 2.3, 6.2, 0.47, 4.3, mats.cabinetMat);
  addBox(group, 0.94, 0.045, 2.3, 6.17, 0.882, 4.3, mats.quartzMat);
  for (let i = 0; i < 2; i++) {
    const cz = 3.74 + i * 1.12;
    addBox(group, 0.025, 0.64, 0.96, 5.75, 0.48, cz, mats.cabinetDarkMat, false, true);
    addBox(group, 0.025, 0.14, 0.018, 5.73, 0.58, cz - 0.28, mats.chromeMat, false, false);
  }
  addBox(group, 0.34, 0.038, 1.8, 6.48, 1.72, 4.3, mats.butcherBlockMat);
  colliders.push({ minX: 5.64, maxX: 6.68, minZ: 3.12, maxZ: 5.48 });

  // 8b. Open East Vertical Tower Bay Counters & Central Pedestal (X[6.72, 12.8], Z[-4.8, 4.8])
  // Bay North Counter -> Base Station (left) & Drill Station (right)
  addBox(group, 4.4, 0.08, 0.82, 9.75, 0.04, -4.34, mats.cabinetDarkMat);
  addBox(group, 4.4, 0.78, 0.86, 9.75, 0.47, -4.32, mats.cabinetMat);
  addBox(group, 4.4, 0.045, 0.92, 9.75, 0.882, -4.3, mats.quartzMat);
  for (let i = 0; i < 4; i++) {
    const bx = 8.15 + i * 1.05;
    addBox(group, 0.92, 0.64, 0.025, bx, 0.48, -3.885, mats.cabinetDarkMat, false, true);
    addBox(group, 0.14, 0.018, 0.025, bx + 0.28, 0.58, -3.865, mats.chromeMat, false, false);
  }
  colliders.push({ minX: 7.52, maxX: 11.98, minZ: -4.8, maxZ: -3.82 });

  // Bay South Counter -> Cups, Sponges & Seeds Caddy
  addBox(group, 3.2, 0.08, 0.82, 9.75, 0.04, 4.34, mats.cabinetDarkMat);
  addBox(group, 3.2, 0.78, 0.86, 9.75, 0.47, 4.32, mats.cabinetMat);
  addBox(group, 3.2, 0.045, 0.92, 9.75, 0.882, 4.3, mats.quartzMat);
  for (let i = 0; i < 3; i++) {
    const bx = 8.7 + i * 1.05;
    addBox(group, 0.92, 0.64, 0.025, bx, 0.48, 3.885, mats.cabinetDarkMat, false, true);
    addBox(group, 0.14, 0.018, 0.025, bx - 0.28, 0.58, 3.865, mats.chromeMat, false, false);
  }
  colliders.push({ minX: 8.12, maxX: 11.38, minZ: 3.82, maxZ: 4.8 });

  // Bay Center Vertical Tower Fabrication Pedestal (X[9.05, 10.45], Z[-1.15, 1.15], top y = 0.928)
  const towerBench = new THREE.Group();
  towerBench.position.set(9.75, 0, 0);
  addBox(towerBench, 1.24, 0.08, 2.12, 0, 0.04, 0, mats.cabinetDarkMat);
  addBox(towerBench, 1.28, 0.78, 2.16, 0, 0.47, 0, mats.cabinetMat);
  for (let i = 0; i < 2; i++) {
    const tz = -0.54 + i * 1.08;
    addBox(towerBench, 0.025, 0.64, 0.92, -0.645, 0.48, tz, mats.cabinetDarkMat, false, true);
    addBox(towerBench, 0.025, 0.64, 0.92, 0.645, 0.48, tz, mats.cabinetDarkMat, false, true);
    addBox(towerBench, 0.025, 0.018, 0.14, -0.665, 0.72, tz, mats.chromeMat, false, false);
    addBox(towerBench, 0.025, 0.018, 0.14, 0.665, 0.72, tz, mats.chromeMat, false, false);
  }
  addBox(towerBench, 1.4, 0.06, 2.3, 0, 0.89, 0, mats.butcherBlockMat, true, true);
  addBox(towerBench, 0.96, 0.008, 1.88, 0, 0.924, 0, mats.matPadMat, false, true);
  tagTargetZone(towerBench, 'tower_workbench');
  interactableObjects.push(towerBench);
  group.add(towerBench);
  colliders.push({ minX: 9.0, maxX: 10.5, minZ: -1.18, maxZ: 1.18 });

  // 9. Central Butcher-Block Island Workbench (X[-1.6, 1.6], Z[-0.75, 0.75], top y = 0.92)
  const island = new THREE.Group();
  addBox(island, 3.0, 0.08, 1.3, 0, 0.04, 0, mats.cabinetDarkMat); // toe-kick
  addBox(island, 3.04, 0.78, 1.34, 0, 0.47, 0, mats.cabinetMat); // base body
  // Shaker door panels front & back
  for (let i = 0; i < 3; i++) {
    const ix = -0.94 + i * 0.94;
    addBox(island, 0.82, 0.64, 0.025, ix, 0.48, 0.675, mats.cabinetDarkMat, false, true);
    addBox(island, 0.82, 0.64, 0.025, ix, 0.48, -0.675, mats.cabinetDarkMat, false, true);
    addBox(island, 0.14, 0.018, 0.025, ix, 0.72, 0.695, mats.chromeMat, false, false);
    addBox(island, 0.14, 0.018, 0.025, ix, 0.72, -0.695, mats.chromeMat, false, false);
  }
  // Overhanging Butcher-Block Slab (y = 0.86 to 0.92)
  addBox(island, 3.2, 0.06, 1.48, 0, 0.89, 0, mats.butcherBlockMat, true, true);
  // Dark non-slip assembly mat flush on top (top at y = 0.928)
  addBox(island, 2.08, 0.008, 0.82, 0, 0.924, 0, mats.matPadMat, false, true);

  if (sponsorController) {
    // Front & back island workbench ("The Table") sponsor aprons
    const tablePlaqueFront = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_table',
      width: 1.55,
      height: 0.44,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    tablePlaqueFront.position.set(0, 0.46, 0.702);
    island.add(tablePlaqueFront);

    const tablePlaqueBack = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_table',
      width: 1.55,
      height: 0.44,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    tablePlaqueBack.position.set(0, 0.46, -0.702);
    tablePlaqueBack.rotation.y = Math.PI;
    island.add(tablePlaqueBack);

    // Kitchen Countertop Fascia ("The Kitchen Counter")
    const northCounterPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_counter',
      width: 1.35,
      height: 0.38,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    northCounterPlaque.position.set(-0.2, 0.48, -5.36);
    group.add(northCounterPlaque);

    const westCounterPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_counter',
      width: 1.35,
      height: 0.38,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    westCounterPlaque.position.set(-5.72, 0.48, 0.65);
    westCounterPlaque.rotation.y = Math.PI * 0.5;
    group.add(westCounterPlaque);

    // Prep Sink Splashback Plaque ("The Prep Sink")
    const sinkPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_sink',
      width: 0.72,
      height: 0.24,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    sinkPlaque.position.set(-2.2, 1.12, -6.22);
    group.add(sinkPlaque);
  }

  tagTargetZone(island, 'workbench');
  interactableObjects.push(island);
  group.add(island);
  colliders.push({ minX: -1.62, maxX: 1.62, minZ: -0.78, maxZ: 0.78 });

  // 10. Four Hanging Pendant Lights (2 over Central Island + 2 over Open East Vertical Bay Pedestal)
  const pendants: THREE.Group[] = [];
  (
    [
      [-0.78, 0],
      [0.78, 0],
      [9.75, -0.65],
      [9.75, 0.65],
    ] as const
  ).forEach(([px, pz]) => {
    const pendant = new THREE.Group();
    pendant.position.set(px, 3.45, pz);
    // Suspension rod from ceiling y=3.45 down to 2.48
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.97, 8), mats.darkMetalMat);
    rod.position.y = -0.485;
    pendant.add(rod);
    // Canopy at ceiling
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.025, 14), mats.darkMetalMat);
    canopy.position.y = -0.012;
    pendant.add(canopy);
    // Brass socket collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.055, 12), mats.brassMat);
    collar.position.y = -0.97;
    pendant.add(collar);
    // Matte dome shade
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.16, 20, 1, true),
      mats.darkMetalMat
    );
    shade.position.y = -1.05;
    shade.castShadow = true;
    pendant.add(shade);
    // Warm bulb inside
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mats.pendantGlowMat);
    bulb.position.y = -1.09;
    pendant.add(bulb);
    group.add(pendant);
    pendants.push(pendant);
  });

  // 11. Interactive Tool & Supply Stations (Main Kitchen Option 2 + Open Bay Option 1)
  const sawProp = createHacksawProp(mats);
  sawProp.position.set(-6.04, 0.905, -1.35);
  sawProp.rotation.y = Math.PI * 0.5;
  tagTargetZone(sawProp, 'saw_station');
  interactableObjects.push(sawProp);
  group.add(sawProp);

  const drillProp = createDrillProp(mats);
  drillProp.position.set(2.0, 0.905, -5.74);
  tagTargetZone(drillProp, 'drill_station');
  interactableObjects.push(drillProp);
  group.add(drillProp);

  const wicksProp = createWicksAndCaddyProp(mats);
  wicksProp.position.set(6.04, 0.905, 4.3);
  wicksProp.rotation.y = -Math.PI * 0.5;
  tagTargetZone(wicksProp, 'wick_station');
  interactableObjects.push(wicksProp);
  group.add(wicksProp);

  // Open East Bay Dedicated Stations (Option 1 Vertical Tower)
  const towerBaseProp = createTowerBaseProp(mats);
  towerBaseProp.position.set(8.55, 0.905, -4.24);
  tagTargetZone(towerBaseProp, 'tower_base_station');
  interactableObjects.push(towerBaseProp);
  group.add(towerBaseProp);

  const towerDrillProp = createDrillProp(mats);
  towerDrillProp.position.set(10.95, 0.905, -4.24);
  towerDrillProp.rotation.y = -Math.PI * 0.15;
  tagTargetZone(towerDrillProp, 'tower_drill_station');
  interactableObjects.push(towerDrillProp);
  group.add(towerDrillProp);

  const towerSpongeStationMat = new THREE.MeshStandardMaterial({
    color: 0x473c35,
    roughness: 0.94,
    metalness: 0.0,
  });
  disposableExtras.push(towerSpongeStationMat);

  const towerSupplyProp = createTowerSupplyProp(mats, towerSpongeStationMat);
  towerSupplyProp.position.set(9.75, 0.905, 4.24);
  towerSupplyProp.rotation.y = Math.PI;
  tagTargetZone(towerSupplyProp, 'tower_supply_station');
  interactableObjects.push(towerSupplyProp);
  group.add(towerSupplyProp);

  if (sponsorController) {
    // Persistent tool & supply station plaques ("The Hacksaw", "The Drill", "The Seeds")
    const sawPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_hacksaw',
      width: 0.62,
      height: 0.24,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    sawPlaque.position.set(-6.5, 1.12, -1.35);
    sawPlaque.rotation.y = Math.PI * 0.5;
    group.add(sawPlaque);

    const drillPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_drill',
      width: 0.62,
      height: 0.24,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    drillPlaque.position.set(2.0, 1.12, -6.2);
    group.add(drillPlaque);

    const seedsPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_seeds',
      width: 0.64,
      height: 0.24,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    seedsPlaque.position.set(6.5, 1.12, 4.3);
    seedsPlaque.rotation.y = -Math.PI * 0.5;
    group.add(seedsPlaque);
  }

  const { group: pitcherProp, waterFill: pitcherWaterFill } = createPitcherProp(mats);
  pitcherProp.position.set(-1.42, 0.905, -5.7);
  tagTargetZone(pitcherProp, 'sink');
  interactableObjects.push(pitcherProp);
  group.add(pitcherProp);

  // 12. Target Zone Beacons & Anchor Positions
  const sawBeacon = createBeacon(-6.04, 0.905, -1.35);
  const benchBeacon = createBeacon(0, 0.928, 0.58);
  const drillBeacon = createBeacon(2.0, 0.905, -5.74);
  const wickBeacon = createBeacon(6.04, 0.905, 4.3);
  const towerBaseBeacon = createBeacon(8.55, 0.905, -4.24);
  const towerBenchBeacon = createBeacon(8.9, 0.928, 0);
  const towerDrillBeacon = createBeacon(10.95, 0.905, -4.24);
  const towerSupplyBeacon = createBeacon(9.75, 0.905, 4.24);
  const sinkBeacon = createBeacon(-2.2, 0.905, -5.52);
  const gardenExitBeacon = createBeacon(-3.4, 0.02, 5.65);

  [
    sawBeacon,
    benchBeacon,
    drillBeacon,
    wickBeacon,
    towerBaseBeacon,
    towerBenchBeacon,
    towerDrillBeacon,
    towerSupplyBeacon,
    sinkBeacon,
    gardenExitBeacon,
  ].forEach((b) => {
    group.add(b.group);
    disposableExtras.push(b.ring.geometry, b.ring.material as THREE.Material, b.arrow.geometry, b.arrow.material as THREE.Material);
  });

  const targetZones: Record<TargetZoneId, ZoneAnchor> = {
    saw_station: {
      id: 'saw_station',
      label: 'Hacksaw (West Counter)',
      position: new THREE.Vector3(-6.04, 0.91, -1.35),
      interactRadius: 2.55,
      beaconGroup: sawBeacon.group,
      beaconRing: sawBeacon.ring,
      beaconArrow: sawBeacon.arrow,
    },
    workbench: {
      id: 'workbench',
      label: 'Island Workbench',
      position: new THREE.Vector3(0, 0.93, 0),
      interactRadius: 2.75,
      beaconGroup: benchBeacon.group,
      beaconRing: benchBeacon.ring,
      beaconArrow: benchBeacon.arrow,
    },
    drill_station: {
      id: 'drill_station',
      label: 'Hole-Saw Drill (North-East Counter)',
      position: new THREE.Vector3(2.0, 0.91, -5.74),
      interactRadius: 2.55,
      beaconGroup: drillBeacon.group,
      beaconRing: drillBeacon.ring,
      beaconArrow: drillBeacon.arrow,
    },
    wick_station: {
      id: 'wick_station',
      label: 'Wicks & Seed Caddy (South-East Counter)',
      position: new THREE.Vector3(6.04, 0.91, 4.3),
      interactRadius: 2.55,
      beaconGroup: wickBeacon.group,
      beaconRing: wickBeacon.ring,
      beaconArrow: wickBeacon.arrow,
    },
    tower_base_station: {
      id: 'tower_base_station',
      label: 'Reservoir Base (Vertical Bay North)',
      position: new THREE.Vector3(8.55, 0.91, -4.24),
      interactRadius: 2.55,
      beaconGroup: towerBaseBeacon.group,
      beaconRing: towerBaseBeacon.ring,
      beaconArrow: towerBaseBeacon.arrow,
    },
    tower_workbench: {
      id: 'tower_workbench',
      label: 'Vertical Bay Pedestal',
      position: new THREE.Vector3(9.75, 0.93, 0),
      interactRadius: 2.75,
      beaconGroup: towerBenchBeacon.group,
      beaconRing: towerBenchBeacon.ring,
      beaconArrow: towerBenchBeacon.arrow,
    },
    tower_drill_station: {
      id: 'tower_drill_station',
      label: 'Hole-Saw Drill (Vertical Bay NE)',
      position: new THREE.Vector3(10.95, 0.91, -4.24),
      interactRadius: 2.55,
      beaconGroup: towerDrillBeacon.group,
      beaconRing: towerDrillBeacon.ring,
      beaconArrow: towerDrillBeacon.arrow,
    },
    tower_supply_station: {
      id: 'tower_supply_station',
      label: 'Angled Cups, Sponges & Seeds (Bay South)',
      position: new THREE.Vector3(9.75, 0.91, 4.24),
      interactRadius: 2.55,
      beaconGroup: towerSupplyBeacon.group,
      beaconRing: towerSupplyBeacon.ring,
      beaconArrow: towerSupplyBeacon.arrow,
    },
    sink: {
      id: 'sink',
      label: 'Kitchen Sink & Pitcher',
      position: new THREE.Vector3(-2.12, 0.91, -5.72),
      interactRadius: 2.55,
      beaconGroup: sinkBeacon.group,
      beaconRing: sinkBeacon.ring,
      beaconArrow: sinkBeacon.arrow,
    },
    garden_exit: {
      id: 'garden_exit',
      label: 'Walk Through Door 2: Garden',
      position: new THREE.Vector3(-3.4, 0.1, 5.75),
      interactRadius: 2.35,
      beaconGroup: gardenExitBeacon.group,
      beaconRing: gardenExitBeacon.ring,
      beaconArrow: gardenExitBeacon.arrow,
    },
  };

  let currentActiveZone: TargetZoneId | null = 'tower_base_station';

  const setActiveStepVisuals = (
    step: BuildStepId,
    isFillingSink: boolean,
    buildOption: KitchenBuildOption = 'tower'
  ) => {
    const isTower = buildOption === 'tower';
    const needFirstStation = step === 'GET_SAW';
    const needDrillStation =
      step === 'GET_SAW' ||
      step === 'CUT_AND_ASSEMBLE_PVC' ||
      step === 'FIT_END_CAPS' ||
      step === 'GET_DRILL';
    const needSupplyStation =
      step !== 'THREAD_WICKS_AND_PLANT' &&
      step !== 'FILL_AT_SINK' &&
      step !== 'POUR_AND_GROW' &&
      step !== 'COMPLETE';

    sawProp.visible = isTower || needFirstStation;
    drillProp.visible = isTower || needDrillStation;
    wicksProp.visible = isTower || needSupplyStation;

    towerBaseProp.visible = !isTower || needFirstStation;
    towerDrillProp.visible = !isTower || needDrillStation;
    towerSupplyProp.visible = !isTower || needSupplyStation;

    (Object.keys(targetZones) as TargetZoneId[]).forEach((z) => {
      targetZones[z].label = getStationLabel(z, buildOption);
    });

    // Pitcher sits beside sink until poured, and moves under the faucet while filling!
    const pitcherAtSink = step !== 'POUR_AND_GROW' && step !== 'COMPLETE';
    pitcherProp.visible = pitcherAtSink;
    if (isFillingSink) {
      pitcherProp.position.set(-2.2, 0.742, -5.84);
      pitcherWaterFill.visible = true;
    } else {
      pitcherProp.position.set(-1.42, 0.905, -5.7);
      pitcherWaterFill.visible = false;
    }
    sinkWaterStream.visible = isFillingSink;

    const zoneMap: Record<BuildStepId, TargetZoneId | null> = isTower
      ? {
          GET_SAW: 'tower_base_station',
          CUT_AND_ASSEMBLE_PVC: 'tower_workbench',
          FIT_END_CAPS: 'tower_workbench',
          GET_DRILL: 'tower_drill_station',
          DRILL_PORTS: 'tower_workbench',
          INSERT_NET_CUPS: 'tower_workbench',
          GET_WICKS: 'tower_supply_station',
          THREAD_WICKS_AND_PLANT: 'tower_workbench',
          FILL_AT_SINK: 'sink',
          POUR_AND_GROW: 'tower_workbench',
          COMPLETE: 'garden_exit',
        }
      : {
          GET_SAW: 'saw_station',
          CUT_AND_ASSEMBLE_PVC: 'workbench',
          FIT_END_CAPS: 'workbench',
          GET_DRILL: 'drill_station',
          DRILL_PORTS: 'workbench',
          INSERT_NET_CUPS: 'workbench',
          GET_WICKS: 'wick_station',
          THREAD_WICKS_AND_PLANT: 'workbench',
          FILL_AT_SINK: 'sink',
          POUR_AND_GROW: 'workbench',
          COMPLETE: 'garden_exit',
        };

    currentActiveZone = zoneMap[step];
    (Object.keys(targetZones) as TargetZoneId[]).forEach((z) => {
      targetZones[z].beaconGroup.visible = z === currentActiveZone;
    });
  };

  const update = (time: number, isFillingSink: boolean) => {
    if (currentActiveZone) {
      const anchor = targetZones[currentActiveZone];
      const pulse = 1 + Math.sin(time * 4.2) * 0.1;
      anchor.beaconRing.scale.set(pulse, pulse, 1);
      anchor.beaconArrow.position.y = 0.34 + Math.sin(time * 3.5) * 0.045;
      anchor.beaconArrow.rotation.y = time * 1.8;
    }

    // Active tool prop gentle hover attention cue
    sawProp.position.y =
      0.905 + (currentActiveZone === 'saw_station' && sawProp.visible ? 0.028 + Math.sin(time * 3.1) * 0.018 : 0);
    drillProp.position.y =
      0.905 + (currentActiveZone === 'drill_station' && drillProp.visible ? 0.028 + Math.sin(time * 3.1) * 0.018 : 0);
    wicksProp.position.y =
      0.905 + (currentActiveZone === 'wick_station' && wicksProp.visible ? 0.028 + Math.sin(time * 3.1) * 0.018 : 0);

    towerBaseProp.position.y =
      0.905 + (currentActiveZone === 'tower_base_station' && towerBaseProp.visible ? 0.028 + Math.sin(time * 3.1) * 0.018 : 0);
    towerDrillProp.position.y =
      0.905 + (currentActiveZone === 'tower_drill_station' && towerDrillProp.visible ? 0.028 + Math.sin(time * 3.1) * 0.018 : 0);
    towerSupplyProp.position.y =
      0.905 + (currentActiveZone === 'tower_supply_station' && towerSupplyProp.visible ? 0.028 + Math.sin(time * 3.1) * 0.018 : 0);

    // Gentle window-sill herbs & warm sunlit beam shimmer
    herbSprigs.forEach((sp, idx) => {
      const baseZ = (sp.userData.baseRotZ as number) || 0;
      sp.rotation.z = baseZ + Math.sin(time * 1.65 + idx * 0.6) * 0.065;
    });
    sunWashMat.opacity = 0.095 + Math.sin(time * 0.9) * 0.02;

    // Whistling kettle rising steam wisps
    kettleSteamWisps.forEach((w, idx) => {
      const p = (time * 0.55 + idx * 0.25) % 1;
      w.position.set(0.13 + Math.sin(time * 2.4 + idx) * 0.014, 0.155 + p * 0.24, Math.cos(time * 1.9 + idx) * 0.01);
      const s = 0.6 + p * 0.95;
      w.scale.set(s, s, s);
    });

    // Subtle pendant light & hanging kitchen prop micro-sway
    pendants.forEach((p, idx) => {
      p.rotation.z = Math.sin(time * 1.15 + idx * 1.3) * 0.014;
    });
    hangingUtensils.forEach((u, idx) => {
      u.rotation.z = Math.sin(time * 1.4 + idx * 0.9) * 0.032;
    });
    dishTowelGroup.rotation.z = Math.sin(time * 1.3) * 0.025;

    // Sink faucet stream or ambient droplet
    if (isFillingSink) {
      faucetDrip.visible = false;
      const shimmer = 0.85 + Math.sin(time * 28) * 0.12;
      sinkWaterStream.scale.set(shimmer, 1, shimmer);
    } else {
      const dripPhase = (time * 0.85) % 1;
      faucetDrip.visible = dripPhase < 0.55;
      const fall = Math.min(1, dripPhase / 0.55);
      faucetDrip.position.y = 0.25 - fall * fall * 0.41;
    }
  };

  const dispose = () => {
    disposableExtras.forEach((d) => d.dispose());
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
  };

  const setDoorOpenFactors = (gardenOpen: number, compostOpen: number, biolabOpen = 0) => {
    gardenDoorPivot.rotation.y = THREE.MathUtils.clamp(gardenOpen, 0, 1) * 1.25;
    compostDoorPivot.rotation.y = THREE.MathUtils.clamp(compostOpen, 0, 1) * 1.25;
    bioLabDoorPivot.rotation.y = THREE.MathUtils.clamp(biolabOpen, 0, 1) * 1.25;
  };

  setActiveStepVisuals('GET_SAW', false, 'tower');

  return {
    group,
    colliders,
    targetZones,
    doorAnchors: {
      garden: new THREE.Vector3(-3.4, 0, 6.1),
      compost: new THREE.Vector3(0.2, 0, 6.1),
      biolab: new THREE.Vector3(3.6, 0, 6.1),
    },
    interactableObjects,
    sinkWaterStream,
    setDoorOpenFactors,
    setActiveStepVisuals,
    update,
    dispose,
  };
}
