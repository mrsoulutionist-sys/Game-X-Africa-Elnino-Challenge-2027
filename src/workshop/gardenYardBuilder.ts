import * as THREE from 'three';
import { workshopAudio } from './audio';
import {
  WEATHER_FORECASTS,
  computeTierLiveMetrics,
  getCropById,
  type CanopyStyle,
  type TierSaveState,
  type WeatherMode,
} from './crops';
import type { AABB } from './kitchenRoomBuilder';
import type { WorkshopMaterials } from './materials';
import type { BuiltRackRecord, RackMaterialId } from './rackMaterials';
import {
  buildGardenSignage,
  createPropBrandPlaque,
  type DynamicSponsorController,
} from './sponsorSignage';
import { createHorizonBackdrop } from './horizonBackdrop';
import { createWeatherFxSystem } from './weatherFx';
import type {
  VerticalRackBuildSessionState,
  VerticalTowerRackSlot,
} from './verticalRacks';
import {
  createDefaultGardenPods,
  gardenPodToTierState,
  type GardenPodSlot,
} from './bioLabData';

export type RackBuildStep = 1 | 2 | 3 | 4 | 5;

export interface RackBuildSessionState {
  activeRackIndex: number | null;
  step: RackBuildStep;
  materialId: RackMaterialId;
  uprightsDone: [boolean, boolean];
  slatsDone: [boolean, boolean, boolean];
  drainsDone: [boolean, boolean, boolean, boolean];
  linerDone: boolean;
  quickBuilt?: boolean;
}

export interface RackManualToolResult {
  stepDone: boolean;
  subProgress: number;
  completedCount: number;
  totalCount: number;
  subActionLabel: string;
  justCompletedSubTarget?: boolean;
}

export interface GardenResilienceState {
  jojoInstalled: boolean;
  jojoLitres: number;
  jojoCapacity: number;
  shadeClothInstalled: boolean;
  windbreakInstalled: boolean;
  stormBraceInstalled: boolean;
  weatherMode: WeatherMode;
}

export interface GardenYardHandle {
  group: THREE.Group;
  colliders: AABB[];
  rackAnchor: THREE.Vector3;
  verticalRackAnchor: THREE.Vector3;
  jojoAnchor: THREE.Vector3;
  weatherAnchor: THREE.Vector3;
  kitchenDoorAnchor: THREE.Vector3;
  compostDoorAnchor: THREE.Vector3;
  solarDoorAnchor: THREE.Vector3;
  bioLabDoorAnchor: THREE.Vector3;
  setDoorOpenFactors: (
    kitchenOpen: number,
    compostOpen: number,
    solarOpen?: number,
    bioLabOpen?: number
  ) => void;
  setSolarDoorWarning: (active: boolean) => void;
  setGardenState: (
    rackSize: number,
    tiers: TierSaveState[],
    cutawayMode: boolean,
    resilience?: GardenResilienceState,
    builtRacks?: BuiltRackRecord[],
    rackBuildSession?: RackBuildSessionState | null,
    verticalRacks?: VerticalTowerRackSlot[],
    verticalBuildSession?: VerticalRackBuildSessionState | null,
    gardenPods?: GardenPodSlot[]
  ) => void;
  getRackRaycastTargets: (session: RackBuildSessionState | null) => THREE.Object3D[];
  stepRackManualTool: (
    session: RackBuildSessionState | null,
    dt: number,
    time: number,
    alignedIndex: number | null,
    isHolding: boolean
  ) => RackManualToolResult;
  resetRackBuildToolProgress: () => void;
  getVerticalRackRaycastTargets: (session: VerticalRackBuildSessionState | null) => THREE.Object3D[];
  stepVerticalRackManualTool: (
    session: VerticalRackBuildSessionState | null,
    dt: number,
    time: number,
    alignedIndex: number | null,
    isHolding: boolean
  ) => RackManualToolResult;
  resetVerticalRackBuildToolProgress: () => void;
  update: (dt: number, time: number, nowMs: number) => void;
  dispose: () => void;
}

const PORT_X_OFFSETS = [-0.42, -0.14, 0.14, 0.42];
const PIPE_RADIUS = 0.056;

