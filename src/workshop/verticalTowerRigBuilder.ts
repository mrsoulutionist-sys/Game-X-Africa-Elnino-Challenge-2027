import * as THREE from 'three';
import { workshopAudio } from './audio';
import type {
  HydroponicRigHandle,
  ManualToolStepResult,
  RigActionAnim,
} from './hydroponicRigBuilder';
import type { WorkshopMaterials } from './materials';
import {
  createPropBrandPlaque,
  type DynamicSponsorController,
} from './sponsorSignage';
import type { BuildStepId } from './steps';

const BENCH_TOP_Y = 0.928;
const BASE_DRUM_HEIGHT = 0.155;
const BASE_LID_HEIGHT = 0.022;
const DECK_TOP_Y = BENCH_TOP_Y + BASE_DRUM_HEIGHT + BASE_LID_HEIGHT; // ~1.105m
const TOWER_RADIUS = 0.105;
const TOWER_HEIGHT = 0.74;
const TOWER_CENTER_Y = DECK_TOP_Y + TOWER_HEIGHT * 0.5; // ~1.475m

interface TowerPortDef {
  nx: number;
  nz: number;
  y: number;
  yaw: number;
}

const RAW_PORT_SPECS: Array<{ sx: number; sz: number; y: number }> = [
  { sx: -0.90, sz: 0.435, y: 1.24 }, // Port 0: Left lower
  { sx: 0.90, sz: 0.435, y: 1.38 },  // Port 1: Right lower-mid
  { sx: -0.84, sz: 0.54, y: 1.54 },  // Port 2: Left upper-mid
  { sx: 0.84, sz: 0.54, y: 1.68 },   // Port 3: Right upper
];

const TOWER_PORTS: TowerPortDef[] = RAW_PORT_SPECS.map((p) => {
  const len = Math.hypot(p.sx, p.sz) || 1;
  const nx = p.sx / len;
  const nz = p.sz / len;
  return {
    nx,
    nz,
    y: p.y,
    yaw: Math.atan2(nx, nz),
  };
});

const LOCK_CLAMP_X_POSITIONS = [-0.145, 0.145];

