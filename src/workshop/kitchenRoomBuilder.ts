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
  };
  interactableObjects: THREE.Object3D[];
  sinkWaterStream: THREE.Mesh;
  setDoorOpenFactors: (gardenOpen: number, compostOpen: number) => void;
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

  // 1. Floor & Ceiling (Room span: X[-4.55, 4.55], Z[-4.4, 4.25], Y[0, 3.35])
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 8.7), mats.floorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.position.set(0, 0, -0.08);
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 8.7), mats.ceilingMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.set(0, 3.35, -0.08);
  group.add(ceiling);

  // Walls (East wall opens via a 4.8m wide archway Z[-2.35, 2.45] into the Open Vertical Tower Bay)
  addBox(group, 9.2, 3.35, 0.14, 0, 1.675, -4.46, mats.wallMat, false, true); // North
  addBox(group, 9.2, 3.35, 0.14, 0, 1.675, 4.32, mats.wallMat, false, true); // South
  addBox(group, 0.14, 3.35, 8.8, -4.58, 1.675, -0.08, mats.wallMat, false, true); // West

  // Split East Wall flanking the 4.8m wide Open Vertical Bay archway (Z[-2.35, 2.45])
  addBox(group, 0.14, 3.35, 2.18, 4.58, 1.675, -3.44, mats.wallMat, false, true); // East North stub
  addBox(group, 0.14, 3.35, 2.0, 4.58, 1.675, 3.45, mats.wallMat, false, true); // East South stub
  addBox(group, 0.16, 0.67, 4.82, 4.58, 3.015, 0.05, mats.wallMat, false, true); // Archway header beam
  // Architectural archway trim posts & crossbar
  addBox(group, 0.18, 2.7, 0.12, 4.58, 1.35, -2.35, mats.cabinetDarkMat, false, true);
  addBox(group, 0.18, 2.7, 0.12, 4.58, 1.35, 2.45, mats.cabinetDarkMat, false, true);
  addBox(group, 0.2, 0.1, 4.92, 4.58, 2.68, 0.05, mats.cabinetDarkMat, false, true);

  colliders.push({ minX: 4.48, maxX: 4.68, minZ: -4.48, maxZ: -2.35 });
  colliders.push({ minX: 4.48, maxX: 4.68, minZ: 2.45, maxZ: 4.45 });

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
  const bayArchSign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.48), bayArchMat);
  bayArchSign.position.set(4.46, 3.0, 0.05);
  bayArchSign.rotation.y = -Math.PI * 0.5;
  group.add(bayArchSign);

  // Open East Vertical Tower Bay Enclosure (X[4.55, 8.98], Z[-3.45, 3.45], Y[0, 3.35])
  const bayFloor = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 6.95), mats.floorMat);
  bayFloor.rotation.x = -Math.PI * 0.5;
  bayFloor.position.set(6.78, 0, 0);
  bayFloor.receiveShadow = true;
  group.add(bayFloor);

  const bayCeiling = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 6.95), mats.ceilingMat);
  bayCeiling.rotation.x = Math.PI * 0.5;
  bayCeiling.position.set(6.78, 3.35, 0);
  group.add(bayCeiling);

  // Emerald-bordered fabrication zone floor mat around Vertical Tower Pedestal
  const bayMatBorder = new THREE.Mesh(
    new THREE.PlaneGeometry(2.75, 3.15),
    new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.22 })
  );
  bayMatBorder.rotation.x = -Math.PI * 0.5;
  bayMatBorder.position.set(6.65, 0.004, 0);
  group.add(bayMatBorder);
  disposableExtras.push(bayMatBorder.material as THREE.Material);

  addBox(group, 0.14, 3.35, 7.05, 9.02, 1.675, 0, mats.wallMat, false, true); // Far East wall
  addBox(group, 4.55, 3.35, 0.14, 6.78, 1.675, -3.52, mats.wallMat, false, true); // Bay North wall
  addBox(group, 4.55, 3.35, 0.14, 6.78, 1.675, 3.52, mats.wallMat, false, true); // Bay South wall
  colliders.push({ minX: 8.88, maxX: 9.15, minZ: -3.55, maxZ: 3.55 });
  colliders.push({ minX: 4.55, maxX: 9.12, minZ: -3.65, maxZ: -3.38 });
  colliders.push({ minX: 4.55, maxX: 9.12, minZ: 3.38, maxZ: 3.65 });

  // Daylight Clerestory Window on Bay North Wall + Backsplashes
  addBox(group, 1.85, 1.15, 0.06, 6.75, 2.25, -3.44, mats.cabinetDarkMat, false, false);
  const bayWindowPane = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.0), mats.windowGlowMat);
  bayWindowPane.position.set(6.75, 2.25, -3.405);
  group.add(bayWindowPane);
  addBox(group, 3.2, 0.72, 0.025, 6.75, 1.26, -3.44, mats.tileMat, false, true); // Bay North tile
  addBox(group, 2.4, 0.92, 0.025, 6.7, 1.36, 3.44, mats.tileMat, false, true); // Bay South tile

  // Baseboards on South & open walls
  addBox(group, 9.1, 0.1, 0.03, 0, 0.05, 4.24, mats.cabinetDarkMat, false, true);
  addBox(group, 4.4, 0.1, 0.03, 6.78, 0.05, 3.43, mats.cabinetDarkMat, false, true);

  // Helper to build a South-wall walk-through door with swinging hinge pivot & floor portal glow
  const buildSouthWalkDoor = (
    xPos: number,
    topLabel: string,
    mainLabel: string,
    accentHex: string,
    glassColorHex: number
  ): THREE.Group => {
    const doorGroup = new THREE.Group();
    doorGroup.position.set(xPos, 0, 4.23);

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

  // South-West Door -> Door 2: Garden Yard (x = -1.45, z = 4.23)
  const gardenDoorPivot = buildSouthWalkDoor(
    -1.45,
    'WALK THROUGH · DOOR 2',
    'GARDEN YARD →',
    '#34d399',
    0x86efac
  );

  // South-East Door -> Door 3: Compost Station (x = +1.45, z = 4.23)
  const compostDoorPivot = buildSouthWalkDoor(
    1.45,
    'WALK THROUGH · DOOR 3',
    'COMPOST LAB →',
    '#fbbf24',
    0xfcd34d
  );

  // 2. Daylight Kitchen Window behind Sink (x = -1.9, z = -4.38) + Sunlit Potted Herbs Sill
  addBox(group, 1.65, 1.32, 0.06, -1.9, 1.95, -4.38, mats.cabinetDarkMat, false, false);
  const windowPane = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.16), mats.windowGlowMat);
  windowPane.position.set(-1.9, 1.95, -4.345);
  group.add(windowPane);
  // Window mullions & warm timber window sill
  addBox(group, 0.035, 1.18, 0.02, -1.9, 1.95, -4.335, mats.wallMat, false, false);
  addBox(group, 1.52, 0.035, 0.02, -1.9, 1.95, -4.335, mats.wallMat, false, false);
  addBox(group, 1.72, 0.038, 0.16, -1.9, 1.3, -4.29, mats.butcherBlockMat, false, true);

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
  [-2.38, -1.9, -1.42].forEach((hx, hIdx) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.04, 0.088, 12), terracottaMat);
    pot.position.set(hx, 1.363, -4.28);
    pot.castShadow = true;
    group.add(pot);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.01, 10), mats.substrateWetMat);
    soil.position.set(hx, 1.404, -4.28);
    group.add(soil);
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2 + hIdx;
      const sprig = new THREE.Mesh(
        new THREE.ConeGeometry(0.022, 0.085, 6),
        s % 2 === 0 ? mats.leafMat : mats.leafLightMat
      );
      sprig.position.set(hx + Math.cos(ang) * 0.022, 1.445, -4.28 + Math.sin(ang) * 0.022);
      sprig.rotation.z = Math.cos(ang) * 0.28;
      sprig.rotation.x = Math.sin(ang) * 0.28;
      sprig.userData.baseRotZ = sprig.rotation.z;
      group.add(sprig);
      herbSprigs.push(sprig);
    }
  });

  // Soft golden #FFF4E0 sunlight rays streaming diagonally across the room
  const sunBeam = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 4.2), sunWashMat);
  sunBeam.position.set(-1.55, 1.15, -2.45);
  sunBeam.rotation.x = -0.68;
  sunBeam.rotation.y = 0.14;
  sunBeam.raycast = () => {};
  group.add(sunBeam);

  const sunFloorPatch = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.5), sunWashMat);
  sunFloorPatch.rotation.x = -Math.PI * 0.5;
  sunFloorPatch.position.set(-1.5, 0.008, -1.9);
  sunFloorPatch.raycast = () => {};
  group.add(sunFloorPatch);

  // Enamel whistling kettle & 2 ceramic mugs on North-West counter corner (well clear of saw/sink)
  const kettleGroup = new THREE.Group();
  kettleGroup.position.set(-3.12, 0.905, -3.96);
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

  [-2.82, -2.68].forEach((mx, mIdx) => {
    const mug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.032, 0.082, 12),
      mIdx === 0 ? towelCreamMat : terracottaMat
    );
    mug.position.set(mx, 0.946, -4.08 + mIdx * 0.09);
    mug.castShadow = true;
    group.add(mug);
  });

  // Brass wall utensil rail & hanging wooden kitchen tools above North-West counter
  const utensilRail = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.72, 10), mats.brassMat);
  utensilRail.rotation.z = Math.PI * 0.5;
  utensilRail.position.set(-3.45, 1.56, -4.33);
  group.add(utensilRail);
  const hangingUtensils: THREE.Group[] = [];
  [-3.68, -3.46, -3.24].forEach((ux, uIdx) => {
    const uPivot = new THREE.Group();
    uPivot.position.set(ux, 1.55, -4.32);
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
  towelBar.position.set(-3.55, 0.74, 1.95);
  group.add(towelBar);
  const dishTowelGroup = new THREE.Group();
  dishTowelGroup.position.set(-3.55, 0.73, 1.95);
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
  addWovenBasket(-4.32, 1.74, -1.45, 0.13, 0.1, 0.15);
  addWovenBasket(-4.32, 1.74, 0.55, 0.14, 0.11, 0.17);
  addWovenBasket(4.32, 1.74, 3.34, 0.13, 0.1, 0.15);
  addWovenBasket(-4.12, 0.0, 3.65, 0.22, 0.17, 0.32);

  // 3. Tiled Ceramic Patterned Backsplash Panels
  // North backsplash left & right of window + below window
  addBox(group, 1.85, 1.18, 0.025, -3.58, 1.49, -4.38, mats.tileMat, false, true);
  addBox(group, 3.6, 1.18, 0.025, 0.72, 1.49, -4.38, mats.tileMat, false, true);
  addBox(group, 1.66, 0.39, 0.025, -1.9, 1.095, -4.38, mats.tileMat, false, true);
  // West backsplash
  addBox(group, 0.025, 1.18, 6.08, -4.5, 1.49, -0.44, mats.tileMat, false, true);
  // South-East Kitchen backsplash (above relocated Option 2 wicks counter)
  addBox(group, 0.025, 1.18, 1.64, 4.5, 1.49, 3.34, mats.tileMat, false, true);

  // 4. North Counter Run (X[-4.5, 2.55], Z[-4.38, -3.48], top y = 0.90)
  addBox(group, 7.05, 0.08, 0.82, -0.975, 0.04, -3.96, mats.cabinetDarkMat); // toe-kick
  addBox(group, 7.05, 0.78, 0.86, -0.975, 0.47, -3.94, mats.cabinetMat); // base cabinet
  // Cabinet door accents along North counter
  for (let i = 0; i < 8; i++) {
    const cx = -4.05 + i * 0.88;
    addBox(group, 0.78, 0.64, 0.025, cx, 0.48, -3.505, mats.cabinetDarkMat, false, true);
    addBox(group, 0.018, 0.14, 0.025, cx + 0.28, 0.58, -3.485, mats.chromeMat, false, false);
  }
  // North Quartz Countertop split around recessed sink (sink opening X[-2.30, -1.50], Z[-4.20, -3.66])
  addBox(group, 2.2, 0.045, 0.92, -3.4, 0.882, -3.92, mats.quartzMat); // left of sink
  addBox(group, 4.05, 0.045, 0.92, 0.525, 0.882, -3.92, mats.quartzMat); // right of sink
  addBox(group, 0.82, 0.045, 0.2, -1.9, 0.882, -4.28, mats.quartzMat); // behind sink
  addBox(group, 0.82, 0.045, 0.2, -1.9, 0.882, -3.56, mats.quartzMat); // front rim of sink

  colliders.push({ minX: -4.55, maxX: 2.58, minZ: -4.45, maxZ: -3.44 });

  // Upper North Cabinets (flanking the daylight window)
  addBox(group, 1.55, 0.92, 0.4, -3.65, 2.55, -4.18, mats.cabinetMat);
  addBox(group, 2.95, 0.92, 0.4, 0.92, 2.55, -4.18, mats.cabinetMat);

  // 5. Stainless Steel Kitchen Sink & Gooseneck Faucet (x = -1.9, z = -3.92)
  const sinkGroup = new THREE.Group();
  sinkGroup.position.set(-1.9, 0.905, -3.92);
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

  // 6. Stainless Steel Refrigerator (X[2.72, 4.38], Z[-4.38, -3.45], height 2.18)
  const fridge = new THREE.Group();
  fridge.position.set(3.55, 0, -3.92);
  addBox(fridge, 1.56, 2.16, 0.88, 0, 1.08, 0, mats.stainlessMat);
  // Left & Right upper French doors
  addBox(fridge, 0.74, 1.38, 0.04, -0.38, 1.44, 0.45, mats.stainlessMat);
  addBox(fridge, 0.74, 1.38, 0.04, 0.38, 1.44, 0.45, mats.stainlessMat);
  // Lower freezer drawer
  addBox(fridge, 1.5, 0.66, 0.04, 0, 0.37, 0.45, mats.stainlessMat);
  // Vertical brushed chrome handles + horizontal freezer handle
  addBox(fridge, 0.024, 0.74, 0.035, -0.08, 1.38, 0.495, mats.chromeMat);
  addBox(fridge, 0.024, 0.74, 0.035, 0.08, 1.38, 0.495, mats.chromeMat);
  addBox(fridge, 0.88, 0.024, 0.035, 0, 0.61, 0.495, mats.chromeMat);
  // Water/ice recess
  addBox(fridge, 0.24, 0.34, 0.03, -0.38, 1.42, 0.462, mats.darkMetalMat);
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
    fridgePlaque.position.set(0, 1.94, 0.478);
    fridge.add(fridgePlaque);
  }
  group.add(fridge);
  colliders.push({ minX: 2.7, maxX: 4.45, minZ: -4.45, maxZ: -3.4 });

  // 7. West Counter Run (X[-4.52, -3.56], Z[-3.48, 2.6], top y = 0.90)
  addBox(group, 0.84, 0.08, 6.08, -4.08, 0.04, -0.44, mats.cabinetDarkMat);
  addBox(group, 0.88, 0.78, 6.08, -4.06, 0.47, -0.44, mats.cabinetMat);
  addBox(group, 0.94, 0.045, 6.08, -4.03, 0.882, -0.44, mats.quartzMat);
  for (let i = 0; i < 6; i++) {
    const cz = -2.9 + i * 0.96;
    addBox(group, 0.025, 0.64, 0.84, -3.61, 0.48, cz, mats.cabinetDarkMat, false, true);
    addBox(group, 0.025, 0.14, 0.018, -3.59, 0.58, cz + 0.3, mats.chromeMat, false, false);
  }
  // Open oak workshop shelf on West wall
  addBox(group, 0.34, 0.038, 3.2, -4.34, 1.72, -0.5, mats.butcherBlockMat);
  colliders.push({ minX: -4.55, maxX: -3.52, minZ: -3.52, maxZ: 2.65 });

  // 8. South-East Kitchen Counter Run for Option 2 Wicks & Seed Caddy (X[3.56, 4.52], Z[2.52, 4.16], clear of East Archway & Door 3)
  addBox(group, 0.84, 0.08, 1.64, 4.08, 0.04, 3.34, mats.cabinetDarkMat);
  addBox(group, 0.88, 0.78, 1.64, 4.06, 0.47, 3.34, mats.cabinetMat);
  addBox(group, 0.94, 0.045, 1.64, 4.03, 0.882, 3.34, mats.quartzMat);
  for (let i = 0; i < 2; i++) {
    const cz = 2.92 + i * 0.84;
    addBox(group, 0.025, 0.64, 0.74, 3.61, 0.48, cz, mats.cabinetDarkMat, false, true);
    addBox(group, 0.025, 0.14, 0.018, 3.59, 0.58, cz - 0.24, mats.chromeMat, false, false);
  }
  addBox(group, 0.34, 0.038, 1.35, 4.34, 1.72, 3.34, mats.butcherBlockMat);
  colliders.push({ minX: 3.52, maxX: 4.55, minZ: 2.50, maxZ: 4.20 });

  // 8b. Open East Vertical Tower Bay Counters & Central Pedestal
  // Bay North Counter (X[5.20, 8.30], Z[-3.44, -2.54], top y = 0.90) -> Base Station (left) & Drill Station (right)
  addBox(group, 3.1, 0.08, 0.82, 6.75, 0.04, -3.02, mats.cabinetDarkMat);
  addBox(group, 3.1, 0.78, 0.86, 6.75, 0.47, -3.0, mats.cabinetMat);
  addBox(group, 3.1, 0.045, 0.92, 6.75, 0.882, -2.98, mats.quartzMat);
  for (let i = 0; i < 3; i++) {
    const bx = 5.75 + i * 1.0;
    addBox(group, 0.88, 0.64, 0.025, bx, 0.48, -2.565, mats.cabinetDarkMat, false, true);
    addBox(group, 0.14, 0.018, 0.025, bx + 0.28, 0.58, -2.545, mats.chromeMat, false, false);
  }
  colliders.push({ minX: 5.18, maxX: 8.32, minZ: -3.48, maxZ: -2.52 });

  // Bay South Counter (X[5.55, 7.85], Z[2.54, 3.44], top y = 0.90) -> Cups, Sponges & Seeds Caddy
  addBox(group, 2.3, 0.08, 0.82, 6.7, 0.04, 3.02, mats.cabinetDarkMat);
  addBox(group, 2.3, 0.78, 0.86, 6.7, 0.47, 3.0, mats.cabinetMat);
  addBox(group, 2.3, 0.045, 0.92, 6.7, 0.882, 2.98, mats.quartzMat);
  for (let i = 0; i < 2; i++) {
    const bx = 6.15 + i * 1.1;
    addBox(group, 0.96, 0.64, 0.025, bx, 0.48, 2.565, mats.cabinetDarkMat, false, true);
    addBox(group, 0.14, 0.018, 0.025, bx - 0.28, 0.58, 2.545, mats.chromeMat, false, false);
  }
  colliders.push({ minX: 5.52, maxX: 7.88, minZ: 2.52, maxZ: 3.48 });

  // Bay Center Vertical Tower Fabrication Pedestal (X[6.03, 7.27], Z[-1.05, 1.05], top y = 0.928)
  const towerBench = new THREE.Group();
  towerBench.position.set(6.65, 0, 0);
  addBox(towerBench, 1.08, 0.08, 1.92, 0, 0.04, 0, mats.cabinetDarkMat);
  addBox(towerBench, 1.12, 0.78, 1.96, 0, 0.47, 0, mats.cabinetMat);
  for (let i = 0; i < 2; i++) {
    const tz = -0.48 + i * 0.96;
    addBox(towerBench, 0.025, 0.64, 0.84, -0.565, 0.48, tz, mats.cabinetDarkMat, false, true);
    addBox(towerBench, 0.025, 0.64, 0.84, 0.565, 0.48, tz, mats.cabinetDarkMat, false, true);
    addBox(towerBench, 0.025, 0.018, 0.14, -0.585, 0.72, tz, mats.chromeMat, false, false);
    addBox(towerBench, 0.025, 0.018, 0.14, 0.585, 0.72, tz, mats.chromeMat, false, false);
  }
  addBox(towerBench, 1.24, 0.06, 2.1, 0, 0.89, 0, mats.butcherBlockMat, true, true);
  addBox(towerBench, 0.86, 0.008, 1.72, 0, 0.924, 0, mats.matPadMat, false, true);
  tagTargetZone(towerBench, 'tower_workbench');
  interactableObjects.push(towerBench);
  group.add(towerBench);
  colliders.push({ minX: 5.98, maxX: 7.32, minZ: -1.08, maxZ: 1.08 });

  // 9. Central Butcher-Block Island Workbench (X[-1.42, 1.42], Z[-0.68, 0.68], top y = 0.92)
  const island = new THREE.Group();
  addBox(island, 2.66, 0.08, 1.18, 0, 0.04, 0, mats.cabinetDarkMat); // toe-kick
  addBox(island, 2.7, 0.78, 1.22, 0, 0.47, 0, mats.cabinetMat); // base body
  // Shaker door panels front & back
  for (let i = 0; i < 3; i++) {
    const ix = -0.84 + i * 0.84;
    addBox(island, 0.74, 0.64, 0.025, ix, 0.48, 0.615, mats.cabinetDarkMat, false, true);
    addBox(island, 0.74, 0.64, 0.025, ix, 0.48, -0.615, mats.cabinetDarkMat, false, true);
    addBox(island, 0.14, 0.018, 0.025, ix, 0.72, 0.635, mats.chromeMat, false, false);
    addBox(island, 0.14, 0.018, 0.025, ix, 0.72, -0.635, mats.chromeMat, false, false);
  }
  // Overhanging Butcher-Block Slab (y = 0.86 to 0.92)
  addBox(island, 2.84, 0.06, 1.36, 0, 0.89, 0, mats.butcherBlockMat, true, true);
  // Dark non-slip assembly mat flush on top (top at y = 0.928)
  addBox(island, 1.92, 0.008, 0.76, 0, 0.924, 0, mats.matPadMat, false, true);

  if (sponsorController) {
    // Front & back island workbench ("The Table") sponsor aprons
    const tablePlaqueFront = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_table',
      width: 1.45,
      height: 0.42,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    tablePlaqueFront.position.set(0, 0.46, 0.642);
    island.add(tablePlaqueFront);

    const tablePlaqueBack = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_table',
      width: 1.45,
      height: 0.42,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    tablePlaqueBack.position.set(0, 0.46, -0.642);
    tablePlaqueBack.rotation.y = Math.PI;
    island.add(tablePlaqueBack);

    // Kitchen Countertop Fascia ("The Kitchen Counter")
    const northCounterPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_counter',
      width: 1.25,
      height: 0.38,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    northCounterPlaque.position.set(-0.32, 0.48, -3.48);
    group.add(northCounterPlaque);

    const westCounterPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_counter',
      width: 1.25,
      height: 0.38,
      mats,
      maxAnisotropy,
      disposables: disposableExtras,
    });
    westCounterPlaque.position.set(-3.58, 0.48, 0.45);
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
    sinkPlaque.position.set(-1.9, 1.12, -4.34);
    group.add(sinkPlaque);
  }

  tagTargetZone(island, 'workbench');
  interactableObjects.push(island);
  group.add(island);
  colliders.push({ minX: -1.45, maxX: 1.45, minZ: -0.72, maxZ: 0.72 });

  // 10. Four Hanging Pendant Lights (2 over Central Island + 2 over Open East Vertical Bay Pedestal)
  const pendants: THREE.Group[] = [];
  (
    [
      [-0.68, 0],
      [0.68, 0],
      [6.65, -0.58],
      [6.65, 0.58],
    ] as const
  ).forEach(([px, pz]) => {
    const pendant = new THREE.Group();
    pendant.position.set(px, 3.35, pz);
    // Suspension rod from ceiling y=3.35 down to 2.42
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.93, 8), mats.darkMetalMat);
    rod.position.y = -0.465;
    pendant.add(rod);
    // Canopy at ceiling
    const canopy = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.025, 14), mats.darkMetalMat);
    canopy.position.y = -0.012;
    pendant.add(canopy);
    // Brass socket collar
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.055, 12), mats.brassMat);
    collar.position.y = -0.93;
    pendant.add(collar);
    // Matte dome shade
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.2, 0.16, 20, 1, true),
      mats.darkMetalMat
    );
    shade.position.y = -1.01;
    shade.castShadow = true;
    pendant.add(shade);
    // Warm bulb inside
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 10), mats.pendantGlowMat);
    bulb.position.y = -1.05;
    pendant.add(bulb);
    group.add(pendant);
    pendants.push(pendant);
  });

  // 11. Interactive Tool & Supply Stations (Main Kitchen Option 2 + Open Bay Option 1)
  const sawProp = createHacksawProp(mats);
  sawProp.position.set(-3.92, 0.905, -1.15);
  sawProp.rotation.y = Math.PI * 0.5;
  tagTargetZone(sawProp, 'saw_station');
  interactableObjects.push(sawProp);
  group.add(sawProp);

  const drillProp = createDrillProp(mats);
  drillProp.position.set(1.2, 0.905, -3.86);
  tagTargetZone(drillProp, 'drill_station');
  interactableObjects.push(drillProp);
  group.add(drillProp);

  const wicksProp = createWicksAndCaddyProp(mats);
  wicksProp.position.set(3.92, 0.905, 3.34);
  wicksProp.rotation.y = -Math.PI * 0.5;
  tagTargetZone(wicksProp, 'wick_station');
  interactableObjects.push(wicksProp);
  group.add(wicksProp);

  // Open East Bay Dedicated Stations (Option 1 Vertical Tower)
  const towerBaseProp = createTowerBaseProp(mats);
  towerBaseProp.position.set(5.85, 0.905, -2.96);
  tagTargetZone(towerBaseProp, 'tower_base_station');
  interactableObjects.push(towerBaseProp);
  group.add(towerBaseProp);

  const towerDrillProp = createDrillProp(mats);
  towerDrillProp.position.set(7.55, 0.905, -2.96);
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
  towerSupplyProp.position.set(6.65, 0.905, 2.96);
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
    sawPlaque.position.set(-4.36, 1.12, -1.15);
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
    drillPlaque.position.set(1.2, 1.12, -4.32);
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
    seedsPlaque.position.set(4.36, 1.12, 3.34);
    seedsPlaque.rotation.y = -Math.PI * 0.5;
    group.add(seedsPlaque);
  }

  const { group: pitcherProp, waterFill: pitcherWaterFill } = createPitcherProp(mats);
  pitcherProp.position.set(-1.14, 0.905, -3.82);
  tagTargetZone(pitcherProp, 'sink');
  interactableObjects.push(pitcherProp);
  group.add(pitcherProp);

  // 12. Target Zone Beacons & Anchor Positions
  const sawBeacon = createBeacon(-3.92, 0.905, -1.15);
  const benchBeacon = createBeacon(0, 0.928, 0.52);
  const drillBeacon = createBeacon(1.2, 0.905, -3.86);
  const wickBeacon = createBeacon(3.92, 0.905, 3.34);
  const towerBaseBeacon = createBeacon(5.85, 0.905, -2.96);
  const towerBenchBeacon = createBeacon(6.05, 0.928, 0);
  const towerDrillBeacon = createBeacon(7.55, 0.905, -2.96);
  const towerSupplyBeacon = createBeacon(6.65, 0.905, 2.96);
  const sinkBeacon = createBeacon(-1.9, 0.905, -3.65);
  const gardenExitBeacon = createBeacon(-1.45, 0.02, 3.75);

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
      position: new THREE.Vector3(-3.92, 0.91, -1.15),
      interactRadius: 2.25,
      beaconGroup: sawBeacon.group,
      beaconRing: sawBeacon.ring,
      beaconArrow: sawBeacon.arrow,
    },
    workbench: {
      id: 'workbench',
      label: 'Island Workbench',
      position: new THREE.Vector3(0, 0.93, 0),
      interactRadius: 2.35,
      beaconGroup: benchBeacon.group,
      beaconRing: benchBeacon.ring,
      beaconArrow: benchBeacon.arrow,
    },
    drill_station: {
      id: 'drill_station',
      label: 'Hole-Saw Drill (North-East Counter)',
      position: new THREE.Vector3(1.2, 0.91, -3.86),
      interactRadius: 2.25,
      beaconGroup: drillBeacon.group,
      beaconRing: drillBeacon.ring,
      beaconArrow: drillBeacon.arrow,
    },
    wick_station: {
      id: 'wick_station',
      label: 'Wicks & Seed Caddy (South-East Counter)',
      position: new THREE.Vector3(3.92, 0.91, 3.34),
      interactRadius: 2.25,
      beaconGroup: wickBeacon.group,
      beaconRing: wickBeacon.ring,
      beaconArrow: wickBeacon.arrow,
    },
    tower_base_station: {
      id: 'tower_base_station',
      label: 'Reservoir Base (Vertical Bay North)',
      position: new THREE.Vector3(5.85, 0.91, -2.96),
      interactRadius: 2.25,
      beaconGroup: towerBaseBeacon.group,
      beaconRing: towerBaseBeacon.ring,
      beaconArrow: towerBaseBeacon.arrow,
    },
    tower_workbench: {
      id: 'tower_workbench',
      label: 'Vertical Bay Pedestal',
      position: new THREE.Vector3(6.65, 0.93, 0),
      interactRadius: 2.45,
      beaconGroup: towerBenchBeacon.group,
      beaconRing: towerBenchBeacon.ring,
      beaconArrow: towerBenchBeacon.arrow,
    },
    tower_drill_station: {
      id: 'tower_drill_station',
      label: 'Hole-Saw Drill (Vertical Bay NE)',
      position: new THREE.Vector3(7.55, 0.91, -2.96),
      interactRadius: 2.25,
      beaconGroup: towerDrillBeacon.group,
      beaconRing: towerDrillBeacon.ring,
      beaconArrow: towerDrillBeacon.arrow,
    },
    tower_supply_station: {
      id: 'tower_supply_station',
      label: 'Angled Cups, Sponges & Seeds (Bay South)',
      position: new THREE.Vector3(6.65, 0.91, 2.96),
      interactRadius: 2.25,
      beaconGroup: towerSupplyBeacon.group,
      beaconRing: towerSupplyBeacon.ring,
      beaconArrow: towerSupplyBeacon.arrow,
    },
    sink: {
      id: 'sink',
      label: 'Kitchen Sink & Pitcher',
      position: new THREE.Vector3(-1.82, 0.91, -3.85),
      interactRadius: 2.35,
      beaconGroup: sinkBeacon.group,
      beaconRing: sinkBeacon.ring,
      beaconArrow: sinkBeacon.arrow,
    },
    garden_exit: {
      id: 'garden_exit',
      label: 'Walk Through Door 2: Garden',
      position: new THREE.Vector3(-1.45, 0.1, 3.85),
      interactRadius: 2.15,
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
      step === 'GET_SAW' || step === 'CUT_AND_ASSEMBLE_PVC' || step === 'GET_DRILL';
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
      pitcherProp.position.set(-1.9, 0.742, -3.96);
      pitcherWaterFill.visible = true;
    } else {
      pitcherProp.position.set(-1.14, 0.905, -3.82);
      pitcherWaterFill.visible = false;
    }
    sinkWaterStream.visible = isFillingSink;

    const zoneMap: Record<BuildStepId, TargetZoneId | null> = isTower
      ? {
          GET_SAW: 'tower_base_station',
          CUT_AND_ASSEMBLE_PVC: 'tower_workbench',
          GET_DRILL: 'tower_drill_station',
          DRILL_PORTS: 'tower_workbench',
          GET_WICKS: 'tower_supply_station',
          THREAD_WICKS_AND_PLANT: 'tower_workbench',
          FILL_AT_SINK: 'sink',
          POUR_AND_GROW: 'tower_workbench',
          COMPLETE: 'garden_exit',
        }
      : {
          GET_SAW: 'saw_station',
          CUT_AND_ASSEMBLE_PVC: 'workbench',
          GET_DRILL: 'drill_station',
          DRILL_PORTS: 'workbench',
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

  const setDoorOpenFactors = (gardenOpen: number, compostOpen: number) => {
    gardenDoorPivot.rotation.y = THREE.MathUtils.clamp(gardenOpen, 0, 1) * 1.25;
    compostDoorPivot.rotation.y = THREE.MathUtils.clamp(compostOpen, 0, 1) * 1.25;
  };

  setActiveStepVisuals('GET_SAW', false, 'tower');

  return {
    group,
    colliders,
    targetZones,
    doorAnchors: {
      garden: new THREE.Vector3(-1.45, 0, 4.15),
      compost: new THREE.Vector3(1.45, 0, 4.15),
    },
    interactableObjects,
    sinkWaterStream,
    setDoorOpenFactors,
    setActiveStepVisuals,
    update,
    dispose,
  };
}
