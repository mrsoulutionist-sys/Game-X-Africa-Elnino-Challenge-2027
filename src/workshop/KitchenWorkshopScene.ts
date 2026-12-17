import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { ActiveZone } from '../firebase/firebaseClient';
import type { SponsorSlotAssignment } from '../firebase/sponsorService';
import { workshopAudio } from './audio';
import {
  buildCompostStation,
  type CompostAnchorTarget,
  type CompostStationHandle,
  type CompostTimedAnimKind,
} from './compostStationBuilder';
import {
  DEFAULT_DOOR3_PROGRESS,
  type CompostContainerType,
  type Door3ProgressState,
  type DripBottleType,
  type MulchMaterialType,
} from './compostData';
import type { TierSaveState } from './crops';
import {
  buildGardenYard,
  type GardenResilienceState,
  type GardenYardHandle,
  type RackBuildSessionState,
} from './gardenYardBuilder';
import type { BuiltRackRecord, RackMaterialId } from './rackMaterials';
import { buildHydroponicRig, type HydroponicRigHandle } from './hydroponicRigBuilder';
import { buildKitchenWorkshopRoom, type AABB, type KitchenRoomHandle } from './kitchenRoomBuilder';
import { createWorkshopMaterials, type WorkshopMaterials } from './materials';
import { DynamicSponsorController } from './sponsorSignage';
import { DEFAULT_SOLAR_PROGRESS, type SolarProgressState } from './solarData';
import {
  buildSolarWorkshop,
  type SolarTargetKind,
  type SolarWorkshopHandle,
} from './solarWorkshopBuilder';
import {
  getBuildStepDef,
  type BuildStepId,
  type GradeTier,
  type KitchenBuildOption,
  type ToolId,
} from './steps';
import { buildVerticalTowerRig } from './verticalTowerRigBuilder';
import {
  createDefaultVerticalRacks,
  type VerticalRackBuildSessionState,
  type VerticalRackSlotIndex,
  type VerticalTowerRackSlot,
} from './verticalRacks';
import { buildBioLabRoom, type BioLabRoomHandle, type BioLabTargetKind } from './bioLabRoomBuilder';
import {
  BIO_RECIPES,
  createDefaultGardenPods,
  getIngredientById,
  isCraftSessionReadyToMix,
  type BioAlertType,
  type BioIngredientId,
  type BioLabCraftSession,
  type CraftedRemedyItem,
  type GardenPodSlot,
} from './bioLabData';
import { workshopVoiceover } from './voiceover';

export type WorkshopZone = ActiveZone | 'biolab';

export type GardenTargetKind =
  | 'rack'
  | 'vertical_racks'
  | 'jojo'
  | 'weather'
  | 'kitchen_door'
  | 'compost_door'
  | 'solar_door'
  | 'biolab_door'
  | null;
export type CompostTargetKind = CompostAnchorTarget | null;

export interface WorkshopHudState {
  activeZone: WorkshopZone;
  kitchenBuildOption: KitchenBuildOption;
  stepId: BuildStepId;
  toolId: ToolId;
  inRange: boolean;
  isBusy: boolean;
  cutawayMode: boolean;
  cutawayAvailable: boolean;
  targetLabel: string;
  manualAimMode: boolean;
  reticleAligned: boolean;
  subProgress: number;
  completedSubSteps: number;
  totalSubSteps: number;
  gardenTarget: GardenTargetKind;
  compostTarget: CompostTargetKind;
  solarTarget: SolarTargetKind;
  bioLabTarget: BioLabTargetKind;
  bioLabIngredientId: BioIngredientId | null;
  bioLabCraftSession: BioLabCraftSession;
  rackBuildSession: RackBuildSessionState | null;
  rackSubActionLabel: string;
  verticalRackBuildSession: VerticalRackBuildSessionState | null;
  verticalRackSubActionLabel: string;
}

const ROOM_BOUNDS = {
  minX: -6.28,
  maxX: 12.35,
  minZ: -5.85,
  maxZ: 5.85,
};

const GARDEN_BOUNDS = {
  minX: -6.42,
  maxX: 6.42,
  minZ: -6.42,
  maxZ: 6.42,
};

const PLAYER_EYE_Y = 1.62;
const PLAYER_RADIUS = 0.34;
const WALK_SPEED = 3.85;

export interface SceneCallbacks {
  onHudChange: (state: WorkshopHudState) => void;
  onKitchenStepPersisted: (step: BuildStepId) => void;
  onZoneChanged: (zone: WorkshopZone) => void;
  onOpenRackManager: (initialTab?: 'pods' | 'horizontal' | 'vertical') => void;
  onConfirm3DRackBuild: (rackIndex: number, materialId: RackMaterialId, quickBuilt: boolean) => void;
  onConfirm3DVerticalRackBuild: (
    slotIndex: VerticalRackSlotIndex,
    materialId: RackMaterialId,
    quickBuilt: boolean
  ) => void;
  onDeployReadyVerticalTower?: (slotIndex: VerticalRackSlotIndex) => void;
  onOpenElNinoHub: () => void;
  onOpenCompostStation: (workstation?: 1 | 2 | 3) => void;
  onOpenBioLab: () => void;
  onBioIngredientPicked?: (ingredientId: BioIngredientId) => void;
  onBioMixAtBench?: () => void;
  onDoor3Update: (
    updater: (prev: Door3ProgressState) => Door3ProgressState,
    bonusLitres?: number,
    narration?: string
  ) => void;
  onSolarAction?: (target: SolarTargetKind) => void;
}

export class KitchenWorkshopScene {
  private container: HTMLElement;
  private callbacks: SceneCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private pmremGenerator!: THREE.PMREMGenerator;
  private envRenderTarget!: THREE.WebGLRenderTarget;
  private mats!: WorkshopMaterials;
  private sponsorController!: DynamicSponsorController;
  private hemiLight!: THREE.HemisphereLight;
  private sunLight!: THREE.DirectionalLight;
  private fillLight!: THREE.DirectionalLight;
  private room!: KitchenRoomHandle;
  private horizontalRig!: HydroponicRigHandle;
  private towerRig!: HydroponicRigHandle;
  private garden!: GardenYardHandle;
  private compost!: CompostStationHandle;
  private solar!: SolarWorkshopHandle;
  private biolab!: BioLabRoomHandle;

  private get rig(): HydroponicRigHandle {
    return this.kitchenBuildOption === 'tower' ? this.towerRig : this.horizontalRig;
  }

  private isSoftwareGl = false;
  private disposed = false;
  private rafId: number | null = null;
  private timerId: number | null = null;
  private lastTimeMs = 0;
  private worldTime = 0;

  // Player & Input state
  private yaw = 0;
  private pitch = -0.09;
  private keys = new Set<string>();
  private stickX = 0;
  private stickY = 0;
  private actionHeld = false;

  // Workflow state
  private activeZone: WorkshopZone = 'kitchen';
  private kitchenBuildOption: KitchenBuildOption = 'tower';
  private stepId: BuildStepId = 'GET_SAW';
  private toolId: ToolId = 'none';
  private isBusy = false;
  private isFillingSink = false;
  private cutawayMode = false;
  private busyTimeoutId: number | null = null;
  private doorCooldownUntilMs = 0;
  private gardenTarget: GardenTargetKind = null;
  private compostTarget: CompostTargetKind = null;
  private solarTarget: SolarTargetKind = null;
  private bioLabTarget: BioLabTargetKind = null;
  private bioLabIngredientId: BioIngredientId | null = null;
  private bioLabCraftSession: BioLabCraftSession = {
    recipeType: 'pest_chewing',
    collectedIngredients: [],
    targetPodIndex: null,
  };
  private solarState: SolarProgressState = { ...DEFAULT_SOLAR_PROGRESS };
  private door3Progress: Door3ProgressState = { ...DEFAULT_DOOR3_PROGRESS };
  private resilience: GardenResilienceState = {
    jojoInstalled: false,
    jojoLitres: 18,
    jojoCapacity: 60,
    shadeClothInstalled: false,
    windbreakInstalled: false,
    stormBraceInstalled: false,
    weatherMode: 'normal',
  };

  // Manual reticle aiming state
  private alignedTargetIndex: number | null = null;
  private subProgress = 0;
  private completedSubSteps = 0;
  private totalSubSteps = 0;

  // 3D Garden Rack Builder state
  private latestRackSize = 3;
  private latestTiers: TierSaveState[] = [];
  private latestBuiltRacks: BuiltRackRecord[] = [];
  private rackBuildSession: RackBuildSessionState | null = null;
  private rackSubActionLabel = 'Build Rack';

  // 3D Vertical Tower 3-Rack Builder state
  private latestVerticalRacks: VerticalTowerRackSlot[] = createDefaultVerticalRacks();
  private latestGardenPods: GardenPodSlot[] = createDefaultGardenPods();
  private verticalRackBuildSession: VerticalRackBuildSessionState | null = null;
  private verticalRackSubActionLabel = 'Build Vertical Rack';

  // Throttled HUD diff trackers
  private lastInRange = false;
  private lastAligned = false;
  private lastCompletedSub = -1;
  private lastEmittedProgress = -1;
  private lastGardenTarget: GardenTargetKind = null;
  private lastCompostTarget: CompostTargetKind = null;
  private lastSolarTarget: SolarTargetKind = null;
  private lastBioLabTarget: BioLabTargetKind = null;
  private lastBioLabIngredientId: BioIngredientId | null = null;
  private lastBioLabCraftSig = '';
  private lastRackBuildSig = '';
  private lastVerticalBuildSig = '';

  // Pre-allocated math helpers
  private readonly forwardVec = new THREE.Vector3();
  private readonly rightVec = new THREE.Vector3();
  private readonly moveVec = new THREE.Vector3();
  private readonly raycaster = new THREE.Raycaster();
  private readonly centerNdc = new THREE.Vector2(0, 0);
  private readonly ndcPointer = new THREE.Vector2();

  constructor(container: HTMLElement, callbacks: SceneCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.initRenderer();
    this.initScene();
    this.bindEvents();
    this.emitState(true);
    this.startLoop();
  }

  private detectSoftwareGl(): boolean {
    try {
      const probe = document.createElement('canvas');
      const gl2 = probe.getContext('webgl2');
      if (gl2) {
        const dbg = gl2.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const rendererStr = String(gl2.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          return /SwiftShader|llvmpipe|Software|Mesa/i.test(rendererStr);
        }
      }
    } catch {
      // ignore
    }
    return false;
  }