export function buildVerticalTowerRig(
  mats: WorkshopMaterials,
  maxAnisotropy = 4,
  sponsorController?: DynamicSponsorController
): HydroponicRigHandle {
  const group = new THREE.Group();
  const disposableGeoms: THREE.BufferGeometry[] = [];
  const disposableMats: THREE.Material[] = [];

  const spongeDryColor = new THREE.Color(0x473c35);
  const spongeWetColor = new THREE.Color(0x1f1916);
  const portSpongeMats: THREE.MeshStandardMaterial[] = [];

  // Smoked translucent reservoir drum material for cutaway X-ray mode
  const baseXrayMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.25,
    metalness: 0.05,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  disposableMats.push(baseXrayMat);

  if (sponsorController) {
    const towerPlaqueFront = createPropBrandPlaque({
      controller: sponsorController,
      slotId: 'kitchen_pvc_piping',
      width: 0.44,
      height: 0.15,
      mats,
      maxAnisotropy,
      disposables: disposableMats,
    });
    towerPlaqueFront.position.set(0, BENCH_TOP_Y + 0.055, 0.34);
    towerPlaqueFront.rotation.x = -0.35;
    group.add(towerPlaqueFront);
  }

  // --------------------------------------------------------------------------
  // 1. Pre-Assembly Workbench Parts + Manual Base-Lock Clamps (Step 2)
  // --------------------------------------------------------------------------
  const rawStockGroup = new THREE.Group();
  group.add(rawStockGroup);

  // Staged upright tower tube resting beside the circular reservoir base
  const looseColumn = new THREE.Mesh(
    new THREE.CylinderGeometry(TOWER_RADIUS, TOWER_RADIUS, TOWER_HEIGHT, 24),
    mats.pvcMat
  );
  looseColumn.rotation.z = Math.PI * 0.5;
  looseColumn.position.set(0.32, BENCH_TOP_Y + TOWER_RADIUS + 0.008, -0.02);
  looseColumn.castShadow = true;
  rawStockGroup.add(looseColumn);

  // Staged Circular Reservoir Base & White Deck Lid at center-left of workbench
  const stagedBase = new THREE.Group();
  stagedBase.position.set(-0.34, BENCH_TOP_Y, 0);
  rawStockGroup.add(stagedBase);

  const stagedDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.225, BASE_DRUM_HEIGHT, 28),
    mats.darkMetalMat
  );
  stagedDrum.position.y = BASE_DRUM_HEIGHT * 0.5;
  stagedDrum.castShadow = true;
  stagedBase.add(stagedDrum);

  const stagedLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.255, 0.255, BASE_LID_HEIGHT, 28),
    mats.pvcMat
  );
  stagedLid.position.y = BASE_DRUM_HEIGHT + BASE_LID_HEIGHT * 0.5;
  stagedLid.castShadow = true;
  stagedBase.add(stagedLid);

  const stagedCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.114, 0.122, 0.036, 22),
    mats.pvcMat
  );
  stagedCollar.position.y = BASE_DRUM_HEIGHT + BASE_LID_HEIGHT + 0.018;
  stagedBase.add(stagedCollar);

  const guideMat = new THREE.LineBasicMaterial({ color: 0x6ee7b7, transparent: true, opacity: 0.55 });
  disposableMats.push(guideMat);
  const guideCirclePts: THREE.Vector3[] = [];
  for (let i = 0; i <= 32; i++) {
    const a = (i / 32) * Math.PI * 2;
    guideCirclePts.push(
      new THREE.Vector3(-0.34 + Math.cos(a) * 0.27, BENCH_TOP_Y + 0.003, Math.sin(a) * 0.27)
    );
  }
  const guideGeom = new THREE.BufferGeometry().setFromPoints(guideCirclePts);
  disposableGeoms.push(guideGeom);
  rawStockGroup.add(new THREE.Line(guideGeom, guideMat));

  // Two manual clamp lock targets on the circular base deck
  const lockTargetGroups: THREE.Group[] = [];
  const lockHitMeshes: THREE.Mesh[] = [];
  const lockRingMats: THREE.MeshBasicMaterial[] = [];
  const lockLatchMeshes: THREE.Mesh[] = [];

  const hitboxMat = new THREE.MeshBasicMaterial({ visible: false });
  disposableMats.push(hitboxMat);

  LOCK_CLAMP_X_POSITIONS.forEach((lx, idx) => {
    const lg = new THREE.Group();
    lg.position.set(-0.34 + lx, BENCH_TOP_Y + BASE_DRUM_HEIGHT + BASE_LID_HEIGHT + 0.016, 0.06);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    disposableMats.push(ringMat);
    lockRingMats.push(ringMat);

    const clampRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0055, 8, 22), ringMat);
    clampRing.rotation.x = Math.PI * 0.5;
    lg.add(clampRing);

    const latch = new THREE.Mesh(
      new THREE.BoxGeometry(0.045, 0.022, 0.026),
      mats.brassMat
    );
    latch.visible = false;
    lg.add(latch);
    lockLatchMeshes.push(latch);

    const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), hitboxMat);
    hitSphere.userData.targetKind = 'base_lock';
    hitSphere.userData.targetIndex = idx;
    lg.add(hitSphere);
    lockHitMeshes.push(hitSphere);

    rawStockGroup.add(lg);
    lockTargetGroups.push(lg);
  });

  // --------------------------------------------------------------------------
  // 2. Assembled Vertical Hydroponic Tower on Circular Reservoir Base
  // --------------------------------------------------------------------------
  const towerAssemblyGroup = new THREE.Group();
  towerAssemblyGroup.visible = false;
  group.add(towerAssemblyGroup);

  const pvcOpaqueShellParts: THREE.Mesh[] = [];

  // Dark Circular Reservoir Drum at Base
  const baseDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.265, 0.25, BASE_DRUM_HEIGHT, 32),
    mats.darkMetalMat
  );
  baseDrum.position.set(0, BENCH_TOP_Y + BASE_DRUM_HEIGHT * 0.5, 0);
  baseDrum.castShadow = true;
  baseDrum.receiveShadow = true;
  towerAssemblyGroup.add(baseDrum);

  // Crisp White Circular Reservoir Top Deck / Lid (matching photo)
  const baseLid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.282, 0.282, BASE_LID_HEIGHT, 32),
    mats.pvcMat
  );
  baseLid.position.set(0, BENCH_TOP_Y + BASE_DRUM_HEIGHT + BASE_LID_HEIGHT * 0.5, 0);
  baseLid.castShadow = true;
  baseLid.receiveShadow = true;
  towerAssemblyGroup.add(baseLid);
  pvcOpaqueShellParts.push(baseLid);

  const baseLidRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.282, 0.0065, 8, 32),
    mats.pvcMat
  );
  baseLidRim.rotation.x = Math.PI * 0.5;
  baseLidRim.position.set(0, DECK_TOP_Y - 0.004, 0);
  towerAssemblyGroup.add(baseLidRim);
  pvcOpaqueShellParts.push(baseLidRim);

  const baseCapGroup = new THREE.Group();
  towerAssemblyGroup.add(baseCapGroup);

  // Central Mounting Collar Flange on Reservoir Deck
  const baseMountCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.118, 0.128, 0.04, 24),
    mats.pvcMat
  );
  baseMountCollar.position.set(0, DECK_TOP_Y + 0.02, 0);
  baseMountCollar.castShadow = true;
  baseCapGroup.add(baseMountCollar);
  pvcOpaqueShellParts.push(baseMountCollar);

  // Two brass locking clamps seated on the base collar
  [-0.14, 0.14].forEach((cx) => {
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.02, 0.046), mats.brassMat);
    clamp.position.set(cx, DECK_TOP_Y + 0.012, 0);
    baseCapGroup.add(clamp);
  });

  // Internal Reservoir Water Volume + Submersible Pump + Central Riser Pipe (Cutaway X-Ray)
  const baseWaterGroup = new THREE.Group();
  baseWaterGroup.position.set(0, BENCH_TOP_Y + 0.012, 0);
  baseWaterGroup.scale.set(1, 0.001, 1);
  baseWaterGroup.visible = false;
  towerAssemblyGroup.add(baseWaterGroup);

  const baseWaterPool = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.23, 0.115, 28),
    mats.waterMat
  );
  baseWaterPool.position.y = 0.058;
  baseWaterGroup.add(baseWaterPool);

  const internalRiserGroup = new THREE.Group();
  towerAssemblyGroup.add(internalRiserGroup);

  const sumpPump = new THREE.Mesh(
    new THREE.BoxGeometry(0.068, 0.058, 0.058),
    mats.drillBodyMat
  );
  sumpPump.position.set(0, BENCH_TOP_Y + 0.04, 0);
  internalRiserGroup.add(sumpPump);

  const centerFeedPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, TOWER_HEIGHT + 0.14, 12),
    mats.pvcCutEdgeMat
  );
  centerFeedPipe.position.set(0, BENCH_TOP_Y + 0.07 + (TOWER_HEIGHT + 0.14) * 0.5, 0);
  internalRiserGroup.add(centerFeedPipe);

  // Trickling water droplets falling inside the tower shaft (visible in Cutaway mode)
  const trickleDropMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.8,
  });
  disposableMats.push(trickleDropMat);
  const trickleDrops: THREE.Mesh[] = [];
  for (let d = 0; d < 8; d++) {
    const ang = (d / 8) * Math.PI * 2;
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.009, 8, 6), trickleDropMat);
    drop.position.set(Math.cos(ang) * 0.052, TOWER_CENTER_Y, Math.sin(ang) * 0.052);
    drop.visible = false;
    towerAssemblyGroup.add(drop);
    trickleDrops.push(drop);
  }

  // Upright White PVC Tower Column
  const towerShell = new THREE.Mesh(
    new THREE.CylinderGeometry(TOWER_RADIUS, TOWER_RADIUS, TOWER_HEIGHT, 28, 1, true),
    mats.pvcMat
  );
  towerShell.position.set(0, TOWER_CENTER_Y, 0);
  towerShell.castShadow = true;
  towerShell.receiveShadow = true;
  towerAssemblyGroup.add(towerShell);
  pvcOpaqueShellParts.push(towerShell);

  const innerTowerMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.55,
    side: THREE.BackSide,
  });
  disposableMats.push(innerTowerMat);
  const towerInnerWall = new THREE.Mesh(
    new THREE.CylinderGeometry(TOWER_RADIUS - 0.004, TOWER_RADIUS - 0.004, TOWER_HEIGHT - 0.01, 24, 1, true),
    innerTowerMat
  );
  towerInnerWall.position.set(0, TOWER_CENTER_Y, 0);
  towerAssemblyGroup.add(towerInnerWall);

  // Horizontal Modular Seam Rings along upright column (matches photo!)
  [1.24, 1.39, 1.54, 1.69, 1.835].forEach((ry) => {
    const seamRing = new THREE.Mesh(
      new THREE.TorusGeometry(TOWER_RADIUS + 0.0015, 0.0045, 8, 28),
      mats.pvcMat
    );
    seamRing.rotation.x = Math.PI * 0.5;
    seamRing.position.set(0, ry, 0);
    towerAssemblyGroup.add(seamRing);
    pvcOpaqueShellParts.push(seamRing);
  });

  // Top Distributor Cap & Funnel Port
  const topCapGroup = new THREE.Group();
  towerAssemblyGroup.add(topCapGroup);

  const topCap = new THREE.Mesh(
    new THREE.CylinderGeometry(TOWER_RADIUS + 0.009, TOWER_RADIUS + 0.009, 0.026, 26),
    mats.pvcMat
  );
  topCap.position.set(0, DECK_TOP_Y + TOWER_HEIGHT + 0.013, 0);
  topCap.castShadow = true;
  topCapGroup.add(topCap);
  pvcOpaqueShellParts.push(topCap);

  const topFunnel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.036, 0.05, 20, 1, true),
    mats.pvcMat
  );
  topFunnel.position.set(0, DECK_TOP_Y + TOWER_HEIGHT + 0.05, 0);
  topFunnel.castShadow = true;
  topCapGroup.add(topFunnel);

  const topFunnelHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.034, 0.034, 0.015, 16),
    mats.darkMetalMat
  );
  topFunnelHole.position.set(0, DECK_TOP_Y + TOWER_HEIGHT + 0.028, 0);
  topCapGroup.add(topFunnelHole);

  // Tower End-Cap Targets (0 = Base Collar, 1 = Top Distributor Cap)
  const capTargetGroups: THREE.Group[] = [];
  const capHitMeshes: THREE.Mesh[] = [];
  const capRingMats: THREE.MeshBasicMaterial[] = [];

  [
    { y: DECK_TOP_Y + 0.022, r: 0.128 },
    { y: DECK_TOP_Y + TOWER_HEIGHT + 0.018, r: TOWER_RADIUS + 0.014 },
  ].forEach((spec, idx) => {
    const cg = new THREE.Group();
    cg.position.set(0, spec.y, 0);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    disposableMats.push(ringMat);
    capRingMats.push(ringMat);

    const capRing = new THREE.Mesh(new THREE.TorusGeometry(spec.r, 0.006, 10, 28), ringMat);
    capRing.rotation.x = Math.PI * 0.5;
    cg.add(capRing);

    const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(0.145, 10, 8), hitboxMat);
    hitSphere.position.set(0, 0.01, spec.r * 0.65);
    hitSphere.userData.targetKind = 'cap_tower';
    hitSphere.userData.targetIndex = idx;
    cg.add(hitSphere);
    capHitMeshes.push(hitSphere);

    towerAssemblyGroup.add(cg);
    capTargetGroups.push(cg);
  });

  // --------------------------------------------------------------------------
  // 3. Staggered Circular Holes on Either Side + Horizontal Drill Bullseyes (Step 4)
  // --------------------------------------------------------------------------
  const portsGroup = new THREE.Group();
  towerAssemblyGroup.add(portsGroup);

  const individualHoleMeshes: THREE.Group[] = [];
  const drillTargetGroups: THREE.Group[] = [];
  const drillHitMeshes: THREE.Mesh[] = [];
  const drillBullseyeMats: THREE.MeshBasicMaterial[] = [];

  // --------------------------------------------------------------------------
  // 4. Small Angled Containers + Porous Sponge + Seed + Sprout Greens (Step 6 & 8)
  // --------------------------------------------------------------------------
  const plantingGroup = new THREE.Group();
  plantingGroup.visible = false;
  towerAssemblyGroup.add(plantingGroup);

  const plantSprouts: THREE.Group[] = [];
  const moistureRings: THREE.Mesh[] = [];
  const individualCupGroups: THREE.Group[] = [];
  const individualMediaGroups: THREE.Group[] = [];
  const cupTargetGroups: THREE.Group[] = [];
  const cupHitMeshes: THREE.Mesh[] = [];
  const cupBullseyeMats: THREE.MeshBasicMaterial[] = [];

  const leafGeom = new THREE.SphereGeometry(0.034, 10, 8);
  leafGeom.scale(1.18, 0.25, 1.48);
  disposableGeoms.push(leafGeom);

  const cupWallMat = mats.pvcMat.clone();
  cupWallMat.side = THREE.DoubleSide;
  disposableMats.push(cupWallMat);

  TOWER_PORTS.forEach((port, idx) => {
    const surfaceX = port.nx * TOWER_RADIUS;
    const surfaceZ = port.nz * TOWER_RADIUS;

    // Anchor aligned so local +Z points radially outward from the tower side wall
    const holePair = new THREE.Group();
    holePair.position.set(surfaceX, port.y, surfaceZ);
    holePair.rotation.y = port.yaw;
    holePair.visible = false;

    const holeCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.038, 0.0055, 10, 22),
      mats.pvcCutEdgeMat
    );
    holePair.add(holeCollar);

    const holeInterior = new THREE.Mesh(
      new THREE.CircleGeometry(0.035, 20),
      mats.darkMetalMat
    );
    holeInterior.position.z = 0.001;
    holePair.add(holeInterior);

    portsGroup.add(holePair);
    individualHoleMeshes.push(holePair);

    // Drill Target Bullseye facing outward on left/right side
    const dg = new THREE.Group();
    dg.position.set(port.nx * (TOWER_RADIUS + 0.006), port.y, port.nz * (TOWER_RADIUS + 0.006));
    dg.rotation.y = port.yaw;

    const bMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    disposableMats.push(bMat);
    drillBullseyeMats.push(bMat);

    const outerRing = new THREE.Mesh(new THREE.RingGeometry(0.029, 0.042, 24), bMat);
    dg.add(outerRing);

    const centerDot = new THREE.Mesh(new THREE.CircleGeometry(0.01, 14), bMat);
    centerDot.position.z = 0.001;
    dg.add(centerDot);

    const hitSphere = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), hitboxMat);
    hitSphere.position.z = 0.035;
    hitSphere.userData.targetKind = 'drill_tower';
    hitSphere.userData.targetIndex = idx;
    dg.add(hitSphere);
    drillHitMeshes.push(hitSphere);

    portsGroup.add(dg);
    drillTargetGroups.push(dg);

    // Individual Angled Cup Insertion Bullseye Target
    const cg = new THREE.Group();
    cg.position.set(port.nx * (TOWER_RADIUS + 0.008), port.y, port.nz * (TOWER_RADIUS + 0.008));
    cg.rotation.y = port.yaw;

    const cMat = new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    disposableMats.push(cMat);
    cupBullseyeMats.push(cMat);

    const cupOuter = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.044, 24), cMat);
    cg.add(cupOuter);

    const cupDot = new THREE.Mesh(new THREE.CircleGeometry(0.011, 14), cMat);
    cupDot.position.z = 0.001;
    cg.add(cupDot);

    const cupHit = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 8), hitboxMat);
    cupHit.position.z = 0.035;
    cupHit.userData.targetKind = 'cup_tower';
    cupHit.userData.targetIndex = idx;
    cg.add(cupHit);
    cupHitMeshes.push(cupHit);

    towerAssemblyGroup.add(cg);
    cupTargetGroups.push(cg);

    // Small Angled Cup Container + Sponge + Seed + Sprouting Greens slotted into hole
    const podAnchor = new THREE.Group();
    podAnchor.position.set(surfaceX, port.y, surfaceZ);
    podAnchor.rotation.y = port.yaw;
    plantingGroup.add(podAnchor);

    // Slotted at ~36 deg angle from vertical (cup mouth opens upward & outward, base slots inward into circular hole)
    const angledCupPivot = new THREE.Group();
    angledCupPivot.position.set(0, -0.004, 0.006);
    angledCupPivot.rotation.x = 0.62;
    podAnchor.add(angledCupPivot);

    const cupGroup = new THREE.Group();
    cupGroup.visible = false;
    angledCupPivot.add(cupGroup);
    individualCupGroups.push(cupGroup);

    const cupBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.041, 0.025, 0.072, 18, 1, true),
      cupWallMat
    );
    cupBody.castShadow = true;
    cupGroup.add(cupBody);

    const cupBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.024, 0.008, 16),
      mats.pvcMat
    );
    cupBase.position.y = -0.034;
    cupGroup.add(cupBase);

    const cupRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.041, 0.0045, 8, 20),
      mats.pvcMat
    );
    cupRim.rotation.x = Math.PI * 0.5;
    cupRim.position.y = 0.036;
    cupGroup.add(cupRim);

    // Media group (porous sponge, seeds, moisture ring, sprout)
    const mediaGroup = new THREE.Group();
    mediaGroup.visible = false;
    angledCupPivot.add(mediaGroup);
    individualMediaGroups.push(mediaGroup);

    // Porous Sponge Plug inside angled cup
    const spongeMat = new THREE.MeshStandardMaterial({
      color: spongeDryColor.clone(),
      roughness: 0.94,
      metalness: 0.0,
    });
    disposableMats.push(spongeMat);
    portSpongeMats.push(spongeMat);

    const spongePlug = new THREE.Mesh(
      new THREE.CylinderGeometry(0.034, 0.022, 0.048, 14),
      spongeMat
    );
    spongePlug.position.y = 0.017;
    mediaGroup.add(spongePlug);

    // Subtle dark center seed slit across top of sponge
    const spongeSlit = new THREE.Mesh(
      new THREE.BoxGeometry(0.028, 0.004, 0.006),
      mats.darkMetalMat
    );
    spongeSlit.position.y = 0.041;
    mediaGroup.add(spongeSlit);

    // Golden seeds nestled in sponge slit
    const seedA = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 8, 6), mats.seedMat);
    seedA.position.set(-0.006, 0.043, 0.002);
    mediaGroup.add(seedA);

    const seedB = new THREE.Mesh(new THREE.SphereGeometry(0.0048, 8, 6), mats.seedMat);
    seedB.position.set(0.006, 0.043, -0.002);
    mediaGroup.add(seedB);

    // Subtle water sheen ring around hydrated sponge
    const moistRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
    });
    disposableMats.push(moistRingMat);
    const moistRing = new THREE.Mesh(new THREE.RingGeometry(0.015, 0.028, 16), moistRingMat);
    moistRing.rotation.x = -Math.PI * 0.5;
    moistRing.position.y = 0.042;
    moistRing.visible = false;
    mediaGroup.add(moistRing);
    moistureRings.push(moistRing);

    // Lush angled basil/lettuce greens growing outward and upward out of the angled sponge
    const sprout = new THREE.Group();
    sprout.position.set(0, 0.04, 0);
    sprout.rotation.x = -0.18; // slightly upright relative to tilted cup
    sprout.scale.set(0.001, 0.001, 0.001);
    sprout.visible = false;

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0065, 0.11, 8), mats.stemMat);
    stem.position.y = 0.055;
    stem.castShadow = true;
    sprout.add(stem);

    for (let l = 0; l < 8; l++) {
      const leafPivot = new THREE.Group();
      const tier = Math.floor(l / 2);
      leafPivot.position.y = 0.026 + tier * 0.025;
      leafPivot.rotation.y = l * 1.75 + idx * 0.9;

      const leafMesh = new THREE.Mesh(leafGeom, l % 2 === 0 ? mats.leafMat : mats.leafLightMat);
      leafMesh.position.set(0, 0.008, 0.038);
      leafMesh.rotation.x = 0.42 - tier * 0.08;
      leafMesh.castShadow = true;
      leafPivot.add(leafMesh);
      sprout.add(leafPivot);
    }

    mediaGroup.add(sprout);
    plantSprouts.push(sprout);
  });

  // --------------------------------------------------------------------------
  // 5. Interactive Clamp Wrench, Side-Drilling Cordless Drill, Water Pitcher & Shavings
  // --------------------------------------------------------------------------
  const animClampTool = new THREE.Group();
  animClampTool.visible = false;
  const toolHandle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.024), mats.sawGripMat);
  toolHandle.position.set(0.07, 0.03, 0);
  animClampTool.add(toolHandle);
  const toolHead = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.024, 14), mats.chromeMat);
  animClampTool.add(toolHead);
  group.add(animClampTool);

  const drillAimPivot = new THREE.Group();
  drillAimPivot.visible = false;
  group.add(drillAimPivot);

  const animDrill = new THREE.Group();
  // Rotate so drill's local -Y bit points horizontally into -Z (tower side wall)
  animDrill.rotation.x = Math.PI * 0.5;
  drillAimPivot.add(animDrill);

  const dBody = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.16, 12), mats.drillBodyMat);
  dBody.position.y = 0.16;
  animDrill.add(dBody);
  const dGrip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.115, 0.046), mats.drillBodyMat);
  dGrip.position.set(-0.068, 0.15, 0);
  dGrip.rotation.z = 0.35;
  animDrill.add(dGrip);
  const dBit = new THREE.Mesh(
    new THREE.CylinderGeometry(0.028, 0.028, 0.06, 14, 1, true),
    mats.brassMat
  );
  dBit.position.y = 0.045;
  animDrill.add(dBit);

  const animPitcher = new THREE.Group();
  animPitcher.visible = false;
  const pBody = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.18, 16), mats.pvcAcrylicWindowMat);
  animPitcher.add(pBody);
  const pWater = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.12, 14), mats.waterMat);
  pWater.position.y = -0.02;
  animPitcher.add(pWater);
  group.add(animPitcher);

  const pourStream = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.016, 0.24, 10), mats.waterStreamMat);
  pourStream.position.set(0, DECK_TOP_Y + TOWER_HEIGHT + 0.14, 0);
  pourStream.visible = false;
  group.add(pourStream);

  const shavingsGroup = new THREE.Group();
  shavingsGroup.visible = false;
  group.add(shavingsGroup);
  const shavingParticles: Array<{ mesh: THREE.Mesh; vx: number; vy: number; vz: number }> = [];
  for (let i = 0; i < 16; i++) {
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.006, 0.008), mats.pvcMat);
    shavingsGroup.add(chip);
    shavingParticles.push({
      mesh: chip,
      vx: ((i % 5) - 2) * 0.18,
      vy: 0.32 + (i % 3) * 0.16,
      vz: (((i * 3) % 5) - 2) * 0.16,
    });
  }

  // --------------------------------------------------------------------------
  // State & Manual Fabrication Drivers
  // --------------------------------------------------------------------------
  let currentStep: BuildStepId = 'GET_SAW';
  let activeAnim: RigActionAnim = 'none';
  let animElapsed = 0;
  let waterProgress = 0;
  let targetWaterProgress = 0;
  let spongeHydration = 0;
  let growthProgress = 0;
  let cutawayEnabled = false;

  const lockProgress = [0, 0];
  const lockDone = [false, false];
  const capProgress = [0, 0];
  const capDone = [false, false];
  const drillProgress = [0, 0, 0, 0];
  const portDone = [false, false, false, false];
  const cupProgress = [0, 0, 0, 0];
  const cupDone = [false, false, false, false];

  const applyCutaway = (enabled: boolean) => {
    cutawayEnabled = enabled;
    const mat = enabled ? mats.pvcXrayMat : mats.pvcMat;
    pvcOpaqueShellParts.forEach((m) => {
      m.material = mat;
    });
    baseDrum.material = enabled ? baseXrayMat : mats.darkMetalMat;
  };

  const setStepState = (step: BuildStepId, cutawayMode: boolean) => {
    currentStep = step;
    applyCutaway(cutawayMode);

    const isBaseLockStep = step === 'CUT_AND_ASSEMBLE_PVC';
    const isCapStep = step === 'FIT_END_CAPS';
    const isDrillStep = step === 'DRILL_PORTS';
    const isCupStep = step === 'INSERT_NET_CUPS';
    const hasTowerOnBase = step !== 'GET_SAW' && step !== 'CUT_AND_ASSEMBLE_PVC';
    const allCapsDone = hasTowerOnBase && !isCapStep;
    const allPortsDone = allCapsDone && step !== 'GET_DRILL' && step !== 'DRILL_PORTS';
    const allCupsDone = allPortsDone && !isCupStep;
    const hasSpongesAndMedia = step === 'FILL_AT_SINK' || step === 'POUR_AND_GROW' || step === 'COMPLETE';
    const hasWaterAndPlants = step === 'COMPLETE';

    if (step === 'GET_SAW') {
      lockProgress[0] = 0;
      lockProgress[1] = 0;
      lockDone[0] = false;
      lockDone[1] = false;
      lockLatchMeshes.forEach((l) => (l.visible = false));
    }
    if (!hasTowerOnBase) {
      capProgress[0] = 0;
      capProgress[1] = 0;
      capDone[0] = false;
      capDone[1] = false;
    }
    if (!allCapsDone) {
      for (let i = 0; i < 4; i++) {
        drillProgress[i] = 0;
        portDone[i] = false;
      }
    }
    if (!allPortsDone) {
      for (let i = 0; i < 4; i++) {
        cupProgress[i] = 0;
        cupDone[i] = false;
      }
    }

    rawStockGroup.visible = !hasTowerOnBase;
    lockTargetGroups.forEach((lg, i) => {
      lg.visible = isBaseLockStep;
      lockLatchMeshes[i].visible = lockDone[i];
    });

    towerAssemblyGroup.visible = hasTowerOnBase;
    baseCapGroup.visible = allCapsDone || (isCapStep && capDone[0]);
    topCapGroup.visible = allCapsDone || (isCapStep && capDone[1]);
    capTargetGroups.forEach((cg, i) => {
      cg.visible = isCapStep && !capDone[i];
    });

    portsGroup.visible = allCapsDone && step !== 'GET_DRILL';
    individualHoleMeshes.forEach((hm, i) => {
      hm.visible = allPortsDone || (isDrillStep && portDone[i]);
    });
    drillTargetGroups.forEach((dg, i) => {
      dg.visible = isDrillStep && !portDone[i];
    });

    plantingGroup.visible = allPortsDone;
    individualCupGroups.forEach((cg, i) => {
      cg.visible = allCupsDone || (isCupStep && cupDone[i]);
    });
    individualMediaGroups.forEach((mg) => {
      mg.visible = hasSpongesAndMedia;
    });
    cupTargetGroups.forEach((tg, i) => {
      tg.visible = isCupStep && !cupDone[i];
    });

    animClampTool.visible = false;
    drillAimPivot.visible = false;
    shavingsGroup.visible = false;

    if (!hasWaterAndPlants) {
      targetWaterProgress = 0;
      waterProgress = 0;
      spongeHydration = 0;
      growthProgress = 0;
      baseWaterGroup.visible = false;
      baseWaterGroup.scale.y = 0.001;
      trickleDrops.forEach((d) => {
        d.visible = false;
      });
      moistureRings.forEach((r) => {
        r.visible = false;
      });
      plantSprouts.forEach((s) => {
        s.visible = false;
        s.scale.set(0.001, 0.001, 0.001);
      });
      portSpongeMats.forEach((m) => m.color.copy(spongeDryColor));
    } else {
      targetWaterProgress = 1;
      baseWaterGroup.visible = true;
    }
  };

  const getRaycastTargets = (): THREE.Object3D[] => {
    if (currentStep === 'CUT_AND_ASSEMBLE_PVC') {
      return lockHitMeshes.filter((_, i) => !lockDone[i]);
    }
    if (currentStep === 'FIT_END_CAPS') {
      return capHitMeshes.filter((_, i) => !capDone[i]);
    }
    if (currentStep === 'DRILL_PORTS') {
      return drillHitMeshes.filter((_, i) => !portDone[i]);
    }
    if (currentStep === 'INSERT_NET_CUPS') {
      return cupHitMeshes.filter((_, i) => !cupDone[i]);
    }
    return [];
  };

  const snapTarget = (targetIndex: number): boolean => {
    if (currentStep === 'FIT_END_CAPS') {
      if (targetIndex < 0 || targetIndex >= capDone.length || capDone[targetIndex]) {
        return false;
      }
      capProgress[targetIndex] = 1;
      capDone[targetIndex] = true;
      if (targetIndex === 0) {
        baseCapGroup.visible = true;
      } else {
        topCapGroup.visible = true;
      }
      capTargetGroups[targetIndex].visible = false;
      workshopAudio.playSnapComplete();
      return true;
    }
    if (currentStep === 'INSERT_NET_CUPS') {
      if (targetIndex < 0 || targetIndex >= cupDone.length || cupDone[targetIndex]) {
        return false;
      }
      cupProgress[targetIndex] = 1;
      cupDone[targetIndex] = true;
      individualCupGroups[targetIndex].visible = true;
      cupTargetGroups[targetIndex].visible = false;
      workshopAudio.playSnapComplete();
      return true;
    }
    return false;
  };

  const stepManualTool = (
    dt: number,
    time: number,
    alignedIndex: number | null,
    isHolding: boolean
  ): ManualToolStepResult => {
    if (currentStep === 'CUT_AND_ASSEMBLE_PVC') {
      lockRingMats.forEach((mat, i) => {
        if (lockDone[i]) {
          mat.color.setHex(0x10b981);
          mat.opacity = 0.35;
        } else if (alignedIndex === i) {
          mat.color.setHex(0x34d399);
          mat.opacity = 1.0;
        } else {
          mat.color.setHex(0xfbbf24);
          mat.opacity = 0.72 + Math.sin(time * 4 + i) * 0.2;
        }
      });

      const activeIdx = alignedIndex !== null && !lockDone[alignedIndex] ? alignedIndex : null;
      if (activeIdx !== null && isHolding) {
        const lx = LOCK_CLAMP_X_POSITIONS[activeIdx];
        animClampTool.visible = true;
        animClampTool.position.set(-0.34 + lx, BENCH_TOP_Y + BASE_DRUM_HEIGHT + BASE_LID_HEIGHT + 0.022, 0.06);
        animClampTool.rotation.y = Math.sin(time * 18) * 0.45;
        workshopAudio.playSawStroke();

        lockProgress[activeIdx] = Math.min(1, lockProgress[activeIdx] + dt / 0.78);
        if (lockProgress[activeIdx] >= 1) {
          lockDone[activeIdx] = true;
          lockLatchMeshes[activeIdx].visible = true;
          workshopAudio.playSnapComplete();
        }
      } else {
        animClampTool.visible = false;
      }

      const completedCount = lockDone.filter(Boolean).length;
      return {
        stepDone: completedCount === lockDone.length,
        subProgress: activeIdx !== null ? lockProgress[activeIdx] : 0,
        completedCount,
        totalCount: lockDone.length,
      };
    }

    if (currentStep === 'FIT_END_CAPS') {
      capRingMats.forEach((mat, i) => {
        if (alignedIndex === i && !capDone[i]) {
          mat.color.setHex(0x34d399);
          mat.opacity = 1.0;
        } else {
          mat.color.setHex(0xfbbf24);
          mat.opacity = 0.75 + Math.sin(time * 4.2 + i) * 0.2;
        }
      });

      const activeIdx = alignedIndex !== null && !capDone[alignedIndex] ? alignedIndex : null;
      if (activeIdx !== null && isHolding) {
        workshopAudio.playSawStroke();
        capProgress[activeIdx] = Math.min(1, capProgress[activeIdx] + dt / 0.42);
        if (capProgress[activeIdx] >= 1) {
          snapTarget(activeIdx);
        }
      }

      const completedCount = capDone.filter(Boolean).length;
      return {
        stepDone: completedCount === capDone.length,
        subProgress: activeIdx !== null ? capProgress[activeIdx] : 0,
        completedCount,
        totalCount: capDone.length,
      };
    }

    if (currentStep === 'DRILL_PORTS') {
      drillBullseyeMats.forEach((mat, i) => {
        if (alignedIndex === i && !portDone[i]) {
          mat.color.setHex(0x34d399);
          mat.opacity = 1.0;
        } else {
          mat.color.setHex(0xfbbf24);
          mat.opacity = 0.75 + Math.sin(time * 4.5 + i) * 0.2;
        }
      });

      const activeIdx = alignedIndex !== null && !portDone[alignedIndex] ? alignedIndex : null;
      if (activeIdx !== null) {
        const port = TOWER_PORTS[activeIdx];
        drillAimPivot.visible = true;
        drillAimPivot.position.set(port.nx * TOWER_RADIUS, port.y, port.nz * TOWER_RADIUS);
        drillAimPivot.rotation.y = port.yaw;
        const plunge = isHolding ? 0.015 + drillProgress[activeIdx] * 0.036 : 0;
        animDrill.position.set(0, 0, 0.08 - plunge);

        if (isHolding) {
          dBit.rotation.y += dt * 32;
          shavingsGroup.visible = true;
          shavingsGroup.position.set(
            port.nx * (TOWER_RADIUS + 0.018),
            port.y,
            port.nz * (TOWER_RADIUS + 0.018)
          );
          shavingParticles.forEach((p, idx) => {
            const lt = (time * 2.1 + idx * 0.05) % 0.45;
            p.mesh.position.set(p.vx * lt, p.vy * lt * 0.7 - 1.2 * lt * lt, p.vz * lt);
          });
          workshopAudio.playDrillPulse();

          drillProgress[activeIdx] = Math.min(1, drillProgress[activeIdx] + dt / 0.76);
          if (drillProgress[activeIdx] >= 1) {
            portDone[activeIdx] = true;
            individualHoleMeshes[activeIdx].visible = true;
            drillTargetGroups[activeIdx].visible = false;
            workshopAudio.playSnapComplete();
          }
        } else {
          shavingsGroup.visible = false;
        }
      } else {
        drillAimPivot.visible = false;
        shavingsGroup.visible = false;
      }

      const completedCount = portDone.filter(Boolean).length;
      return {
        stepDone: completedCount === portDone.length,
        subProgress: activeIdx !== null ? drillProgress[activeIdx] : 0,
        completedCount,
        totalCount: portDone.length,
      };
    }

    if (currentStep === 'INSERT_NET_CUPS') {
      cupBullseyeMats.forEach((mat, i) => {
        if (alignedIndex === i && !cupDone[i]) {
          mat.color.setHex(0x34d399);
          mat.opacity = 1.0;
        } else {
          mat.color.setHex(0xfbbf24);
          mat.opacity = 0.75 + Math.sin(time * 4.5 + i) * 0.2;
        }
      });

      const activeIdx = alignedIndex !== null && !cupDone[alignedIndex] ? alignedIndex : null;
      if (activeIdx !== null && isHolding) {
        cupProgress[activeIdx] = Math.min(1, cupProgress[activeIdx] + dt / 0.32);
        if (cupProgress[activeIdx] >= 1) {
          snapTarget(activeIdx);
        }
      }

      const completedCount = cupDone.filter(Boolean).length;
      return {
        stepDone: completedCount === cupDone.length,
        subProgress: activeIdx !== null ? cupProgress[activeIdx] : 0,
        completedCount,
        totalCount: cupDone.length,
      };
    }

    animClampTool.visible = false;
    drillAimPivot.visible = false;
    shavingsGroup.visible = false;
    return { stepDone: false, subProgress: 0, completedCount: 0, totalCount: 0 };
  };

  const startActionAnim = (anim: RigActionAnim) => {
    activeAnim = anim;
    animElapsed = 0;
    if (anim === 'pouring') {
      animPitcher.visible = true;
      pourStream.visible = true;
    }
  };

  const update = (dt: number, time: number) => {
    if (activeAnim !== 'none') {
      animElapsed += dt;
      if (activeAnim === 'pouring') {
        const t = animElapsed;
        animPitcher.position.set(-0.14, DECK_TOP_Y + TOWER_HEIGHT + 0.24, 0);
        animPitcher.rotation.z = -Math.min(0.95, t * 1.8);
        pourStream.visible = t > 0.15 && t < 1.15;
        const pulse = 0.85 + Math.sin(time * 26) * 0.14;
        pourStream.scale.set(pulse, 1, pulse);
        if (t > 1.25) {
          animPitcher.visible = false;
          pourStream.visible = false;
          activeAnim = 'none';
        }
      } else if (animElapsed > 0.7) {
        activeAnim = 'none';
      }
    }

    if (currentStep === 'COMPLETE') {
      if (waterProgress < targetWaterProgress) {
        waterProgress = Math.min(1, waterProgress + dt * 0.72);
        baseWaterGroup.visible = true;
      }
      baseWaterGroup.scale.y = Math.max(0.01, waterProgress);

      if (waterProgress > 0.25) {
        trickleDrops.forEach((drop, idx) => {
          drop.visible = cutawayEnabled;
          const phase = (time * 0.85 + idx * 0.13) % 1;
          drop.position.y = DECK_TOP_Y + TOWER_HEIGHT - 0.03 - phase * (TOWER_HEIGHT - 0.06);
        });
      }

      if (waterProgress > 0.3 && spongeHydration < 1) {
        spongeHydration = Math.min(1, spongeHydration + dt * 0.55);
        portSpongeMats.forEach((m) => {
          m.color.copy(spongeDryColor).lerp(spongeWetColor, spongeHydration);
        });
      }

      if (waterProgress > 0.45) {
        moistureRings.forEach((r, idx) => {
          r.visible = true;
          const s = 0.82 + Math.sin(time * 2.2 + idx) * 0.15;
          r.scale.set(s, s, 1);
        });
      }

      if (spongeHydration > 0.45 && growthProgress < 1) {
        growthProgress = Math.min(1, growthProgress + dt * 0.35);
      }

      if (growthProgress > 0.01) {
        plantSprouts.forEach((sprout, idx) => {
          sprout.visible = true;
          const eased = 1 - Math.pow(1 - growthProgress, 2.2);
          const s = 0.1 + eased * 0.96;
          sprout.scale.set(s, s, s);
          sprout.rotation.z = Math.sin(time * 1.4 + idx * 1.2) * 0.035 * eased;
          sprout.rotation.x = -0.18 + Math.cos(time * 1.1 + idx * 0.8) * 0.025 * eased;
        });
      }
    }
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
      }
    });
    disposableGeoms.forEach((g) => g.dispose());
    disposableMats.forEach((m) => m.dispose());
  };

  setStepState('GET_SAW', false);

  return {
    group,
    setStepState,
    startActionAnim,
    getRaycastTargets,
    stepManualTool,
    snapTarget,
    update,
    dispose,
  };
}