function createGardenSignTexture(text: string, sub: string, accentHex = '#34d399'): THREE.CanvasTexture {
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
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(sub, 256, 56);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
  ctx.fillText(text, 256, 114);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPlantCanopyMesh(
  style: CanopyStyle,
  leafColorHex: number,
  accentColorHex: number,
  stemMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const sprout = new THREE.Group();
  const mainLeafMat = new THREE.MeshStandardMaterial({
    color: leafColorHex,
    roughness: 0.48,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const accentLeafMat = new THREE.MeshStandardMaterial({
    color: accentColorHex,
    roughness: 0.44,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  disposables.push(mainLeafMat, accentLeafMat);

  if (style === 'upright') {
    for (let s = 0; s < 5; s++) {
      const shoot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.004, 0.007, 0.16, 7),
        s % 2 === 0 ? mainLeafMat : accentLeafMat
      );
      const ang = (s / 5) * Math.PI * 2;
      shoot.position.set(Math.cos(ang) * 0.012, 0.08, Math.sin(ang) * 0.012);
      shoot.rotation.z = Math.cos(ang) * 0.14;
      shoot.rotation.x = Math.sin(ang) * 0.14;
      sprout.add(shoot);
    }
    return sprout;
  }

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.12, 8), stemMat);
  stem.position.y = 0.06;
  sprout.add(stem);

  const leafGeom = new THREE.SphereGeometry(style === 'broad' ? 0.042 : 0.032, 9, 7);
  leafGeom.scale(style === 'broad' ? 1.25 : 1.0, 0.24, style === 'rosette' ? 1.35 : 1.55);
  disposables.push(leafGeom);

  const count = style === 'rosette' ? 8 : 6;
  for (let l = 0; l < count; l++) {
    const pivot = new THREE.Group();
    const tier = Math.floor(l / 2);
    pivot.position.y = 0.028 + tier * 0.026;
    pivot.rotation.y = l * 1.95;

    const leaf = new THREE.Mesh(leafGeom, l % 2 === 0 ? mainLeafMat : accentLeafMat);
    leaf.position.set(0, 0.006, style === 'rosette' ? 0.032 : 0.042);
    leaf.rotation.x = style === 'rosette' ? 0.25 : 0.42 - tier * 0.08;
    pivot.add(leaf);
    sprout.add(pivot);
  }

  return sprout;
}

export function buildGardenYard(
  mats: WorkshopMaterials,
  maxAnisotropy = 4,
  sponsorController?: DynamicSponsorController
): GardenYardHandle {
  const group = new THREE.Group();
  const colliders: AABB[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  const signage = buildGardenSignage(maxAnisotropy, mats, sponsorController);
  group.add(signage.group);
  disposables.push({ dispose: signage.dispose });

  const weatherFx = createWeatherFxSystem();
  group.add(weatherFx.group);
  disposables.push({ dispose: weatherFx.dispose });

  const horizon = createHorizonBackdrop();
  group.add(horizon.group);
  disposables.push({ dispose: horizon.dispose });

  // 1. Stone Courtyard Patio + Perimeter Grass Borders
  const patioMat = new THREE.MeshStandardMaterial({
    color: 0xb8b2a6,
    roughness: 0.86,
    metalness: 0.02,
  });
  const grassMat = new THREE.MeshStandardMaterial({
    color: 0x4f7f45,
    roughness: 0.92,
    metalness: 0.0,
  });
  const fenceWoodMat = new THREE.MeshStandardMaterial({
    color: 0x7c5838,
    roughness: 0.78,
    metalness: 0.02,
  });
  const emptyBracketMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.5,
  });
  const jojoGreenMat = new THREE.MeshStandardMaterial({
    color: 0x1b5e36,
    roughness: 0.46,
    metalness: 0.08,
  });
  const shadeNetMat = new THREE.MeshStandardMaterial({
    color: 0x0f2d1f,
    roughness: 0.88,
    metalness: 0.0,
    transparent: true,
    opacity: 0.62,
    side: THREE.DoubleSide,
  });
  const weatherDomeMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.95,
    roughness: 0.28,
  });
  const harvestRingMat = new THREE.MeshBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
  });
  const drainPortMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  disposables.push(
    patioMat,
    grassMat,
    fenceWoodMat,
    emptyBracketMat,
    jojoGreenMat,
    shadeNetMat,
    weatherDomeMat,
    harvestRingMat,
    drainPortMat
  );

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(34, 34), grassMat);
  ground.rotation.x = -Math.PI * 0.5;
  ground.position.y = -0.01;
  ground.receiveShadow = true;
  group.add(ground);

  const patio = new THREE.Mesh(new THREE.BoxGeometry(13.8, 0.04, 13.8), patioMat);
  patio.position.set(0, 0.01, -0.1);
  patio.receiveShadow = true;
  group.add(patio);

  // Wooden Garden Perimeter Fence (North, West, East)
  const addFencePanel = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), fenceWoodMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
  };
  addFencePanel(14.0, 1.85, 0.14, 0, 0.925, -6.95);
  addFencePanel(0.14, 1.85, 14.0, -6.88, 0.925, -0.1);
  addFencePanel(0.14, 1.85, 14.0, 6.88, 0.925, -0.1);

  // Raised planter border greenery along North fence
  addFencePanel(11.6, 0.36, 0.75, 0, 0.18, -6.45);
  for (let i = 0; i < 13; i++) {
    const shrub = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.28 + (i % 3) * 0.07, 1),
      i % 2 === 0 ? mats.leafMat : mats.leafLightMat
    );
    shrub.position.set(-5.2 + i * 0.86, 0.52, -6.45);
    shrub.castShadow = true;
    group.add(shrub);
  }

  // 2. South Fence & Walk-Through Doors: Door 1 Kitchen (-4.0) & Door 3 Compost (+1.6)
  addFencePanel(14.0, 3.0, 0.2, 0, 1.5, 6.8);

  const buildGardenSouthDoor = (
    xPos: number,
    title: string,
    sub: string,
    accentHex: string,
    portalHex: number,
    glassMat: THREE.Material
  ): THREE.Group => {
    const dGroup = new THREE.Group();
    dGroup.position.set(xPos, 0, 6.72);

    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.34, 0.26), mats.cabinetDarkMat);
    frameL.position.set(-0.62, 1.17, 0.04);
    dGroup.add(frameL);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.34, 0.26), mats.cabinetDarkMat);
    frameR.position.set(0.62, 1.17, 0.04);
    dGroup.add(frameR);
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.26), mats.cabinetDarkMat);
    frameTop.position.set(0, 2.27, 0.04);
    dGroup.add(frameTop);

    const leafPivot = new THREE.Group();
    leafPivot.position.set(-0.56, 0, 0);
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.18, 0.08), mats.cabinetMat);
    doorPanel.position.set(0.56, 1.12, 0);
    leafPivot.add(doorPanel);

    const doorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.15, 0.09), glassMat);
    doorGlass.position.set(0.56, 1.48, 0);
    leafPivot.add(doorGlass);

    const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.08), mats.brassMat);
    doorHandle.position.set(0.98, 1.05, -0.06);
    leafPivot.add(doorHandle);
    dGroup.add(leafPivot);

    const signTex = createGardenSignTexture(title, sub, accentHex);
    disposables.push(signTex);
    const signMat = new THREE.MeshBasicMaterial({ map: signTex });
    disposables.push(signMat);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.38), signMat);
    sign.position.set(0, 2.6, -0.05);
    sign.rotation.y = Math.PI;
    dGroup.add(sign);

    const beacon = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.4, 28),
      new THREE.MeshBasicMaterial({ color: portalHex, side: THREE.DoubleSide })
    );
    beacon.rotation.x = -Math.PI * 0.5;
    beacon.position.set(0, 0.04, -0.52);
    dGroup.add(beacon);
    disposables.push(beacon.material as THREE.Material);

    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(1.16, 0.56),
      new THREE.MeshBasicMaterial({
        color: portalHex,
        transparent: true,
        opacity: 0.32,
        side: THREE.DoubleSide,
      })
    );
    pad.rotation.x = -Math.PI * 0.5;
    pad.position.set(0, 0.035, -0.36);
    dGroup.add(pad);
    disposables.push(pad.material as THREE.Material);

    group.add(dGroup);
    return leafPivot;
  };

  const kitchenDoorPivot = buildGardenSouthDoor(
    -4.0,
    'DOOR 1 · KITCHEN',
    'WALK THROUGH →',
    '#38bdf8',
    0x38bdf8,
    mats.pvcAcrylicWindowMat
  );
  const compostDoorPivot = buildGardenSouthDoor(
    1.6,
    'DOOR 3 · COMPOST',
    'WALK THROUGH →',
    '#fbbf24',
    0xfbbf24,
    mats.leafMat
  );

  // East Fence Walk-Through Portal -> Door 4: Solar & PVC Workshop (x = 6.78, z = 2.4)
  const solarDoorGroup = new THREE.Group();
  solarDoorGroup.position.set(6.78, 0, 2.4);
  solarDoorGroup.rotation.y = -Math.PI * 0.5;
  group.add(solarDoorGroup);

  const sFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.34, 0.26), mats.cabinetDarkMat);
  sFrameL.position.set(-0.62, 1.17, 0.04);
  solarDoorGroup.add(sFrameL);
  const sFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.34, 0.26), mats.cabinetDarkMat);
  sFrameR.position.set(0.62, 1.17, 0.04);
  solarDoorGroup.add(sFrameR);
  const sFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.26), mats.cabinetDarkMat);
  sFrameTop.position.set(0, 2.27, 0.04);
  solarDoorGroup.add(sFrameTop);

  const solarDoorPivot = new THREE.Group();
  solarDoorPivot.position.set(-0.56, 0, 0);
  const sDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.18, 0.08), mats.cabinetMat);
  sDoorPanel.position.set(0.56, 1.12, 0);
  solarDoorPivot.add(sDoorPanel);
  const sDoorGlass = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.15, 0.09), mats.pvcAcrylicWindowMat);
  sDoorGlass.position.set(0.56, 1.48, 0);
  solarDoorPivot.add(sDoorGlass);
  const sDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.08), mats.brassMat);
  sDoorHandle.position.set(0.98, 1.05, -0.06);
  solarDoorPivot.add(sDoorHandle);
  solarDoorGroup.add(solarDoorPivot);

  const sSignTex = createGardenSignTexture('DOOR 4 · SOLAR LAB', 'WALK THROUGH →', '#facc15');
  disposables.push(sSignTex);
  const sSignMat = new THREE.MeshBasicMaterial({ map: sSignTex });
  disposables.push(sSignMat);
  const sSign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.38), sSignMat);
  sSign.position.set(0, 2.6, -0.05);
  sSign.rotation.y = Math.PI;
  solarDoorGroup.add(sSign);

  const solarWarningRingMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  disposables.push(solarWarningRingMat);
  const solarBeacon = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 28), solarWarningRingMat);
  solarBeacon.rotation.x = -Math.PI * 0.5;
  solarBeacon.position.set(0, 0.04, -0.52);
  solarDoorGroup.add(solarBeacon);

  const solarPadMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
  });
  disposables.push(solarPadMat);
  const solarPad = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.56), solarPadMat);
  solarPad.rotation.x = -Math.PI * 0.5;
  solarPad.position.set(0, 0.035, -0.36);
  solarDoorGroup.add(solarPad);

  const solarAlertFrameMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0,
  });
  disposables.push(solarAlertFrameMat);
  const solarAlertFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.38, 0.06), solarAlertFrameMat);
  solarAlertFrame.position.set(0, 1.19, -0.06);
  solarAlertFrame.visible = false;
  solarDoorGroup.add(solarAlertFrame);

  let solarWarningActive = false;

  // West Fence Walk-Through Portal -> Door 5: Bio Lab (x = -6.78, z = 3.2)
  const bioDoorGroup = new THREE.Group();
  bioDoorGroup.position.set(-6.78, 0, 3.2);
  bioDoorGroup.rotation.y = Math.PI * 0.5;
  group.add(bioDoorGroup);

  const bFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.34, 0.26), mats.cabinetDarkMat);
  bFrameL.position.set(-0.62, 1.17, 0.04);
  bioDoorGroup.add(bFrameL);
  const bFrameR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.34, 0.26), mats.cabinetDarkMat);
  bFrameR.position.set(0.62, 1.17, 0.04);
  bioDoorGroup.add(bFrameR);
  const bFrameTop = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.26), mats.cabinetDarkMat);
  bFrameTop.position.set(0, 2.27, 0.04);
  bioDoorGroup.add(bFrameTop);

  const bioLabDoorPivot = new THREE.Group();
  bioLabDoorPivot.position.set(-0.56, 0, 0);
  const bDoorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.18, 0.08), mats.cabinetMat);
  bDoorPanel.position.set(0.56, 1.12, 0);
  bioLabDoorPivot.add(bDoorPanel);
  const bDoorGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 1.15, 0.09),
    mats.pvcAcrylicWindowMat
  );
  bDoorGlass.position.set(0.56, 1.48, 0);
  bioLabDoorPivot.add(bDoorGlass);
  const bDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.08), mats.brassMat);
  bDoorHandle.position.set(0.98, 1.05, -0.06);
  bioLabDoorPivot.add(bDoorHandle);
  bioDoorGroup.add(bioLabDoorPivot);

  const bSignTex = createGardenSignTexture('DOOR 5 · BIO LAB', 'NATURAL REMEDIES →', '#2dd4bf');
  disposables.push(bSignTex);
  const bSignMat = new THREE.MeshBasicMaterial({ map: bSignTex });
  disposables.push(bSignMat);
  const bSign = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.38), bSignMat);
  bSign.position.set(0, 2.6, -0.05);
  bSign.rotation.y = Math.PI;
  bioDoorGroup.add(bSign);

  const bioBeaconMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.9,
    side: THREE.DoubleSide,
  });
  disposables.push(bioBeaconMat);
  const bioBeacon = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.44, 28), bioBeaconMat);
  bioBeacon.rotation.x = -Math.PI * 0.5;
  bioBeacon.position.set(0, 0.04, -0.52);
  bioDoorGroup.add(bioBeacon);

  const bioPadMat = new THREE.MeshBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0.32,
    side: THREE.DoubleSide,
  });
  disposables.push(bioPadMat);
  const bioPad = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.56), bioPadMat);
  bioPad.rotation.x = -Math.PI * 0.5;
  bioPad.position.set(0, 0.035, -0.36);
  bioDoorGroup.add(bioPad);

  // 3. Craftable JoJo Rainwater Harvesting Tank Station (x = 4.5, z = -4.4)
  const jojoRoot = new THREE.Group();
  jojoRoot.position.set(4.5, 0.03, -4.4);
  group.add(jojoRoot);
  colliders.push({ minX: 3.85, maxX: 5.15, minZ: -5.05, maxZ: -3.75 });

  const jojoPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.1, 24), patioMat);
  jojoPlinth.position.y = 0.05;
  jojoPlinth.receiveShadow = true;
  jojoRoot.add(jojoPlinth);

  const jojoGhost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.46, 0.46, 1.24, 20, 1, true),
    emptyBracketMat
  );
  jojoGhost.position.y = 0.72;
  jojoRoot.add(jojoGhost);

  const jojoInstalledGroup = new THREE.Group();
  jojoRoot.add(jojoInstalledGroup);

  const jojoBody = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.47, 1.24, 24), jojoGreenMat);
  jojoBody.position.y = 0.72;
  jojoBody.castShadow = true;
  jojoBody.receiveShadow = true;
  jojoInstalledGroup.add(jojoBody);

  // Ribbed horizontal rings typical of South African JoJo tanks
  [0.34, 0.62, 0.9, 1.18].forEach((ry) => {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.468, 0.015, 8, 28), jojoGreenMat);
    rib.rotation.x = Math.PI * 0.5;
    rib.position.y = ry;
    jojoInstalledGroup.add(rib);
  });

  const jojoLid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.06, 18), mats.darkMetalMat);
  jojoLid.position.set(0, 1.36, 0);
  jojoInstalledGroup.add(jojoLid);

  // Brass bottom tap facing forward/left
  const jojoTap = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.14, 10), mats.brassMat);
  jojoTap.rotation.x = Math.PI * 0.5;
  jojoTap.position.set(0, 0.24, 0.5);
  jojoInstalledGroup.add(jojoTap);

  // Clear vertical sight-gauge water column on the front of the JoJo tank
  const gaugeTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.024, 1.0, 12, 1, true),
    mats.pvcAcrylicWindowMat
  );
  gaugeTube.position.set(-0.22, 0.72, 0.47);
  jojoInstalledGroup.add(gaugeTube);

  const gaugeWaterPivot = new THREE.Group();
  gaugeWaterPivot.position.set(-0.22, 0.22, 0.47);
  const gaugeWaterBar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.98, 12),
    mats.waterMat
  );
  gaugeWaterBar.position.y = 0.49;
  gaugeWaterPivot.add(gaugeWaterBar);
  jojoInstalledGroup.add(gaugeWaterPivot);

  if (sponsorController) {
    const jojoTopPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'garden_jojo',
      width: 0.92,
      height: 0.3,
      mats,
      maxAnisotropy,
      disposables,
    });
    jojoTopPlaque.position.set(0, 1.58, 0);
    jojoRoot.add(jojoTopPlaque);

    const jojoChestPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'garden_jojo',
      width: 0.56,
      height: 0.22,
      mats,
      maxAnisotropy,
      disposables,
    });
    jojoChestPlaque.position.set(0.14, 0.78, 0.48);
    jojoInstalledGroup.add(jojoChestPlaque);
  } else {
    const jojoSignTex = createGardenSignTexture('JOJO TANK', 'RAINWATER HARVEST', '#38bdf8');
    disposables.push(jojoSignTex);
    const jojoSignMat = new THREE.MeshBasicMaterial({ map: jojoSignTex });
    disposables.push(jojoSignMat);
    const jojoSign = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.27), jojoSignMat);
    jojoSign.position.set(0, 1.56, 0);
    jojoRoot.add(jojoSign);
  }

  // 4. Solar El Niño Weather Forecast Mast (x = 0, z = -4.6)
  const weatherRoot = new THREE.Group();
  weatherRoot.position.set(0, 0.03, -4.6);
  group.add(weatherRoot);
  colliders.push({ minX: -0.45, maxX: 0.45, minZ: -5.05, maxZ: -4.15 });

  const weatherPost = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 1.85, 12), mats.stainlessMat);
  weatherPost.position.y = 0.925;
  weatherPost.castShadow = true;
  weatherRoot.add(weatherPost);

  const weatherBase = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.08, 16), mats.darkMetalMat);
  weatherBase.position.y = 0.04;
  weatherRoot.add(weatherBase);

  const solarPanel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.28), mats.cabinetDarkMat);
  solarPanel.position.set(0, 1.48, 0.14);
  solarPanel.rotation.x = 0.45;
  weatherRoot.add(solarPanel);

  const weatherDome = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), weatherDomeMat);
  weatherDome.position.set(0, 1.9, 0);
  weatherRoot.add(weatherDome);

  const anemometerGroup = new THREE.Group();
  anemometerGroup.position.set(0, 2.04, 0);
  for (let a = 0; a < 3; a++) {
    const arm = new THREE.Group();
    arm.rotation.y = (a * Math.PI * 2) / 3;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), mats.chromeMat);
    rod.rotation.z = Math.PI * 0.5;
    rod.position.x = 0.09;
    arm.add(rod);
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 8), mats.brassMat);
    cup.position.x = 0.18;
    arm.add(cup);
    anemometerGroup.add(arm);
  }
  weatherRoot.add(anemometerGroup);

  if (sponsorController) {
    const weatherPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'garden_weather_mast',
      width: 0.94,
      height: 0.3,
      mats,
      maxAnisotropy,
      disposables,
    });
    weatherPlaque.position.set(0, 1.15, 0.06);
    weatherRoot.add(weatherPlaque);
  } else {
    const weatherSignTex = createGardenSignTexture('EL NIÑO RADAR', 'FORECAST STATION', '#fbbf24');
    disposables.push(weatherSignTex);
    const weatherSignMat = new THREE.MeshBasicMaterial({ map: weatherSignTex });
    disposables.push(weatherSignMat);
    const weatherSign = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.28), weatherSignMat);
    weatherSign.position.set(0, 1.15, 0.06);
    weatherRoot.add(weatherSign);
  }

  // 5. Centerpiece Modular Horizontal Hydroponic Pipe Rack (at x = 2.2, z = -1.2)
  const rackRoot = new THREE.Group();
  rackRoot.position.set(2.2, 0.03, -1.2);
  group.add(rackRoot);
  colliders.push({ minX: 1.05, maxX: 3.35, minZ: -1.95, maxZ: -0.45 });

  const rackBeacon = new THREE.Mesh(
    new THREE.RingGeometry(1.18, 1.26, 36),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  rackBeacon.rotation.x = -Math.PI * 0.5;
  rackBeacon.position.set(0, 0.02, 0.15);
  rackRoot.add(rackBeacon);
  disposables.push(rackBeacon.material as THREE.Material);

  if (sponsorController) {
    // Windbreak & Storm Defense Kit sign beside the rack
    const kitPost = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.028, 0.96, 8),
      mats.darkMetalMat
    );
    kitPost.position.set(1.36, 0.48, 0.05);
    rackRoot.add(kitPost);

    const stormKitPlaque = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'garden_storm_kit',
      width: 0.72,
      height: 0.26,
      mats,
      maxAnisotropy,
      disposables,
    });
    stormKitPlaque.position.set(1.36, 0.96, 0.07);
    rackRoot.add(stormKitPlaque);
  }

  // Windbreak Netting Screen Group & Storm Brace + Rain Diverter Group
  const windbreakGroup = new THREE.Group();
  const windbreakNetMat = new THREE.MeshStandardMaterial({
    color: 0x166534,
    roughness: 0.85,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
  });
  disposables.push(windbreakNetMat);
  [
    [-1.18, 0.65, -0.12],
    [1.18, 0.65, -0.12],
    [-1.18, 0.65, -0.82],
    [1.18, 0.65, -0.82],
  ].forEach(([px, py, pz]) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 1.35, 8), mats.stainlessMat);
    pole.position.set(px, py, pz);
    windbreakGroup.add(pole);
  });
  // Side & rear woven windbreak panels
  const leftScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.18), windbreakNetMat);
  leftScreen.position.set(-1.18, 0.66, -0.47);
  leftScreen.rotation.y = Math.PI * 0.5;
  windbreakGroup.add(leftScreen);

  const rightScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 1.18), windbreakNetMat);
  rightScreen.position.set(1.18, 0.66, -0.47);
  rightScreen.rotation.y = Math.PI * 0.5;
  windbreakGroup.add(rightScreen);

  const backScreen = new THREE.Mesh(new THREE.PlaneGeometry(2.36, 1.18), windbreakNetMat);
  backScreen.position.set(0, 0.66, -0.82);
  windbreakGroup.add(backScreen);

  windbreakGroup.visible = false;
  rackRoot.add(windbreakGroup);

  const stormBraceGroup = new THREE.Group();
  [
    [-0.96, 0.42, 0.46, -0.38, 0.46],
    [0.96, 0.42, 0.46, 0.38, 0.46],
    [-0.96, 0.42, -0.58, -0.38, -0.58],
    [0.96, 0.42, -0.58, 0.38, -0.58],
  ].forEach(([gx, gy, gz, rotZ, _unused]) => {
    const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.16, 8), mats.brassMat);
    peg.position.set(gx, 0.08, gz);
    stormBraceGroup.add(peg);
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.94, 6), mats.stainlessMat);
    strap.position.set(gx * 0.85, gy, gz * 0.72);
    strap.rotation.z = rotZ;
    stormBraceGroup.add(strap);
  });
  // JoJo Tank Rainwater Gutter Diverter Pipe running overhead into JoJo Lid
  const gutterPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.65, 10), mats.pvcMat);
  gutterPipe.position.set(1.38, 1.48, -0.45);
  gutterPipe.rotation.z = 0.22;
  gutterPipe.rotation.y = -0.48;
  stormBraceGroup.add(gutterPipe);

  stormBraceGroup.visible = false;
  rackRoot.add(stormBraceGroup);

  // Persistent sponsor plaque objects stored separately from clearDynamicRack disposal
  const rackCrownPlaque = sponsorController
    ? createPropBrandPlaque({
        controller: sponsorController,
        slotId: 'garden_rack',
        width: 1.12,
        height: 0.32,
        mats,
        maxAnisotropy,
        disposables,
      })
    : null;
  if (rackCrownPlaque) {
    rackCrownPlaque.position.set(0, 1.38, -0.11);
    rackRoot.add(rackCrownPlaque);
  }

  const shadePlaque = sponsorController
    ? createPropBrandPlaque({
        controller: sponsorController,
        slotId: 'garden_shade_cloth',
        width: 1.18,
        height: 0.24,
        mats,
        maxAnisotropy,
        disposables,
      })
    : null;
  if (shadePlaque) {
    shadePlaque.visible = false;
    rackRoot.add(shadePlaque);
  }

  const dynamicRackGroup = new THREE.Group();
  rackRoot.add(dynamicRackGroup);

  // --------------------------------------------------------------------------
  // 5b. In-World 3D 5-Step Rack Assembly Overlay (Uprights, Slats, 3D Drill, Liner)
  // --------------------------------------------------------------------------
  const rackBuildOverlayGroup = new THREE.Group();
  rackBuildOverlayGroup.visible = false;
  rackRoot.add(rackBuildOverlayGroup);

  const bayTargetGroup = new THREE.Group();
  rackBuildOverlayGroup.add(bayTargetGroup);

  // Small 3D Material Sample Caddy beside the rack during Step 1
  const swatchCaddy = new THREE.Group();
  swatchCaddy.position.set(-1.32, 0, -0.05);
  swatchCaddy.visible = false;
  const caddyPost = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.038, 0.78, 10), mats.darkMetalMat);
  caddyPost.position.y = 0.39;
  swatchCaddy.add(caddyPost);
  const caddyTray = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.04, 0.28), mats.cabinetDarkMat);
  caddyTray.position.y = 0.79;
  swatchCaddy.add(caddyTray);
  const swatchBlock = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.18), mats.rackReclaimedPvcMat);
  swatchBlock.position.y = 0.855;
  swatchBlock.rotation.y = 0.25;
  swatchCaddy.add(swatchBlock);
  rackBuildOverlayGroup.add(swatchCaddy);

  const rackHitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(rackHitboxMat);

  const makeBullseyeTarget = (
    outerR: number,
    innerR: number,
    hitRadius: number,
    kind: string,
    index: number
  ) => {
    const tg = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
    });
    disposables.push(ringMat, coreMat);

    const ring = new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, 24), ringMat);
    tg.add(ring);
    const core = new THREE.Mesh(new THREE.CircleGeometry(innerR * 0.52, 16), coreMat);
    core.position.z = 0.002;
    tg.add(core);

    const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(hitRadius, 10, 8), rackHitboxMat);
    hitSphere.userData.targetKind = kind;
    hitSphere.userData.targetIndex = index;
    tg.add(hitSphere);

    bayTargetGroup.add(tg);
    return { group: tg, ringMat, coreMat, hitSphere };
  };

  // Step 2: 2 Side Upright targets (Left -0.75, Right +0.75)
  const uprightTargets = [-0.75, 0.75].map((ux, idx) => {
    const t = makeBullseyeTarget(0.088, 0.056, 0.19, 'rack_upright', idx);
    t.group.position.set(ux, -0.02, 0.075);
    return t;
  });

  // Step 3: 3 Horizontal Cross Slat fastener targets spaced across front edge (non-overlapping in Z)
  const SLAT_TARGET_X = [-0.46, 0, 0.46];
  const slatTargets = SLAT_TARGET_X.map((sx, idx) => {
    const t = makeBullseyeTarget(0.072, 0.044, 0.17, 'rack_slat', idx);
    t.group.position.set(sx, -PIPE_RADIUS - 0.014, 0.115);
    t.group.rotation.x = -0.28;
    return t;
  });

  // Step 4a: 4 Cordless Drill drainage hole bullseyes
  const drillTargets = PORT_X_OFFSETS.map((px, idx) => {
    const t = makeBullseyeTarget(0.056, 0.032, 0.135, 'rack_drill', idx);
    t.group.position.set(px, -PIPE_RADIUS + 0.016, 0.058);
    t.group.rotation.x = -Math.PI * 0.28;
    return t;
  });

  // Step 4b: Center Waterproof Liner fit target
  const linerTarget = makeBullseyeTarget(0.115, 0.074, 0.24, 'rack_liner', 0);
  linerTarget.group.position.set(0, -PIPE_RADIUS + 0.028, 0.09);
  linerTarget.group.rotation.x = -0.3;

  // Step 5: Completed Rack Emerald Placement Halo
  const step5HaloMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
  });
  disposables.push(step5HaloMat);
  const step5Halo = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.3, 0.28), step5HaloMat);
  step5HaloMat.wireframe = true;
  step5Halo.position.set(0, -0.02, 0);
  step5Halo.visible = false;
  bayTargetGroup.add(step5Halo);

  // 3D Animated Ratchet / Wrench Tool (Steps 2 & 3)
  const animWrench = new THREE.Group();
  animWrench.visible = false;
  const wHandle = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.22, 0.018), mats.chromeMat);
  wHandle.position.y = 0.11;
  animWrench.add(wHandle);
  const wGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.11, 10), mats.drillBodyMat);
  wGrip.position.y = 0.19;
  animWrench.add(wGrip);
  const wHead = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.038, 12), mats.stainlessMat);
  wHead.rotation.x = Math.PI * 0.5;
  wHead.position.set(0, 0, -0.015);
  animWrench.add(wHead);
  bayTargetGroup.add(animWrench);

  // 3D Animated Cordless Drill (Step 4a - identical styling to Kitchen drill)
  const animRackDrill = new THREE.Group();
  animRackDrill.visible = false;
  const rdBody = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 12), mats.drillBodyMat);
  rdBody.position.y = 0.16;
  animRackDrill.add(rdBody);
  const rdGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.115, 0.046), mats.drillBodyMat);
  rdGrip.position.set(-0.068, 0.15, 0);
  rdGrip.rotation.z = 0.35;
  animRackDrill.add(rdGrip);
  const rdBit = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.065, 14, 1, true), mats.brassMat);
  rdBit.position.y = 0.045;
  animRackDrill.add(rdBit);
  animRackDrill.rotation.x = 0.28;
  bayTargetGroup.add(animRackDrill);

  // 3D Animated Liner Roll (Step 4b)
  const animLinerRoll = new THREE.Group();
  animLinerRoll.visible = false;
  const rollCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.24, 14), mats.rackLinerMat);
  rollCyl.rotation.x = Math.PI * 0.5;
  animLinerRoll.add(rollCyl);
  bayTargetGroup.add(animLinerRoll);

  // 3D Shavings & Spark Burst Particles (Steps 2–4)
  const rackShavingsGroup = new THREE.Group();
  rackShavingsGroup.visible = false;
  bayTargetGroup.add(rackShavingsGroup);
  const rackShavingParticles: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number }> = [];
  for (let i = 0; i < 14; i++) {
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.006, 0.008), mats.brassMat);
    rackShavingsGroup.add(chip);
    rackShavingParticles.push({
      mesh: chip,
      vx: ((i % 5) - 2) * 0.17,
      vy: 0.32 + (i % 3) * 0.15,
      vz: (((i * 3) % 5) - 2) * 0.15,
    });
  }

  let uprightHoldProgress = [0, 0];
  let slatHoldProgress = [0, 0, 0];
  let drillHoldProgress = [0, 0, 0, 0];
  let linerHoldProgress = 0;

  const resetRackBuildToolProgress = () => {
    uprightHoldProgress = [0, 0];
    slatHoldProgress = [0, 0, 0];
    drillHoldProgress = [0, 0, 0, 0];
    linerHoldProgress = 0;
    animWrench.visible = false;
    animRackDrill.visible = false;
    animLinerRoll.visible = false;
    rackShavingsGroup.visible = false;
  };

  // --------------------------------------------------------------------------
  // 5c. Allocated 3-Rack Garden Pods Space (West Patio Bay x = -3.8, z = -1.2)
  // --------------------------------------------------------------------------
  const VERTICAL_SLOT_Z_OFFSETS = [-1.45, 0, 1.45] as const;

  const verticalZoneRoot = new THREE.Group();
  verticalZoneRoot.position.set(-3.8, 0.03, -1.2);
  group.add(verticalZoneRoot);
  colliders.push({ minX: -4.58, maxX: -3.02, minZ: -3.45, maxZ: 1.05 });

  const vDeckMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.78,
    metalness: 0.14,
  });
  const vDeckRimMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.72,
  });
  const vBayRingMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.56,
    side: THREE.DoubleSide,
  });
  const vTowerGhostMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    wireframe: true,
    transparent: true,
    opacity: 0.34,
  });
  const vSignTex = createGardenSignTexture('GARDEN PODS', '3 POD SLOTS · 1-3', '#34d399');
  const vSignMat = new THREE.MeshBasicMaterial({ map: vSignTex });
  disposables.push(vDeckMat, vDeckRimMat, vBayRingMat, vTowerGhostMat, vSignTex, vSignMat);

  const vPlatformSlab = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.055, 4.3), vDeckMat);
  vPlatformSlab.position.set(0, 0.0275, 0);
  vPlatformSlab.receiveShadow = true;
  vPlatformSlab.castShadow = true;
  verticalZoneRoot.add(vPlatformSlab);

  // Subtle emerald perimeter strip along East edge of the 3-rack platform
  const vEastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.062, 4.32), vDeckRimMat);
  vEastCurb.position.set(0.66, 0.031, 0);
  verticalZoneRoot.add(vEastCurb);

  // Zone Header Post on North end of the West patio pad facing East
  const vSignPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.024, 0.028, 1.24, 10),
    mats.darkMetalMat
  );
  vSignPost.position.set(0.55, 0.62, -2.04);
  vSignPost.castShadow = true;
  verticalZoneRoot.add(vSignPost);

  const vSignBoard = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.03), mats.cabinetDarkMat);
  vSignBoard.position.set(0.55, 1.25, -2.04);
  vSignBoard.rotation.y = Math.PI * 0.5;
  verticalZoneRoot.add(vSignBoard);

  const vSignFace = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.23), vSignMat);
  vSignFace.position.set(0.567, 1.25, -2.04);
  vSignFace.rotation.y = Math.PI * 0.5;
  verticalZoneRoot.add(vSignFace);

  // Numbered Bay Rings POD 1 / POD 2 / POD 3 on the deck surface
  VERTICAL_SLOT_Z_OFFSETS.forEach((sz) => {
    const bayRing = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.36, 28), vBayRingMat);
    bayRing.rotation.x = -Math.PI * 0.5;
    bayRing.position.set(0, 0.058, sz);
    verticalZoneRoot.add(bayRing);
  });

  const dynamicVerticalGroup = new THREE.Group();
  verticalZoneRoot.add(dynamicVerticalGroup);

  // In-World 3D Vertical Rack Assembly Overlay (5-step assembly inside selected slot)
  const verticalBuildOverlayGroup = new THREE.Group();
  verticalBuildOverlayGroup.visible = false;
  verticalZoneRoot.add(verticalBuildOverlayGroup);

  const verticalBayTargetGroup = new THREE.Group();
  verticalBayTargetGroup.rotation.y = Math.PI * 0.5;
  verticalBuildOverlayGroup.add(verticalBayTargetGroup);

  const verticalSwatchCaddy = new THREE.Group();
  verticalSwatchCaddy.position.set(0.56, -0.055, 0.16);
  verticalSwatchCaddy.visible = false;
  const vCaddyPost = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.036, 0.72, 10),
    mats.darkMetalMat
  );
  vCaddyPost.position.y = 0.36;
  verticalSwatchCaddy.add(vCaddyPost);
  const vCaddyTray = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.036, 0.26), mats.cabinetDarkMat);
  vCaddyTray.position.y = 0.73;
  verticalSwatchCaddy.add(vCaddyTray);
  const vSwatchBlock = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.085, 0.16),
    mats.rackReclaimedPvcMat
  );
  vSwatchBlock.position.y = 0.79;
  vSwatchBlock.rotation.y = 0.3;
  verticalSwatchCaddy.add(vSwatchBlock);
  verticalBayTargetGroup.add(verticalSwatchCaddy);

  const makeVerticalBullseye = (
    outerR: number,
    innerR: number,
    hitRadius: number,
    kind: string,
    index: number
  ) => {
    const tg = new THREE.Group();
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    disposables.push(ringMat, coreMat);
    tg.add(new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, 24), ringMat));
    const core = new THREE.Mesh(new THREE.CircleGeometry(innerR * 0.52, 16), coreMat);
    core.position.z = 0.002;
    tg.add(core);

    const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(hitRadius, 10, 8), rackHitboxMat);
    hitSphere.userData.targetKind = kind;
    hitSphere.userData.targetIndex = index;
    tg.add(hitSphere);
    verticalBayTargetGroup.add(tg);
    return { group: tg, ringMat, coreMat, hitSphere };
  };

  // Step 2: 2 Base Anchor Rails (Left -0.26, Right +0.26)
  const vBaseRailTargets = [-0.26, 0.26].map((bx, idx) => {
    const t = makeVerticalBullseye(0.08, 0.05, 0.18, 'vrack_base', idx);
    t.group.position.set(bx, 0.08, 0.26);
    t.group.rotation.x = -0.18;
    return t;
  });

  // Step 3: 2 Rear Spine Upright & Collar Brace Bolts
  const vCollarBraceTargets = [-0.19, 0.19].map((cx, idx) => {
    const t = makeVerticalBullseye(0.075, 0.046, 0.18, 'vrack_collar', idx);
    t.group.position.set(cx, 0.72, 0.12);
    return t;
  });

  // Step 4a: 2 Cordless Drill Base Anchor Holes
  const vDrillTargets = [-0.22, 0.22].map((dx, idx) => {
    const t = makeVerticalBullseye(0.06, 0.036, 0.15, 'vrack_drill', idx);
    t.group.position.set(dx, 0.065, 0.27);
    t.group.rotation.x = -0.35;
    return t;
  });

  // Step 4b: 1 Sump Drip Tray Liner Fit Target
  const vTrayTarget = makeVerticalBullseye(0.105, 0.068, 0.22, 'vrack_tray', 0);
  vTrayTarget.group.position.set(0, 0.095, 0.22);
  vTrayTarget.group.rotation.x = -0.28;

  // Step 5: Completed Vertical Rack Placement Halo
  const vStep5HaloMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.72,
    wireframe: true,
    side: THREE.DoubleSide,
  });
  disposables.push(vStep5HaloMat);
  const vStep5Halo = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.96, 0.62), vStep5HaloMat);
  vStep5Halo.position.set(0, 0.48, 0);
  vStep5Halo.visible = false;
  verticalBayTargetGroup.add(vStep5Halo);

  // Vertical Rack Animated Tools
  const vAnimWrench = new THREE.Group();
  vAnimWrench.visible = false;
  const vwHandle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.2, 0.016), mats.chromeMat);
  vwHandle.position.y = 0.1;
  vAnimWrench.add(vwHandle);
  const vwGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.1, 10), mats.drillBodyMat);
  vwGrip.position.y = 0.17;
  vAnimWrench.add(vwGrip);
  const vwHead = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.035, 12), mats.stainlessMat);
  vwHead.rotation.x = Math.PI * 0.5;
  vwHead.position.set(0, 0, -0.014);
  vAnimWrench.add(vwHead);
  verticalBayTargetGroup.add(vAnimWrench);

  const vAnimDrill = new THREE.Group();
  vAnimDrill.visible = false;
  const vrdBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.15, 12), mats.drillBodyMat);
  vrdBody.position.y = 0.15;
  vAnimDrill.add(vrdBody);
  const vrdGrip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.11, 0.044), mats.drillBodyMat);
  vrdGrip.position.set(-0.064, 0.14, 0);
  vrdGrip.rotation.z = 0.35;
  vAnimDrill.add(vrdGrip);
  const vrdBit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.06, 14, 1, true),
    mats.brassMat
  );
  vrdBit.position.y = 0.042;
  vAnimDrill.add(vrdBit);
  vAnimDrill.rotation.x = 0.32;
  verticalBayTargetGroup.add(vAnimDrill);

  const vAnimTrayRoll = new THREE.Group();
  vAnimTrayRoll.visible = false;
  const vRollCyl = new THREE.Mesh(
    new THREE.CylinderGeometry(0.036, 0.036, 0.22, 14),
    mats.rackLinerMat
  );
  vRollCyl.rotation.x = Math.PI * 0.5;
  vAnimTrayRoll.add(vRollCyl);
  verticalBayTargetGroup.add(vAnimTrayRoll);

  const vShavingsGroup = new THREE.Group();
  vShavingsGroup.visible = false;
  verticalBayTargetGroup.add(vShavingsGroup);
  const vShavingParticles: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number }> = [];
  for (let i = 0; i < 12; i++) {
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.006, 0.008), mats.brassMat);
    vShavingsGroup.add(chip);
    vShavingParticles.push({
      mesh: chip,
      vx: ((i % 4) - 1.5) * 0.16,
      vy: 0.3 + (i % 3) * 0.14,
      vz: (((i * 3) % 4) - 1.5) * 0.16,
    });
  }

  let vBaseRailHoldProgress = [0, 0];
  let vCollarBraceHoldProgress = [0, 0];
  let vDrillHoldProgress = [0, 0];
  let vTrayHoldProgress = 0;

  const resetVerticalRackBuildToolProgress = () => {
    vBaseRailHoldProgress = [0, 0];
    vCollarBraceHoldProgress = [0, 0];
    vDrillHoldProgress = [0, 0];
    vTrayHoldProgress = 0;
    vAnimWrench.visible = false;
    vAnimDrill.visible = false;
    vAnimTrayRoll.visible = false;
    vShavingsGroup.visible = false;
  };

  interface VerticalTowerRuntimeVisual {
    slot: VerticalTowerRackSlot;
    pod: GardenPodSlot | null;
    waterGroup: THREE.Group;
    sprouts: THREE.Group[];
    pulses: THREE.Mesh[];
    harvestRing: THREE.Mesh;
    alertRing?: THREE.Mesh;
  }

  let verticalTowerVisuals: VerticalTowerRuntimeVisual[] = [];
  let dynamicVerticalDisposables: Array<{ dispose: () => void }> = [];
  let cachedVerticalSig = '';

  const clearDynamicVerticalRacks = () => {
    while (dynamicVerticalGroup.children.length > 0) {
      const child = dynamicVerticalGroup.children[0];
      dynamicVerticalGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    }
    dynamicVerticalDisposables.forEach((d) => d.dispose());
    dynamicVerticalDisposables = [];
    verticalTowerVisuals = [];
  };

  interface TierRuntimeVisual {
    tier: TierSaveState;
    waterGroup: THREE.Group;
    sprouts: THREE.Group[];
    pulses: THREE.Mesh[];
    harvestRing: THREE.Mesh;
  }

  let tierVisuals: TierRuntimeVisual[] = [];
  let cachedRackSig = '';
  let activeWeatherMode: WeatherMode = 'normal';
  let activeShadeCloth = false;
  let activeWindbreak = false;
  let activeStormBrace = false;

  const clearDynamicRack = () => {
    while (dynamicRackGroup.children.length > 0) {
      const child = dynamicRackGroup.children[0];
      dynamicRackGroup.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
        }
      });
    }
    tierVisuals = [];
  };

  const resolveRackFrameMat = (materialId: RackMaterialId): THREE.Material => {
    switch (materialId) {
      case 'reclaimed_pvc':
        return mats.rackReclaimedPvcMat;
      case 'pallet_wood':
        return mats.rackPalletWoodMat;
      case 'scrap_metal':
        return mats.rackScrapMetalMat;
      case 'upcycled_hdpe':
        return mats.rackUpcycledHdpeMat;
      case 'standard_pvc':
        return mats.rackStandardPvcMat;
      case 'standard_timber':
        return mats.rackStandardTimberMat;
      default:
        return mats.darkMetalMat;
    }
  };

  const setGardenState = (
    rackSize: number,
    tiers: TierSaveState[],
    cutawayMode: boolean,
    resilience?: GardenResilienceState,
    builtRacks?: BuiltRackRecord[],
    rackBuildSession?: RackBuildSessionState | null,
    verticalRacks?: VerticalTowerRackSlot[],
    verticalBuildSession?: VerticalRackBuildSessionState | null,
    gardenPods?: GardenPodSlot[]
  ) => {
    const clampedSize = Math.max(1, Math.min(6, rackSize));
    const jojoInstalled = resilience?.jojoInstalled ?? false;
    const jojoLitres = resilience?.jojoLitres ?? 18;
    const jojoCapacity = resilience?.jojoCapacity ?? 60;
    const shadeClothInstalled = resilience?.shadeClothInstalled ?? false;
    const windbreakInstalled = resilience?.windbreakInstalled ?? false;
    const stormBraceInstalled = resilience?.stormBraceInstalled ?? false;
    const weatherMode = resilience?.weatherMode ?? 'normal';

    activeWeatherMode = weatherMode;
    activeShadeCloth = shadeClothInstalled;
    activeWindbreak = windbreakInstalled;
    activeStormBrace = stormBraceInstalled;

    windbreakGroup.visible = windbreakInstalled;
    stormBraceGroup.visible = stormBraceInstalled;

    // Update live JoJo tank visibility & sight gauge without rebuilding the rack
    jojoGhost.visible = !jojoInstalled;
    jojoInstalledGroup.visible = jojoInstalled;
    const fillRatio = Math.max(0.04, Math.min(1, jojoLitres / Math.max(1, jojoCapacity)));
    gaugeWaterPivot.visible = jojoLitres > 0;
    gaugeWaterPivot.scale.y = fillRatio;

    // Update solar weather beacon color
    if (weatherMode === 'heatwave') {
      weatherDomeMat.color.setHex(0xef4444);
      weatherDomeMat.emissive.setHex(0xdc2626);
    } else if (weatherMode === 'elnino_watch' || weatherMode === 'windy') {
      weatherDomeMat.color.setHex(0xf59e0b);
      weatherDomeMat.emissive.setHex(0xd97706);
    } else if (weatherMode === 'rain_storm') {
      weatherDomeMat.color.setHex(0x38bdf8);
      weatherDomeMat.emissive.setHex(0x0284c7);
    } else {
      weatherDomeMat.color.setHex(0x10b981);
      weatherDomeMat.emissive.setHex(0x059669);
    }

    const topHeightPreview = 0.45 + (clampedSize - 1) * 0.31 + 0.25;
    if (rackCrownPlaque) {
      rackCrownPlaque.position.set(0, topHeightPreview + 0.12, -0.11);
    }
    if (shadePlaque) {
      shadePlaque.visible = shadeClothInstalled;
      shadePlaque.position.set(0, topHeightPreview + 0.34, 0.51);
    }

    // Update persistent 3D Assembly Overlay & target visibility
    const activeIdx = rackBuildSession?.activeRackIndex ?? null;
    if (activeIdx !== null && activeIdx >= 0 && activeIdx < clampedSize && rackBuildSession) {
      const ty = 0.4 + activeIdx * 0.31;
      const tz = 0.24 - activeIdx * 0.095;
      rackBuildOverlayGroup.visible = true;
      bayTargetGroup.position.set(0, ty, tz);

      swatchCaddy.visible = rackBuildSession.step === 1;
      swatchBlock.material = resolveRackFrameMat(
        rackBuildSession.materialId
      ) as THREE.MeshStandardMaterial;

      const s = rackBuildSession.step;
      uprightTargets.forEach((t, idx) => {
        t.group.visible = s === 2 && !rackBuildSession.uprightsDone[idx];
      });
      slatTargets.forEach((t, idx) => {
        t.group.visible = s === 3 && !rackBuildSession.slatsDone[idx];
      });
      const allDrainsDone = rackBuildSession.drainsDone.every(Boolean);
      drillTargets.forEach((t, idx) => {
        t.group.visible = s === 4 && !rackBuildSession.drainsDone[idx];
      });
      linerTarget.group.visible = s === 4 && allDrainsDone && !rackBuildSession.linerDone;
      step5Halo.visible = s === 5;
    } else {
      rackBuildOverlayGroup.visible = false;
      swatchCaddy.visible = false;
      step5Halo.visible = false;
    }

    const builtMap = new Map<number, BuiltRackRecord>();
    if (Array.isArray(builtRacks)) {
      builtRacks.forEach((b) => builtMap.set(b.rackIndex, b));
    }

    const sig = JSON.stringify({
      clampedSize,
      cutawayMode,
      shadeClothInstalled,
      built: Array.from({ length: clampedSize }, (_, idx) => builtMap.get(idx)?.materialId ?? 'unbuilt'),
      buildSession:
        activeIdx !== null && rackBuildSession
          ? {
              i: activeIdx,
              s: rackBuildSession.step,
              m: rackBuildSession.materialId,
              u: rackBuildSession.uprightsDone,
              sl: rackBuildSession.slatsDone,
              d: rackBuildSession.drainsDone,
              l: rackBuildSession.linerDone,
            }
          : null,
      tiers: tiers.map((t) => ({
        i: t.tierIndex,
        p: t.pipeInstalled,
        c: t.cropId,
        w: t.wateredAtMs !== null,
      })),
    });

    if (sig === cachedRackSig) {
      const byTierIndex = new Map<number, TierSaveState>();
      tiers.forEach((t) => byTierIndex.set(t.tierIndex, t));
      tierVisuals.forEach((tv) => {
        const updated = byTierIndex.get(tv.tier.tierIndex);
        if (updated) {
          tv.tier = updated;
        }
      });
    } else {
      cachedRackSig = sig;
      clearDynamicRack();

    const topHeight = 0.45 + (clampedSize - 1) * 0.31 + 0.25;
    const firstBuilt = builtMap.get(0) ?? builtRacks?.[0];
    const anyTierInstalled = tiers.slice(0, clampedSize).some((t) => t.pipeInstalled);
    const spineBuilt = Boolean(firstBuilt) || anyTierInstalled;
    const spineMat = firstBuilt
      ? resolveRackFrameMat(firstBuilt.materialId)
      : anyTierInstalled
        ? mats.rackReclaimedPvcMat
        : rackBuildSession && rackBuildSession.activeRackIndex !== null
          ? resolveRackFrameMat(rackBuildSession.materialId)
          : mats.rackUnbuiltGhostMat;

    // A-frame spine uprights on left & right
    [-0.78, 0.78].forEach((ux) => {
      const frontLeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, topHeight + 0.1, 0.055),
        spineMat
      );
      frontLeg.position.set(ux, topHeight * 0.5, 0.12);
      frontLeg.rotation.x = -0.14;
      frontLeg.castShadow = spineBuilt;
      dynamicRackGroup.add(frontLeg);

      const backLeg = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, topHeight + 0.08, 0.055),
        spineMat
      );
      backLeg.position.set(ux, topHeight * 0.5, -0.34);
      backLeg.rotation.x = 0.16;
      backLeg.castShadow = spineBuilt;
      dynamicRackGroup.add(backLeg);

      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.04, 0.92), spineMat);
      foot.position.set(ux, 0.02, -0.1);
      dynamicRackGroup.add(foot);
    });

    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.05, 0.05), spineMat);
    topBar.position.set(0, topHeight - 0.04, -0.11);
    dynamicRackGroup.add(topBar);

    // Optional Craftable 40% Shade-Cloth Canopy over the Vertical Rack
    if (shadeClothInstalled) {
      const canopyY = topHeight + 0.34;
      [
        [-0.82, 0.38],
        [0.82, 0.38],
        [-0.82, -0.42],
        [0.82, -0.42],
      ].forEach(([px, pz]) => {
        const poleH = pz > 0 ? 0.38 : 0.46;
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.016, 0.016, poleH, 8),
          mats.stainlessMat
        );
        pole.position.set(px, topHeight + poleH * 0.5 - 0.04, pz);
        dynamicRackGroup.add(pole);
      });

      const shadeMesh = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.016, 1.06), shadeNetMat);
      shadeMesh.position.set(0, canopyY, -0.02);
      shadeMesh.rotation.x = 0.1;
      shadeMesh.castShadow = true;
      dynamicRackGroup.add(shadeMesh);
    }

    for (let i = 0; i < clampedSize; i++) {
      const tier = tiers[i] ?? {
        tierIndex: i,
        pipeInstalled: false,
        cropId: null,
        plantedAtMs: null,
        wateredAtMs: null,
        waterDurationHours: 84,
        harvested: false,
      };
      const builtSpec = builtMap.get(i);
      const isRackBuilt = Boolean(builtSpec) || tier.pipeInstalled;
      const isActivelyAssembling = !isRackBuilt && activeIdx === i && Boolean(rackBuildSession);
      const sessionMat = rackBuildSession
        ? resolveRackFrameMat(rackBuildSession.materialId)
        : mats.darkMetalMat;
      const bayMat = builtSpec
        ? resolveRackFrameMat(builtSpec.materialId)
        : tier.pipeInstalled
          ? mats.rackReclaimedPvcMat
          : isActivelyAssembling
            ? sessionMat
            : mats.rackUnbuiltGhostMat;
      const ty = 0.4 + i * 0.31;
      const tz = 0.24 - i * 0.095;

      // 2 Vertical Side Upright Bay Brackets
      [-0.75, 0.75].forEach((ux, uIdx) => {
        const uprightSolid =
          isRackBuilt ||
          (isActivelyAssembling &&
            rackBuildSession !== null &&
            rackBuildSession !== undefined &&
            (rackBuildSession.step > 2 ||
              (rackBuildSession.step === 2 && rackBuildSession.uprightsDone[uIdx])));
        const bayUpright = new THREE.Mesh(
          new THREE.BoxGeometry(0.068, 0.26, 0.08),
          uprightSolid ? bayMat : mats.rackUnbuiltGhostMat
        );
        bayUpright.position.set(ux, ty - 0.02, tz);
        bayUpright.castShadow = uprightSolid;
        dynamicRackGroup.add(bayUpright);
      });

      // 3 Horizontal Cross Slats (Rear, Center, Front)
      [-0.085, 0, 0.085].forEach((szOffset, sIdx) => {
        const slatSolid =
          isRackBuilt ||
          (isActivelyAssembling &&
            rackBuildSession !== null &&
            rackBuildSession !== undefined &&
            (rackBuildSession.step > 3 ||
              (rackBuildSession.step === 3 && rackBuildSession.slatsDone[sIdx])));
        const crossSlat = new THREE.Mesh(
          new THREE.BoxGeometry(1.52, 0.028, 0.032),
          slatSolid ? bayMat : mats.rackUnbuiltGhostMat
        );
        crossSlat.position.set(0, ty - PIPE_RADIUS - 0.026, tz + szOffset);
        crossSlat.castShadow = slatSolid;
        dynamicRackGroup.add(crossSlat);
      });

      if (!isRackBuilt) {
        if (isActivelyAssembling && rackBuildSession && rackBuildSession.step >= 4) {
          // Step 4 & 5: Drill bed deck + drilled drainage rings + optional liner
          const deckBoard = new THREE.Mesh(
            new THREE.BoxGeometry(1.4, 0.012, 0.21),
            bayMat
          );
          deckBoard.position.set(0, ty - PIPE_RADIUS - 0.012, tz);
          dynamicRackGroup.add(deckBoard);

          if (rackBuildSession.linerDone || rackBuildSession.step === 5) {
            const linerTray = new THREE.Mesh(
              new THREE.BoxGeometry(1.42, 0.014, 0.22),
              mats.rackLinerMat
            );
            linerTray.position.set(0, ty - PIPE_RADIUS - 0.004, tz);
            dynamicRackGroup.add(linerTray);
          }

          PORT_X_OFFSETS.forEach((px, dIdx) => {
            if (rackBuildSession.drainsDone[dIdx] || rackBuildSession.step === 5) {
              const boreHole = new THREE.Mesh(
                new THREE.CircleGeometry(0.016, 12),
                mats.darkMetalMat
              );
              boreHole.rotation.x = -Math.PI * 0.5;
              boreHole.position.set(px, ty - PIPE_RADIUS + 0.003, tz);
              dynamicRackGroup.add(boreHole);

              const drainRing = new THREE.Mesh(
                new THREE.RingGeometry(0.016, 0.028, 12),
                drainPortMat
              );
              drainRing.rotation.x = -Math.PI * 0.5;
              drainRing.position.set(px, ty - PIPE_RADIUS + 0.004, tz);
              dynamicRackGroup.add(drainRing);
            }
          });
        } else {
          // Translucent unbuilt footprint guide
          const ghostDeck = new THREE.Mesh(
            new THREE.BoxGeometry(1.36, 0.02, 0.2),
            mats.rackUnbuiltGhostMat
          );
          ghostDeck.position.set(0, ty - PIPE_RADIUS - 0.006, tz);
          dynamicRackGroup.add(ghostDeck);
        }
        continue;
      }

      // Fitted Waterproof Moisture Liner & 4 Drilled Drainage Ports on assembled rack bay
      const linerTray = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.014, 0.22),
        mats.rackLinerMat
      );
      linerTray.position.set(0, ty - PIPE_RADIUS - 0.008, tz);
      dynamicRackGroup.add(linerTray);

      PORT_X_OFFSETS.forEach((px) => {
        const drainRing = new THREE.Mesh(
          new THREE.RingGeometry(0.012, 0.022, 12),
          drainPortMat
        );
        drainRing.rotation.x = -Math.PI * 0.5;
        drainRing.position.set(px, ty - PIPE_RADIUS + 0.001, tz);
        dynamicRackGroup.add(drainRing);
      });

      [-0.45, 0.45].forEach((cx) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.026, 0.21), mats.stainlessMat);
        arm.position.set(cx, ty - PIPE_RADIUS - 0.002, tz);
        dynamicRackGroup.add(arm);
      });

      if (!tier.pipeInstalled) {
        const ghostPipe = new THREE.Mesh(
          new THREE.CylinderGeometry(PIPE_RADIUS, PIPE_RADIUS, 1.18, 16, 1, true),
          emptyBracketMat
        );
        ghostPipe.rotation.z = -Math.PI * 0.5;
        ghostPipe.position.set(0, ty, tz);
        dynamicRackGroup.add(ghostPipe);
        continue;
      }

      const pipeGroup = new THREE.Group();
      pipeGroup.position.set(0, ty, tz);
      dynamicRackGroup.add(pipeGroup);

      const shellMat = cutawayMode ? mats.pvcXrayMat : mats.pvcMat;
      const pipeBody = new THREE.Mesh(
        new THREE.CylinderGeometry(PIPE_RADIUS, PIPE_RADIUS, 1.18, 22, 1, true, 0.62, Math.PI * 2 - 1.24),
        shellMat
      );
      pipeBody.rotation.z = -Math.PI * 0.5;
      pipeBody.castShadow = true;
      pipeGroup.add(pipeBody);

      const windowPane = new THREE.Mesh(
        new THREE.CylinderGeometry(PIPE_RADIUS + 0.001, PIPE_RADIUS + 0.001, 1.12, 14, 1, true, -0.62, 1.24),
        mats.pvcAcrylicWindowMat
      );
      windowPane.rotation.z = -Math.PI * 0.5;
      pipeGroup.add(windowPane);

      const elbow = new THREE.Mesh(
        new THREE.TorusGeometry(0.058, PIPE_RADIUS * 1.02, 10, 16, Math.PI * 0.5),
        shellMat
      );
      elbow.position.set(-0.59, 0.058, 0);
      elbow.rotation.z = Math.PI;
      pipeGroup.add(elbow);

      const funnel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.038, 0.075, 16, 1, true),
        mats.pvcMat
      );
      funnel.position.set(-0.648, 0.13, 0);
      pipeGroup.add(funnel);

      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(PIPE_RADIUS * 1.07, PIPE_RADIUS * 1.07, 0.05, 18),
        shellMat
      );
      cap.rotation.z = Math.PI * 0.5;
      cap.position.set(0.6, 0, 0);
      pipeGroup.add(cap);

      const waterGroup = new THREE.Group();
      waterGroup.position.set(0, -PIPE_RADIUS + 0.008, 0);
      const waterBar = new THREE.Mesh(
        new THREE.BoxGeometry(1.16, 0.048, PIPE_RADIUS * 1.5),
        mats.waterMat
      );
      waterBar.position.y = 0.024;
      waterGroup.add(waterBar);
      waterGroup.visible = tier.wateredAtMs !== null;
      pipeGroup.add(waterGroup);

      const harvestRing = new THREE.Mesh(
        new THREE.RingGeometry(0.56, 0.6, 4),
        harvestRingMat
      );
      harvestRing.rotation.x = -Math.PI * 0.5;
      harvestRing.position.y = PIPE_RADIUS + 0.015;
      harvestRing.visible = false;
      pipeGroup.add(harvestRing);

      const cropDef = getCropById(tier.cropId);
      const sprouts: THREE.Group[] = [];
      const pulses: THREE.Mesh[] = [];

      PORT_X_OFFSETS.forEach((px) => {
        const pod = new THREE.Group();
        pod.position.set(px, PIPE_RADIUS, 0);

        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.026, 0.045, 12), mats.netCupMat);
        cup.position.y = -0.016;
        pod.add(cup);

        const wickCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, -0.014, 0),
          new THREE.Vector3(0.004, -0.044, 0.016),
          new THREE.Vector3(-0.003, -0.078, 0.018),
          new THREE.Vector3(0.006, -0.106, 0.01),
        ]);
        const wick = new THREE.Mesh(
          new THREE.TubeGeometry(wickCurve, 12, 0.007, 8, false),
          tier.wateredAtMs !== null ? mats.wickWetMat : mats.wickDryMat
        );
        pod.add(wick);

        const pulse = new THREE.Mesh(
          new THREE.SphereGeometry(0.0085, 8, 6),
          mats.waterStreamMat
        );
        pulse.position.set(0, -0.095, 0.016);
        pulse.visible = tier.wateredAtMs !== null;
        pod.add(pulse);
        pulses.push(pulse);

        const sub = new THREE.Mesh(
          new THREE.CylinderGeometry(0.033, 0.028, 0.018, 12),
          tier.wateredAtMs !== null ? mats.substrateWetMat : mats.substrateDryMat
        );
        sub.position.y = 0.002;
        pod.add(sub);

        if (cropDef) {
          const sprout = createPlantCanopyMesh(
            cropDef.canopyStyle,
            cropDef.leafColorHex,
            cropDef.accentColorHex,
            mats.stemMat,
            disposables
          );
          sprout.position.y = 0.012;
          sprout.scale.set(0.34, 0.34, 0.34);
          pod.add(sprout);
        sprouts.push(sprout);
        }

        pipeGroup.add(pod);
      });

      tierVisuals.push({
        tier,
        waterGroup,
        sprouts,
        pulses,
        harvestRing,
      });
    }
    }

    // --------------------------------------------------------------------------
    // Rebuild 3-Slot Garden Pods on West Patio Pad (Vertical Upright & Horizontal Aeroponic)
    // --------------------------------------------------------------------------
    const safeVerticalSlots: VerticalTowerRackSlot[] = [0, 1, 2].map((idx) => {
      const found = verticalRacks?.find((s) => s.slotIndex === idx);
      return (
        found ?? {
          slotIndex: idx as 0 | 1 | 2,
          built: false,
          materialId: 'reclaimed_pvc',
          isRecyclable: true,
          builderName: 'Farmer',
          builtAtMs: 0,
          quickBuilt: false,
          towerInstalled: false,
          cropId: null,
          plantedAtMs: null,
          wateredAtMs: null,
          waterDurationHours: 84,
          harvested: false,
        }
      );
    });

    const safeGardenPods: GardenPodSlot[] =
      gardenPods && gardenPods.length === 3 ? gardenPods : createDefaultGardenPods();

    const vActiveIdx = verticalBuildSession?.activeSlotIndex ?? null;
    const vSessionTargetOccupied =
      vActiveIdx !== null &&
      (safeGardenPods[vActiveIdx]?.structureType !== null || safeVerticalSlots[vActiveIdx]?.built);
    if (
      vActiveIdx !== null &&
      vActiveIdx >= 0 &&
      vActiveIdx < 3 &&
      verticalBuildSession &&
      !vSessionTargetOccupied
    ) {
      verticalBuildOverlayGroup.visible = true;
      verticalBayTargetGroup.position.set(0, 0.055, VERTICAL_SLOT_Z_OFFSETS[vActiveIdx]);

      verticalSwatchCaddy.visible = verticalBuildSession.step === 1;
      vSwatchBlock.material = resolveRackFrameMat(
        verticalBuildSession.materialId
      ) as THREE.MeshStandardMaterial;

      const vs = verticalBuildSession.step;
      vBaseRailTargets.forEach((t, idx) => {
        t.group.visible = vs === 2 && !verticalBuildSession.baseRailsDone[idx];
      });
      vCollarBraceTargets.forEach((t, idx) => {
        t.group.visible = vs === 3 && !verticalBuildSession.collarBracesDone[idx];
      });
      const vDrillsDone = verticalBuildSession.anchorsDone.every(Boolean);
      vDrillTargets.forEach((t, idx) => {
        t.group.visible = vs === 4 && !verticalBuildSession.anchorsDone[idx];
      });
      vTrayTarget.group.visible = vs === 4 && vDrillsDone && !verticalBuildSession.trayDone;
      vStep5Halo.visible = vs === 5;
    } else {
      verticalBuildOverlayGroup.visible = false;
      verticalSwatchCaddy.visible = false;
      vStep5Halo.visible = false;
    }

    const vSig = JSON.stringify({
      cutawayMode,
      pods: safeGardenPods.map((p) => ({
        i: p.podIndex,
        st: p.structureType,
        c: p.cropId,
        w: p.wateredAtMs !== null,
        a: p.activeAlert?.alertType ?? null,
      })),
      slots: safeVerticalSlots.map((s) => ({
        i: s.slotIndex,
        b: s.built,
        m: s.materialId,
        t: s.towerInstalled,
        c: s.cropId,
        w: s.wateredAtMs !== null,
      })),
      vSession:
        vActiveIdx !== null && verticalBuildSession
          ? {
              i: vActiveIdx,
              s: verticalBuildSession.step,
              m: verticalBuildSession.materialId,
              br: verticalBuildSession.baseRailsDone,
              cb: verticalBuildSession.collarBracesDone,
              ad: verticalBuildSession.anchorsDone,
              tr: verticalBuildSession.trayDone,
            }
          : null,
    });

    if (vSig === cachedVerticalSig) {
      safeVerticalSlots.forEach((slot, idx) => {
        const pod = safeGardenPods[idx] ?? null;
        const match = verticalTowerVisuals.find((tv) => tv.slot.slotIndex === slot.slotIndex);
        if (match) {
          match.slot = slot;
          match.pod = pod;
        } else if (verticalTowerVisuals[idx]) {
          verticalTowerVisuals[idx].slot = slot;
          verticalTowerVisuals[idx].pod = pod;
        }
      });
    } else {
      cachedVerticalSig = vSig;
      clearDynamicVerticalRacks();

      safeVerticalSlots.forEach((slot, sIdx) => {
        const pod = safeGardenPods[sIdx];
        const podStruct = pod?.structureType ?? null;
        const bayGroup = new THREE.Group();
        bayGroup.position.set(0, 0.055, VERTICAL_SLOT_Z_OFFSETS[sIdx]);
        bayGroup.rotation.y = Math.PI * 0.5;
        dynamicVerticalGroup.add(bayGroup);

        // Dynamic Pod Badge Plaque on East edge of bay
        const badgeTitle = `POD ${sIdx + 1}`;
        const badgeSub =
          podStruct === 'vertical'
            ? 'VERTICAL UPRIGHT'
            : podStruct === 'horizontal'
              ? 'HORIZONTAL AEROPONIC'
              : 'OPEN POD SLOT';
        const badgeColor = pod?.activeAlert
          ? '#fbbf24'
          : podStruct === 'horizontal'
            ? '#38bdf8'
            : '#6ee7b7';
        const badgeTex = createGardenSignTexture(badgeTitle, badgeSub, badgeColor);
        const badgeMat = new THREE.MeshBasicMaterial({ map: badgeTex });
        dynamicVerticalDisposables.push(badgeTex, badgeMat);
        const badgeMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.14), badgeMat);
        badgeMesh.rotation.x = -Math.PI * 0.5;
        badgeMesh.position.set(0, 0.008, 0.43);
        bayGroup.add(badgeMesh);

        // Alert warning halo ring if Pod has active Bio Lab crisis alert
        let alertRing: THREE.Mesh | undefined;
        if (pod?.activeAlert) {
          const alertRingMat = new THREE.MeshBasicMaterial({
            color: 0xf59e0b,
            transparent: true,
            opacity: 0.9,
            side: THREE.DoubleSide,
          });
          dynamicVerticalDisposables.push(alertRingMat);
          alertRing = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.43, 28), alertRingMat);
          alertRing.rotation.x = -Math.PI * 0.5;
          alertRing.position.set(0, 0.012, 0);
          bayGroup.add(alertRing);
        }

        // Case A: Pod has a Horizontal Aeroponic build assigned from Kitchen!
        if (podStruct === 'horizontal') {
          const hFrameMat = mats.rackReclaimedPvcMat;
          // Compact A-frame stand
          [-0.36, 0.36].forEach((hx) => {
            const legF = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, 0.04), hFrameMat);
            legF.position.set(hx, 0.24, 0.12);
            legF.rotation.x = -0.22;
            legF.castShadow = true;
            bayGroup.add(legF);

            const legB = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.48, 0.04), hFrameMat);
            legB.position.set(hx, 0.24, -0.12);
            legB.rotation.x = 0.22;
            legB.castShadow = true;
            bayGroup.add(legB);

            const footBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.4), hFrameMat);
            footBar.position.set(hx, 0.015, 0);
            bayGroup.add(footBar);
          });

          const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.035, 0.04), hFrameMat);
          crossBar.position.set(0, 0.42, 0);
          bayGroup.add(crossBar);

          // Horizontal PVC Pipe Manifold (scaled neatly to fit the 1m Pod Bay)
          const hPipeGroup = new THREE.Group();
          hPipeGroup.position.set(0, 0.48, 0);
          bayGroup.add(hPipeGroup);

          const shellMat = cutawayMode ? mats.pvcXrayMat : mats.pvcMat;
          const hPipeBody = new THREE.Mesh(
            new THREE.CylinderGeometry(0.052, 0.052, 0.84, 20, 1, true, 0.62, Math.PI * 2 - 1.24),
            shellMat
          );
          hPipeBody.rotation.z = -Math.PI * 0.5;
          hPipeBody.castShadow = true;
          hPipeGroup.add(hPipeBody);

          const hWindowPane = new THREE.Mesh(
            new THREE.CylinderGeometry(0.053, 0.053, 0.8, 14, 1, true, -0.62, 1.24),
            mats.pvcAcrylicWindowMat
          );
          hWindowPane.rotation.z = -Math.PI * 0.5;
          hPipeGroup.add(hWindowPane);

          const hElbow = new THREE.Mesh(
            new THREE.TorusGeometry(0.052, 0.053, 10, 14, Math.PI * 0.5),
            shellMat
          );
          hElbow.position.set(-0.42, 0.052, 0);
          hElbow.rotation.z = Math.PI;
          hPipeGroup.add(hElbow);

          const hFunnel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.056, 0.034, 0.065, 14, 1, true),
            mats.pvcMat
          );
          hFunnel.position.set(-0.472, 0.115, 0);
          hPipeGroup.add(hFunnel);

          const hCap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.056, 0.056, 0.04, 16),
            shellMat
          );
          hCap.rotation.z = Math.PI * 0.5;
          hCap.position.set(0.43, 0, 0);
          hPipeGroup.add(hCap);

          const hWaterGroup = new THREE.Group();
          hWaterGroup.position.set(0, -0.044, 0);
          const hWaterBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.82, 0.04, 0.075),
            mats.waterMat
          );
          hWaterBar.position.y = 0.02;
          hWaterGroup.add(hWaterBar);
          hWaterGroup.visible = pod.wateredAtMs !== null;
          hPipeGroup.add(hWaterGroup);

          const hHarvestRing = new THREE.Mesh(
            new THREE.RingGeometry(0.34, 0.38, 24),
            harvestRingMat
          );
          hHarvestRing.rotation.x = -Math.PI * 0.5;
          hHarvestRing.position.y = 0.08;
          hHarvestRing.visible = false;
          hPipeGroup.add(hHarvestRing);

          const hCropDef = getCropById(pod.cropId);
          const hSprouts: THREE.Group[] = [];
          const hPulses: THREE.Mesh[] = [];
          [-0.28, -0.09, 0.09, 0.28].forEach((px) => {
            const cupGroup = new THREE.Group();
            cupGroup.position.set(px, 0.052, 0);
            const cup = new THREE.Mesh(
              new THREE.CylinderGeometry(0.03, 0.022, 0.04, 12),
              mats.netCupMat
            );
            cup.position.y = -0.014;
            cupGroup.add(cup);

            const wickCurve = new THREE.CatmullRomCurve3([
              new THREE.Vector3(0, -0.014, 0),
              new THREE.Vector3(0.003, -0.042, 0.014),
              new THREE.Vector3(-0.003, -0.068, 0.015),
              new THREE.Vector3(0.005, -0.094, 0.008),
            ]);
            const wick = new THREE.Mesh(
              new THREE.TubeGeometry(wickCurve, 12, 0.0065, 8, false),
              pod.wateredAtMs !== null ? mats.wickWetMat : mats.wickDryMat
            );
            cupGroup.add(wick);

            const pulse = new THREE.Mesh(
              new THREE.SphereGeometry(0.008, 8, 6),
              mats.waterStreamMat
            );
            pulse.position.set(0, -0.082, 0.014);
            pulse.visible = pod.wateredAtMs !== null;
            cupGroup.add(pulse);
            hPulses.push(pulse);

            const sponge = new THREE.Mesh(
              new THREE.CylinderGeometry(0.028, 0.024, 0.016, 12),
              pod.wateredAtMs !== null ? mats.substrateWetMat : mats.substrateDryMat
            );
            sponge.position.y = 0.002;
            cupGroup.add(sponge);

            if (hCropDef) {
              const sprout = createPlantCanopyMesh(
                hCropDef.canopyStyle,
                hCropDef.leafColorHex,
                hCropDef.accentColorHex,
                mats.stemMat,
                dynamicVerticalDisposables
              );
              sprout.position.y = 0.012;
              sprout.scale.set(0.34, 0.34, 0.34);
              cupGroup.add(sprout);
              hSprouts.push(sprout);
            }
            hPipeGroup.add(cupGroup);
          });

          verticalTowerVisuals.push({
            slot: {
              ...slot,
              built: true,
              towerInstalled: true,
              cropId: pod.cropId,
              plantedAtMs: pod.plantedAtMs,
              wateredAtMs: pod.wateredAtMs,
            },
            pod,
            waterGroup: hWaterGroup,
            sprouts: hSprouts,
            pulses: hPulses,
            harvestRing: hHarvestRing,
            alertRing,
          });
          return;
        }

        const effectiveVerticalBuilt = slot.built || podStruct === 'vertical';
        const effectiveTowerInstalled = slot.towerInstalled || podStruct === 'vertical';
        const effectiveCropId =
          podStruct === 'vertical' ? (pod.cropId ?? slot.cropId) : (slot.cropId ?? pod?.cropId ?? null);
        const effectiveWateredAt =
          podStruct === 'vertical'
            ? (pod.wateredAtMs ?? slot.wateredAtMs)
            : (slot.wateredAtMs ?? pod?.wateredAtMs ?? null);

        const isBuilt = effectiveVerticalBuilt;
        const isAssembling =
          !isBuilt && podStruct === null && vActiveIdx === slot.slotIndex && Boolean(verticalBuildSession);
        const frameMat = isBuilt
          ? resolveRackFrameMat(slot.materialId)
          : isAssembling && verticalBuildSession
            ? resolveRackFrameMat(verticalBuildSession.materialId)
            : mats.rackUnbuiltGhostMat;

        // 1. Base Anchor Rails (Left/Right + Front/Back Cross Bars + 4 Corner Leveling Feet)
        [-0.25, 0.25].forEach((rx, rIdx) => {
          const railSolid =
            isBuilt ||
            (isAssembling &&
              verticalBuildSession !== null &&
              verticalBuildSession !== undefined &&
              (verticalBuildSession.step > 2 ||
                (verticalBuildSession.step === 2 && verticalBuildSession.baseRailsDone[rIdx])));
          const sideRail = new THREE.Mesh(
            new THREE.BoxGeometry(0.048, 0.044, 0.54),
            railSolid ? frameMat : mats.rackUnbuiltGhostMat
          );
          sideRail.position.set(rx, 0.032, 0);
          sideRail.castShadow = railSolid;
          bayGroup.add(sideRail);

          [-0.23, 0.23].forEach((fz) => {
            const foot = new THREE.Mesh(
              new THREE.CylinderGeometry(0.022, 0.026, 0.024, 10),
              railSolid ? mats.stainlessMat : mats.rackUnbuiltGhostMat
            );
            foot.position.set(rx, 0.012, fz);
            bayGroup.add(foot);
          });
        });

        const crossSolid =
          isBuilt ||
          (isAssembling &&
            verticalBuildSession !== null &&
            verticalBuildSession !== undefined &&
            (verticalBuildSession.step > 2 ||
              verticalBuildSession.baseRailsDone.some(Boolean)));
        [-0.25, 0.25].forEach((cz) => {
          const crossBar = new THREE.Mesh(
            new THREE.BoxGeometry(0.46, 0.036, 0.044),
            crossSolid ? frameMat : mats.rackUnbuiltGhostMat
          );
          crossBar.position.set(0, 0.03, cz);
          bayGroup.add(crossBar);
        });

        // 2. Twin Rear Upright Spine Posts + Stabilizer Collar Bracket
        [-0.18, 0.18].forEach((px, pIdx) => {
          const postSolid =
            isBuilt ||
            (isAssembling &&
              verticalBuildSession !== null &&
              verticalBuildSession !== undefined &&
              (verticalBuildSession.step > 3 ||
                (verticalBuildSession.step === 3 && verticalBuildSession.collarBracesDone[pIdx])));
          const post = new THREE.Mesh(
            new THREE.BoxGeometry(0.046, 0.86, 0.046),
            postSolid ? frameMat : mats.rackUnbuiltGhostMat
          );
          post.position.set(px, 0.45, -0.23);
          post.castShadow = postSolid;
          bayGroup.add(post);
        });

        const collarSolid =
          isBuilt ||
          (isAssembling &&
            verticalBuildSession !== null &&
            verticalBuildSession !== undefined &&
            (verticalBuildSession.step > 3 ||
              verticalBuildSession.collarBracesDone.every(Boolean)));
        const collarMat = collarSolid ? frameMat : mats.rackUnbuiltGhostMat;
        const braceArm = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.038, 0.04), collarMat);
        braceArm.position.set(0, 0.72, -0.21);
        bayGroup.add(braceArm);

        const collarNeck = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.036, 0.21), collarMat);
        collarNeck.position.set(0, 0.72, -0.105);
        bayGroup.add(collarNeck);

        const stabilizerRing = new THREE.Mesh(
          new THREE.TorusGeometry(0.098, 0.014, 10, 22),
          collarSolid ? mats.stainlessMat : mats.rackUnbuiltGhostMat
        );
        stabilizerRing.rotation.x = Math.PI * 0.5;
        stabilizerRing.position.set(0, 0.72, 0);
        bayGroup.add(stabilizerRing);

        // 3. Drilled Anchor Plates & Waterproof Sump Drip Tray
        const anchorDoneCount =
          verticalBuildSession?.anchorsDone.filter(Boolean).length ?? 0;
        if (
          isBuilt ||
          (isAssembling &&
            verticalBuildSession &&
            verticalBuildSession.step >= 4 &&
            anchorDoneCount > 0)
        ) {
          [-0.22, 0.22].forEach((ax, aIdx) => {
            if (isBuilt || verticalBuildSession?.anchorsDone[aIdx]) {
              const plate = new THREE.Mesh(
                new THREE.CylinderGeometry(0.026, 0.026, 0.012, 12),
                mats.brassMat
              );
              plate.position.set(ax, 0.058, 0.25);
              bayGroup.add(plate);
            }
          });
        }

        const traySolid =
          isBuilt ||
          (isAssembling &&
            verticalBuildSession !== null &&
            verticalBuildSession !== undefined &&
            (verticalBuildSession.step === 5 || verticalBuildSession.trayDone));
        if (traySolid) {
          const sumpTray = new THREE.Mesh(
            new THREE.BoxGeometry(0.44, 0.014, 0.44),
            mats.rackLinerMat
          );
          sumpTray.position.set(0, 0.038, 0);
          sumpTray.receiveShadow = true;
          bayGroup.add(sumpTray);
        }

        if (!isBuilt) {
          return;
        }

        // Built rack without a placed vertical tower yet -> glowing ghost outline
        if (!effectiveTowerInstalled) {
          const ghostDrum = new THREE.Mesh(
            new THREE.CylinderGeometry(0.2, 0.2, 0.28, 16),
            vTowerGhostMat
          );
          ghostDrum.position.set(0, 0.19, 0);
          bayGroup.add(ghostDrum);

          const ghostCol = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.085, 0.72, 14),
            vTowerGhostMat
          );
          ghostCol.position.set(0, 0.7, 0);
          bayGroup.add(ghostCol);
          return;
        }

        // 4. Placed Vertical Hydroponic Tower (matches Room 1 Option 1 vertical tower!)
        const towerGroup = new THREE.Group();
        towerGroup.position.set(0, 0.046, 0);
        bayGroup.add(towerGroup);

        const drumShellMat = cutawayMode ? mats.pvcXrayMat : mats.darkMetalMat;
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.205, 0.195, 0.29, 24, 1, cutawayMode),
          drumShellMat
        );
        drum.position.y = 0.145;
        drum.castShadow = true;
        towerGroup.add(drum);

        // Internal reservoir water pool
        const waterGroup = new THREE.Group();
        waterGroup.position.y = 0.025;
        const waterPool = new THREE.Mesh(
          new THREE.CylinderGeometry(0.184, 0.176, 0.22, 20),
          mats.waterMat
        );
        waterPool.position.y = 0.11;
        waterGroup.add(waterPool);
        waterGroup.visible = effectiveWateredAt !== null;
        towerGroup.add(waterGroup);

        // Internal submersible pump + riser pipe inside drum
        const pumpBody = new THREE.Mesh(
          new THREE.BoxGeometry(0.085, 0.075, 0.075),
          mats.pvcMat
        );
        pumpBody.position.set(0, 0.055, 0);
        towerGroup.add(pumpBody);

        const riserPipe = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, 0.85, 10),
          mats.stainlessMat
        );
        riserPipe.position.y = 0.56;
        towerGroup.add(riserPipe);

        // White reservoir lid deck + central mounting collar
        const lid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.215, 0.215, 0.024, 24),
          mats.pvcMat
        );
        lid.position.y = 0.295;
        lid.castShadow = true;
        towerGroup.add(lid);

        const lidCollar = new THREE.Mesh(
          new THREE.CylinderGeometry(0.105, 0.112, 0.045, 20),
          mats.pvcMat
        );
        lidCollar.position.y = 0.325;
        towerGroup.add(lidCollar);

        // Upright main white PVC column (Cutaway X-ray exposes internal riser + trickle water!)
        const colMat = cutawayMode ? mats.pvcXrayMat : mats.pvcMat;
        const column = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088, 0.088, 0.78, 22, 1, cutawayMode),
          colMat
        );
        column.position.y = 0.725;
        column.castShadow = true;
        towerGroup.add(column);

        // Stacked modular seam rings + top water distributor funnel cap
        [0.44, 0.62, 0.8, 0.98].forEach((sy) => {
          const seam = new THREE.Mesh(
            new THREE.CylinderGeometry(0.094, 0.094, 0.016, 22),
            mats.pvcMat
          );
          seam.position.y = sy;
          towerGroup.add(seam);
        });

        const topCap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.106, 0.092, 0.05, 20),
          mats.pvcMat
        );
        topCap.position.y = 1.135;
        towerGroup.add(topCap);

        // Harvest-ready glowing golden crown ring
        const harvestRing = new THREE.Mesh(
          new THREE.RingGeometry(0.115, 0.148, 24),
          harvestRingMat
        );
        harvestRing.rotation.x = -Math.PI * 0.5;
        harvestRing.position.y = 1.21;
        harvestRing.visible = false;
        towerGroup.add(harvestRing);

        // Cascading internal trickle droplets
        const pulses: THREE.Mesh[] = [];
        [0.52, 0.68, 0.84, 1.0].forEach((_, pIdx) => {
          const droplet = new THREE.Mesh(
            new THREE.SphereGeometry(0.012, 8, 6),
            mats.waterStreamMat
          );
          const ang = pIdx * (Math.PI * 0.5);
          droplet.position.set(Math.cos(ang) * 0.036, 0.9, Math.sin(ang) * 0.036);
          droplet.visible = effectiveWateredAt !== null;
          towerGroup.add(droplet);
          pulses.push(droplet);
        });

        // 4 Staggered Angled Planting Cups + Sponges + Seeds + Living Crops
        const cropDef = getCropById(effectiveCropId);
        const sprouts: THREE.Group[] = [];
        const PORT_SPECS = [
          { y: 0.48, angle: -0.46 },
          { y: 0.65, angle: 0.46 },
          { y: 0.82, angle: -0.24 },
          { y: 0.99, angle: 0.24 },
        ];

        PORT_SPECS.forEach((spec) => {
          const pocketPivot = new THREE.Group();
          pocketPivot.position.y = spec.y;
          pocketPivot.rotation.y = spec.angle;
          towerGroup.add(pocketPivot);

          const portMount = new THREE.Group();
          portMount.position.set(0, 0, 0.086);
          portMount.rotation.x = 0.56;
          pocketPivot.add(portMount);

          const cup = new THREE.Mesh(
            new THREE.CylinderGeometry(0.036, 0.025, 0.056, 14),
            mats.pvcMat
          );
          cup.position.y = 0.01;
          portMount.add(cup);

          const sponge = new THREE.Mesh(
            new THREE.CylinderGeometry(0.031, 0.024, 0.024, 12),
            effectiveWateredAt !== null ? mats.substrateWetMat : mats.substrateDryMat
          );
          sponge.position.y = 0.031;
          portMount.add(sponge);

          if (cropDef) {
            const canopy = createPlantCanopyMesh(
              cropDef.canopyStyle,
              cropDef.leafColorHex,
              cropDef.accentColorHex,
              mats.stemMat,
              dynamicVerticalDisposables
            );
            canopy.position.y = 0.044;
            canopy.scale.set(0.42, 0.42, 0.42);
            portMount.add(canopy);
            sprouts.push(canopy);
          }
        });

        verticalTowerVisuals.push({
          slot,
          pod: pod ?? null,
          waterGroup,
          sprouts,
          pulses,
          harvestRing,
          alertRing,
        });
      });
    }
  };

  const getRackRaycastTargets = (session: RackBuildSessionState | null): THREE.Object3D[] => {
    if (!session || session.activeRackIndex === null) return [];
    if (session.step === 2) {
      return uprightTargets
        .filter((_, idx) => !session.uprightsDone[idx])
        .map((t) => t.hitSphere);
    }
    if (session.step === 3) {
      return slatTargets
        .filter((_, idx) => !session.slatsDone[idx])
        .map((t) => t.hitSphere);
    }
    if (session.step === 4) {
      const anyHoleLeft = session.drainsDone.some((d) => !d);
      if (anyHoleLeft) {
        return drillTargets
          .filter((_, idx) => !session.drainsDone[idx])
          .map((t) => t.hitSphere);
      }
      if (!session.linerDone) {
        return [linerTarget.hitSphere];
      }
    }
    return [];
  };

  const stepRackManualTool = (
    session: RackBuildSessionState | null,
    dt: number,
    time: number,
    alignedIndex: number | null,
    isHolding: boolean
  ): RackManualToolResult => {
    animWrench.visible = false;
    animRackDrill.visible = false;
    animLinerRoll.visible = false;
    rackShavingsGroup.visible = false;

    if (!session || session.activeRackIndex === null) {
      return {
        stepDone: false,
        subProgress: 0,
        completedCount: 0,
        totalCount: 0,
        subActionLabel: 'Build Rack',
      };
    }

    const pulseBullseye = (
      ringMat: THREE.MeshBasicMaterial,
      coreMat: THREE.MeshBasicMaterial,
      isAligned: boolean,
      phaseOffset: number
    ) => {
      if (isAligned) {
        ringMat.color.setHex(0x34d399);
        ringMat.opacity = 1.0;
        coreMat.color.setHex(0x6ee7b7);
        coreMat.opacity = 0.95;
      } else {
        const pulse = 0.72 + Math.sin(time * 4.5 + phaseOffset) * 0.22;
        ringMat.color.setHex(0xfbbf24);
        ringMat.opacity = pulse;
        coreMat.color.setHex(0xfef08a);
        coreMat.opacity = pulse * 0.85;
      }
    };

    // Step 2: 2 Side Uprights
    if (session.step === 2) {
      uprightTargets.forEach((t, idx) => {
        pulseBullseye(t.ringMat, t.coreMat, alignedIndex === idx && !session.uprightsDone[idx], idx);
      });

      const activeIdx =
        alignedIndex !== null && alignedIndex >= 0 && alignedIndex < 2 && !session.uprightsDone[alignedIndex]
          ? alignedIndex
          : null;

      let justCompleted = false;
      if (activeIdx !== null) {
        const ux = activeIdx === 0 ? -0.75 : 0.75;
        animWrench.visible = true;
        animWrench.position.set(ux, -0.02, 0.11);
        animWrench.rotation.z = isHolding ? Math.sin(time * 18) * 0.42 : 0.25;

        if (isHolding) {
          rackShavingsGroup.visible = true;
          rackShavingsGroup.position.set(ux, -0.02, 0.08);
          rackShavingParticles.forEach((p, idx) => {
            const lt = (time * 2.0 + idx * 0.04) % 0.4;
            p.mesh.position.set(p.vx * lt, p.vy * lt * 0.7 - 1.2 * lt * lt, p.vz * lt);
          });
          workshopAudio.playSawStroke();

          uprightHoldProgress[activeIdx] = Math.min(1, uprightHoldProgress[activeIdx] + dt / 0.65);
          if (uprightHoldProgress[activeIdx] >= 1) {
            session.uprightsDone[activeIdx] = true;
            justCompleted = true;
            workshopAudio.playSnapComplete();
          }
        }
      }

      const completedCount = session.uprightsDone.filter(Boolean).length;
      return {
        stepDone: completedCount === 2,
        subProgress: activeIdx !== null ? uprightHoldProgress[activeIdx] : 0,
        completedCount,
        totalCount: 2,
        subActionLabel: 'Hold: Fasten Upright',
        justCompletedSubTarget: justCompleted,
      };
    }

    // Step 3: 3 Horizontal Cross Slats
    if (session.step === 3) {
      slatTargets.forEach((t, idx) => {
        pulseBullseye(t.ringMat, t.coreMat, alignedIndex === idx && !session.slatsDone[idx], idx);
      });

      const activeIdx =
        alignedIndex !== null && alignedIndex >= 0 && alignedIndex < 3 && !session.slatsDone[alignedIndex]
          ? alignedIndex
          : null;

      let justCompleted = false;
      if (activeIdx !== null) {
        const sx = SLAT_TARGET_X[activeIdx];
        animWrench.visible = true;
        animWrench.position.set(sx, -PIPE_RADIUS + 0.01, 0.14);
        animWrench.rotation.z = isHolding ? Math.sin(time * 20) * 0.45 : -0.25;

        if (isHolding) {
          rackShavingsGroup.visible = true;
          rackShavingsGroup.position.set(sx, -PIPE_RADIUS, 0.11);
          rackShavingParticles.forEach((p, idx) => {
            const lt = (time * 2.0 + idx * 0.04) % 0.4;
            p.mesh.position.set(p.vx * lt, p.vy * lt * 0.7 - 1.2 * lt * lt, p.vz * lt);
          });
          workshopAudio.playSawStroke();

          slatHoldProgress[activeIdx] = Math.min(1, slatHoldProgress[activeIdx] + dt / 0.6);
          if (slatHoldProgress[activeIdx] >= 1) {
            session.slatsDone[activeIdx] = true;
            justCompleted = true;
            workshopAudio.playSnapComplete();
          }
        }
      }

      const completedCount = session.slatsDone.filter(Boolean).length;
      return {
        stepDone: completedCount === 3,
        subProgress: activeIdx !== null ? slatHoldProgress[activeIdx] : 0,
        completedCount,
        totalCount: 3,
        subActionLabel: 'Hold: Attach Cross Slat',
        justCompletedSubTarget: justCompleted,
      };
    }

    // Step 4: 4 Cordless Drill Drainage Holes + 1 Moisture Liner
    if (session.step === 4) {
      const allDrainsDone = session.drainsDone.every(Boolean);

      if (!allDrainsDone) {
        drillTargets.forEach((t, idx) => {
          pulseBullseye(t.ringMat, t.coreMat, alignedIndex === idx && !session.drainsDone[idx], idx);
        });

        const activeIdx =
          alignedIndex !== null && alignedIndex >= 0 && alignedIndex < 4 && !session.drainsDone[alignedIndex]
            ? alignedIndex
            : null;

        let justCompleted = false;
        if (activeIdx !== null) {
          const px = PORT_X_OFFSETS[activeIdx];
          animRackDrill.visible = true;
          const plunge = isHolding ? 0.015 + drillHoldProgress[activeIdx] * 0.04 : 0;
          animRackDrill.position.set(px, -PIPE_RADIUS + 0.075 - plunge, 0.06);

          if (isHolding) {
            rdBit.rotation.y += dt * 34;
            rackShavingsGroup.visible = true;
            rackShavingsGroup.position.set(px, -PIPE_RADIUS + 0.01, 0.04);
            rackShavingParticles.forEach((p, idx) => {
              const lt = (time * 2.2 + idx * 0.05) % 0.45;
              p.mesh.position.set(p.vx * lt, p.vy * lt * 0.7 - 1.2 * lt * lt, p.vz * lt);
            });
            workshopAudio.playDrillPulse();

            drillHoldProgress[activeIdx] = Math.min(1, drillHoldProgress[activeIdx] + dt / 0.68);
            if (drillHoldProgress[activeIdx] >= 1) {
              session.drainsDone[activeIdx] = true;
              justCompleted = true;
              workshopAudio.playSnapComplete();
            }
          }
        }

        const drilledCount = session.drainsDone.filter(Boolean).length;
        return {
          stepDone: false,
          subProgress: activeIdx !== null ? drillHoldProgress[activeIdx] : 0,
          completedCount: drilledCount,
          totalCount: 4,
          subActionLabel: 'Hold: Drill Drain Hole',
          justCompletedSubTarget: justCompleted,
        };
      }

      // Step 4b: Fit Moisture Liner
      pulseBullseye(linerTarget.ringMat, linerTarget.coreMat, alignedIndex === 0 && !session.linerDone, 0);
      const isAlignedLiner = alignedIndex === 0 && !session.linerDone;
      let justCompleted = false;

      if (isAlignedLiner) {
        animLinerRoll.visible = true;
        animLinerRoll.position.set(-0.55 + linerHoldProgress * 1.1, -PIPE_RADIUS + 0.04, 0);
        animLinerRoll.rotation.z = -linerHoldProgress * 6;

        if (isHolding) {
          workshopAudio.playPlanting();
          linerHoldProgress = Math.min(1, linerHoldProgress + dt / 0.62);
          if (linerHoldProgress >= 1) {
            session.linerDone = true;
            justCompleted = true;
            workshopAudio.playSnapComplete();
          }
        }
      }

      return {
        stepDone: session.linerDone,
        subProgress: isAlignedLiner ? linerHoldProgress : 0,
        completedCount: session.linerDone ? 1 : 0,
        totalCount: 1,
        subActionLabel: 'Hold: Fit Moisture Liner',
        justCompletedSubTarget: justCompleted,
      };
    }

    return {
      stepDone: false,
      subProgress: 0,
      completedCount: 0,
      totalCount: 0,
      subActionLabel: 'Build Rack',
    };
  };

  const getVerticalRackRaycastTargets = (
    session: VerticalRackBuildSessionState | null
  ): THREE.Object3D[] => {
    if (!session || session.activeSlotIndex === null) return [];
    if (session.step === 2) {
      return vBaseRailTargets
        .filter((_, idx) => !session.baseRailsDone[idx])
        .map((t) => t.hitSphere);
    }
    if (session.step === 3) {
      return vCollarBraceTargets
        .filter((_, idx) => !session.collarBracesDone[idx])
        .map((t) => t.hitSphere);
    }
    if (session.step === 4) {
      const anyHoleLeft = session.anchorsDone.some((d) => !d);
      if (anyHoleLeft) {
        return vDrillTargets
          .filter((_, idx) => !session.anchorsDone[idx])
          .map((t) => t.hitSphere);
      }
      if (!session.trayDone) {
        return [vTrayTarget.hitSphere];
      }
    }
    return [];
  };

  const stepVerticalRackManualTool = (
    session: VerticalRackBuildSessionState | null,
    dt: number,
    time: number,
    alignedIndex: number | null,
    isHolding: boolean
  ): RackManualToolResult => {
    vAnimWrench.visible = false;
    vAnimDrill.visible = false;
    vAnimTrayRoll.visible = false;
    vShavingsGroup.visible = false;

    if (!session || session.activeSlotIndex === null) {
      return {
        stepDone: false,
        subProgress: 0,
        completedCount: 0,
        totalCount: 0,
        subActionLabel: 'Build Vertical Rack',
      };
    }

    const pulseBullseye = (
      ringMat: THREE.MeshBasicMaterial,
      coreMat: THREE.MeshBasicMaterial,
      isAligned: boolean,
      phaseOffset: number
    ) => {
      if (isAligned) {
        ringMat.color.setHex(0x34d399);
        ringMat.opacity = 1.0;
        coreMat.color.setHex(0x6ee7b7);
        coreMat.opacity = 0.95;
      } else {
        const pulse = 0.72 + Math.sin(time * 4.5 + phaseOffset) * 0.22;
        ringMat.color.setHex(0xfbbf24);
        ringMat.opacity = pulse;
        coreMat.color.setHex(0xfef08a);
        coreMat.opacity = pulse * 0.85;
      }
    };

    // Step 2: 2 Base Anchor Rails
    if (session.step === 2) {
      vBaseRailTargets.forEach((t, idx) => {
        pulseBullseye(t.ringMat, t.coreMat, alignedIndex === idx && !session.baseRailsDone[idx], idx);
      });

      const activeIdx =
        alignedIndex !== null &&
        alignedIndex >= 0 &&
        alignedIndex < 2 &&
        !session.baseRailsDone[alignedIndex]
          ? alignedIndex
          : null;

      let justCompleted = false;
      if (activeIdx !== null) {
        const bx = activeIdx === 0 ? -0.26 : 0.26;
        vAnimWrench.visible = true;
        vAnimWrench.position.set(bx, 0.08, 0.3);
        vAnimWrench.rotation.z = isHolding ? Math.sin(time * 18) * 0.42 : 0.25;

        if (isHolding) {
          vShavingsGroup.visible = true;
          vShavingsGroup.position.set(bx, 0.08, 0.25);
          vShavingParticles.forEach((p, idx) => {
            const lt = (time * 2.0 + idx * 0.04) % 0.4;
            p.mesh.position.set(p.vx * lt, p.vy * lt * 0.7 - 1.2 * lt * lt, p.vz * lt);
          });
          workshopAudio.playSawStroke();

          vBaseRailHoldProgress[activeIdx] = Math.min(1, vBaseRailHoldProgress[activeIdx] + dt / 0.65);
          if (vBaseRailHoldProgress[activeIdx] >= 1) {
            session.baseRailsDone[activeIdx] = true;
            justCompleted = true;
            workshopAudio.playSnapComplete();
          }
        }
      }

      const completedCount = session.baseRailsDone.filter(Boolean).length;
      return {
        stepDone: completedCount === 2,
        subProgress: activeIdx !== null ? vBaseRailHoldProgress[activeIdx] : 0,
        completedCount,
        totalCount: 2,
        subActionLabel: 'Hold: Bolt Base Rail',
        justCompletedSubTarget: justCompleted,
      };
    }

    // Step 3: 2 Upright Spine & Collar Stabilizer Braces
    if (session.step === 3) {
      vCollarBraceTargets.forEach((t, idx) => {
        pulseBullseye(
          t.ringMat,
          t.coreMat,
          alignedIndex === idx && !session.collarBracesDone[idx],
          idx
        );
      });

      const activeIdx =
        alignedIndex !== null &&
        alignedIndex >= 0 &&
        alignedIndex < 2 &&
        !session.collarBracesDone[alignedIndex]
          ? alignedIndex
          : null;

      let justCompleted = false;
      if (activeIdx !== null) {
        const cx = activeIdx === 0 ? -0.19 : 0.19;
        vAnimWrench.visible = true;
        vAnimWrench.position.set(cx, 0.72, 0.16);
        vAnimWrench.rotation.z = isHolding ? Math.sin(time * 20) * 0.45 : -0.25;

        if (isHolding) {
          vShavingsGroup.visible = true;
          vShavingsGroup.position.set(cx, 0.72, 0.12);
          vShavingParticles.forEach((p, idx) => {
            const lt = (time * 2.0 + idx * 0.04) % 0.4;
            p.mesh.position.set(p.vx * lt, p.vy * lt * 0.7 - 1.2 * lt * lt, p.vz * lt);
          });
          workshopAudio.playSawStroke();

          vCollarBraceHoldProgress[activeIdx] = Math.min(
            1,
            vCollarBraceHoldProgress[activeIdx] + dt / 0.6
          );
          if (vCollarBraceHoldProgress[activeIdx] >= 1) {
            session.collarBracesDone[activeIdx] = true;
            justCompleted = true;
            workshopAudio.playSnapComplete();
          }
        }
      }

      const completedCount = session.collarBracesDone.filter(Boolean).length;
      return {
        stepDone: completedCount === 2,
        subProgress: activeIdx !== null ? vCollarBraceHoldProgress[activeIdx] : 0,
        completedCount,
        totalCount: 2,
        subActionLabel: 'Hold: Lock Collar Brace',
        justCompletedSubTarget: justCompleted,
      };
    }

    // Step 4: 2 Base Anchor Drill Holes + 1 Sump Drip Tray
    if (session.step === 4) {
      const allAnchorsDone = session.anchorsDone.every(Boolean);

      if (!allAnchorsDone) {
        vDrillTargets.forEach((t, idx) => {
          pulseBullseye(t.ringMat, t.coreMat, alignedIndex === idx && !session.anchorsDone[idx], idx);
        });

        const activeIdx =
          alignedIndex !== null &&
          alignedIndex >= 0 &&
          alignedIndex < 2 &&
          !session.anchorsDone[alignedIndex]
            ? alignedIndex
            : null;

        let justCompleted = false;
        if (activeIdx !== null) {
          const dx = activeIdx === 0 ? -0.22 : 0.22;
          vAnimDrill.visible = true;
          const plunge = isHolding ? 0.015 + vDrillHoldProgress[activeIdx] * 0.04 : 0;
          vAnimDrill.position.set(dx, 0.12 - plunge, 0.29);

          if (isHolding) {
            vrdBit.rotation.y += dt * 34;
            vShavingsGroup.visible = true;
            vShavingsGroup.position.set(dx, 0.06, 0.25);
            vShavingParticles.forEach((p, idx) => {
              const lt = (time * 2.2 + idx * 0.05) % 0.45;
              p.mesh.position.set(p.vx * lt, p.vy * lt * 0.7 - 1.2 * lt * lt, p.vz * lt);
            });
            workshopAudio.playDrillPulse();

            vDrillHoldProgress[activeIdx] = Math.min(1, vDrillHoldProgress[activeIdx] + dt / 0.65);
            if (vDrillHoldProgress[activeIdx] >= 1) {
              session.anchorsDone[activeIdx] = true;
              justCompleted = true;
              workshopAudio.playSnapComplete();
            }
          }
        }

        const drilledCount = session.anchorsDone.filter(Boolean).length;
        return {
          stepDone: false,
          subProgress: activeIdx !== null ? vDrillHoldProgress[activeIdx] : 0,
          completedCount: drilledCount,
          totalCount: 2,
          subActionLabel: 'Hold: Drill Base Anchor',
          justCompletedSubTarget: justCompleted,
        };
      }

      // Step 4b: Sump Drip Tray
      pulseBullseye(
        vTrayTarget.ringMat,
        vTrayTarget.coreMat,
        alignedIndex === 0 && !session.trayDone,
        0
      );
      const isAlignedTray = alignedIndex === 0 && !session.trayDone;
      let justCompleted = false;

      if (isAlignedTray) {
        vAnimTrayRoll.visible = true;
        vAnimTrayRoll.position.set(-0.2 + vTrayHoldProgress * 0.4, 0.09, 0.2);
        vAnimTrayRoll.rotation.z = -vTrayHoldProgress * 5.5;

        if (isHolding) {
          workshopAudio.playPlanting();
          vTrayHoldProgress = Math.min(1, vTrayHoldProgress + dt / 0.6);
          if (vTrayHoldProgress >= 1) {
            session.trayDone = true;
            justCompleted = true;
            workshopAudio.playSnapComplete();
          }
        }
      }

      return {
        stepDone: session.trayDone,
        subProgress: isAlignedTray ? vTrayHoldProgress : 0,
        completedCount: session.trayDone ? 1 : 0,
        totalCount: 1,
        subActionLabel: 'Hold: Fit Sump Drip Tray',
        justCompletedSubTarget: justCompleted,
      };
    }

    return {
      stepDone: false,
      subProgress: 0,
      completedCount: 0,
      totalCount: 0,
      subActionLabel: 'Build Vertical Rack',
    };
  };

  const update = (dt: number, time: number, nowMs: number) => {
    const pulseScale = 1 + Math.sin(time * 3.8) * 0.03;
    rackBeacon.scale.set(pulseScale, pulseScale, 1);

    if (step5Halo.visible) {
      step5HaloMat.opacity = 0.48 + Math.sin(time * 5.2) * 0.28;
    }
    if (swatchCaddy.visible) {
      swatchBlock.rotation.y = time * 0.7;
    }
    if (vStep5Halo.visible) {
      vStep5HaloMat.opacity = 0.48 + Math.sin(time * 5.2) * 0.28;
    }
    if (verticalSwatchCaddy.visible) {
      vSwatchBlock.rotation.y = time * 0.7;
    }

    const forecast = WEATHER_FORECASTS[activeWeatherMode] ?? WEATHER_FORECASTS.normal;
    const windSpeed = forecast.windSpeedMult * 3.2;
    anemometerGroup.rotation.y = time * windSpeed;
    weatherDome.rotation.y = time * 0.45;
    if (jojoInstalledGroup.visible) {
      gaugeWaterBar.scale.x = 1 + Math.sin(time * 2.6) * 0.05;
      gaugeWaterBar.scale.z = 1 + Math.cos(time * 2.6) * 0.05;
    }
    if (windbreakGroup.visible) {
      windbreakNetMat.opacity = 0.5 + Math.sin(time * (2.2 + forecast.windSpeedMult)) * 0.06;
    }

    weatherFx.update(dt, time, activeWeatherMode, activeWindbreak, activeStormBrace);
    horizon.update(time);

    if (solarWarningActive) {
      const pulse = 0.5 + Math.sin(time * 7.5) * 0.45;
      solarWarningRingMat.color.setHex(pulse > 0.5 ? 0xef4444 : 0xf59e0b);
      solarWarningRingMat.opacity = 0.55 + pulse * 0.45;
      solarAlertFrame.visible = true;
      solarAlertFrameMat.opacity = 0.14 + pulse * 0.22;
      solarBeacon.scale.setScalar(1 + pulse * 0.16);
    } else {
      solarWarningRingMat.color.setHex(0xfacc15);
      solarWarningRingMat.opacity = 0.85;
      solarAlertFrame.visible = false;
      solarBeacon.scale.setScalar(1);
    }

    const swayDamp =
      (activeWindbreak ? 0.38 : 1.0) * (activeStormBrace ? 0.72 : 1.0);
    const leafSwayAmp = Math.min(0.14, 0.025 + forecast.windSpeedMult * 0.038 * swayDamp);
    const leafSwayFreq = 1.4 + forecast.windSpeedMult * 1.9;

    tierVisuals.forEach((tv, idx) => {
      const live = computeTierLiveMetrics(
        tv.tier,
        nowMs,
        activeWeatherMode,
        activeShadeCloth,
        activeWindbreak,
        activeStormBrace
      );

      if (live.waterPct > 0) {
        tv.waterGroup.visible = true;
        tv.waterGroup.scale.y = Math.max(0.18, live.waterPct / 100);
        tv.pulses.forEach((p, pidx) => {
          p.visible = true;
          const phase = (time * 0.55 + pidx * 0.25 + idx * 0.15) % 1;
          p.position.y = -0.102 + phase * 0.088;
        });
      } else {
        tv.waterGroup.visible = false;
        tv.pulses.forEach((p) => {
          p.visible = false;
        });
      }

      if (tv.sprouts.length > 0) {
        const s = 0.34 + (live.growthPct / 100) * 0.85;
        tv.sprouts.forEach((sp, sidx) => {
          sp.scale.set(s, s, s);
          sp.rotation.z = Math.sin(time * leafSwayFreq + sidx + idx) * leafSwayAmp;
        });
      }

      tv.harvestRing.visible = live.harvestReady;
      if (live.harvestReady) {
        const hPulse = 1 + Math.sin(time * 4.2 + idx) * 0.08;
        tv.harvestRing.scale.set(hPulse, hPulse, 1);
        tv.harvestRing.rotation.z = time * 1.1;
      }
    });

    verticalTowerVisuals.forEach((tv, idx) => {
      const effectiveTier: TierSaveState = tv.pod?.structureType
        ? {
            ...gardenPodToTierState(tv.pod),
            cropId: tv.pod.cropId ?? tv.slot.cropId,
            plantedAtMs: tv.pod.plantedAtMs ?? tv.slot.plantedAtMs,
            wateredAtMs: tv.pod.wateredAtMs ?? tv.slot.wateredAtMs,
          }
        : {
            tierIndex: tv.slot.slotIndex,
            pipeInstalled: tv.slot.built && tv.slot.towerInstalled,
            cropId: tv.slot.cropId,
            plantedAtMs: tv.slot.plantedAtMs,
            wateredAtMs: tv.slot.wateredAtMs,
            waterDurationHours: tv.slot.waterDurationHours,
            harvested: tv.slot.harvested,
          };

      const live = computeTierLiveMetrics(
        effectiveTier,
        nowMs,
        activeWeatherMode,
        activeShadeCloth,
        activeWindbreak,
        activeStormBrace
      );

      if (tv.alertRing) {
        const s = 1 + Math.sin(time * 5.2 + idx) * 0.08;
        tv.alertRing.scale.set(s, s, 1);
      }

      const isHorizontalPod = tv.pod?.structureType === 'horizontal';
      if (live.waterPct > 0) {
        tv.waterGroup.visible = true;
        tv.waterGroup.scale.y = Math.max(0.14, live.waterPct / 100);
        tv.pulses.forEach((p, pidx) => {
          p.visible = true;
          const phase = (time * 0.72 + pidx * 0.25 + idx * 0.17) % 1;
          p.position.y = isHorizontalPod ? -0.092 + phase * 0.072 : 1.08 - phase * 0.72;
        });
      } else {
        tv.waterGroup.visible = false;
        tv.pulses.forEach((p) => {
          p.visible = false;
        });
      }

      if (tv.sprouts.length > 0) {
        const s = (isHorizontalPod ? 0.34 : 0.42) + (live.growthPct / 100) * 0.85;
        tv.sprouts.forEach((sp, sidx) => {
          sp.scale.set(s, s, s);
          sp.rotation.z = Math.sin(time * leafSwayFreq + sidx + idx) * leafSwayAmp;
        });
      }

      tv.harvestRing.visible = live.harvestReady;
      if (live.harvestReady) {
        const hPulse = 1 + Math.sin(time * 4.2 + idx) * 0.08;
        tv.harvestRing.scale.set(hPulse, hPulse, 1);
        tv.harvestRing.rotation.z = time * 1.1;
      }
    });
  };

  const dispose = () => {
    clearDynamicRack();
    clearDynamicVerticalRacks();
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    disposables.forEach((d) => d.dispose());
  };

  const setDoorOpenFactors = (
    kitchenOpen: number,
    compostOpen: number,
    solarOpen = 0,
    bioLabOpen = 0
  ) => {
    kitchenDoorPivot.rotation.y = THREE.MathUtils.clamp(kitchenOpen, 0, 1) * 1.25;
    compostDoorPivot.rotation.y = THREE.MathUtils.clamp(compostOpen, 0, 1) * 1.25;
    solarDoorPivot.rotation.y = THREE.MathUtils.clamp(solarOpen, 0, 1) * 1.25;
    bioLabDoorPivot.rotation.y = THREE.MathUtils.clamp(bioLabOpen, 0, 1) * 1.25;
  };

  const setSolarDoorWarning = (active: boolean) => {
    solarWarningActive = active;
  };

  return {
    group,
    colliders,
    rackAnchor: new THREE.Vector3(2.2, 0, -1.2),
    verticalRackAnchor: new THREE.Vector3(-2.55, 0, -1.2),
    jojoAnchor: new THREE.Vector3(4.5, 0, -4.4),
    weatherAnchor: new THREE.Vector3(0, 0, -4.6),
    kitchenDoorAnchor: new THREE.Vector3(-4.0, 0, 6.28),
    compostDoorAnchor: new THREE.Vector3(1.6, 0, 6.28),
    solarDoorAnchor: new THREE.Vector3(6.3, 0, 2.4),
    bioLabDoorAnchor: new THREE.Vector3(-6.3, 0, 3.2),
    setDoorOpenFactors,
    setSolarDoorWarning,
    setGardenState,
    getRackRaycastTargets,
    stepRackManualTool,
    resetRackBuildToolProgress,
    getVerticalRackRaycastTargets,
    stepVerticalRackManualTool,
    resetVerticalRackBuildToolProgress,
    update,
    dispose,
  };
}