  private initRenderer(): void {
    this.isSoftwareGl = this.detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight
    );

    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    } else {
      this.renderer.shadowMap.enabled = false;
    }

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x212830);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(64, w / Math.max(1, h), 0.08, 72);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(0, PLAYER_EYE_Y, 3.08);
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();

    this.hemiLight = new THREE.HemisphereLight(0xdff0ff, 0x6f5a46, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e4, 1.35);
    this.sunLight.position.set(-2.6, 5.8, -7.2);
    this.sunLight.target.position.set(0, 0.9, 0);
    this.scene.add(this.sunLight.target);
    if (!this.isSoftwareGl) {
      this.sunLight.castShadow = true;
      this.sunLight.shadow.mapSize.set(1024, 1024);
      this.sunLight.shadow.camera.near = 0.5;
      this.sunLight.shadow.camera.far = 26;
      this.sunLight.shadow.camera.left = -9.5;
      this.sunLight.shadow.camera.right = 9.5;
      this.sunLight.shadow.camera.top = 9.5;
      this.sunLight.shadow.camera.bottom = -9.5;
      this.sunLight.shadow.bias = -0.0005;
    }
    this.scene.add(this.sunLight);

    (
      [
        [-3.2, -2.0],
        [3.2, -2.0],
        [-3.2, 2.2],
        [3.2, 2.2],
        [9.75, -1.6],
        [9.75, 1.6],
      ] as const
    ).forEach(([px, pz]) => {
      const pLight = new THREE.PointLight(0xffdfb0, 2.2, 13.5, 1.4);
      pLight.position.set(px, 2.38, pz);
      this.scene.add(pLight);
    });

    this.fillLight = new THREE.DirectionalLight(0xd9e8f5, 0.5);
    this.fillLight.position.set(2.5, 2.8, 3.6);
    this.scene.add(this.fillLight);

    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 1);
    this.mats = createWorkshopMaterials(this.renderer);
    this.sponsorController = new DynamicSponsorController();

    this.room = buildKitchenWorkshopRoom(this.mats, maxAniso, this.sponsorController);
    this.scene.add(this.room.group);

    this.towerRig = buildVerticalTowerRig(this.mats, maxAniso, this.sponsorController);
    this.towerRig.group.position.set(9.75, 0, 0);
    this.towerRig.group.rotation.y = -Math.PI * 0.5;
    this.scene.add(this.towerRig.group);

    this.horizontalRig = buildHydroponicRig(this.mats, maxAniso, this.sponsorController);
    this.scene.add(this.horizontalRig.group);

    this.garden = buildGardenYard(this.mats, maxAniso, this.sponsorController);
    this.garden.group.visible = false;
    this.scene.add(this.garden.group);

    this.compost = buildCompostStation(this.mats, maxAniso, this.sponsorController);
    this.compost.group.visible = false;
    this.scene.add(this.compost.group);

    this.solar = buildSolarWorkshop(this.mats, maxAniso);
    this.solar.group.visible = false;
    this.scene.add(this.solar.group);

    this.biolab = buildBioLabRoom(this.mats, maxAniso);
    this.biolab.group.visible = false;
    this.scene.add(this.biolab.group);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleWindowBlur = (): void => {
    this.keys.clear();
    this.actionHeld = false;
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    // Do not intercept keys while typing inside farmer login inputs
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    workshopAudio.unlock();
    workshopVoiceover.unlockAndSpeakPending();
    const code = e.code;
    this.keys.add(code);

    if (code === 'KeyE' || code === 'Space') {
      e.preventDefault();
      if (this.isManualAimStep()) {
        this.actionHeld = true;
      } else if (!e.repeat) {
        this.triggerCurrentAction();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keys.delete(code);
    if (code === 'KeyE' || code === 'Space') {
      this.actionHeld = false;
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.stopLoop();
  };

  private handleContextRestored = (): void => {
    this.startLoop();
  };

  private syncKitchenRigVisibility(): void {
    const isKitchen = this.activeZone === 'kitchen';
    this.towerRig.group.visible = isKitchen;
    this.horizontalRig.group.visible = isKitchen;
  }

  private getToolForStep(step: BuildStepId): ToolId {
    if (step === 'CUT_AND_ASSEMBLE_PVC') {
      return this.kitchenBuildOption === 'tower' ? 'tower_base' : 'hacksaw';
    }
    if (step === 'FIT_END_CAPS') return 'end_caps';
    if (step === 'DRILL_PORTS') return 'drill';
    if (step === 'INSERT_NET_CUPS') return 'net_cups';
    if (step === 'THREAD_WICKS_AND_PLANT') {
      return this.kitchenBuildOption === 'tower' ? 'tower_pods' : 'wicks';
    }
    if (step === 'FILL_AT_SINK') return 'pitcher_empty';
    if (step === 'POUR_AND_GROW') return 'pitcher_full';
    return 'none';
  }

  // Hydration from Firestore Farmer Profile
  public applySavedProfile(
    zone: WorkshopZone,
    kitchenStep: BuildStepId,
    rackSize: number,
    tiers: TierSaveState[],
    announce: boolean,
    resilience?: GardenResilienceState,
    door3Progress?: Door3ProgressState,
    builtRacks?: BuiltRackRecord[],
    solar?: SolarProgressState,
    kitchenBuildOption?: KitchenBuildOption,
    verticalRacks?: VerticalTowerRackSlot[]
  ): void {
    if (kitchenBuildOption) {
      this.kitchenBuildOption = kitchenBuildOption;
    }
    this.stepId = kitchenStep;
    if (resilience) {
      this.resilience = resilience;
    }
    if (door3Progress) {
      this.door3Progress = door3Progress;
    }
    if (solar) {
      this.solarState = { ...solar };
    }
    this.toolId = this.getToolForStep(kitchenStep);

    this.latestRackSize = rackSize;
    this.latestTiers = tiers;
    this.latestBuiltRacks = builtRacks ?? [];
    if (verticalRacks) {
      this.latestVerticalRacks = verticalRacks;
    }
    this.syncDefaultRackSession();
    this.syncDefaultVerticalRackSession();

    this.room.setActiveStepVisuals(this.stepId, false, this.kitchenBuildOption);
    this.towerRig.setStepState(
      this.kitchenBuildOption === 'tower' ? this.stepId : 'GET_SAW',
      this.cutawayMode
    );
    this.horizontalRig.setStepState(
      this.kitchenBuildOption === 'horizontal' ? this.stepId : 'GET_SAW',
      this.cutawayMode
    );
    this.refreshGardenVisuals();
    this.compost.setProgress(this.door3Progress);
    this.compost.setWeatherState(
      this.resilience.weatherMode,
      this.resilience.windbreakInstalled,
      this.resilience.stormBraceInstalled
    );
    this.applySolarStateAndWarnings();
    this.applyWindowAndLightingMood();
    this.switchZone(zone, false);
    this.emitState(true);

    if (announce) {
      if (zone === 'kitchen') {
        workshopVoiceover.speakStep(this.stepId, true, this.kitchenBuildOption);
      } else if (zone === 'garden') {
        workshopVoiceover.speakCustom(
          'Welcome back to your Outdoor Garden Yard! Inspect your vertical rack, JoJo rainwater tank, and El Niño forecast station.'
        );
      } else if (zone === 'compost') {
        workshopVoiceover.speakCustom(
          'Welcome to Door 3: Recycling & Composting Station! Prevention is better than cure—build a 2L drip bottle, compost pile, and mulch shield.'
        );
      } else if (zone === 'biolab') {
        workshopVoiceover.speakCustom(
          'Welcome to Door 5: Natural Bio Lab! Select natural ingredients from the racks to craft sprays, boosters, and moisture shields for your Garden Pods and PVC racks.'
        );
      } else {
        workshopVoiceover.speakSolarStep(this.solarState.step);
      }
    }
  }

  private applyKitchenOptionCamera(): void {
    if (this.activeZone !== 'kitchen') return;
    if (this.kitchenBuildOption === 'tower') {
      this.camera.position.set(6.4, PLAYER_EYE_Y, 0.35);
      this.yaw = -Math.PI * 0.48;
      this.pitch = -0.09;
    } else {
      this.camera.position.set(0, PLAYER_EYE_Y, 3.8);
      this.yaw = 0;
      this.pitch = -0.09;
    }
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  public setKitchenBuildOption(option: KitchenBuildOption, resetToStart = true): void {
    if (this.kitchenBuildOption === option && !resetToStart) return;
    if (this.busyTimeoutId !== null) {
      window.clearTimeout(this.busyTimeoutId);
      this.busyTimeoutId = null;
    }
    this.kitchenBuildOption = option;
    this.isBusy = false;
    this.isFillingSink = false;
    this.actionHeld = false;
    this.alignedTargetIndex = null;
    this.subProgress = 0;
    this.completedSubSteps = 0;
    this.totalSubSteps = 0;

    if (resetToStart) {
      this.stepId = 'GET_SAW';
      this.toolId = 'none';
      this.callbacks.onKitchenStepPersisted('GET_SAW');
    } else {
      this.toolId = this.getToolForStep(this.stepId);
    }

    this.room.setActiveStepVisuals(this.stepId, false, this.kitchenBuildOption);
    this.towerRig.setStepState(this.kitchenBuildOption === 'tower' ? this.stepId : 'GET_SAW', this.cutawayMode);
    this.horizontalRig.setStepState(
      this.kitchenBuildOption === 'horizontal' ? this.stepId : 'GET_SAW',
      this.cutawayMode
    );
    this.syncKitchenRigVisibility();
    this.applyKitchenOptionCamera();
    this.emitState(true);
    workshopAudio.playPickup();
    workshopVoiceover.speakStep(this.stepId, false, this.kitchenBuildOption);
  }

  private applySolarStateAndWarnings(): void {
    const dustWarning = this.solarState.dustLevel > 0;
    this.solar.setSolarState(this.solarState, this.resilience.weatherMode);
    this.garden.setSolarDoorWarning(dustWarning);
    this.compost.setSolarDoorWarning(dustWarning);
  }

  public syncSolarProgress(solar: SolarProgressState): void {
    this.solarState = { ...solar };
    this.applySolarStateAndWarnings();
    this.emitState(true);
  }

  public triggerSolarSprayAnimation(): void {
    this.solar.startSprayWashAnim();
  }

  public updateSponsorSlots(slots: Record<string, SponsorSlotAssignment>): void {
    this.sponsorController.applySlots(slots);
  }

  public syncGardenTiers(
    rackSize: number,
    tiers: TierSaveState[],
    resilience?: GardenResilienceState,
    builtRacks?: BuiltRackRecord[],
    solar?: SolarProgressState,
    verticalRacks?: VerticalTowerRackSlot[]
  ): void {
    this.latestRackSize = rackSize;
    this.latestTiers = tiers;
    if (builtRacks !== undefined) {
      this.latestBuiltRacks = builtRacks;
    }
    if (verticalRacks !== undefined) {
      this.latestVerticalRacks = verticalRacks;
    }
    if (solar) {
      this.solarState = { ...solar };
    }
    this.syncDefaultRackSession();
    this.syncDefaultVerticalRackSession();

    if (resilience) {
      this.resilience = resilience;
      this.compost.setWeatherState(
        resilience.weatherMode,
        resilience.windbreakInstalled,
        resilience.stormBraceInstalled
      );
      this.applySolarStateAndWarnings();
      this.applyWindowAndLightingMood();
      if (
        this.activeZone === 'garden' ||
        this.activeZone === 'compost' ||
        this.activeZone === 'solar'
      ) {
        this.applyGardenAtmosphere();
      }
    }
    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public syncGardenPods(pods: GardenPodSlot[]): void {
    this.latestGardenPods = [...pods];
    this.syncDefaultVerticalRackSession();
    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public syncBioLabState(
    pods: GardenPodSlot[],
    craftedRemedy: CraftedRemedyItem | null,
    unlockedRemedies: BioAlertType[],
    craftSession?: BioLabCraftSession
  ): void {
    this.latestGardenPods = [...pods];
    if (craftSession) {
      this.bioLabCraftSession = {
        recipeType: craftSession.recipeType,
        collectedIngredients: [...craftSession.collectedIngredients],
        targetPodIndex: craftSession.targetPodIndex,
      };
    }
    this.syncDefaultVerticalRackSession();
    this.biolab.setBioLabState(pods, craftedRemedy, unlockedRemedies, this.bioLabCraftSession);
    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public triggerBioLabBrewAnimation(): void {
    this.biolab.triggerBrewAnimation();
  }

  private createFreshRackSession(
    rackIndex: number,
    materialId: RackMaterialId = 'reclaimed_pvc'
  ): RackBuildSessionState {
    return {
      activeRackIndex: rackIndex,
      step: 1,
      materialId,
      uprightsDone: [false, false],
      slatsDone: [false, false, false],
      drainsDone: [false, false, false, false],
      linerDone: false,
    };
  }

  private createFreshVerticalRackSession(
    slotIndex: VerticalRackSlotIndex,
    materialId: RackMaterialId = 'reclaimed_pvc'
  ): VerticalRackBuildSessionState {
    return {
      activeSlotIndex: slotIndex,
      step: 1,
      materialId,
      baseRailsDone: [false, false],
      collarBracesDone: [false, false],
      anchorsDone: [false, false],
      trayDone: false,
    };
  }

  private syncDefaultRackSession(): void {
    const builtSet = new Set(this.latestBuiltRacks.map((r) => r.rackIndex));
    const firstUnbuilt = Array.from({ length: this.latestRackSize }, (_, i) => i).find(
      (i) => !builtSet.has(i)
    );
    if (firstUnbuilt === undefined) {
      this.rackBuildSession = null;
      this.garden.resetRackBuildToolProgress();
      return;
    }
    if (this.verticalRackBuildSession && this.verticalRackBuildSession.step > 1) {
      return;
    }
    if (
      !this.rackBuildSession ||
      this.rackBuildSession.activeRackIndex === null ||
      this.rackBuildSession.activeRackIndex >= this.latestRackSize ||
      builtSet.has(this.rackBuildSession.activeRackIndex)
    ) {
      const preferredMat = this.rackBuildSession?.materialId ?? 'reclaimed_pvc';
      this.rackBuildSession = this.createFreshRackSession(firstUnbuilt, preferredMat);
      this.garden.resetRackBuildToolProgress();
    }
  }

  private syncDefaultVerticalRackSession(): void {
    const isSlotOccupied = (s: VerticalTowerRackSlot) =>
      s.built || this.latestGardenPods[s.slotIndex]?.structureType !== null;
    const firstUnbuilt = this.latestVerticalRacks.find((s) => !isSlotOccupied(s));
    if (!firstUnbuilt) {
      this.verticalRackBuildSession = null;
      this.garden.resetVerticalRackBuildToolProgress();
      return;
    }
    if (this.rackBuildSession && this.rackBuildSession.step > 1) {
      return;
    }
    if (
      this.verticalRackBuildSession &&
      this.verticalRackBuildSession.activeSlotIndex !== null
    ) {
      const activeSlot = this.latestVerticalRacks.find(
        (s) => s.slotIndex === this.verticalRackBuildSession!.activeSlotIndex
      );
      if (!activeSlot || isSlotOccupied(activeSlot)) {
        const preferredMat = this.verticalRackBuildSession.materialId ?? 'reclaimed_pvc';
        this.verticalRackBuildSession = this.createFreshVerticalRackSession(
          firstUnbuilt.slotIndex,
          preferredMat
        );
        this.garden.resetVerticalRackBuildToolProgress();
      }
    }
  }

  private refreshGardenVisuals(): void {
    this.garden.setGardenState(
      this.latestRackSize,
      this.latestTiers,
      this.cutawayMode,
      this.resilience,
      this.latestBuiltRacks,
      this.rackBuildSession,
      this.latestVerticalRacks,
      this.verticalRackBuildSession,
      this.latestGardenPods
    );
  }

  public start3DRackBuild(rackIndex?: number, focusCamera = true): void {
    const builtSet = new Set(this.latestBuiltRacks.map((r) => r.rackIndex));
    const targetIdx =
      typeof rackIndex === 'number'
        ? rackIndex
        : Array.from({ length: this.latestRackSize }, (_, i) => i).find((i) => !builtSet.has(i));

    if (targetIdx === undefined || targetIdx < 0 || targetIdx >= this.latestRackSize) {
      this.rackBuildSession = null;
      this.garden.resetRackBuildToolProgress();
      this.refreshGardenVisuals();
      this.emitState(true);
      return;
    }

    this.verticalRackBuildSession = null;
    this.garden.resetVerticalRackBuildToolProgress();

    const prevMat = this.rackBuildSession?.materialId ?? 'reclaimed_pvc';
    this.rackBuildSession = this.createFreshRackSession(targetIdx, prevMat);
    this.garden.resetRackBuildToolProgress();
    this.actionHeld = false;
    this.alignedTargetIndex = null;
    this.subProgress = 0;

    if (focusCamera && this.activeZone === 'garden') {
      this.camera.position.set(2.2, PLAYER_EYE_Y, 0.85);
      this.yaw = 0;
      this.pitch = -0.1;
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    }

    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public set3DRackBuildMaterial(materialId: RackMaterialId): void {
    if (!this.rackBuildSession) return;
    workshopAudio.playPickup();
    this.rackBuildSession = {
      ...this.rackBuildSession,
      materialId,
    };
    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public begin3DRackAssemblyStep2(): void {
    if (!this.rackBuildSession || this.rackBuildSession.activeRackIndex === null) return;
    const rackIdx = this.rackBuildSession.activeRackIndex;
    this.verticalRackBuildSession = null;
    this.garden.resetVerticalRackBuildToolProgress();
    workshopAudio.playPickup();
    this.rackBuildSession = {
      ...this.rackBuildSession,
      step: 2,
      uprightsDone: [false, false],
      slatsDone: [false, false, false],
      drainsDone: [false, false, false, false],
      linerDone: false,
      quickBuilt: false,
    };
    this.garden.resetRackBuildToolProgress();
    this.actionHeld = false;
    this.alignedTargetIndex = null;
    this.subProgress = 0;

    if (this.activeZone === 'garden' && this.camera.position.z > 1.35) {
      this.camera.position.set(2.2, PLAYER_EYE_Y, 0.85);
      this.yaw = 0;
      this.pitch = -0.1;
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    }

    this.refreshGardenVisuals();
    this.emitState(true);
    workshopVoiceover.speakCustom(
      `Rack ${rackIdx + 1} Step 2: Aim your center crosshair at the 2 glowing upright targets and hold E or Action to fasten them!`
    );
  }

  public quickBuildActiveRack(): void {
    if (!this.rackBuildSession || this.rackBuildSession.activeRackIndex === null) return;
    workshopAudio.playSnapComplete();
    this.actionHeld = false;
    this.rackBuildSession = {
      ...this.rackBuildSession,
      step: 5,
      uprightsDone: [true, true],
      slatsDone: [true, true, true],
      drainsDone: [true, true, true, true],
      linerDone: true,
      quickBuilt: true,
    };
    this.garden.resetRackBuildToolProgress();
    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public confirmCurrentRackPlacement(): void {
    if (
      !this.rackBuildSession ||
      this.rackBuildSession.activeRackIndex === null ||
      this.rackBuildSession.step !== 5
    ) {
      return;
    }
    const idx = this.rackBuildSession.activeRackIndex;
    const matId = this.rackBuildSession.materialId;
    const quickBuilt = Boolean(this.rackBuildSession.quickBuilt);
    this.actionHeld = false;
    this.garden.resetRackBuildToolProgress();
    this.callbacks.onConfirm3DRackBuild(idx, matId, quickBuilt);
  }

  // Vertical Tower 3-Rack Build Controls
  public start3DVerticalRackBuild(slotIndex?: VerticalRackSlotIndex, focusCamera = true): void {
    const firstUnbuilt = this.latestVerticalRacks.find(
      (s) => !s.built && this.latestGardenPods[s.slotIndex]?.structureType === null
    )?.slotIndex;
    const targetIdx = typeof slotIndex === 'number' ? slotIndex : firstUnbuilt;

    if (
      targetIdx === undefined ||
      targetIdx < 0 ||
      targetIdx > 2 ||
      this.latestGardenPods[targetIdx]?.structureType !== null
    ) {
      this.verticalRackBuildSession = null;
      this.garden.resetVerticalRackBuildToolProgress();
      this.refreshGardenVisuals();
      this.emitState(true);
      return;
    }

    this.rackBuildSession = null;
    this.garden.resetRackBuildToolProgress();

    const prevMat = this.verticalRackBuildSession?.materialId ?? 'reclaimed_pvc';
    this.verticalRackBuildSession = this.createFreshVerticalRackSession(
      targetIdx as VerticalRackSlotIndex,
      prevMat
    );
    this.garden.resetVerticalRackBuildToolProgress();
    this.actionHeld = false;
    this.alignedTargetIndex = null;
    this.subProgress = 0;

    if (focusCamera && this.activeZone === 'garden') {
      const slotWorldZ = -1.2 + (targetIdx - 1) * 1.45;
      this.camera.position.set(-1.95, PLAYER_EYE_Y, slotWorldZ);
      this.yaw = Math.PI * 0.5;
      this.pitch = -0.14;
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    }

    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public cancel3DVerticalRackBuild(): void {
    this.verticalRackBuildSession = null;
    this.garden.resetVerticalRackBuildToolProgress();
    this.syncDefaultRackSession();
    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public set3DVerticalRackMaterial(materialId: RackMaterialId): void {
    if (!this.verticalRackBuildSession) return;
    workshopAudio.playPickup();
    this.verticalRackBuildSession = {
      ...this.verticalRackBuildSession,
      materialId,
    };
    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public begin3DVerticalRackAssemblyStep2(): void {
    if (!this.verticalRackBuildSession || this.verticalRackBuildSession.activeSlotIndex === null) {
      return;
    }
    const slotIdx = this.verticalRackBuildSession.activeSlotIndex;
    this.rackBuildSession = null;
    this.garden.resetRackBuildToolProgress();
    workshopAudio.playPickup();
    this.verticalRackBuildSession = {
      ...this.verticalRackBuildSession,
      step: 2,
      baseRailsDone: [false, false],
      collarBracesDone: [false, false],
      anchorsDone: [false, false],
      trayDone: false,
      quickBuilt: false,
    };
    this.garden.resetVerticalRackBuildToolProgress();
    this.actionHeld = false;
    this.alignedTargetIndex = null;
    this.subProgress = 0;

    if (this.activeZone === 'garden') {
      const slotWorldZ = -1.2 + (slotIdx - 1) * 1.45;
      this.camera.position.set(-1.95, PLAYER_EYE_Y, slotWorldZ);
      this.yaw = Math.PI * 0.5;
      this.pitch = -0.14;
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    }

    this.refreshGardenVisuals();
    this.emitState(true);
    workshopVoiceover.speakCustom(
      `Vertical Rack V${slotIdx + 1} Step 2: Aim your center crosshair at the 2 glowing base rail bolts and hold E or Action to fasten!`
    );
  }

  public quickBuildActiveVerticalRack(): void {
    if (!this.verticalRackBuildSession || this.verticalRackBuildSession.activeSlotIndex === null) {
      return;
    }
    workshopAudio.playSnapComplete();
    this.actionHeld = false;
    this.verticalRackBuildSession = {
      ...this.verticalRackBuildSession,
      step: 5,
      baseRailsDone: [true, true],
      collarBracesDone: [true, true],
      anchorsDone: [true, true],
      trayDone: true,
      quickBuilt: true,
    };
    this.garden.resetVerticalRackBuildToolProgress();
    this.refreshGardenVisuals();
    this.emitState(true);
  }

  public confirmCurrentVerticalRackPlacement(): void {
    if (
      !this.verticalRackBuildSession ||
      this.verticalRackBuildSession.activeSlotIndex === null ||
      this.verticalRackBuildSession.step !== 5
    ) {
      return;
    }
    const idx = this.verticalRackBuildSession.activeSlotIndex;
    const matId = this.verticalRackBuildSession.materialId;
    const quickBuilt = Boolean(this.verticalRackBuildSession.quickBuilt);
    this.actionHeld = false;
    this.verticalRackBuildSession = null;
    this.garden.resetVerticalRackBuildToolProgress();
    this.callbacks.onConfirm3DVerticalRackBuild(idx, matId, quickBuilt);
  }

  public syncCompostProgress(progress: Door3ProgressState): void {
    this.door3Progress = progress;
    this.compost.setProgress(progress);
    this.emitState(true);
  }

  public selectDoor3Bottle(bottleId: DripBottleType): void {
    if (this.isBusy) return;
    workshopAudio.playPickup();
    this.compost.startActionAnim('ws1_bottle_select');
    this.callbacks.onDoor3Update((prev) => ({
      ...prev,
      dripBottleType: bottleId,
      dripStep: Math.max(prev.dripStep, 1),
    }));
  }

  public selectDoor3Container(containerId: CompostContainerType): void {
    if (this.isBusy) return;
    workshopAudio.playSnapComplete();
    this.compost.startActionAnim('ws2_container');
    this.callbacks.onDoor3Update((prev) => ({
      ...prev,
      compostContainer: containerId,
      compostStep: Math.max(prev.compostStep, 1),
    }));
  }

  public selectDoor3Mulch(mulchId: MulchMaterialType): void {
    if (this.isBusy) return;
    workshopAudio.playPickup();
    this.callbacks.onDoor3Update((prev) => ({
      ...prev,
      mulchMaterial: mulchId,
      mulchStep: Math.max(prev.mulchStep, 1),
    }));
  }

  private playDoor3TimedStep(
    animKind: CompostTimedAnimKind,
    durationMs: number,
    updater: (prev: Door3ProgressState) => Door3ProgressState,
    bonusLitres = 0,
    narration?: string
  ): void {
    this.isBusy = true;
    this.emitState(true);
    this.compost.startActionAnim(animKind);
    this.scheduleStepCompletion(durationMs, () => {
      this.callbacks.onDoor3Update(updater, bonusLitres, narration);
      this.emitState(true);
    });
  }

  private applyWindowAndLightingMood(): void {
    const mode = this.resilience.weatherMode;
    if (mode === 'rain_storm') {
      this.mats.windowGlowMat.color.setHex(0x64748b);
      this.hemiLight.color.setHex(0x94a3b8);
      this.hemiLight.intensity = 0.65;
      this.sunLight.color.setHex(0xcbd5e1);
      this.sunLight.intensity = 0.72;
    } else if (mode === 'windy') {
      this.mats.windowGlowMat.color.setHex(0xd4b896);
      this.hemiLight.color.setHex(0xfde68a);
      this.hemiLight.intensity = 0.8;
      this.sunLight.color.setHex(0xfef3c7);
      this.sunLight.intensity = 1.25;
    } else if (mode === 'elnino_watch') {
      this.mats.windowGlowMat.color.setHex(0xe5c391);
      this.hemiLight.color.setHex(0xfef3c7);
      this.hemiLight.intensity = 0.82;
      this.sunLight.color.setHex(0xfde68a);
      this.sunLight.intensity = 1.45;
    } else if (mode === 'heatwave') {
      this.mats.windowGlowMat.color.setHex(0xfdba74);
      this.hemiLight.color.setHex(0xfed7aa);
      this.hemiLight.intensity = 0.88;
      this.sunLight.color.setHex(0xfdba74);
      this.sunLight.intensity = 1.72;
    } else {
      this.mats.windowGlowMat.color.setHex(0xcbe6f8);
      this.hemiLight.color.setHex(0xdff0ff);
      this.hemiLight.intensity = 0.78;
      this.sunLight.color.setHex(0xfff5e4);
      this.sunLight.intensity = 1.35;
    }
  }

  private applyGardenAtmosphere(): void {
    const mode = this.resilience.weatherMode;
    const skyHex =
      mode === 'rain_storm'
        ? 0x3b4d63
        : mode === 'windy'
          ? 0xc4b08b
          : mode === 'heatwave'
            ? 0xd69f6e
            : mode === 'elnino_watch'
              ? 0xb6c5c2
              : 0x87c3e8;
    const fogDensity =
      mode === 'rain_storm'
        ? 0.042
        : mode === 'heatwave'
          ? 0.032
          : mode === 'windy'
            ? 0.03
            : 0.022;
    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(skyHex, fogDensity);
    this.applyWindowAndLightingMood();
  }

  public switchZone(zone: WorkshopZone, persist = true): void {
    this.activeZone = zone;
    this.doorCooldownUntilMs = performance.now() + 1350;
    const isKitchen = zone === 'kitchen';
    const isGarden = zone === 'garden';
    const isCompost = zone === 'compost';
    const isSolar = zone === 'solar';
    const isBioLab = zone === 'biolab';

    this.room.group.visible = isKitchen;
    this.syncKitchenRigVisibility();
    this.garden.group.visible = isGarden;
    this.compost.group.visible = isCompost;
    this.solar.group.visible = isSolar;
    this.biolab.group.visible = isBioLab;
    this.room.setDoorOpenFactors(0, 0, 0);
    this.garden.setDoorOpenFactors(0, 0, 0, 0);
    this.compost.setDoorOpenFactors(0, 0, 0, 0);
    this.solar.setDoorOpenFactors(0, 0, 0);
    this.biolab.setDoorOpenFactors(0, 0, 0);

    if (isKitchen) {
      this.scene.background = new THREE.Color(0x212830);
      this.scene.fog = null;
      this.applyWindowAndLightingMood();
      this.applyKitchenOptionCamera();
    } else if (isBioLab) {
      this.scene.background = new THREE.Color(0x1e293b);
      this.scene.fog = null;
      this.applyWindowAndLightingMood();
      this.camera.position.set(0, PLAYER_EYE_Y, 3.2);
      this.yaw = 0;
      this.pitch = -0.09;
    } else if (isSolar) {
      this.applyGardenAtmosphere();
      this.camera.position.set(0, PLAYER_EYE_Y, 3.8);
      this.yaw = 0;
      this.pitch = -0.1;
    } else {
      this.applyGardenAtmosphere();
      this.camera.position.set(0, PLAYER_EYE_Y, 3.4);
      this.yaw = 0;
      this.pitch = -0.11;
    }

    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.actionHeld = false;
    this.emitState(true);

    if (persist) {
      this.callbacks.onZoneChanged(zone);
    }
  }

  public startNewPipeInKitchen(): void {
    this.stepId = 'GET_SAW';
    this.toolId = 'none';
    this.isBusy = false;
    this.isFillingSink = false;
    this.room.setActiveStepVisuals('GET_SAW', false, this.kitchenBuildOption);
    this.rig.setStepState('GET_SAW', this.cutawayMode);
    this.switchZone('kitchen', true);
    this.callbacks.onKitchenStepPersisted('GET_SAW');
    workshopVoiceover.speakStep('GET_SAW', false, this.kitchenBuildOption);
  }

  public clearCompletedPipeSilently(): void {
    this.stepId = 'GET_SAW';
    this.toolId = 'none';
    this.isBusy = false;
    this.isFillingSink = false;
    this.room.setActiveStepVisuals('GET_SAW', false, this.kitchenBuildOption);
    this.rig.setStepState('GET_SAW', this.cutawayMode);
    this.emitState(true);
  }

  public setThumbstickInput(x: number, y: number): void {
    workshopVoiceover.unlockAndSpeakPending();
    this.stickX = x;
    this.stickY = y;
  }

  public applyLookDelta(dx: number, dy: number): void {
    workshopVoiceover.unlockAndSpeakPending();
    const sens = 0.0042;
    this.yaw -= dx * sens;
    this.pitch = Math.max(-1.12, Math.min(1.02, this.pitch - dy * sens));
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }

  public setActionHeld(held: boolean): void {
    if (held) {
      workshopAudio.unlock();
      workshopVoiceover.unlockAndSpeakPending();
    }
    this.actionHeld = held;
    if (held && !this.isManualAimStep()) {
      this.triggerCurrentAction();
    }
  }

  public tryInteractAtScreenPoint(clientX: number, clientY: number): void {
    workshopAudio.unlock();
    workshopVoiceover.unlockAndSpeakPending();

    if (this.activeZone === 'garden') {
      if (this.isManualAimStep()) return;
      if (
        this.gardenTarget === 'kitchen_door' ||
        this.gardenTarget === 'compost_door' ||
        this.gardenTarget === 'solar_door' ||
        this.gardenTarget === 'biolab_door'
      ) {
        return;
      } else if (this.gardenTarget === 'jojo' || this.gardenTarget === 'weather') {
        this.callbacks.onOpenElNinoHub();
      } else if (this.gardenTarget === 'vertical_racks') {
        if (this.verticalRackBuildSession && this.verticalRackBuildSession.activeSlotIndex !== null) {
          if (this.verticalRackBuildSession.step === 1) {
            this.begin3DVerticalRackAssemblyStep2();
            return;
          }
          if (this.verticalRackBuildSession.step === 5) {
            this.confirmCurrentVerticalRackPlacement();
            return;
          }
        }
        this.callbacks.onOpenRackManager('pods');
      } else if (this.gardenTarget === 'rack') {
        if (this.rackBuildSession && this.rackBuildSession.activeRackIndex !== null) {
          if (this.rackBuildSession.step === 1) {
            this.begin3DRackAssemblyStep2();
            return;
          }
          if (this.rackBuildSession.step === 5) {
            this.confirmCurrentRackPlacement();
            return;
          }
        }
        this.callbacks.onOpenRackManager('horizontal');
      } else if (this.gardenTarget !== null) {
        this.callbacks.onOpenRackManager('horizontal');
      }
      return;
    }

    if (this.activeZone === 'biolab') {
      if (
        this.bioLabTarget === 'kitchen_door' ||
        this.bioLabTarget === 'garden_door' ||
        this.bioLabTarget === 'compost_door'
      ) {
        return;
      }
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.ndcPointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.biolab.interactableObjects, true);
        if (hits.length > 0) {
          const ud = hits[0].object.userData;
          if (ud.bioLabTarget === 'ingredient' && ud.ingredientId) {
            this.callbacks.onBioIngredientPicked?.(ud.ingredientId as BioIngredientId);
            return;
          }
          if (ud.bioLabTarget === 'mixing_bench') {
            if (isCraftSessionReadyToMix(this.bioLabCraftSession)) {
              this.callbacks.onBioMixAtBench?.();
            } else {
              this.callbacks.onOpenBioLab();
            }
            return;
          }
        }
      }
      if (this.bioLabTarget === 'ingredient' && this.bioLabIngredientId) {
        this.callbacks.onBioIngredientPicked?.(this.bioLabIngredientId);
        return;
      }
      if (this.bioLabTarget === 'mixing_bench') {
        if (isCraftSessionReadyToMix(this.bioLabCraftSession)) {
          this.callbacks.onBioMixAtBench?.();
        } else {
          this.callbacks.onOpenBioLab();
        }
      }
      return;
    }

    if (this.activeZone === 'solar') {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.ndcPointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.solar.interactableObjects, true);
        if (hits.length > 0) {
          const hitTarget = (hits[0].object.userData.solarTarget as SolarTargetKind) ?? null;
          if (
            hitTarget &&
            hitTarget !== 'kitchen_door' &&
            hitTarget !== 'garden_door' &&
            hitTarget !== 'biolab_door'
          ) {
            this.callbacks.onSolarAction?.(hitTarget);
            return;
          }
        }
      }
      if (
        this.solarTarget &&
        this.solarTarget !== 'kitchen_door' &&
        this.solarTarget !== 'garden_door' &&
        this.solarTarget !== 'biolab_door'
      ) {
        this.callbacks.onSolarAction?.(this.solarTarget);
      }
      return;
    }

    if (this.activeZone === 'compost') {
      if (this.isBusy) return;
      if (
        this.compostTarget === 'garden_door' ||
        this.compostTarget === 'kitchen_door' ||
        this.compostTarget === 'solar_door' ||
        this.compostTarget === 'biolab_door'
      ) {
        return;
      }
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.ndcPointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.compost.interactableObjects, true);
        if (hits.length > 0) {
          const ud = hits[0].object.userData;
          if (ud.compostAction === 'select_bottle' && this.compostTarget === 'drip_bench') {
            this.selectDoor3Bottle(ud.bottleId as DripBottleType);
            return;
          }
          if (ud.compostAction === 'select_container' && this.compostTarget === 'compost_bay') {
            this.selectDoor3Container(ud.containerId as CompostContainerType);
            return;
          }
          if (ud.compostAction === 'select_mulch' && this.compostTarget === 'mulch_bench') {
            this.selectDoor3Mulch(ud.mulchId as MulchMaterialType);
            return;
          }
          if (
            (ud.compostAction === 'ws1_bed' && this.compostTarget === 'drip_bench') ||
            (ud.compostAction === 'ws2_bay' && this.compostTarget === 'compost_bay') ||
            (ud.compostAction === 'ws3_bed' && this.compostTarget === 'mulch_bench')
          ) {
            if (!this.isManualAimStep()) {
              this.triggerCurrentAction();
            }
            return;
          }
        }
      }
      if (this.compostTarget !== null && !this.isManualAimStep()) {
        this.triggerCurrentAction();
      }
      return;
    }

    if (
      this.activeZone === 'kitchen' &&
      (this.stepId === 'FIT_END_CAPS' || this.stepId === 'INSERT_NET_CUPS') &&
      this.checkInRange()
    ) {
      const rect = this.renderer.domElement.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        this.ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.ndcPointer, this.camera);
        const targets = this.rig.getRaycastTargets();
        const hits = this.raycaster.intersectObjects(targets, false);
        if (hits.length > 0) {
          const hitIdx = hits[0].object.userData.targetIndex;
          if (typeof hitIdx === 'number' && this.rig.snapTarget?.(hitIdx)) {
            const totalCount = this.stepId === 'FIT_END_CAPS' ? 2 : 4;
            const remaining = this.rig.getRaycastTargets().length;
            this.completedSubSteps = totalCount - remaining;
            this.totalSubSteps = totalCount;
            this.subProgress = 0;
            if (remaining === 0) {
              this.toolId = 'none';
              if (this.stepId === 'FIT_END_CAPS') {
                this.advanceTo('GET_DRILL');
              } else {
                this.advanceTo('GET_WICKS');
              }
            } else {
              this.emitState(true);
            }
          }
        }
      }
      return;
    }

    if (this.isManualAimStep()) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    this.ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.ndcPointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.room.interactableObjects, true);
    if (hits.length === 0) return;

    const hitZone = hits[0].object.userData.targetZone as string | undefined;
    if (hitZone === 'garden_exit') {
      return;
    }

    const activeZone = getBuildStepDef(this.stepId, this.kitchenBuildOption).targetZone;
    if (hitZone === activeZone && this.checkInRange()) {
      this.triggerCurrentAction();
    }
  }

  public setGradeTier(tier: GradeTier): void {
    workshopVoiceover.setGradeTier(tier);
    this.emitState(true);
  }

  public replayVoiceover(): void {
    workshopAudio.unlock();
    workshopVoiceover.unlockAndSpeakPending();
    if (this.activeZone === 'garden') {
      workshopVoiceover.speakCustom(
        'Here in the Garden Yard, choose a 2 to 6 tier stand, deploy each PVC pipe you fabricate, plant from 10 El Niño-resilient seeds, or head through Door 3 to build drip bottles, compost, and mulch!'
      );
      return;
    }
    if (this.activeZone === 'compost') {
      workshopVoiceover.speakCustom(
        'Prevention is better than cure! Complete all 3 Door 3 workstations: punch & bury a 2L drip-feeder, layer a 2:1 Brown-to-Green composter, and lock in moisture with cardboard & leaf mulch.'
      );
      return;
    }
    if (this.activeZone === 'solar') {
      workshopVoiceover.speakSolarStep(this.solarState.step);
      return;
    }
    if (this.activeZone === 'biolab') {
      workshopVoiceover.speakCustom(
        'Welcome to Door 5: Natural Bio Lab! Craft organic sprays, potassium tea, or moisture-lock mixes to protect any Garden Pod or PVC pipe rack.'
      );
      return;
    }
    workshopVoiceover.speakStep(this.stepId, false, this.kitchenBuildOption);
  }

  public setCutawayMode(enabled: boolean): void {
    this.cutawayMode = enabled;
    this.rig.setStepState(this.stepId, this.cutawayMode);
    if (enabled && (this.stepId === 'COMPLETE' || this.stepId === 'POUR_AND_GROW')) {
      workshopVoiceover.speakCutawayInsight(this.kitchenBuildOption);
    }
    this.emitState(true);
  }

  public toggleCutawayMode(): void {
    this.setCutawayMode(!this.cutawayMode);
  }

  public resetWorkshop(): void {
    if (this.busyTimeoutId !== null) {
      window.clearTimeout(this.busyTimeoutId);
      this.busyTimeoutId = null;
    }
    this.startNewPipeInKitchen();
  }

  public triggerCurrentAction(): void {
    if (this.isBusy) return;
    workshopAudio.unlock();
    workshopVoiceover.unlockAndSpeakPending();

    if (this.activeZone === 'garden') {
      if (
        this.gardenTarget === 'kitchen_door' ||
        this.gardenTarget === 'compost_door' ||
        this.gardenTarget === 'solar_door' ||
        this.gardenTarget === 'biolab_door'
      ) {
        return;
      } else if (this.gardenTarget === 'jojo' || this.gardenTarget === 'weather') {
        this.callbacks.onOpenElNinoHub();
      } else if (this.gardenTarget === 'vertical_racks') {
        if (this.verticalRackBuildSession && this.verticalRackBuildSession.activeSlotIndex !== null) {
          if (this.verticalRackBuildSession.step === 1) {
            this.begin3DVerticalRackAssemblyStep2();
          } else if (this.verticalRackBuildSession.step === 5) {
            this.confirmCurrentVerticalRackPlacement();
          } else {
            this.callbacks.onOpenRackManager('pods');
          }
        } else {
          this.callbacks.onOpenRackManager('pods');
        }
      } else if (
        this.verticalRackBuildSession &&
        this.verticalRackBuildSession.activeSlotIndex !== null &&
        this.verticalRackBuildSession.step >= 2
      ) {
        if (this.verticalRackBuildSession.step === 5) {
          this.confirmCurrentVerticalRackPlacement();
        } else {
          this.callbacks.onOpenRackManager('vertical');
        }
      } else if (this.rackBuildSession && this.rackBuildSession.activeRackIndex !== null) {
        if (this.rackBuildSession.step === 1) {
          this.begin3DRackAssemblyStep2();
        } else if (this.rackBuildSession.step === 5) {
          this.confirmCurrentRackPlacement();
        } else {
          this.callbacks.onOpenRackManager('horizontal');
        }
      } else {
        this.callbacks.onOpenRackManager('horizontal');
      }
      return;
    }

    if (this.activeZone === 'biolab') {
      if (
        this.bioLabTarget === 'kitchen_door' ||
        this.bioLabTarget === 'garden_door' ||
        this.bioLabTarget === 'compost_door'
      ) {
        return;
      }
      if (this.bioLabTarget === 'ingredient' && this.bioLabIngredientId) {
        this.callbacks.onBioIngredientPicked?.(this.bioLabIngredientId);
        return;
      }
      if (this.bioLabTarget === 'mixing_bench' && isCraftSessionReadyToMix(this.bioLabCraftSession)) {
        this.callbacks.onBioMixAtBench?.();
        return;
      }
      this.callbacks.onOpenBioLab();
      return;
    }

    if (this.activeZone === 'solar') {
      if (
        this.solarTarget &&
        this.solarTarget !== 'kitchen_door' &&
        this.solarTarget !== 'garden_door' &&
        this.solarTarget !== 'biolab_door'
      ) {
        this.callbacks.onSolarAction?.(this.solarTarget);
      }
      return;
    }

    if (this.activeZone === 'compost') {
      if (
        this.compostTarget === 'garden_door' ||
        this.compostTarget === 'kitchen_door' ||
        this.compostTarget === 'solar_door' ||
        this.compostTarget === 'biolab_door'
      ) {
        return;
      }
      if (this.compostTarget === 'drip_bench') {
        const s = this.door3Progress.dripStep;
        if (s === 0) {
          this.selectDoor3Bottle('clear_soda');
        } else if (s === 2) {
          workshopAudio.playPlanting();
          this.playDoor3TimedStep(
            'ws1_bury',
            1150,
            (prev) => ({ ...prev, dripStep: Math.max(prev.dripStep, 3) }),
            0,
            'Half the bottle is now buried beside the roots! Next, fill it with water and screw the pinhole cap.'
          );
        } else if (s === 3) {
          workshopAudio.playPourAndBloom();
          this.playDoor3TimedStep(
            'ws1_pour_cap',
            1350,
            (prev) => ({ ...prev, dripStep: 4 }),
            12,
            'Workstation 1 complete! Underground root dripping cuts El Niño surface evaporation by up to 70%.'
          );
        } else if (s >= 4) {
          this.callbacks.onOpenCompostStation(1);
        }
        return;
      }
      if (this.compostTarget === 'compost_bay') {
        const s = this.door3Progress.compostStep;
        if (s === 0) {
          this.selectDoor3Container('crate');
        } else if (s === 1) {
          workshopAudio.playPlanting();
          this.playDoor3TimedStep(
            'ws2_gather',
            850,
            (prev) => ({ ...prev, compostStep: Math.max(prev.compostStep, 2) }),
            0,
            'Greens from Door 1 Kitchen and Browns from Door 2 Yard are staged! Now layer twigs at the base.'
          );
        } else if (s === 2) {
          workshopAudio.playPickup();
          this.playDoor3TimedStep('ws2_twigs', 850, (prev) => ({
            ...prev,
            compostStep: Math.max(prev.compostStep, 3),
          }));
        } else if (s === 3) {
          workshopAudio.playPlanting();
          this.playDoor3TimedStep('ws2_greens', 850, (prev) => ({
            ...prev,
            compostStep: Math.max(prev.compostStep, 4),
          }));
        } else if (s === 4) {
          workshopAudio.playPlanting();
          this.playDoor3TimedStep('ws2_browns', 850, (prev) => ({
            ...prev,
            compostStep: Math.max(prev.compostStep, 5),
          }));
        } else if (s === 5) {
          workshopAudio.playMistSpray();
          this.playDoor3TimedStep(
            'ws2_mist',
            1150,
            (prev) => ({ ...prev, compostStep: 6 }),
            10,
            'Workstation 2 complete! Your 2:1 Browns-to-Greens pile stays aerobic, damp, and sweet-smelling.'
          );
        } else {
          this.callbacks.onOpenCompostStation(2);
        }
        return;
      }
      if (this.compostTarget === 'mulch_bench') {
        const s = this.door3Progress.mulchStep;
        if (s === 0) {
          this.selectDoor3Mulch('cardboard');
        } else if (s === 2) {
          workshopAudio.playSnapComplete();
          this.playDoor3TimedStep(
            'ws3_place_collar',
            900,
            (prev) => ({ ...prev, mulchStep: Math.max(prev.mulchStep, 3) }),
            0,
            'Collar wrapped neatly around the plant stem beside the drip bottle! Cover it with dry leaves to anchor it.'
          );
        } else if (s === 3) {
          workshopAudio.playPourAndBloom();
          this.playDoor3TimedStep(
            'ws3_scatter_leaves',
            1150,
            (prev) => ({ ...prev, mulchStep: 4 }),
            18,
            'All 3 Door 3 workstations complete! Prevention is better than cure—roots stay fed, dripped, and sun-shielded.'
          );
        } else if (s >= 4) {
          this.callbacks.onOpenCompostStation(3);
        }
        return;
      }
      this.callbacks.onOpenCompostStation();
      return;
    }

    if (this.isManualAimStep()) return;

    if (this.stepId === 'COMPLETE') {
      this.toggleCutawayMode();
      return;
    }

    if (!this.checkInRange()) return;

    switch (this.stepId) {
      case 'GET_SAW': {
        workshopAudio.playPickup();
        this.toolId = this.getToolForStep('CUT_AND_ASSEMBLE_PVC');
        this.advanceTo('CUT_AND_ASSEMBLE_PVC');
        break;
      }
      case 'GET_DRILL': {
        workshopAudio.playPickup();
        this.toolId = 'drill';
        this.advanceTo('DRILL_PORTS');
        break;
      }
      case 'GET_WICKS': {
        workshopAudio.playPickup();
        this.toolId = this.getToolForStep('THREAD_WICKS_AND_PLANT');
        this.advanceTo('THREAD_WICKS_AND_PLANT');
        break;
      }
      case 'THREAD_WICKS_AND_PLANT': {
        this.isBusy = true;
        this.emitState(true);
        workshopAudio.playPlanting();
        this.rig.startActionAnim('wicking');
        this.scheduleStepCompletion(680, () => {
          this.toolId = 'pitcher_empty';
          this.advanceTo('FILL_AT_SINK');
        });
        break;
      }
      case 'FILL_AT_SINK': {
        this.isBusy = true;
        this.isFillingSink = true;
        this.room.setActiveStepVisuals(this.stepId, true, this.kitchenBuildOption);
        this.emitState(true);
        workshopAudio.playSinkFill();
        this.scheduleStepCompletion(1350, () => {
          this.isFillingSink = false;
          this.toolId = 'pitcher_full';
          this.advanceTo('POUR_AND_GROW');
        });
        break;
      }
      case 'POUR_AND_GROW': {
        this.isBusy = true;
        this.emitState(true);
        workshopAudio.playPourAndBloom();
        this.rig.startActionAnim('pouring');
        this.scheduleStepCompletion(1250, () => {
          this.toolId = 'none';
          this.advanceTo('COMPLETE');
        });
        break;
      }
    }
  }

  private isManualAimStep(): boolean {
    if (this.activeZone === 'kitchen') {
      return (
        this.stepId === 'CUT_AND_ASSEMBLE_PVC' ||
        this.stepId === 'FIT_END_CAPS' ||
        this.stepId === 'DRILL_PORTS' ||
        this.stepId === 'INSERT_NET_CUPS'
      );
    }
    if (this.activeZone === 'garden') {
      const horzAim = Boolean(
        this.rackBuildSession &&
          this.rackBuildSession.activeRackIndex !== null &&
          (this.rackBuildSession.step === 2 ||
            this.rackBuildSession.step === 3 ||
            this.rackBuildSession.step === 4)
      );
      const vertAim = Boolean(
        this.verticalRackBuildSession &&
          this.verticalRackBuildSession.activeSlotIndex !== null &&
          (this.verticalRackBuildSession.step === 2 ||
            this.verticalRackBuildSession.step === 3 ||
            this.verticalRackBuildSession.step === 4)
      );
      return horzAim || vertAim;
    }
    if (this.activeZone === 'compost') {
      return (
        (this.compostTarget === 'drip_bench' && this.door3Progress.dripStep === 1) ||
        (this.compostTarget === 'mulch_bench' && this.door3Progress.mulchStep === 1)
      );
    }
    return false;
  }

  private scheduleStepCompletion(delayMs: number, fn: () => void): void {
    if (this.busyTimeoutId !== null) {
      window.clearTimeout(this.busyTimeoutId);
    }
    this.busyTimeoutId = window.setTimeout(() => {
      this.busyTimeoutId = null;
      if (this.disposed) return;
      this.isBusy = false;
      fn();
    }, delayMs);
  }

  private advanceTo(next: BuildStepId): void {
    this.stepId = next;
    this.actionHeld = false;
    this.alignedTargetIndex = null;
    this.subProgress = 0;
    this.completedSubSteps = 0;
    this.totalSubSteps =
      next === 'CUT_AND_ASSEMBLE_PVC' || next === 'FIT_END_CAPS'
        ? 2
        : next === 'DRILL_PORTS' || next === 'INSERT_NET_CUPS'
          ? 4
          : 0;

    this.room.setActiveStepVisuals(this.stepId, this.isFillingSink, this.kitchenBuildOption);
    this.rig.setStepState(this.stepId, this.cutawayMode);
    this.emitState(true);
    this.callbacks.onKitchenStepPersisted(next);
    if (this.stepId === next) {
      workshopVoiceover.speakStep(next, false, this.kitchenBuildOption);
    }
  }

  private checkInRange(): boolean {
    if (this.activeZone === 'garden') {
      return this.gardenTarget !== null;
    }
    if (this.activeZone === 'compost') {
      return this.compostTarget !== null;
    }
    if (this.activeZone === 'solar') {
      return this.solarTarget !== null;
    }
    if (this.activeZone === 'biolab') {
      return this.bioLabTarget !== null;
    }
    const zoneId = getBuildStepDef(this.stepId, this.kitchenBuildOption).targetZone;
    const anchor = this.room.targetZones[zoneId];
    const dx = this.camera.position.x - anchor.position.x;
    const dz = this.camera.position.z - anchor.position.z;
    return Math.hypot(dx, dz) <= anchor.interactRadius;
  }

  private updateGardenProximity(): void {
    if (this.activeZone !== 'garden') {
      this.gardenTarget = null;
      return;
    }
    const px = this.camera.position.x;
    const pz = this.camera.position.z;
    const distRack = Math.hypot(
      px - this.garden.rackAnchor.x,
      pz - this.garden.rackAnchor.z
    );
    const distJojo = Math.hypot(
      px - this.garden.jojoAnchor.x,
      pz - this.garden.jojoAnchor.z
    );
    const distWeather = Math.hypot(
      px - this.garden.weatherAnchor.x,
      pz - this.garden.weatherAnchor.z
    );
    const distDoor = Math.hypot(
      px - this.garden.kitchenDoorAnchor.x,
      pz - this.garden.kitchenDoorAnchor.z
    );
    const distCompostDoor = Math.hypot(
      px - this.garden.compostDoorAnchor.x,
      pz - this.garden.compostDoorAnchor.z
    );
    const distSolarDoor = Math.hypot(
      px - this.garden.solarDoorAnchor.x,
      pz - this.garden.solarDoorAnchor.z
    );
    const distBioDoor = Math.hypot(
      px - this.garden.bioLabDoorAnchor.x,
      pz - this.garden.bioLabDoorAnchor.z
    );

    // Closest-point distance from player to the Vertical Tower 3-Rack West Patio Deck
    const vClampedX = THREE.MathUtils.clamp(px, -4.58, -3.02);
    const vClampedZ = THREE.MathUtils.clamp(pz, -3.45, 1.05);
    const distVerticalZone = Math.hypot(px - vClampedX, pz - vClampedZ);

    if (distBioDoor <= 2.1) {
      this.gardenTarget = 'biolab_door';
    } else if (distSolarDoor <= 2.1) {
      this.gardenTarget = 'solar_door';
    } else if (distCompostDoor <= 2.1) {
      this.gardenTarget = 'compost_door';
    } else if (distDoor <= 2.1) {
      this.gardenTarget = 'kitchen_door';
    } else if (distJojo <= 2.1) {
      this.gardenTarget = 'jojo';
    } else if (distWeather <= 1.85) {
      this.gardenTarget = 'weather';
    } else if (distVerticalZone <= 1.75) {
      this.gardenTarget = 'vertical_racks';
    } else if (distRack <= 2.8) {
      this.gardenTarget = 'rack';
    } else {
      this.gardenTarget = null;
    }
  }

  private updateCompostProximity(): void {
    if (this.activeZone !== 'compost') {
      this.compostTarget = null;
      return;
    }
    const distDrip = Math.hypot(
      this.camera.position.x - this.compost.anchors.drip_bench.x,
      this.camera.position.z - this.compost.anchors.drip_bench.z
    );
    const distCompost = Math.hypot(
      this.camera.position.x - this.compost.anchors.compost_bay.x,
      this.camera.position.z - this.compost.anchors.compost_bay.z
    );
    const distMulch = Math.hypot(
      this.camera.position.x - this.compost.anchors.mulch_bench.x,
      this.camera.position.z - this.compost.anchors.mulch_bench.z
    );
    const distGardenDoor = Math.hypot(
      this.camera.position.x - this.compost.anchors.garden_door.x,
      this.camera.position.z - this.compost.anchors.garden_door.z
    );
    const distKitchenDoor = Math.hypot(
      this.camera.position.x - this.compost.anchors.kitchen_door.x,
      this.camera.position.z - this.compost.anchors.kitchen_door.z
    );
    const distSolarDoor = Math.hypot(
      this.camera.position.x - this.compost.anchors.solar_door.x,
      this.camera.position.z - this.compost.anchors.solar_door.z
    );
    const distBioDoor = Math.hypot(
      this.camera.position.x - this.compost.anchors.biolab_door.x,
      this.camera.position.z - this.compost.anchors.biolab_door.z
    );

    if (distBioDoor <= 2.1) {
      this.compostTarget = 'biolab_door';
    } else if (distSolarDoor <= 2.1) {
      this.compostTarget = 'solar_door';
    } else if (distGardenDoor <= 2.1) {
      this.compostTarget = 'garden_door';
    } else if (distKitchenDoor <= 2.1) {
      this.compostTarget = 'kitchen_door';
    } else if (distDrip <= 2.65) {
      this.compostTarget = 'drip_bench';
    } else if (distCompost <= 2.75) {
      this.compostTarget = 'compost_bay';
    } else if (distMulch <= 2.65) {
      this.compostTarget = 'mulch_bench';
    } else {
      this.compostTarget = null;
    }
  }

  private updateSolarProximity(): void {
    if (this.activeZone !== 'solar') {
      this.solarTarget = null;
      return;
    }
    const px = this.camera.position.x;
    const pz = this.camera.position.z;
    const dBench = Math.hypot(px - this.solar.anchors.workbench.x, pz - this.solar.anchors.workbench.z);
    const dWiring = Math.hypot(px - this.solar.anchors.wiring_wall.x, pz - this.solar.anchors.wiring_wall.z);
    const dMount = Math.hypot(px - this.solar.anchors.mount_zone.x, pz - this.solar.anchors.mount_zone.z);
    const dWash = Math.hypot(px - this.solar.anchors.wash_tool.x, pz - this.solar.anchors.wash_tool.z);
    const dTel = Math.hypot(px - this.solar.anchors.telemetry.x, pz - this.solar.anchors.telemetry.z);
    const dKDoor = Math.hypot(px - this.solar.anchors.kitchen_door.x, pz - this.solar.anchors.kitchen_door.z);
    const dGDoor = Math.hypot(px - this.solar.anchors.garden_door.x, pz - this.solar.anchors.garden_door.z);
    const dBioDoor = Math.hypot(px - this.solar.anchors.biolab_door.x, pz - this.solar.anchors.biolab_door.z);

    if (dKDoor <= 2.1) {
      this.solarTarget = 'kitchen_door';
    } else if (dGDoor <= 2.1) {
      this.solarTarget = 'garden_door';
    } else if (dBioDoor <= 2.1) {
      this.solarTarget = 'biolab_door';
    } else if (dWash <= 2.1) {
      this.solarTarget = 'wash_tool';
    } else if (dTel <= 2.25) {
      this.solarTarget = 'telemetry';
    } else if (dBench <= 2.75) {
      this.solarTarget = 'workbench';
    } else if (dWiring <= 2.95) {
      this.solarTarget = 'wiring_wall';
    } else if (dMount <= 2.75) {
      this.solarTarget = 'mount_zone';
    } else {
      this.solarTarget = null;
    }
  }

  private updateBioLabProximity(): void {
    if (this.activeZone !== 'biolab') {
      this.bioLabTarget = null;
      this.bioLabIngredientId = null;
      return;
    }
    const px = this.camera.position.x;
    const pz = this.camera.position.z;
    const dBench = Math.hypot(
      px - this.biolab.anchors.mixing_bench.x,
      pz - this.biolab.anchors.mixing_bench.z
    );
    const dKDoor = Math.hypot(
      px - this.biolab.anchors.kitchen_door.x,
      pz - this.biolab.anchors.kitchen_door.z
    );
    const dGDoor = Math.hypot(
      px - this.biolab.anchors.garden_door.x,
      pz - this.biolab.anchors.garden_door.z
    );
    const dCDoor = Math.hypot(
      px - this.biolab.anchors.compost_door.x,
      pz - this.biolab.anchors.compost_door.z
    );

    if (dKDoor <= 2.1) {
      this.bioLabTarget = 'kitchen_door';
      this.bioLabIngredientId = null;
      return;
    }
    if (dGDoor <= 2.1) {
      this.bioLabTarget = 'garden_door';
      this.bioLabIngredientId = null;
      return;
    }
    if (dCDoor <= 2.1) {
      this.bioLabTarget = 'compost_door';
      this.bioLabIngredientId = null;
      return;
    }

    // Check center-screen aim at a shelf ingredient jar first
    this.raycaster.setFromCamera(this.centerNdc, this.camera);
    this.raycaster.far = 4.4;
    const aimHits = this.raycaster.intersectObjects(this.biolab.interactableObjects, false);
    this.raycaster.far = Infinity;
    if (aimHits.length > 0 && aimHits[0].object.userData.bioLabTarget === 'ingredient') {
      const aimedId = aimHits[0].object.userData.ingredientId as BioIngredientId | undefined;
      if (aimedId) {
        const pos = this.biolab.ingredientPositions[aimedId];
        if (!pos || Math.hypot(px - pos.x, pz - pos.z) <= 3.6) {
          this.bioLabTarget = 'ingredient';
          this.bioLabIngredientId = aimedId;
          return;
        }
      }
    }

    // Central mixing bench takes priority when standing close to it
    if (dBench <= 2.65) {
      this.bioLabTarget = 'mixing_bench';
      this.bioLabIngredientId = null;
      return;
    }

    // Proximity fallback to the nearest ingredient jar on Racks 1-3
    let closestId: BioIngredientId | null = null;
    let closestDist = 2.75;
    (Object.keys(this.biolab.ingredientPositions) as BioIngredientId[]).forEach((ingId) => {
      const pos = this.biolab.ingredientPositions[ingId];
      if (!pos) return;
      const dist = Math.hypot(px - pos.x, pz - pos.z);
      if (dist < closestDist) {
        closestDist = dist;
        closestId = ingId;
      }
    });

    if (closestId) {
      this.bioLabTarget = 'ingredient';
      this.bioLabIngredientId = closestId;
      return;
    }

    if (dBench <= 3.6) {
      this.bioLabTarget = 'mixing_bench';
      this.bioLabIngredientId = null;
    } else {
      this.bioLabTarget = null;
      this.bioLabIngredientId = null;
    }
  }

  private updateManualAimAndTool(dt: number): void {
    if (!this.isManualAimStep()) {
      this.alignedTargetIndex = null;
      this.subProgress = 0;
      this.completedSubSteps = 0;
      this.totalSubSteps = 0;
      return;
    }

    const inRange = this.checkInRange();
    if (this.activeZone === 'garden') {
      if (
        this.verticalRackBuildSession &&
        this.verticalRackBuildSession.activeSlotIndex !== null &&
        this.verticalRackBuildSession.step >= 2 &&
        this.verticalRackBuildSession.step <= 4
      ) {
        if (inRange) {
          const vTargets = this.garden.getVerticalRackRaycastTargets(this.verticalRackBuildSession);
          this.raycaster.setFromCamera(this.centerNdc, this.camera);
          this.raycaster.far = 4.6;
          const vHits = this.raycaster.intersectObjects(vTargets, false);
          this.alignedTargetIndex =
            vHits.length > 0 ? (vHits[0].object.userData.targetIndex as number) : null;
          this.raycaster.far = Infinity;
        } else {
          this.alignedTargetIndex = null;
        }

        const prevAnchorsDone = this.verticalRackBuildSession.anchorsDone.every(Boolean);
        const vRes = this.garden.stepVerticalRackManualTool(
          this.verticalRackBuildSession,
          dt,
          this.worldTime,
          this.alignedTargetIndex,
          inRange && this.actionHeld
        );
        this.subProgress = vRes.subProgress;
        this.completedSubSteps = vRes.completedCount;
        this.totalSubSteps = vRes.totalCount;
        this.verticalRackSubActionLabel = vRes.subActionLabel;

        if (vRes.justCompletedSubTarget && this.verticalRackBuildSession) {
          const nowAnchorsDone = this.verticalRackBuildSession.anchorsDone.every(Boolean);
          this.verticalRackBuildSession = {
            ...this.verticalRackBuildSession,
            baseRailsDone: [...this.verticalRackBuildSession.baseRailsDone] as [boolean, boolean],
            collarBracesDone: [
              ...this.verticalRackBuildSession.collarBracesDone,
            ] as [boolean, boolean],
            anchorsDone: [...this.verticalRackBuildSession.anchorsDone] as [boolean, boolean],
          };
          if (!prevAnchorsDone && nowAnchorsDone && this.verticalRackBuildSession.step === 4) {
            workshopVoiceover.speakCustom(
              'Base anchors drilled! Now aim at the center sump tray mark and hold to fit the drip liner.'
            );
          }
          this.refreshGardenVisuals();
          this.emitState(true);
        }

        if (vRes.stepDone && this.verticalRackBuildSession) {
          this.actionHeld = false;
          this.alignedTargetIndex = null;
          this.subProgress = 0;
          const prevStep = this.verticalRackBuildSession.step;
          const nextStep: 3 | 4 | 5 = prevStep === 2 ? 3 : prevStep === 3 ? 4 : 5;
          this.verticalRackBuildSession = {
            ...this.verticalRackBuildSession,
            step: nextStep,
          };
          this.refreshGardenVisuals();
          this.emitState(true);

          if (nextStep === 3) {
            workshopVoiceover.speakCustom(
              'Base rails bolted! Now aim at the 2 upper collar brace marks and hold to lock the upright spine.'
            );
          } else if (nextStep === 4) {
            workshopVoiceover.speakCustom(
              'Collar stabilizer locked! Aim your cordless drill at the 2 base anchor holes and hold to drill.'
            );
          } else {
            workshopVoiceover.speakCustom(
              `Vertical Rack V${(this.verticalRackBuildSession.activeSlotIndex ?? 0) + 1} assembled! Press E or click Confirm & Place Rack to save it in your allocated space.`
            );
          }
        }
        return;
      }

      if (inRange && this.rackBuildSession) {
        const targets = this.garden.getRackRaycastTargets(this.rackBuildSession);
        this.raycaster.setFromCamera(this.centerNdc, this.camera);
        this.raycaster.far = 4.6;
        const hits = this.raycaster.intersectObjects(targets, false);
        this.alignedTargetIndex =
          hits.length > 0 ? (hits[0].object.userData.targetIndex as number) : null;
        this.raycaster.far = Infinity;
      } else {
        this.alignedTargetIndex = null;
      }

      const prevDrainsDone = this.rackBuildSession?.drainsDone.every(Boolean) ?? false;
      const res = this.garden.stepRackManualTool(
        this.rackBuildSession,
        dt,
        this.worldTime,
        this.alignedTargetIndex,
        inRange && this.actionHeld
      );
      this.subProgress = res.subProgress;
      this.completedSubSteps = res.completedCount;
      this.totalSubSteps = res.totalCount;
      this.rackSubActionLabel = res.subActionLabel;

      if (res.justCompletedSubTarget && this.rackBuildSession) {
        const nowDrainsDone = this.rackBuildSession.drainsDone.every(Boolean);
        this.rackBuildSession = {
          ...this.rackBuildSession,
          uprightsDone: [...this.rackBuildSession.uprightsDone] as [boolean, boolean],
          slatsDone: [...this.rackBuildSession.slatsDone] as [boolean, boolean, boolean],
          drainsDone: [...this.rackBuildSession.drainsDone] as [boolean, boolean, boolean, boolean],
        };
        if (!prevDrainsDone && nowDrainsDone && this.rackBuildSession.step === 4) {
          workshopVoiceover.speakCustom(
            'All 4 drainage holes drilled! Now aim at the center mark and hold to fit the moisture liner.'
          );
        }
        this.refreshGardenVisuals();
        this.emitState(true);
      }

      if (res.stepDone && this.rackBuildSession) {
        this.actionHeld = false;
        this.alignedTargetIndex = null;
        this.subProgress = 0;
        const prevStep = this.rackBuildSession.step;
        const nextStep: 3 | 4 | 5 = prevStep === 2 ? 3 : prevStep === 3 ? 4 : 5;
        this.rackBuildSession = {
          ...this.rackBuildSession,
          step: nextStep,
        };
        this.refreshGardenVisuals();
        this.emitState(true);

        if (nextStep === 3) {
          workshopVoiceover.speakCustom(
            'Side uprights fastened! Now aim at the 3 horizontal cross-slat targets and hold to attach them.'
          );
        } else if (nextStep === 4) {
          workshopVoiceover.speakCustom(
            'Cross slats locked! Now aim your 3D cordless drill at the 4 glowing drainage marks and hold to drill.'
          );
        } else {
          workshopVoiceover.speakCustom(
            `Rack ${(this.rackBuildSession.activeRackIndex ?? 0) + 1} assembled and drilled! Press E or click Confirm & Place to lock it into your garden grid.`
          );
        }
      }
      return;
    }

    if (this.activeZone === 'compost') {
      if (inRange) {
        const targets = this.compost.getRaycastTargets(this.door3Progress);
        this.raycaster.setFromCamera(this.centerNdc, this.camera);
        this.raycaster.far = 4.2;
        const hits = this.raycaster.intersectObjects(targets, false);
        this.alignedTargetIndex =
          hits.length > 0 ? (hits[0].object.userData.targetIndex as number) : null;
        this.raycaster.far = Infinity;
      } else {
        this.alignedTargetIndex = null;
      }

      const res = this.compost.stepManualTool(
        this.door3Progress,
        dt,
        this.worldTime,
        this.alignedTargetIndex,
        inRange && this.actionHeld
      );
      this.subProgress = res.subProgress;
      this.completedSubSteps = res.completedCount;
      this.totalSubSteps = res.totalCount;

      if (res.stepDone) {
        this.actionHeld = false;
        if (this.compostTarget === 'drip_bench' && this.door3Progress.dripStep === 1) {
          this.callbacks.onDoor3Update(
            (prev) => ({ ...prev, dripStep: Math.max(prev.dripStep, 2) }),
            0,
            '3 pinholes pierced! Next, bury the bottom half of the bottle right next to the plant roots.'
          );
        } else if (this.compostTarget === 'mulch_bench' && this.door3Progress.mulchStep === 1) {
          this.callbacks.onDoor3Update(
            (prev) => ({ ...prev, mulchStep: Math.max(prev.mulchStep, 2) }),
            0,
            'Plant collar and center slit cut! Wrap it flat around the stem next to your drip bottle.'
          );
        }
      }
      return;
    }

    if (inRange) {
      const targets = this.rig.getRaycastTargets();
      this.raycaster.setFromCamera(this.centerNdc, this.camera);
      this.raycaster.far = 3.2;
      const hits = this.raycaster.intersectObjects(targets, false);
      this.alignedTargetIndex =
        hits.length > 0 ? (hits[0].object.userData.targetIndex as number) : null;
      this.raycaster.far = Infinity;
    } else {
      this.alignedTargetIndex = null;
    }

    const res = this.rig.stepManualTool(
      dt,
      this.worldTime,
      this.alignedTargetIndex,
      inRange && this.actionHeld
    );
    this.subProgress = res.subProgress;
    this.completedSubSteps = res.completedCount;
    this.totalSubSteps = res.totalCount;

    if (res.stepDone) {
      if (this.stepId === 'CUT_AND_ASSEMBLE_PVC') {
        this.toolId = this.getToolForStep('FIT_END_CAPS');
        this.advanceTo('FIT_END_CAPS');
      } else if (this.stepId === 'FIT_END_CAPS') {
        this.toolId = 'none';
        this.advanceTo('GET_DRILL');
      } else if (this.stepId === 'DRILL_PORTS') {
        this.toolId = this.getToolForStep('INSERT_NET_CUPS');
        this.advanceTo('INSERT_NET_CUPS');
      } else if (this.stepId === 'INSERT_NET_CUPS') {
        this.toolId = 'none';
        this.advanceTo('GET_WICKS');
      }
    }
  }

  private getCompostActionLabel(): string {
    if (this.compostTarget === 'garden_door') return 'Walk Through → Door 2 Garden';
    if (this.compostTarget === 'kitchen_door') return 'Walk Through → Door 1 Kitchen';
    if (this.compostTarget === 'solar_door') return 'Walk Through → Door 4 Solar Lab';
    if (this.compostTarget === 'biolab_door') return 'Walk Through → Door 5 Bio Lab';
    if (this.compostTarget === 'drip_bench') {
      const s = this.door3Progress.dripStep;
      if (s === 0) return 'Pick 2L Bottle';
      if (s === 1) return 'Hold: Poke Pinhole';
      if (s === 2) return 'Bury Next to Roots';
      if (s === 3) return 'Pour Water & Cap';
      return 'View 2L Drip Guide';
    }
    if (this.compostTarget === 'compost_bay') {
      const s = this.door3Progress.compostStep;
      if (s === 0) return 'Place Composter';
      if (s === 1) return 'Gather Greens & Browns';
      if (s === 2) return 'Add Twigs Base';
      if (s === 3) return 'Add 1 Part Greens';
      if (s === 4) return 'Add 2 Parts Browns';
      if (s === 5) return 'Mist Compost Pile';
      return 'Check Avoid Traps';
    }
    if (this.compostTarget === 'mulch_bench') {
      const s = this.door3Progress.mulchStep;
      if (s === 0) return 'Pick Cardboard / Paper';
      if (s === 1) return 'Hold: Cut Slit Collar';
      if (s === 2) return 'Place Around Stem';
      if (s === 3) return 'Cover with Dry Leaves';
      return 'View Mulch Shield';
    }
    return 'Walk to a Workstation';
  }

  private getSolarActionLabel(): string {
    if (this.solarTarget === 'kitchen_door') return 'Walk Through → Door 1 Kitchen';
    if (this.solarTarget === 'garden_door') return 'Walk Through → Door 2 Garden';
    if (this.solarTarget === 'biolab_door') return 'Walk Through → Door 5 Bio Lab';
    if (this.solarTarget === 'wash_tool') return 'Wash & Wipe Dust Off Panels';
    if (this.solarTarget === 'telemetry') return 'Inspect Solar Telemetry Screen';
    if (this.solarTarget === 'workbench') return 'Assembly Bench (PVC & PV Panel)';
    if (this.solarTarget === 'wiring_wall') return 'Wiring Wall & Digital Multimeter';
    if (this.solarTarget === 'mount_zone') return 'Sunlit Solar Mount & Tilt Rig';
    return 'Build & Aim Your Solar Rig';
  }

  private getBioLabActionLabel(): string {
    if (this.bioLabTarget === 'kitchen_door') return 'Walk Through → Door 1 Kitchen';
    if (this.bioLabTarget === 'garden_door') return 'Walk Through → Door 2 Garden';
    if (this.bioLabTarget === 'compost_door') return 'Walk Through → Door 3 Compost';
    if (this.bioLabTarget === 'ingredient' && this.bioLabIngredientId) {
      const ingName = getIngredientById(this.bioLabIngredientId).name;
      const alreadyCollected = this.bioLabCraftSession.collectedIngredients.includes(
        this.bioLabIngredientId
      );
      return alreadyCollected ? `${ingName} (On Bench)` : `Pick ${ingName}`;
    }
    if (isCraftSessionReadyToMix(this.bioLabCraftSession)) {
      const remedyName =
        BIO_RECIPES[this.bioLabCraftSession.recipeType]?.remedyName ?? 'Remedy';
      return `Mix & Craft ${remedyName}`;
    }
    return 'Open Mixing Bench & Craft Remedies';
  }

  private emitState(force = false): void {
    const inRange = this.checkInRange();
    const reticleAligned = this.alignedTargetIndex !== null && inRange;
    const progressChanged = Math.abs(this.subProgress - this.lastEmittedProgress) >= 0.04;
    const rackSessionSig = this.rackBuildSession
      ? `${this.rackBuildSession.activeRackIndex}:${this.rackBuildSession.step}:${this.rackBuildSession.materialId}:${this.rackBuildSession.uprightsDone.join('')}:${this.rackBuildSession.slatsDone.join('')}:${this.rackBuildSession.drainsDone.join('')}:${this.rackBuildSession.linerDone}:${this.rackSubActionLabel}`
      : 'none';
    const verticalBuildSig = this.verticalRackBuildSession
      ? `${this.verticalRackBuildSession.activeSlotIndex}:${this.verticalRackBuildSession.step}:${this.verticalRackBuildSession.materialId}:${this.verticalRackBuildSession.baseRailsDone.join('')}:${this.verticalRackBuildSession.collarBracesDone.join('')}:${this.verticalRackBuildSession.anchorsDone.join('')}:${this.verticalRackBuildSession.trayDone}:${this.verticalRackSubActionLabel}`
      : 'none';
    const bioLabCraftSig = `${this.bioLabCraftSession.recipeType}:${this.bioLabCraftSession.targetPodIndex}:${this.bioLabCraftSession.collectedIngredients.join(',')}`;

    if (
      !force &&
      inRange === this.lastInRange &&
      reticleAligned === this.lastAligned &&
      this.completedSubSteps === this.lastCompletedSub &&
      this.gardenTarget === this.lastGardenTarget &&
      this.compostTarget === this.lastCompostTarget &&
      this.solarTarget === this.lastSolarTarget &&
      this.bioLabTarget === this.lastBioLabTarget &&
      this.bioLabIngredientId === this.lastBioLabIngredientId &&
      bioLabCraftSig === this.lastBioLabCraftSig &&
      rackSessionSig === this.lastRackBuildSig &&
      verticalBuildSig === this.lastVerticalBuildSig &&
      !progressChanged
    ) {
      return;
    }

    this.lastInRange = inRange;
    this.lastAligned = reticleAligned;
    this.lastCompletedSub = this.completedSubSteps;
    this.lastEmittedProgress = this.subProgress;
    this.lastGardenTarget = this.gardenTarget;
    this.lastCompostTarget = this.compostTarget;
    this.lastSolarTarget = this.solarTarget;
    this.lastBioLabTarget = this.bioLabTarget;
    this.lastBioLabIngredientId = this.bioLabIngredientId;
    this.lastBioLabCraftSig = bioLabCraftSig;
    this.lastRackBuildSig = rackSessionSig;
    this.lastVerticalBuildSig = verticalBuildSig;

    const stepDef = getBuildStepDef(this.stepId, this.kitchenBuildOption);
    const cutawayAvailable =
      this.activeZone === 'garden' ||
      (this.activeZone === 'kitchen' && this.stepId !== 'GET_SAW' && this.stepId !== 'CUT_AND_ASSEMBLE_PVC');

    let gardenRackLabel = 'Manage Pipe Rack & Crops';
    if (this.rackBuildSession && this.rackBuildSession.activeRackIndex !== null) {
      const rNum = this.rackBuildSession.activeRackIndex + 1;
      if (this.rackBuildSession.step === 1) {
        gardenRackLabel = `Start 3D Build (Rack ${rNum})`;
      } else if (this.rackBuildSession.step === 5) {
        gardenRackLabel = `Confirm & Place Rack ${rNum}`;
      } else {
        gardenRackLabel = this.rackSubActionLabel;
      }
    }

    const occupiedPodsCount = this.latestGardenPods.filter((p) => p.structureType !== null).length;
    let verticalSpaceLabel = `Garden Pods (${occupiedPodsCount}/3)`;
    if (
      this.verticalRackBuildSession &&
      this.verticalRackBuildSession.activeSlotIndex !== null
    ) {
      const vNum = this.verticalRackBuildSession.activeSlotIndex + 1;
      if (this.verticalRackBuildSession.step === 1) {
        verticalSpaceLabel = `Start 3D Build (Rack V${vNum})`;
      } else if (this.verticalRackBuildSession.step === 5) {
        verticalSpaceLabel = `Confirm & Place Rack V${vNum}`;
      } else {
        verticalSpaceLabel = this.verticalRackSubActionLabel;
      }
    }

    const targetLabel =
      this.activeZone === 'garden'
        ? this.gardenTarget === 'biolab_door'
          ? 'Walk Through → Door 5 Bio Lab'
          : this.gardenTarget === 'solar_door'
            ? 'Walk Through → Door 4 Solar Lab'
            : this.gardenTarget === 'compost_door'
              ? 'Walk Through → Door 3 Compost'
              : this.gardenTarget === 'kitchen_door'
                ? 'Walk Through → Door 1 Kitchen'
                : this.gardenTarget === 'jojo'
                  ? 'JoJo Rain Tank'
                  : this.gardenTarget === 'weather'
                    ? 'El Niño Forecast'
                    : this.gardenTarget === 'vertical_racks'
                      ? verticalSpaceLabel
                      : gardenRackLabel
        : this.activeZone === 'compost'
          ? this.getCompostActionLabel()
          : this.activeZone === 'solar'
            ? this.getSolarActionLabel()
            : this.activeZone === 'biolab'
              ? this.getBioLabActionLabel()
              : this.room.targetZones[stepDef.targetZone].label;

    const clonedRackSession: RackBuildSessionState | null = this.rackBuildSession
      ? {
          ...this.rackBuildSession,
          uprightsDone: [...this.rackBuildSession.uprightsDone] as [boolean, boolean],
          slatsDone: [...this.rackBuildSession.slatsDone] as [boolean, boolean, boolean],
          drainsDone: [...this.rackBuildSession.drainsDone] as [boolean, boolean, boolean, boolean],
        }
      : null;

    const clonedVerticalSession: VerticalRackBuildSessionState | null = this.verticalRackBuildSession
      ? {
          ...this.verticalRackBuildSession,
          baseRailsDone: [...this.verticalRackBuildSession.baseRailsDone] as [boolean, boolean],
          collarBracesDone: [
            ...this.verticalRackBuildSession.collarBracesDone,
          ] as [boolean, boolean],
          anchorsDone: [...this.verticalRackBuildSession.anchorsDone] as [boolean, boolean],
        }
      : null;

    this.callbacks.onHudChange({
      activeZone: this.activeZone,
      kitchenBuildOption: this.kitchenBuildOption,
      stepId: this.stepId,
      toolId: this.toolId,
      inRange,
      isBusy: this.isBusy,
      cutawayMode: this.cutawayMode,
      cutawayAvailable,
      targetLabel,
      manualAimMode: this.isManualAimStep(),
      reticleAligned,
      subProgress: this.subProgress,
      completedSubSteps: this.completedSubSteps,
      totalSubSteps: this.totalSubSteps,
      gardenTarget: this.gardenTarget,
      compostTarget: this.compostTarget,
      solarTarget: this.solarTarget,
      bioLabTarget: this.bioLabTarget,
      bioLabIngredientId: this.bioLabIngredientId,
      bioLabCraftSession: {
        recipeType: this.bioLabCraftSession.recipeType,
        collectedIngredients: [...this.bioLabCraftSession.collectedIngredients],
        targetPodIndex: this.bioLabCraftSession.targetPodIndex,
      },
      rackBuildSession: clonedRackSession,
      rackSubActionLabel: this.rackSubActionLabel,
      verticalRackBuildSession: clonedVerticalSession,
      verticalRackSubActionLabel: this.verticalRackSubActionLabel,
    });
  }

  private updateMovement(dt: number): boolean {
    let kbX = 0;
    let kbY = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) kbY += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) kbY -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kbX += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kbX -= 1;

    let ix = kbX + this.stickX;
    let iy = kbY + this.stickY;
    const mag = Math.hypot(ix, iy);
    if (mag > 1) {
      ix /= mag;
      iy /= mag;
    }

    if (mag < 0.01) return false;

    const bounds = this.activeZone === 'kitchen' ? ROOM_BOUNDS : GARDEN_BOUNDS;
    const colliders =
      this.activeZone === 'kitchen'
        ? this.room.colliders
        : this.activeZone === 'garden'
          ? this.garden.colliders
          : this.activeZone === 'compost'
            ? this.compost.colliders
            : this.activeZone === 'biolab'
              ? this.biolab.colliders
              : this.solar.colliders;

    this.forwardVec.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
    this.rightVec.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));

    this.moveVec
      .set(0, 0, 0)
      .addScaledVector(this.forwardVec, iy * WALK_SPEED * dt)
      .addScaledVector(this.rightVec, ix * WALK_SPEED * dt);

    const nextX = THREE.MathUtils.clamp(
      this.camera.position.x + this.moveVec.x,
      bounds.minX,
      bounds.maxX
    );
    if (!this.collidesAny(nextX, this.camera.position.z, colliders)) {
      this.camera.position.x = nextX;
    }

    const nextZ = THREE.MathUtils.clamp(
      this.camera.position.z + this.moveVec.z,
      bounds.minZ,
      bounds.maxZ
    );
    if (!this.collidesAny(this.camera.position.x, nextZ, colliders)) {
      this.camera.position.z = nextZ;
    }
    return true;
  }

  private updateDoorWalkthrough(isMoving: boolean): void {
    const px = this.camera.position.x;
    const pz = this.camera.position.z;
    const canWalkThrough = !this.isBusy && isMoving && performance.now() >= this.doorCooldownUntilMs;

    const isAtDoor = (doorPos: THREE.Vector3): { dist: number; entered: boolean } => {
      const dist = Math.hypot(px - doorPos.x, pz - doorPos.z);
      return { dist, entered: dist <= 1.25 };
    };

    if (this.activeZone === 'kitchen') {
      const g = isAtDoor(this.room.doorAnchors.garden);
      const c = isAtDoor(this.room.doorAnchors.compost);
      const b = isAtDoor(this.room.doorAnchors.biolab);
      this.room.setDoorOpenFactors(
        THREE.MathUtils.clamp((2.5 - g.dist) / 1.2, 0, 1),
        THREE.MathUtils.clamp((2.5 - c.dist) / 1.2, 0, 1),
        THREE.MathUtils.clamp((2.5 - b.dist) / 1.2, 0, 1)
      );
      if (canWalkThrough) {
        if (b.entered) {
          workshopAudio.playPickup();
          this.switchZone('biolab', true);
        } else if (g.entered) {
          workshopAudio.playPickup();
          this.switchZone('garden', true);
        } else if (c.entered) {
          workshopAudio.playPickup();
          this.switchZone('compost', true);
        }
      }
      return;
    }

    if (this.activeZone === 'garden') {
      const k = isAtDoor(this.garden.kitchenDoorAnchor);
      const c = isAtDoor(this.garden.compostDoorAnchor);
      const s = isAtDoor(this.garden.solarDoorAnchor);
      const b = isAtDoor(this.garden.bioLabDoorAnchor);
      this.garden.setDoorOpenFactors(
        THREE.MathUtils.clamp((2.5 - k.dist) / 1.2, 0, 1),
        THREE.MathUtils.clamp((2.5 - c.dist) / 1.2, 0, 1),
        THREE.MathUtils.clamp((2.5 - s.dist) / 1.2, 0, 1),
        THREE.MathUtils.clamp((2.5 - b.dist) / 1.2, 0, 1)
      );
      if (canWalkThrough) {
        if (b.entered) {
          workshopAudio.playPickup();
          this.switchZone('biolab', true);
        } else if (s.entered) {
          workshopAudio.playPickup();
          this.switchZone('solar', true);
        } else if (k.entered) {
          workshopAudio.playPickup();
          this.switchZone('kitchen', true);
        } else if (c.entered) {
          workshopAudio.playPickup();
          this.switchZone('compost', true);
        }
      }
      return;
    }

    if (this.activeZone === 'solar') {
      const k = isAtDoor(this.solar.anchors.kitchen_door);
      const g = isAtDoor(this.solar.anchors.garden_door);
      const b = isAtDoor(this.solar.anchors.biolab_door);
      this.solar.setDoorOpenFactors(
        THREE.MathUtils.clamp((2.5 - k.dist) / 1.2, 0, 1),
        THREE.MathUtils.clamp((2.5 - g.dist) / 1.2, 0, 1),
        THREE.MathUtils.clamp((2.5 - b.dist) / 1.2, 0, 1)
      );
      if (canWalkThrough) {
        if (b.entered) {
          workshopAudio.playPickup();
          this.switchZone('biolab', true);
        } else if (k.entered) {
          workshopAudio.playPickup();
          this.switchZone('kitchen', true);
        } else if (g.entered) {
          workshopAudio.playPickup();
          this.switchZone('garden', true);
        }
      }
      return;
    }

    if (this.activeZone === 'biolab') {
      const k = isAtDoor(this.biolab.anchors.kitchen_door);
      const g = isAtDoor(this.biolab.anchors.garden_door);
      const c = isAtDoor(this.biolab.anchors.compost_door);
      this.biolab.setDoorOpenFactors(
        THREE.MathUtils.clamp((2.5 - k.dist) / 1.2, 0, 1),
        THREE.MathUtils.clamp((2.5 - g.dist) / 1.2, 0, 1),
        THREE.MathUtils.clamp((2.5 - c.dist) / 1.2, 0, 1)
      );
      if (canWalkThrough) {
        if (g.entered) {
          workshopAudio.playPickup();
          this.switchZone('garden', true);
        } else if (k.entered) {
          workshopAudio.playPickup();
          this.switchZone('kitchen', true);
        } else if (c.entered) {
          workshopAudio.playPickup();
          this.switchZone('compost', true);
        }
      }
      return;
    }

    const g = isAtDoor(this.compost.anchors.garden_door);
    const k = isAtDoor(this.compost.anchors.kitchen_door);
    const s = isAtDoor(this.compost.anchors.solar_door);
    const b = isAtDoor(this.compost.anchors.biolab_door);
    this.compost.setDoorOpenFactors(
      THREE.MathUtils.clamp((2.5 - g.dist) / 1.2, 0, 1),
      THREE.MathUtils.clamp((2.5 - k.dist) / 1.2, 0, 1),
      THREE.MathUtils.clamp((2.5 - s.dist) / 1.2, 0, 1),
      THREE.MathUtils.clamp((2.5 - b.dist) / 1.2, 0, 1)
    );
    if (canWalkThrough) {
      if (b.entered) {
        workshopAudio.playPickup();
        this.switchZone('biolab', true);
      } else if (s.entered) {
        workshopAudio.playPickup();
        this.switchZone('solar', true);
      } else if (g.entered) {
        workshopAudio.playPickup();
        this.switchZone('garden', true);
      } else if (k.entered) {
        workshopAudio.playPickup();
        this.switchZone('kitchen', true);
      }
    }
  }

  private collidesAny(x: number, z: number, colliders: AABB[]): boolean {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (
        x > c.minX - PLAYER_RADIUS &&
        x < c.maxX + PLAYER_RADIUS &&
        z > c.minZ - PLAYER_RADIUS &&
        z < c.maxZ + PLAYER_RADIUS
      ) {
        return true;
      }
    }
    return false;
  }

  private startLoop(): void {
    this.lastTimeMs = performance.now();
    this.scheduleNextTick();
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(fn: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          const status = gl.clientWaitSync(sync, 0, 0);
          if (status === gl.WAIT_FAILED || status === gl.TIMEOUT_EXPIRED) {
            this.timerId = window.setTimeout(poll, 4);
            return;
          }
          gl.deleteSync(sync);
          this.timerId = window.setTimeout(fn, 80);
        };
        this.timerId = window.setTimeout(poll, 4);
        return;
      }
    }
    this.timerId = window.setTimeout(fn, 80);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.08, Math.max(0.001, (now - this.lastTimeMs) / 1000));
    this.lastTimeMs = now;
    this.worldTime += dt;

    const isMoving = this.updateMovement(dt);
    this.updateDoorWalkthrough(isMoving);
    if (this.activeZone === 'kitchen') {
      this.updateManualAimAndTool(dt);
      this.room.update(this.worldTime, this.isFillingSink);
      this.rig.update(dt, this.worldTime);
    } else if (this.activeZone === 'garden') {
      this.updateGardenProximity();
      this.updateManualAimAndTool(dt);
      this.garden.update(dt, this.worldTime, Date.now());
    } else if (this.activeZone === 'compost') {
      this.updateCompostProximity();
      this.updateManualAimAndTool(dt);
      this.compost.update(dt, this.worldTime);
    } else if (this.activeZone === 'biolab') {
      this.updateBioLabProximity();
      this.biolab.update(this.worldTime);
    } else {
      this.updateSolarProximity();
      this.solar.update(dt, this.worldTime);
    }

    // Subtle lightning flash envelope during Rain & Storm
    if (
      this.resilience.weatherMode === 'rain_storm' &&
      this.activeZone !== 'kitchen' &&
      this.activeZone !== 'biolab'
    ) {
      const cycle = this.worldTime % 7.5;
      const flash = cycle < 0.14 ? 1.85 : cycle > 0.22 && cycle < 0.34 ? 1.45 : 0.72;
      this.sunLight.intensity = flash;
    }

    this.emitState(false);

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  };

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    if (this.busyTimeoutId !== null) {
      window.clearTimeout(this.busyTimeoutId);
      this.busyTimeoutId = null;
    }
    workshopVoiceover.stop();

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.sponsorController.dispose();
    this.room.dispose();
    this.towerRig.dispose();
    this.horizontalRig.dispose();
    this.garden.dispose();
    this.compost.dispose();
    this.solar.dispose();
    this.biolab.dispose();
    this.mats.dispose();
    this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
