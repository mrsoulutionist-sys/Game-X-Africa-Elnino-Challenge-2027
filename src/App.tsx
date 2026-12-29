import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Beaker,
  CheckCircle2,
  CloudLightning,
  Flame,
  FlaskConical,
  Sparkles,
  Sun,
  Trash2,
  Wind,
  X,
} from 'lucide-react';
import { AdminDocumentsModal } from './components/AdminDocumentsModal';
import { AdminPortal } from './components/AdminPortal';
import { BadgePortfolioModal, BadgeRevealModal } from './badges/BadgePortfolioUi';
import {
  useBadgePortfolio,
  type BadgeCompletionSnapshot,
} from './badges/useBadgePortfolio';
import { BioLabModal } from './components/BioLabModal';
import {
  CompostStationModal,
  type WorkstationTab,
} from './components/CompostStationModal';
import { DualTouchControls } from './components/DualTouchControls';
import { EinsteinNarrator } from './components/EinsteinNarrator';
import { ElNinoDefenseModal } from './components/ElNinoDefenseModal';
import { FarmerLoginOverlay } from './components/FarmerLoginOverlay';
import { GardenRackPanel, type GardenRackPanelTab } from './components/GardenRackPanel';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ParentPortal } from './components/ParentPortal';
import { PwaInstallPrompt } from './components/PwaInstallPrompt';
import { SafetyChecklistGate } from './components/SafetyChecklistGate';
import { SolarWorkshopPanel } from './components/SolarWorkshopPanel';
import { WickExplainerModal } from './components/WickExplainerModal';
import { WorkshopHud } from './components/WorkshopHud';
import {
  claimOrLoginAdmin,
  claimOrLoginAdminWithEmail,
  DEFAULT_SYSTEM_CONFIG,
  recordCompetitionRun,
  restoreAdminByKey,
  subscribeToAdminDocuments,
  subscribeToSystemConfig,
  type AdminDocumentRecord,
  type AdminProfile,
  type EmailAdminAuthPayload,
  type SystemConfigState,
} from './firebase/adminService';
import {
  loadInstallBannerDismissed,
  parseInitialNotificationDeepLink,
  saveInstallBannerDismissed,
  usePwaNotifications,
  type NotificationDeepLink,
} from './pwa/usePwaNotifications';
import {
  clearActiveSession,
  formatAuthErrorMessage,
  loadActiveSession,
  loginOrCreateFarmer,
  loginOrCreateParent,
  loginOrRegisterParentWithEmail,
  loginOrRegisterStudentWithEmail,
  resizeTierArray,
  restoreFarmerByKey,
  restoreParentByKey,
  saveActiveSession,
  saveFarmerProgress,
  sendEmailPasswordReset,
  signOutFirebaseAuth,
  testFirestoreConnection,
  type ActiveZone,
  type EmailParentAuthPayload,
  type EmailStudentAuthPayload,
  type FarmerProfile,
  type ParentLoginPayload,
  type ParentProfile,
  type StudentLoginMetadata,
} from './firebase/firebaseClient';
import {
  subscribeToSponsorSlots,
  type SponsorSlotAssignment,
} from './firebase/sponsorService';
import {
  clearAllPlayerLocalStorage,
  getStoredClientPilotEpoch,
  setStoredClientPilotEpoch,
} from './firebase/pilotReset';
import {
  recordStudentHarvest,
  syncStudentActiveGrows,
} from './firebase/storeService';
import { workshopAudio } from './workshop/audio';
import {
  BIO_RECIPES,
  SHELF_RACK_LABELS,
  STRUCTURE_LABELS,
  applyRemedyToModuleProtection,
  applyRemedyToPod,
  applyUnlockedRemedyToPodSlot,
  assignCompletedKitchenBuildToPod,
  craftBioLabRemedy,
  createDefaultBioLabLocalState,
  createEmptyGardenPod,
  gardenPodToTierState,
  getCrisisWindowStatus,
  getIngredientById,
  getNextRequiredIngredient,
  getRecommendedBioAlertForWeather,
  isCraftSessionReadyToMix,
  isWithinCrisisWindow,
  loadBioLabLocalState,
  pickNextAlertForPods,
  saveBioLabLocalState,
  type BioAlertType,
  type BioIngredientId,
  type BioLabCraftSession,
  type BioLabLocalState,
  type GardenPodSlot,
  type PodStructureType,
} from './workshop/bioLabData';
import {
  COMPOST_CONTAINER_OPTIONS,
  DRIP_BOTTLE_OPTIONS,
  MULCH_OPTIONS,
  type Door3ProgressState,
} from './workshop/compostData';
import {
  WEATHER_FORECASTS,
  WEATHER_MODE_ORDER,
  computeTierLiveMetrics,
  getCropById,
  type CropId,
  type TierSaveState,
  type WeatherMode,
} from './workshop/crops';
import type { GardenResilienceState } from './workshop/gardenYardBuilder';
import {
  KitchenWorkshopScene,
  type WorkshopHudState,
  type WorkshopZone,
} from './workshop/KitchenWorkshopScene';
import {
  RACK_MATERIAL_CATALOG,
  getRackMaterialById,
  resizeBuiltRacks,
  type BuiltRackRecord,
  type RackMaterialId,
} from './workshop/rackMaterials';
import {
  DEFAULT_SOLAR_PROGRESS,
  computeSolarTelemetry,
  type SolarProgressState,
  type SolarWiringMode,
} from './workshop/solarData';
import type { SolarTargetKind } from './workshop/solarWorkshopBuilder';
import {
  getBuildStepDef,
  type BuildStepId,
  type GradeTier,
  type KitchenBuildOption,
} from './workshop/steps';
import {
  createEmptyVerticalRackSlot,
  verticalRackToTierState,
  type VerticalRackSlotIndex,
  type VerticalTowerRackSlot,
} from './workshop/verticalRacks';
import { workshopVoiceover, type VoiceoverState } from './workshop/voiceover';

const KITCHEN_BUILD_OPT_PREFIX = 'gxa_kitchen_build_opt_';

function loadKitchenBuildOption(farmerKey: string): KitchenBuildOption {
  try {
    const raw = window.localStorage.getItem(`${KITCHEN_BUILD_OPT_PREFIX}${farmerKey}`);
    return raw === 'horizontal' ? 'horizontal' : 'tower';
  } catch {
    return 'tower';
  }
}

function saveKitchenBuildOption(farmerKey: string, option: KitchenBuildOption): void {
  try {
    window.localStorage.setItem(`${KITCHEN_BUILD_OPT_PREFIX}${farmerKey}`, option);
  } catch {
    // ignore storage quota
  }
}

const INITIAL_HUD_STATE: WorkshopHudState = {
  activeZone: 'kitchen',
  kitchenBuildOption: 'tower',
  stepId: 'GET_SAW',
  toolId: 'none',
  inRange: false,
  isBusy: false,
  cutawayMode: false,
  cutawayAvailable: false,
  targetLabel: 'Reservoir Base (West Counter)',
  manualAimMode: false,
  reticleAligned: false,
  subProgress: 0,
  completedSubSteps: 0,
  totalSubSteps: 0,
  gardenTarget: null,
  compostTarget: null,
  solarTarget: null,
  bioLabTarget: null,
  bioLabIngredientId: null,
  bioLabCraftSession: {
    recipeType: 'pest_chewing',
    collectedIngredients: [],
    targetPodIndex: null,
  },
  rackBuildSession: null,
  rackSubActionLabel: 'Build Rack',
  verticalRackBuildSession: null,
  verticalRackSubActionLabel: 'Build Vertical Rack',
};

const DEFAULT_BIOLAB_STATE: BioLabLocalState = createDefaultBioLabLocalState();

const DEFAULT_BIOLAB_CRAFT_SESSION: BioLabCraftSession = {
  recipeType: 'pest_chewing',
  collectedIngredients: [],
  targetPodIndex: null,
};

interface WeatherAlertBannerState {
  id: number;
  mode: WeatherMode;
  title: string;
  body: string;
  bioAlertType: BioAlertType | null;
}

function toResilienceState(profile: FarmerProfile): GardenResilienceState {
  return {
    jojoInstalled: profile.jojoInstalled,
    jojoLitres: profile.jojoLitres,
    jojoCapacity: profile.jojoCapacity,
    shadeClothInstalled: profile.shadeClothInstalled,
    windbreakInstalled: profile.windbreakInstalled,
    stormBraceInstalled: profile.stormBraceInstalled,
    weatherMode: profile.weatherMode,
  };
}

function reconcilePodsAndVerticalRacks(
  rawPods: GardenPodSlot[],
  rawVerticalRacks: VerticalTowerRackSlot[],
  fallbackBuilderName: string,
  nowMs: number
): {
  pods: GardenPodSlot[];
  verticalRacks: VerticalTowerRackSlot[];
  podsChanged: boolean;
  verticalChanged: boolean;
} {
  let podsChanged = false;
  let verticalChanged = false;
  const builder = fallbackBuilderName.trim().slice(0, 40) || 'Farmer';

  const nextPods = ([0, 1, 2] as const).map((idx) => {
    const existing = rawPods.find((p) => p.podIndex === idx) ?? createEmptyGardenPod(idx);
    return { ...existing };
  });

  const nextVerticalRacks = ([0, 1, 2] as const).map((idx) => {
    const existing =
      rawVerticalRacks.find((s) => s.slotIndex === idx) ??
      createEmptyVerticalRackSlot(idx, builder);
    return { ...existing };
  });

  for (let idx = 0; idx < 3; idx++) {
    const pod = nextPods[idx];
    const slot = nextVerticalRacks[idx];

    if (pod.structureType === 'vertical') {
      const mergedCropId = pod.cropId ?? slot.cropId ?? null;
      const mergedPlantedAtMs = mergedCropId
        ? (pod.plantedAtMs ?? slot.plantedAtMs ?? nowMs)
        : null;
      const mergedWateredAtMs = pod.wateredAtMs ?? slot.wateredAtMs ?? null;

      if (
        !slot.built ||
        !slot.towerInstalled ||
        slot.cropId !== mergedCropId ||
        slot.plantedAtMs !== mergedPlantedAtMs ||
        slot.wateredAtMs !== mergedWateredAtMs
      ) {
        verticalChanged = true;
        nextVerticalRacks[idx] = {
          ...slot,
          built: true,
          towerInstalled: true,
          builderName: slot.builderName || builder,
          builtAtMs: slot.builtAtMs > 0 ? slot.builtAtMs : (pod.placedAtMs ?? nowMs),
          cropId: mergedCropId,
          plantedAtMs: mergedPlantedAtMs,
          wateredAtMs: mergedWateredAtMs,
        };
      }

      if (
        pod.cropId !== mergedCropId ||
        pod.plantedAtMs !== mergedPlantedAtMs ||
        pod.wateredAtMs !== mergedWateredAtMs
      ) {
        podsChanged = true;
        nextPods[idx] = {
          ...pod,
          cropId: mergedCropId,
          plantedAtMs: mergedPlantedAtMs,
          wateredAtMs: mergedWateredAtMs,
        };
      }
    } else if (pod.structureType === null && slot.built && slot.towerInstalled) {
      podsChanged = true;
      nextPods[idx] = {
        ...pod,
        structureType: 'vertical',
        placedAtMs: slot.builtAtMs > 0 ? slot.builtAtMs : nowMs,
        cropId: slot.cropId,
        plantedAtMs: slot.plantedAtMs,
        wateredAtMs: slot.wateredAtMs,
        waterDurationHours: slot.waterDurationHours,
      };
    }
  }

  return {
    pods: nextPods,
    verticalRacks: nextVerticalRacks,
    podsChanged,
    verticalChanged,
  };
}

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<KitchenWorkshopScene | null>(null);
  const profileRef = useRef<FarmerProfile | null>(null);

  const [hudState, setHudState] = useState<WorkshopHudState>(INITIAL_HUD_STATE);
  const [gradeTier, setGradeTier] = useState<GradeTier>('7-9');
  const [voiceover, setVoiceover] = useState<VoiceoverState>({
    active: false,
    speaking: false,
    text: '',
  });
  const [muted, setMuted] = useState(false);

  const [farmerProfile, setFarmerProfile] = useState<FarmerProfile | null>(null);
  const [parentProfile, setParentProfile] = useState<ParentProfile | null>(null);
  const [adminProfile, setAdminProfile] = useState<AdminProfile | null>(null);
  const parentProfileRef = useRef<ParentProfile | null>(null);
  const adminProfileRef = useRef<AdminProfile | null>(null);
  const [sessionRestoring, setSessionRestoring] = useState<boolean>(() => Boolean(loadActiveSession()));
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [systemConfig, setSystemConfig] = useState<SystemConfigState>(DEFAULT_SYSTEM_CONFIG);
  const [adminDocs, setAdminDocs] = useState<AdminDocumentRecord[]>([]);
  const [sponsorSlots, setSponsorSlots] = useState<Record<string, SponsorSlotAssignment>>({});
  const sponsorSlotsRef = useRef<Record<string, SponsorSlotAssignment>>({});
  const [docsModalOpen, setDocsModalOpen] = useState(false);
  const [competitionStartMs, setCompetitionStartMs] = useState<number | null>(null);
  const [competitionElapsedMs, setCompetitionElapsedMs] = useState(0);
  const systemConfigRef = useRef<SystemConfigState>(DEFAULT_SYSTEM_CONFIG);
  const competitionStartRef = useRef<number | null>(null);

  const [wickModalOpen, setWickModalOpen] = useState(false);
  const [rackPanelOpen, setRackPanelOpen] = useState(false);
  const [rackPanelTab, setRackPanelTab] = useState<GardenRackPanelTab>('pods');
  const [rackBuilderName, setRackBuilderName] = useState('Farmer');
  const rackBuilderNameRef = useRef('Farmer');
  const [elNinoHubOpen, setElNinoHubOpen] = useState(false);
  const [rackDropdownOpen, setRackDropdownOpen] = useState(false);
  const [compostModalOpen, setCompostModalOpen] = useState(false);
  const [compostModalTab, setCompostModalTab] = useState<WorkstationTab | undefined>(undefined);
  const [compostDropdownOpen, setCompostDropdownOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [crisisClockMs, setCrisisClockMs] = useState(() => Date.now());
  const optimalChimePlayedRef = useRef(false);
  const harvestInFlightTiersRef = useRef<Set<number>>(new Set());
  const harvestInFlightVerticalRef = useRef<Set<VerticalRackSlotIndex>>(new Set());
  const harvestInFlightPodsRef = useRef<Set<0 | 1 | 2>>(new Set());
  const solarActionHandlerRef = useRef<(target: SolarTargetKind) => void>(() => {});
  const deployVerticalTowerRef = useRef<(slotIndex: VerticalRackSlotIndex) => void>(() => {});
  const bioIngredientPickHandlerRef = useRef<(ingredientId: BioIngredientId) => void>(() => {});
  const bioMixBenchHandlerRef = useRef<() => void>(() => {});
  const [bioLabState, setBioLabState] = useState<BioLabLocalState>(DEFAULT_BIOLAB_STATE);
  const bioLabStateRef = useRef<BioLabLocalState>(DEFAULT_BIOLAB_STATE);
  const [bioLabCraftSession, setBioLabCraftSession] = useState<BioLabCraftSession>(
    DEFAULT_BIOLAB_CRAFT_SESSION
  );
  const bioLabCraftSessionRef = useRef<BioLabCraftSession>(DEFAULT_BIOLAB_CRAFT_SESSION);
  const [bioLabOpen, setBioLabOpen] = useState(false);
  const [autoWeatherEnabled, setAutoWeatherEnabled] = useState(true);
  const [weatherAlertBanner, setWeatherAlertBanner] = useState<WeatherAlertBannerState | null>(
    null
  );
  const setBioLabHudOverride = useCallback((_msg: string | null) => {}, []);
  const autoTransferInFlightRef = useRef(false);
  const kitchenHorizontalTargetRef = useRef<'pod' | 'horizontal_rack'>('horizontal_rack');
  const testAlertCycleRef = useRef(0);
  const weatherCycleIdxRef = useRef(0);
  const transferCompletedKitchenBuildRef = useRef<(opt?: KitchenBuildOption) => void>(() => {});
  const [pwaPromptDismissed, setPwaPromptDismissed] = useState<boolean>(() =>
    loadInstallBannerDismissed()
  );
  const [pwaPromptForcedOpen, setPwaPromptForcedOpen] = useState(false);
  const pendingDeepLinkRef = useRef<NotificationDeepLink | null>(
    parseInitialNotificationDeepLink()
  );
  const lastNotifiedCrisisDayRef = useRef<string | null>(null);
  const lastNotifiedHarvestKeyRef = useRef<string>('');

  const handleNotificationNavigate = useCallback((link: NotificationDeepLink) => {
    if (!profileRef.current) {
      pendingDeepLinkRef.current = link;
      return;
    }
    setRackPanelOpen(false);
    setElNinoHubOpen(false);
    setCompostModalOpen(false);
    setDocsModalOpen(false);
    setLeaderboardOpen(false);
    setBioLabOpen(link.openBioLab);
    sceneRef.current?.switchZone(link.zone, true);
  }, []);

  const pwa = usePwaNotifications({
    onNotificationNavigate: handleNotificationNavigate,
  });

  useEffect(() => {
    profileRef.current = farmerProfile;
    if (farmerProfile?.farmerName && rackBuilderNameRef.current === 'Farmer') {
      rackBuilderNameRef.current = farmerProfile.farmerName;
      setRackBuilderName(farmerProfile.farmerName);
    }
  }, [farmerProfile]);

  useEffect(() => {
    rackBuilderNameRef.current = rackBuilderName;
  }, [rackBuilderName]);

  useEffect(() => {
    systemConfigRef.current = systemConfig;
  }, [systemConfig]);

  useEffect(() => {
    competitionStartRef.current = competitionStartMs;
  }, [competitionStartMs]);

  useEffect(() => {
    sponsorSlotsRef.current = sponsorSlots;
    sceneRef.current?.updateSponsorSlots(sponsorSlots);
  }, [sponsorSlots]);

  useEffect(() => {
    parentProfileRef.current = parentProfile;
  }, [parentProfile]);

  useEffect(() => {
    adminProfileRef.current = adminProfile;
  }, [adminProfile]);

  useEffect(() => {
    const unsubConfig = subscribeToSystemConfig((next) => {
      setSystemConfig(next);
      if (next.pilotEpoch > getStoredClientPilotEpoch()) {
        const isAdminActive =
          Boolean(adminProfileRef.current) || loadActiveSession()?.role === 'admin';
        setStoredClientPilotEpoch(next.pilotEpoch);
        clearAllPlayerLocalStorage({ preserveAdminSession: isAdminActive });
        if (!isAdminActive && (profileRef.current || parentProfileRef.current)) {
          void signOutFirebaseAuth();
          workshopVoiceover.stop();
          setRackPanelOpen(false);
          setElNinoHubOpen(false);
          setCompostModalOpen(false);
          setBioLabOpen(false);
          setBioLabHudOverride(null);
          setWickModalOpen(false);
          setDocsModalOpen(false);
          setLeaderboardOpen(false);
          bioLabStateRef.current = DEFAULT_BIOLAB_STATE;
          setBioLabState(DEFAULT_BIOLAB_STATE);
          bioLabCraftSessionRef.current = DEFAULT_BIOLAB_CRAFT_SESSION;
          setBioLabCraftSession(DEFAULT_BIOLAB_CRAFT_SESSION);
          setWeatherAlertBanner(null);
          profileRef.current = null;
          parentProfileRef.current = null;
          setFarmerProfile(null);
          setParentProfile(null);
          setLoginError(
            'The pilot has been reset to a fresh blank slate. Please sign in to start from zero.'
          );
        }
      }
    });
    const unsubDocs = subscribeToAdminDocuments((docs) => setAdminDocs(docs));
    const unsubSponsors = subscribeToSponsorSlots((slots) => setSponsorSlots(slots));
    return () => {
      unsubConfig();
      unsubDocs();
      unsubSponsors();
    };
  }, []);

  useEffect(() => {
    if (!farmerProfile || !systemConfig.competitionTimerEnabled) {
      setCompetitionStartMs(null);
      setCompetitionElapsedMs(0);
      return;
    }
    const start = Date.now();
    setCompetitionStartMs(start);
    setCompetitionElapsedMs(0);
    const id = window.setInterval(() => {
      setCompetitionElapsedMs(Date.now() - start);
    }, 100);
    return () => window.clearInterval(id);
  }, [farmerProfile?.farmerKey, systemConfig.competitionTimerEnabled]);

  const badgeCompletionSnapshot = useMemo<BadgeCompletionSnapshot | null>(() => {
    if (!farmerProfile) return null;
    const builtHorizontalCount = farmerProfile.builtRacks.filter(
      (b) => b.rackIndex < farmerProfile.rackSize
    ).length;
    const builtVerticalCount = farmerProfile.verticalRacks.filter((v) => v.built).length;
    const placedPodsCount = bioLabState.pods.filter((p) => p.structureType !== null).length;
    const buildCount = Math.max(builtHorizontalCount, builtVerticalCount, placedPodsCount);
    const buildDone =
      farmerProfile.kitchenStep === 'COMPLETE' ||
      buildCount > 0 ||
      farmerProfile.tiers.some((t) => t.pipeInstalled);
    const compostDone =
      farmerProfile.door3.compostStep >= 6 || farmerProfile.compostCycleCount > 0;
    const gardenDone = farmerProfile.totalHarvestedCount > 0;
    const solarDone = farmerProfile.solar.step >= 5;
    const bioLabDone =
      bioLabState.unlockedRemedies.length > 0 || bioLabState.craftedRemedy !== null;

    return {
      buildRoomDone: buildDone,
      compostDone,
      gardenDone,
      solarDone,
      bioLabDone,
      buildRoomCount: buildDone ? Math.max(1, buildCount) : 0,
      compostCount: compostDone ? Math.max(1, farmerProfile.compostCycleCount) : 0,
      gardenCount: farmerProfile.totalHarvestedCount,
      solarCount: solarDone ? Math.max(1, farmerProfile.solar.cleanCount + 1) : 0,
      bioLabCount: bioLabDone
        ? Math.max(1, bioLabState.unlockedRemedies.length)
        : 0,
    };
  }, [farmerProfile, bioLabState.pods, bioLabState.unlockedRemedies, bioLabState.craftedRemedy]);

  const badgePortfolio = useBadgePortfolio({
    farmerKey: farmerProfile?.farmerKey ?? null,
    snapshot: badgeCompletionSnapshot,
    pilotEpoch: systemConfig.pilotEpoch,
  });

  const awardBuildRoomBadgeRef = useRef<() => void>(() => {});
  useEffect(() => {
    awardBuildRoomBadgeRef.current = () => {
      const alreadyOwned = Boolean(badgePortfolio.badges.badge_build_room);
      badgePortfolio.awardBadge('badge_build_room', {
        reveal: !alreadyOwned,
        isReplay: alreadyOwned,
        roomSlug: 'kitchen',
      });
    };
  }, [badgePortfolio.awardBadge, badgePortfolio.badges.badge_build_room]);

  const persistProfileUpdate = useCallback(
    (
      updater: (prev: FarmerProfile) => FarmerProfile,
      options?: { coalesceMs?: number }
    ) => {
      const current = profileRef.current;
      if (!current) return;
      const next = updater(current);
      if (next === current) return;
      profileRef.current = next;
      setFarmerProfile(next);
      void saveFarmerProgress(next, options).catch((err) => {
        console.error('Failed to persist farmer progress:', err);
      });
    },
    []
  );

  const updateBioCraftSession = useCallback(
    (updater: (prev: BioLabCraftSession) => BioLabCraftSession) => {
      const prev = bioLabCraftSessionRef.current;
      const next = updater(prev);
      if (next === prev) return;
      bioLabCraftSessionRef.current = next;
      setBioLabCraftSession(next);
      sceneRef.current?.syncBioLabState(
        bioLabStateRef.current.pods,
        bioLabStateRef.current.craftedRemedy,
        bioLabStateRef.current.unlockedRemedies,
        next
      );
    },
    []
  );

  const updateBioLabState = useCallback(
    (updater: (prev: BioLabLocalState) => BioLabLocalState) => {
      const prev = bioLabStateRef.current;
      const next = updater(prev);
      if (next === prev) return;
      bioLabStateRef.current = next;
      setBioLabState(next);
      const key = profileRef.current?.farmerKey;
      if (key) {
        saveBioLabLocalState(key, next);
      }
      sceneRef.current?.syncBioLabState(
        next.pods,
        next.craftedRemedy,
        next.unlockedRemedies,
        bioLabCraftSessionRef.current
      );
    },
    []
  );

  const transferCompletedKitchenBuild = useCallback(
    (buildOptionOverride?: KitchenBuildOption) => {
      const currentProfile = profileRef.current;
      if (!currentProfile || autoTransferInFlightRef.current) return;
      autoTransferInFlightRef.current = true;
      try {
        const opt = buildOptionOverride ?? loadKitchenBuildOption(currentProfile.farmerKey);
        const structureType: PodStructureType = opt === 'horizontal' ? 'horizontal' : 'vertical';
        const now = Date.now();

        const tryAssignToGardenPod = (podStructure: PodStructureType): boolean => {
          const result = assignCompletedKitchenBuildToPod(
            bioLabStateRef.current.pods,
            podStructure,
            now
          );
          if (result.assignedPodIndex === null) return false;

          const nextBio: BioLabLocalState = {
            ...bioLabStateRef.current,
            pods: result.updatedPods,
          };
          bioLabStateRef.current = nextBio;
          setBioLabState(nextBio);
          saveBioLabLocalState(currentProfile.farmerKey, nextBio);
          sceneRef.current?.syncBioLabState(
            nextBio.pods,
            nextBio.craftedRemedy,
            nextBio.unlockedRemedies,
            bioLabCraftSessionRef.current
          );
          sceneRef.current?.clearCompletedPipeSilently();
          persistProfileUpdate((prev) => {
            const nextVerticalRacks =
              podStructure === 'vertical'
                ? prev.verticalRacks.map((slot) =>
                    slot.slotIndex === result.assignedPodIndex
                      ? {
                          ...slot,
                          built: true,
                          towerInstalled: true,
                          materialId: slot.materialId || 'reclaimed_pvc',
                          isRecyclable: true,
                          builderName: slot.builderName || prev.farmerName || 'Farmer',
                          builtAtMs: slot.builtAtMs > 0 ? slot.builtAtMs : now,
                          wateredAtMs: slot.wateredAtMs ?? now,
                        }
                      : slot
                  )
                : prev.verticalRacks;
            const nextProfile: FarmerProfile = {
              ...prev,
              kitchenStep: 'GET_SAW',
              litresSaved: prev.litresSaved + 9,
              verticalRacks: nextVerticalRacks,
            };
            if (podStructure === 'vertical') {
              sceneRef.current?.syncGardenTiers(
                prev.rackSize,
                prev.tiers,
                toResilienceState(nextProfile),
                prev.builtRacks,
                prev.solar,
                nextVerticalRacks
              );
            }
            return nextProfile;
          });
          const structLabel = STRUCTURE_LABELS[podStructure];
          const msg = `${structLabel} completed and placed into Garden Pod ${result.assignedPodIndex + 1}! Head through Door 2 Garden to plant & water.`;
          workshopVoiceover.speakCustom(msg);
          return true;
        };

        const tryMountPipeToOriginalRack = (): 'mounted' | 'kept_ready' | 'full' => {
          const latest = profileRef.current;
          if (!latest) return 'full';
          const builtSet = new Set(latest.builtRacks.map((b) => b.rackIndex));
          let mountIdx = -1;
          for (let i = 0; i < latest.rackSize; i++) {
            if (builtSet.has(i) && !latest.tiers[i]?.pipeInstalled) {
              mountIdx = i;
              break;
            }
          }
          if (mountIdx !== -1) {
            persistProfileUpdate((prev) => {
              const nextTiers: TierSaveState[] = prev.tiers.map((t, idx) =>
                idx === mountIdx
                  ? {
                      ...t,
                      pipeInstalled: true,
                      wateredAtMs: t.wateredAtMs ?? now,
                    }
                  : t
              );
              const nextProfile: FarmerProfile = {
                ...prev,
                kitchenStep: 'GET_SAW',
                tiers: nextTiers,
                litresSaved: prev.litresSaved + 9,
              };
              sceneRef.current?.syncGardenTiers(
                prev.rackSize,
                nextTiers,
                toResilienceState(nextProfile),
                prev.builtRacks,
                prev.solar,
                prev.verticalRacks
              );
              return nextProfile;
            });
            sceneRef.current?.clearCompletedPipeSilently();
            workshopVoiceover.speakCustom(
              `Flat PVC pipe completed and mounted onto Rack ${mountIdx + 1} of ${latest.rackSize} in Door 2 Garden!`
            );
            return 'mounted';
          }

          const hasUnpipedTier = latest.tiers
            .slice(0, latest.rackSize)
            .some((t) => !t.pipeInstalled);
          if (hasUnpipedTier) {
            workshopVoiceover.speakCustom(
              'Flat PVC pipe is ready! Head to Door 2 Garden and finish assembling your next 3D rack frame to mount this pipe.'
            );
            return 'kept_ready';
          }
          return 'full';
        };

        if (structureType === 'vertical') {
          if (!tryAssignToGardenPod('vertical')) {
            sceneRef.current?.clearCompletedPipeSilently();
            persistProfileUpdate((prev) => ({
              ...prev,
              kitchenStep: 'GET_SAW',
            }));
            const fullMsg =
              'All 3 Garden Pods are filled! Visit Door 2 Garden to harvest or clear a Pod slot before placing a new build.';
            setBioLabHudOverride(fullMsg);
            workshopVoiceover.speakCustom(fullMsg);
          }
          return;
        }

        // Horizontal (Flat PVC Pipe) routing:
        // - If explicitly launched from Garden Pods ("+ Horizontal Aeroponic"), fill Garden Pods first, then fall back to Original PVC Pipe Rack.
        // - Otherwise, mount onto Original PVC Pipe Rack (up to all 6 tiers) first, keeping ready if rack frames aren't assembled yet, then fall back to Garden Pods.
        const target = kitchenHorizontalTargetRef.current;
        if (target === 'pod') {
          kitchenHorizontalTargetRef.current = 'horizontal_rack';
          if (tryAssignToGardenPod('horizontal')) return;
          const rackOutcome = tryMountPipeToOriginalRack();
          if (rackOutcome !== 'full') return;
        } else {
          const rackOutcome = tryMountPipeToOriginalRack();
          if (rackOutcome !== 'full') return;
          if (tryAssignToGardenPod('horizontal')) return;
        }

        sceneRef.current?.clearCompletedPipeSilently();
        persistProfileUpdate((prev) => ({
          ...prev,
          kitchenStep: 'GET_SAW',
        }));
        const fullMsg =
          'All Original PVC Pipe Rack tiers and all 3 Garden Pods are filled! Harvest, clear a Pod slot, or expand your rack count up to 6 in Door 2 Garden.';
        setBioLabHudOverride(fullMsg);
        workshopVoiceover.speakCustom(fullMsg);
      } finally {
        autoTransferInFlightRef.current = false;
      }
    },
    [persistProfileUpdate]
  );

  transferCompletedKitchenBuildRef.current = transferCompletedKitchenBuild;

  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const unsubVoiceover = workshopVoiceover.subscribe((next) => {
      setVoiceover(next);
    });

    const scene = new KitchenWorkshopScene(el, {
      onHudChange: (nextState) => {
        setHudState(nextState);
      },
      onKitchenStepPersisted: (step: BuildStepId) => {
        const prevProfile = profileRef.current;
        const compEnabled = systemConfigRef.current.competitionTimerEnabled;
        const startMs = competitionStartRef.current;
        const elapsed = compEnabled && startMs !== null ? Math.max(500, Date.now() - startMs) : null;

        persistProfileUpdate((prev) => {
          const nextBest =
            step === 'COMPLETE' && elapsed !== null
              ? prev.bestCompetitionMs == null
                ? elapsed
                : Math.min(prev.bestCompetitionMs, elapsed)
              : prev.bestCompetitionMs ?? null;
          return {
            ...prev,
            kitchenStep: step,
            bestCompetitionMs: nextBest,
          };
        });

        if (step !== 'COMPLETE') {
          setBioLabHudOverride(null);
        }

        if (step === 'COMPLETE' && prevProfile && elapsed !== null) {
          void recordCompetitionRun({
            profile: prevProfile,
            elapsedMs: elapsed,
            milestoneLabel: 'Kitchen PVC Build',
          }).catch((err) => {
            console.error('Failed to record competition run:', err);
          });
        }

        if (step === 'COMPLETE') {
          awardBuildRoomBadgeRef.current();
          transferCompletedKitchenBuildRef.current();
        }
      },
      onZoneChanged: (zone: WorkshopZone) => {
        setBioLabHudOverride(null);
        const persistedZone: ActiveZone = zone === 'biolab' ? 'garden' : zone;
        persistProfileUpdate((prev) => ({
          ...prev,
          activeZone: persistedZone,
        }));
        if (zone === 'solar') {
          const stepNum = profileRef.current?.solar.step ?? 1;
          workshopVoiceover.speakSolarStep(stepNum);
        } else if (zone === 'biolab') {
          const alertPod = bioLabStateRef.current.pods.find((p) => p.activeAlert !== null) ?? null;
          const weatherMode = profileRef.current?.weatherMode ?? 'normal';
          let activeSess = bioLabCraftSessionRef.current;
          if (activeSess.collectedIngredients.length === 0) {
            const targetRecipe: BioAlertType = alertPod?.activeAlert
              ? alertPod.activeAlert.alertType
              : weatherMode !== 'normal'
                ? getRecommendedBioAlertForWeather(weatherMode)
                : activeSess.recipeType;
            const nextTargetPod = alertPod ? alertPod.podIndex : activeSess.targetPodIndex;
            if (
              targetRecipe !== activeSess.recipeType ||
              nextTargetPod !== activeSess.targetPodIndex
            ) {
              activeSess = {
                recipeType: targetRecipe,
                collectedIngredients: [],
                targetPodIndex: nextTargetPod,
              };
              bioLabCraftSessionRef.current = activeSess;
              setBioLabCraftSession(activeSess);
              sceneRef.current?.syncBioLabState(
                bioLabStateRef.current.pods,
                bioLabStateRef.current.craftedRemedy,
                bioLabStateRef.current.unlockedRemedies,
                activeSess
              );
            }
          }
          const recipe = BIO_RECIPES[activeSess.recipeType];
          const nextReq = getNextRequiredIngredient(activeSess);
          if (nextReq) {
            const nextIng = getIngredientById(nextReq);
            workshopVoiceover.speakCustom(
              `Welcome to Door 5 Bio Lab! Let's craft ${recipe.remedyName} for ${recipe.alertTitle}. Step 1: Follow the gold glowing orb on ${SHELF_RACK_LABELS[nextIng.shelf]} and tap or press E on ${nextIng.name}!`
            );
          } else {
            workshopVoiceover.speakCustom(
              `All ingredients for ${recipe.remedyName} are staged on your Mixing Bench! Walk to the Central Mixing Bench to mix and craft.`
            );
          }
        }
      },
      onOpenRackManager: (initialTab?: 'pods' | 'horizontal' | 'vertical') => {
        setNowMs(Date.now());
        setElNinoHubOpen(false);
        setBioLabOpen(false);
        setRackPanelTab(
          initialTab === 'vertical'
            ? 'vertical'
            : initialTab === 'horizontal'
              ? 'horizontal'
              : 'pods'
        );
        setRackPanelOpen(true);
      },
      onConfirm3DRackBuild: (rackIndex: number, materialId: RackMaterialId, quickBuilt: boolean) => {
        const matDef = getRackMaterialById(materialId);
        const isRecyclable = matDef.category === 'recyclable';
        const builder = rackBuilderNameRef.current.trim() || profileRef.current?.farmerName || 'Farmer';
        const builtAtMs = Date.now();
        const record: BuiltRackRecord = {
          rackIndex,
          materialId,
          isRecyclable,
          builderName: builder,
          builtAtMs,
          quickBuilt,
        };
        let autoMountedReadyPipe = false;
        workshopAudio.playPourAndBloom();
        persistProfileUpdate((prev) => {
          const prevExisting = prev.builtRacks.find((b) => b.rackIndex === rackIndex);
          const filtered = prev.builtRacks.filter((b) => b.rackIndex !== rackIndex);
          const nextBuiltRacks = [...filtered, record].sort((a, b) => a.rackIndex - b.rackIndex);
          const earnedBonus =
            isRecyclable && !prevExisting?.isRecyclable ? matDef.ecoPoints : 0;
          const nextEcoPoints = Math.min(100000, prev.ecoBuilderPoints + earnedBonus);
          const canAutoMountPipe =
            prev.kitchenStep === 'COMPLETE' &&
            loadKitchenBuildOption(prev.farmerKey) === 'horizontal' &&
            rackIndex >= 0 &&
            rackIndex < prev.rackSize &&
            !prev.tiers[rackIndex]?.pipeInstalled;
          autoMountedReadyPipe = canAutoMountPipe;
          const nextTiers = canAutoMountPipe
            ? prev.tiers.map((t, idx) =>
                idx === rackIndex
                  ? {
                      ...t,
                      pipeInstalled: true,
                      wateredAtMs: t.wateredAtMs ?? builtAtMs,
                    }
                  : t
              )
            : prev.tiers;
          const nextProfile: FarmerProfile = {
            ...prev,
            builtRacks: nextBuiltRacks,
            ecoBuilderPoints: nextEcoPoints,
            tiers: nextTiers,
            kitchenStep: canAutoMountPipe ? 'GET_SAW' : prev.kitchenStep,
            litresSaved: canAutoMountPipe ? prev.litresSaved + 9 : prev.litresSaved,
          };
          sceneRef.current?.syncGardenTiers(
            prev.rackSize,
            nextTiers,
            toResilienceState(nextProfile),
            nextBuiltRacks,
            prev.solar,
            prev.verticalRacks
          );
          return nextProfile;
        });
        if (autoMountedReadyPipe) {
          sceneRef.current?.clearCompletedPipeSilently();
        }
        workshopVoiceover.speakCustom(
          `Rack ${rackIndex + 1} built in 3D with ${matDef.name} by ${builder}! ${
            autoMountedReadyPipe
              ? 'Your ready flat PVC pipe was automatically mounted onto this rack!'
              : isRecyclable
                ? 'Eco-Builder bonus points awarded for choosing a recyclable frame.'
                : 'Ready for your self-watering PVC pipe and seeds!'
          }`
        );
      },
      onConfirm3DVerticalRackBuild: (
        slotIndex: VerticalRackSlotIndex,
        materialId: RackMaterialId,
        quickBuilt: boolean
      ) => {
        const matDef = getRackMaterialById(materialId);
        const isRecyclable = matDef.category === 'recyclable';
        const builder = rackBuilderNameRef.current.trim() || profileRef.current?.farmerName || 'Farmer';
        const builtAtMs = Date.now();
        workshopAudio.playPourAndBloom();
        persistProfileUpdate((prev) => {
          const prevSlot = prev.verticalRacks.find((s) => s.slotIndex === slotIndex);
          const nextVerticalRacks = prev.verticalRacks.map((slot) =>
            slot.slotIndex === slotIndex
              ? {
                  ...slot,
                  built: true,
                  materialId: matDef.id,
                  isRecyclable,
                  builderName: builder,
                  builtAtMs,
                  quickBuilt,
                }
              : slot
          );
          const earnedBonus =
            isRecyclable && !prevSlot?.isRecyclable ? matDef.ecoPoints : 0;
          const nextEcoPoints = Math.min(100000, prev.ecoBuilderPoints + earnedBonus);
          sceneRef.current?.syncGardenTiers(
            prev.rackSize,
            prev.tiers,
            toResilienceState(prev),
            prev.builtRacks,
            prev.solar,
            nextVerticalRacks
          );
          return {
            ...prev,
            verticalRacks: nextVerticalRacks,
            ecoBuilderPoints: nextEcoPoints,
          };
        });
        workshopVoiceover.speakCustom(
          `Vertical Rack V${slotIndex + 1} of 3 built in 3D with ${matDef.name} by ${builder}! ${
            isRecyclable
              ? 'Eco-Builder bonus points awarded for choosing a recyclable stand.'
              : 'Now place a Vertical Hydroponic Tower from Kitchen Room 1 onto this stand!'
          }`
        );
      },
      onDeployReadyVerticalTower: (slotIndex: VerticalRackSlotIndex) => {
        deployVerticalTowerRef.current(slotIndex);
      },
      onOpenElNinoHub: () => {
        setRackPanelOpen(false);
        setElNinoHubOpen(true);
      },
      onOpenCompostStation: (workstation?: 1 | 2 | 3) => {
        setCompostModalTab(workstation);
        setCompostModalOpen(true);
      },
      onOpenBioLab: () => {
        setRackPanelOpen(false);
        setElNinoHubOpen(false);
        setCompostModalOpen(false);
        setBioLabHudOverride(null);
        workshopAudio.playPickup();
        setBioLabOpen(true);
      },
      onBioIngredientPicked: (ingredientId: BioIngredientId) => {
        bioIngredientPickHandlerRef.current(ingredientId);
      },
      onBioMixAtBench: () => {
        bioMixBenchHandlerRef.current();
      },
      onDoor3Update: (updater, bonusLitres = 0, narration?: string) => {
        const prevProfile = profileRef.current;
        const nextDoor3Preview = prevProfile ? updater(prevProfile.door3) : null;
        const completedFreshCompost =
          Boolean(prevProfile && nextDoor3Preview) &&
          prevProfile!.door3.compostStep < 6 &&
          nextDoor3Preview!.compostStep >= 6;

        persistProfileUpdate((prev) => {
          const nextDoor3 = updater(prev.door3);
          sceneRef.current?.syncCompostProgress(nextDoor3);
          const didFinishCompost = prev.door3.compostStep < 6 && nextDoor3.compostStep >= 6;
          return {
            ...prev,
            door3: nextDoor3,
            litresSaved: prev.litresSaved + bonusLitres,
            compostYieldsSinceRefresh: didFinishCompost ? 0 : prev.compostYieldsSinceRefresh,
            compostCycleCount: didFinishCompost
              ? prev.compostCycleCount + 1
              : prev.compostCycleCount,
          };
        });
        if (prevProfile && nextDoor3Preview) {
          const nextSnapshot: FarmerProfile = {
            ...prevProfile,
            door3: nextDoor3Preview,
            litresSaved: prevProfile.litresSaved + bonusLitres,
            compostYieldsSinceRefresh: completedFreshCompost
              ? 0
              : prevProfile.compostYieldsSinceRefresh,
            compostCycleCount: completedFreshCompost
              ? prevProfile.compostCycleCount + 1
              : prevProfile.compostCycleCount,
          };
          const uidPrefix = prevProfile.farmerKey.slice(0, 24);
          if (completedFreshCompost) {
            void recordStudentHarvest({
              profile: nextSnapshot,
              itemTitle: 'Rich School Compost Batch',
              category: 'mulch_compost',
              quantity: 2,
              growId: `${uidPrefix}_door3_compost`,
            }).catch((err) => {
              console.error('Failed to publish Door 3 compost batch to store:', err);
            });
          } else if (prevProfile.door3.mulchStep < 4 && nextDoor3Preview.mulchStep >= 4) {
            void recordStudentHarvest({
              profile: nextSnapshot,
              itemTitle: 'Moisture-Shield Mulch Kit',
              category: 'mulch_compost',
              quantity: 2,
              growId: `${uidPrefix}_door3_mulch`,
            }).catch((err) => {
              console.error('Failed to publish Door 3 mulch kit to store:', err);
            });
          } else {
            void syncStudentActiveGrows(nextSnapshot).catch((err) => {
              console.error('Failed to sync Door 3 grow pipeline:', err);
            });
          }
        }
        if (narration) {
          workshopVoiceover.speakCustom(narration);
        }
      },
      onSolarAction: (target: SolarTargetKind) => {
        solarActionHandlerRef.current(target);
      },
    });
    sceneRef.current = scene;
    scene.updateSponsorSlots(sponsorSlotsRef.current);

    return () => {
      unsubVoiceover();
      scene.dispose();
      sceneRef.current = null;
    };
  }, [persistProfileUpdate]);

  useEffect(() => {
    const saved = loadActiveSession();
    if (!saved) {
      setSessionRestoring(false);
      return;
    }

    let cancelled = false;
    const restore = async () => {
      try {
        if (saved.role === 'student') {
          const restored = await restoreFarmerByKey(saved.key);
          if (cancelled) return;
          if (!restored) {
            clearActiveSession();
            return;
          }
          const restoreNow = Date.now();
          const rawProfile: FarmerProfile =
            restored.activeZone === 'kitchen' ? restored : { ...restored, activeZone: 'kitchen' };
          const rawBio = loadBioLabLocalState(rawProfile.farmerKey);
          const reconciled = reconcilePodsAndVerticalRacks(
            rawBio.pods,
            rawProfile.verticalRacks,
            rawProfile.farmerName,
            restoreNow
          );
          const loadedBio: BioLabLocalState = reconciled.podsChanged
            ? { ...rawBio, pods: reconciled.pods }
            : rawBio;
          if (reconciled.podsChanged) {
            saveBioLabLocalState(rawProfile.farmerKey, loadedBio);
          }
          const spawnProfile: FarmerProfile = reconciled.verticalChanged
            ? { ...rawProfile, verticalRacks: reconciled.verticalRacks }
            : rawProfile;
          profileRef.current = spawnProfile;
          setParentProfile(null);
          setAdminProfile(null);
          setFarmerProfile(spawnProfile);
          setNowMs(restoreNow);
          bioLabStateRef.current = loadedBio;
          setBioLabState(loadedBio);
          const buildOpt = loadKitchenBuildOption(spawnProfile.farmerKey);
          sceneRef.current?.applySavedProfile(
            'kitchen',
            spawnProfile.kitchenStep,
            spawnProfile.rackSize,
            spawnProfile.tiers,
            false,
            toResilienceState(spawnProfile),
            spawnProfile.door3,
            spawnProfile.builtRacks,
            spawnProfile.solar,
            buildOpt,
            spawnProfile.verticalRacks
          );
          const restoreAlertPod = loadedBio.pods.find((p) => p.activeAlert !== null) ?? null;
          const restoreCraftSession: BioLabCraftSession = {
            recipeType: restoreAlertPod?.activeAlert
              ? restoreAlertPod.activeAlert.alertType
              : getRecommendedBioAlertForWeather(spawnProfile.weatherMode),
            collectedIngredients: [],
            targetPodIndex: restoreAlertPod ? restoreAlertPod.podIndex : null,
          };
          bioLabCraftSessionRef.current = restoreCraftSession;
          setBioLabCraftSession(restoreCraftSession);
          sceneRef.current?.syncBioLabState(
            loadedBio.pods,
            loadedBio.craftedRemedy,
            loadedBio.unlockedRemedies,
            restoreCraftSession
          );
          if (spawnProfile.kitchenStep === 'COMPLETE') {
            transferCompletedKitchenBuildRef.current(buildOpt);
          }
          if (restored.activeZone !== 'kitchen' || reconciled.verticalChanged) {
            void saveFarmerProgress(spawnProfile).catch(() => {});
          }
          void syncStudentActiveGrows(spawnProfile).catch(() => {});
        } else if (saved.role === 'parent') {
          const restored = await restoreParentByKey(saved.key);
          if (cancelled) return;
          if (!restored) {
            clearActiveSession();
            return;
          }
          profileRef.current = null;
          setFarmerProfile(null);
          setAdminProfile(null);
          setParentProfile(restored);
        } else if (saved.role === 'admin') {
          const restored = await restoreAdminByKey(saved.key);
          if (cancelled) return;
          if (!restored) {
            clearActiveSession();
            return;
          }
          profileRef.current = null;
          setFarmerProfile(null);
          setParentProfile(null);
          setAdminProfile(restored);
        }
      } finally {
        if (!cancelled) {
          setSessionRestoring(false);
        }
      }
    };

    void restore();
    return () => {
      cancelled = true;
    };
  }, []);

  const hasActiveCrops = Boolean(
    farmerProfile?.tiers.some((t) => t.cropId !== null) ||
      farmerProfile?.verticalRacks.some((v) => v.cropId !== null) ||
      bioLabState.pods.some((p) => p.cropId !== null)
  );

  useEffect(() => {
    if (!farmerProfile) return;
    setCrisisClockMs(Date.now());
    const id = window.setInterval(() => {
      setCrisisClockMs(Date.now());
    }, 30000);
    return () => window.clearInterval(id);
  }, [farmerProfile?.farmerKey]);

  const crisisStatus = useMemo(() => getCrisisWindowStatus(new Date(crisisClockMs)), [crisisClockMs]);

  useEffect(() => {
    if (!farmerProfile || !bioLabState.safetyChecklistDone) return;
    const now = Date.now();
    if (!isWithinCrisisWindow(new Date(now))) return;
    const hasAnyActiveAlert = bioLabState.pods.some((p) => p.activeAlert !== null);
    if (hasAnyActiveAlert || bioLabState.craftedRemedy !== null) return;
    const hasOccupiedPod = bioLabState.pods.some((p) => p.structureType !== null);
    if (!hasOccupiedPod) return;
    if (
      bioLabState.lastAutoAlertAtMs !== null &&
      now - bioLabState.lastAutoAlertAtMs < 180000
    ) {
      return;
    }

    const seedIdx = testAlertCycleRef.current++;
    const res = pickNextAlertForPods(
      bioLabState.pods,
      farmerProfile.weatherMode,
      now,
      false,
      seedIdx
    );
    if (!res.alert || res.triggeredPodIndex === null) return;

    const nextCraftSess: BioLabCraftSession = {
      recipeType: res.alert.alertType,
      collectedIngredients: [],
      targetPodIndex: res.triggeredPodIndex,
    };
    bioLabCraftSessionRef.current = nextCraftSess;
    setBioLabCraftSession(nextCraftSess);

    updateBioLabState((prev) => ({
      ...prev,
      pods: res.updatedPods,
      lastAutoAlertAtMs: now,
    }));
    const msg = `${res.alert.description} Click 5 Bio Lab to follow the glowing ingredient orbs.`;
    setBioLabHudOverride(msg);
    workshopVoiceover.speakCustom(msg);
    void pwa.showSystemNotification({
      title: `Emberward · ${res.alert.title}`,
      body: `Pod ${res.triggeredPodIndex + 1}: ${res.alert.description} Tap to open 5 Bio Lab.`,
      zone: 'biolab',
      openBioLab: true,
      alertType: res.alert.alertType,
      tag: `pod-alert-${res.alert.id}`,
      requireInteraction: true,
    });
  }, [
    farmerProfile,
    bioLabState.safetyChecklistDone,
    bioLabState.pods,
    bioLabState.craftedRemedy,
    bioLabState.lastAutoAlertAtMs,
    crisisClockMs,
    updateBioLabState,
    pwa.showSystemNotification,
  ]);

  // Apply cold-launch notification deep-link (?zone=...&openBioLab=1) once farmer session is ready
  useEffect(() => {
    if (!farmerProfile || !pendingDeepLinkRef.current) return;
    const link = pendingDeepLinkRef.current;
    pendingDeepLinkRef.current = null;
    if (window.location.search) {
      try {
        const cleanUrl = `${window.location.pathname}${window.location.hash}`;
        window.history.replaceState({}, '', cleanUrl);
      } catch {
        // ignore history errors
      }
    }
    const timer = window.setTimeout(() => {
      handleNotificationNavigate(link);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [farmerProfile?.farmerKey, handleNotificationNavigate]);

  // Notify once per day when the 15:00–19:00 Crisis & Harvest Window becomes active
  useEffect(() => {
    if (!farmerProfile || !crisisStatus.isActiveWindow) return;
    const nowDate = new Date(crisisClockMs);
    const dayKey = `${farmerProfile.farmerKey}_${nowDate.getFullYear()}-${nowDate.getMonth() + 1}-${nowDate.getDate()}`;
    if (lastNotifiedCrisisDayRef.current === dayKey) return;
    lastNotifiedCrisisDayRef.current = dayKey;
    void pwa.showSystemNotification({
      title: 'Emberward · 15:00–19:00 Window Active',
      body: 'Crisis & Harvest Window is open! Check your Garden Pods and 5 Bio Lab for live alerts.',
      zone: 'garden',
      tag: 'crisis-window-active',
    });
  }, [farmerProfile?.farmerKey, crisisStatus.isActiveWindow, crisisClockMs, pwa.showSystemNotification]);

  useEffect(() => {
    if (!rackPanelOpen && !rackDropdownOpen && hudState.activeZone !== 'garden' && !hasActiveCrops) {
      return;
    }
    const intervalMs =
      rackPanelOpen || rackDropdownOpen
        ? 1000
        : hudState.activeZone === 'garden'
          ? 5000
          : 15000;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [rackPanelOpen, rackDropdownOpen, hudState.activeZone, hasActiveCrops]);

  const solarTelemetry = useMemo(
    () =>
      computeSolarTelemetry(
        farmerProfile?.solar ?? DEFAULT_SOLAR_PROGRESS,
        farmerProfile?.weatherMode ?? 'normal'
      ),
    [farmerProfile?.solar, farmerProfile?.weatherMode]
  );

  // Monitor crop maturity across Garden Pods, PVC Racks, and Vertical Towers to fire a single harvest-ready OS notification
  const readyHarvestSignature = useMemo(() => {
    if (!farmerProfile) return { key: '', label: '' };
    const readyNames: string[] = [];
    const keys: string[] = [];

    farmerProfile.tiers.forEach((t, idx) => {
      if (!t.cropId) return;
      const m = computeTierLiveMetrics(
        t,
        nowMs,
        farmerProfile.weatherMode,
        farmerProfile.shadeClothInstalled,
        farmerProfile.windbreakInstalled,
        farmerProfile.stormBraceInstalled,
        systemConfig.maxHarvestHoursCap,
        solarTelemetry.gardenPumpEfficiencyPct
      );
      if (m.harvestReady) {
        keys.push(`t${idx}:${t.plantedAtMs ?? 0}`);
        readyNames.push(getCropById(t.cropId)?.shortLabel ?? 'Crop');
      }
    });

    farmerProfile.verticalRacks.forEach((v) => {
      if (!v.cropId) return;
      const m = computeTierLiveMetrics(
        verticalRackToTierState(v),
        nowMs,
        farmerProfile.weatherMode,
        farmerProfile.shadeClothInstalled,
        farmerProfile.windbreakInstalled,
        farmerProfile.stormBraceInstalled,
        systemConfig.maxHarvestHoursCap,
        solarTelemetry.gardenPumpEfficiencyPct
      );
      if (m.harvestReady) {
        keys.push(`v${v.slotIndex}:${v.plantedAtMs ?? 0}`);
        readyNames.push(getCropById(v.cropId)?.shortLabel ?? 'Crop');
      }
    });

    bioLabState.pods.forEach((pod) => {
      if (!pod.cropId) return;
      const m = computeTierLiveMetrics(
        gardenPodToTierState(pod),
        nowMs,
        farmerProfile.weatherMode,
        farmerProfile.shadeClothInstalled,
        farmerProfile.windbreakInstalled,
        farmerProfile.stormBraceInstalled,
        systemConfig.maxHarvestHoursCap,
        solarTelemetry.gardenPumpEfficiencyPct
      );
      if (m.harvestReady) {
        keys.push(`p${pod.podIndex}:${pod.plantedAtMs ?? 0}`);
        readyNames.push(getCropById(pod.cropId)?.shortLabel ?? 'Crop');
      }
    });

    return {
      key: keys.join('|'),
      label: readyNames.slice(0, 3).join(', '),
    };
  }, [
    farmerProfile,
    nowMs,
    systemConfig.maxHarvestHoursCap,
    solarTelemetry.gardenPumpEfficiencyPct,
    bioLabState.pods,
  ]);

  useEffect(() => {
    if (!farmerProfile || !readyHarvestSignature.key) return;
    if (lastNotifiedHarvestKeyRef.current === readyHarvestSignature.key) return;
    lastNotifiedHarvestKeyRef.current = readyHarvestSignature.key;
    void pwa.showSystemNotification({
      title: 'Emberward · Harvest Ready!',
      body: `${readyHarvestSignature.label} in Door 2 Garden is mature and ready to harvest.`,
      zone: 'garden',
      tag: 'harvest-ready',
    });
  }, [farmerProfile?.farmerKey, readyHarvestSignature, pwa.showSystemNotification]);

  const activateStudentProfile = useCallback(
    (profile: FarmerProfile, isReturning: boolean) => {
      const loginNow = Date.now();
      const rawProfile: FarmerProfile =
        profile.activeZone === 'kitchen' ? profile : { ...profile, activeZone: 'kitchen' };
      const rawBio = loadBioLabLocalState(rawProfile.farmerKey);
      const reconciled = reconcilePodsAndVerticalRacks(
        rawBio.pods,
        rawProfile.verticalRacks,
        rawProfile.farmerName,
        loginNow
      );
      const loadedBio: BioLabLocalState = reconciled.podsChanged
        ? { ...rawBio, pods: reconciled.pods }
        : rawBio;
      if (reconciled.podsChanged) {
        saveBioLabLocalState(rawProfile.farmerKey, loadedBio);
      }
      const spawnProfile: FarmerProfile = reconciled.verticalChanged
        ? { ...rawProfile, verticalRacks: reconciled.verticalRacks }
        : rawProfile;

      saveActiveSession({ role: 'student', key: spawnProfile.farmerKey });
      kitchenHorizontalTargetRef.current = 'horizontal_rack';
      setParentProfile(null);
      setAdminProfile(null);
      profileRef.current = spawnProfile;
      setFarmerProfile(spawnProfile);
      setNowMs(loginNow);
      if (profile.activeZone !== 'kitchen' || reconciled.verticalChanged) {
        void saveFarmerProgress(spawnProfile).catch((err) => {
          console.error('Failed to persist Kitchen spawn zone:', err);
        });
      }
      bioLabStateRef.current = loadedBio;
      setBioLabState(loadedBio);
      const buildOpt = loadKitchenBuildOption(spawnProfile.farmerKey);
      sceneRef.current?.applySavedProfile(
        'kitchen',
        spawnProfile.kitchenStep,
        spawnProfile.rackSize,
        spawnProfile.tiers,
        !isReturning,
        toResilienceState(spawnProfile),
        spawnProfile.door3,
        spawnProfile.builtRacks,
        spawnProfile.solar,
        buildOpt,
        spawnProfile.verticalRacks
      );
      const loginAlertPod = loadedBio.pods.find((p) => p.activeAlert !== null) ?? null;
      const loginCraftSession: BioLabCraftSession = {
        recipeType: loginAlertPod?.activeAlert
          ? loginAlertPod.activeAlert.alertType
          : getRecommendedBioAlertForWeather(spawnProfile.weatherMode),
        collectedIngredients: [],
        targetPodIndex: loginAlertPod ? loginAlertPod.podIndex : null,
      };
      bioLabCraftSessionRef.current = loginCraftSession;
      setBioLabCraftSession(loginCraftSession);
      sceneRef.current?.syncBioLabState(
        loadedBio.pods,
        loadedBio.craftedRemedy,
        loadedBio.unlockedRemedies,
        loginCraftSession
      );
      if (spawnProfile.kitchenStep === 'COMPLETE') {
        transferCompletedKitchenBuildRef.current(buildOpt);
      } else if (isReturning) {
        workshopVoiceover.speakCustom(
          `Welcome back, ${spawnProfile.farmerName}! You are in the Kitchen Workshop—your farm progress is restored.`
        );
      }
      void syncStudentActiveGrows(spawnProfile).catch((err) => {
        console.error('Failed to sync student active grows on login:', err);
      });
    },
    []
  );

  const handleStudentLogin = useCallback(
    async (farmerName: string, passcode: string, meta: StudentLoginMetadata) => {
      setLoginLoading(true);
      setLoginError(null);
      workshopAudio.unlock();
      workshopVoiceover.unlockAndSpeakPending();
      try {
        const { profile, isReturning } = await loginOrCreateFarmer(farmerName, passcode, meta);
        activateStudentProfile(profile, isReturning);
      } catch (err) {
        setLoginError(formatAuthErrorMessage(err, 'Unable to load farm profile.'));
      } finally {
        setLoginLoading(false);
      }
    },
    [activateStudentProfile]
  );

  const handleStudentEmailAuth = useCallback(
    async (payload: EmailStudentAuthPayload) => {
      setLoginLoading(true);
      setLoginError(null);
      workshopAudio.unlock();
      workshopVoiceover.unlockAndSpeakPending();
      try {
        const { profile, isReturning } = await loginOrRegisterStudentWithEmail(payload);
        activateStudentProfile(profile, isReturning);
      } catch (err) {
        setLoginError(formatAuthErrorMessage(err, 'Unable to sign in with email.'));
      } finally {
        setLoginLoading(false);
      }
    },
    [activateStudentProfile]
  );

  const handleParentLogin = useCallback(async (payload: ParentLoginPayload) => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      const { profile } = await loginOrCreateParent(payload);
      saveActiveSession({ role: 'parent', key: profile.parentKey });
      profileRef.current = null;
      setFarmerProfile(null);
      setAdminProfile(null);
      setParentProfile(profile);
    } catch (err) {
      setLoginError(formatAuthErrorMessage(err, 'Unable to load parent portal.'));
    } finally {
      setLoginLoading(false);
    }
  }, []);

  const handleParentEmailAuth = useCallback(async (payload: EmailParentAuthPayload) => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      const { profile } = await loginOrRegisterParentWithEmail(payload);
      saveActiveSession({ role: 'parent', key: profile.parentKey });
      profileRef.current = null;
      setFarmerProfile(null);
      setAdminProfile(null);
      setParentProfile(profile);
    } catch (err) {
      setLoginError(formatAuthErrorMessage(err, 'Unable to sign in with email.'));
    } finally {
      setLoginLoading(false);
    }
  }, []);

  const handleAdminLogin = useCallback(async (adminName: string, passcode: string) => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      const profile = await claimOrLoginAdmin(adminName, passcode);
      saveActiveSession({ role: 'admin', key: profile.adminKey });
      profileRef.current = null;
      setFarmerProfile(null);
      setParentProfile(null);
      setAdminProfile(profile);
    } catch (err) {
      setLoginError(formatAuthErrorMessage(err, 'Unable to verify Admin access.'));
    } finally {
      setLoginLoading(false);
    }
  }, []);

  const handleAdminEmailAuth = useCallback(async (payload: EmailAdminAuthPayload) => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      const profile = await claimOrLoginAdminWithEmail(payload);
      saveActiveSession({ role: 'admin', key: profile.adminKey });
      profileRef.current = null;
      setFarmerProfile(null);
      setParentProfile(null);
      setAdminProfile(profile);
    } catch (err) {
      setLoginError(formatAuthErrorMessage(err, 'Unable to verify Admin access.'));
    } finally {
      setLoginLoading(false);
    }
  }, []);

  const handleSendPasswordReset = useCallback(async (email: string) => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      await sendEmailPasswordReset(email);
    } catch (err) {
      const formatted = formatAuthErrorMessage(err, 'Unable to send password reset email.');
      setLoginError(formatted);
      throw new Error(formatted);
    } finally {
      setLoginLoading(false);
    }
  }, []);

  const handleLogout = useCallback(() => {
    clearActiveSession();
    void signOutFirebaseAuth();
    workshopVoiceover.stop();
    setRackPanelOpen(false);
    setElNinoHubOpen(false);
    setCompostModalOpen(false);
    setBioLabOpen(false);
    setBioLabHudOverride(null);
    setWickModalOpen(false);
    setDocsModalOpen(false);
    setLeaderboardOpen(false);
    bioLabStateRef.current = DEFAULT_BIOLAB_STATE;
    setBioLabState(DEFAULT_BIOLAB_STATE);
    bioLabCraftSessionRef.current = DEFAULT_BIOLAB_CRAFT_SESSION;
    setBioLabCraftSession(DEFAULT_BIOLAB_CRAFT_SESSION);
    setWeatherAlertBanner(null);
    setFarmerProfile(null);
    setParentProfile(null);
    setAdminProfile(null);
    setLoginError(null);
    kitchenHorizontalTargetRef.current = 'horizontal_rack';
    profileRef.current = null;
    parentProfileRef.current = null;
    adminProfileRef.current = null;
  }, []);

  const handleMoveInput = useCallback((x: number, y: number) => {
    sceneRef.current?.setThumbstickInput(x, y);
  }, []);

  const handleLookDelta = useCallback((dx: number, dy: number) => {
    sceneRef.current?.applyLookDelta(dx, dy);
  }, []);

  const handleTapViewport = useCallback((clientX: number, clientY: number) => {
    sceneRef.current?.tryInteractAtScreenPoint(clientX, clientY);
  }, []);

  const handleActionStart = useCallback(() => {
    sceneRef.current?.setActionHeld(true);
  }, []);

  const handleActionEnd = useCallback(() => {
    sceneRef.current?.setActionHeld(false);
  }, []);

  const handleSelectGrade = useCallback((tier: GradeTier) => {
    setGradeTier(tier);
    sceneRef.current?.setGradeTier(tier);
  }, []);

  const handleSelectKitchenBuildOption = useCallback((option: KitchenBuildOption) => {
    setBioLabHudOverride(null);
    if (option === 'horizontal') {
      kitchenHorizontalTargetRef.current = 'horizontal_rack';
    }
    const key = profileRef.current?.farmerKey;
    if (key) {
      saveKitchenBuildOption(key, option);
    }
    sceneRef.current?.setKitchenBuildOption(option, true);
  }, []);

  const handleReplayVoiceover = useCallback(() => {
    setBioLabHudOverride(null);
    sceneRef.current?.replayVoiceover();
  }, []);

  const handleDismissNarrator = useCallback(() => {
    workshopVoiceover.dismiss();
  }, []);

  const handleToggleCutaway = useCallback(() => {
    sceneRef.current?.toggleCutawayMode();
  }, []);

  const handleReset = useCallback(() => {
    setBioLabHudOverride(null);
    sceneRef.current?.resetWorkshop();
  }, []);

  const handleGuideToDoor = useCallback((targetZone: ActiveZone) => {
    setRackPanelOpen(false);
    setElNinoHubOpen(false);
    setCompostModalOpen(false);
    setBioLabOpen(false);
    setBioLabHudOverride(null);
    if (targetZone === 'kitchen') {
      workshopVoiceover.speakCustom(
        'Walk toward South Door 1 (Kitchen) to step inside and fabricate your next self-watering PVC pipe!'
      );
    } else if (targetZone === 'garden') {
      workshopVoiceover.speakCustom(
        'Walk toward South Door 2 (Garden) to step outside and check your Garden Pods!'
      );
    } else if (targetZone === 'compost') {
      workshopVoiceover.speakCustom(
        'Walk toward South Door 3 (Compost) to step inside and prepare a fresh compost batch!'
      );
    } else {
      workshopVoiceover.speakCustom(
        'Walk toward East Door 4 (Solar Lab) or tap 4 Solar Lab in the top bar to inspect your solar rig!'
      );
    }
  }, []);

  const handleSwitchZone = useCallback((zone: WorkshopZone) => {
    setRackPanelOpen(false);
    setElNinoHubOpen(false);
    setCompostModalOpen(false);
    setBioLabOpen(false);
    setBioLabHudOverride(null);
    workshopAudio.playPickup();
    sceneRef.current?.switchZone(zone, true);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextAudioMuted = workshopAudio.toggleMute();
    if (nextAudioMuted !== workshopVoiceover.isMuted()) {
      workshopVoiceover.toggleMute();
    }
    setMuted(nextAudioMuted);
  }, []);

  const handleChangeRackSize = useCallback(
    (nextSize: number) => {
      persistProfileUpdate((prev) => {
        const nextTiers = resizeTierArray(prev.tiers, nextSize);
        const nextBuiltRacks = resizeBuiltRacks(prev.builtRacks, nextSize);
        sceneRef.current?.syncGardenTiers(
          nextSize,
          nextTiers,
          toResilienceState(prev),
          nextBuiltRacks,
          prev.solar,
          prev.verticalRacks
        );
        return {
          ...prev,
          rackSize: nextSize,
          tiers: nextTiers,
          builtRacks: nextBuiltRacks,
        };
      });
    },
    [persistProfileUpdate]
  );

  const handleOpenRackWorkbench = useCallback((rackIndex?: number) => {
    setRackPanelOpen(false);
    setElNinoHubOpen(false);
    sceneRef.current?.start3DRackBuild(rackIndex, true);
    workshopVoiceover.speakCustom(
      'Choose your frame material below, then aim and hold on the 3D rack targets to fasten, drill drainage holes, and fit the moisture liner!'
    );
  }, []);

  const handleOpenVerticalRackWorkbench = useCallback((slotIndex?: VerticalRackSlotIndex) => {
    setRackPanelOpen(false);
    setElNinoHubOpen(false);
    sceneRef.current?.start3DVerticalRackBuild(slotIndex, true);
    workshopVoiceover.speakCustom(
      'Choose your vertical stand material below, then aim and hold on the 3D bay targets to bolt the base rails, collar braces, and sump tray!'
    );
  }, []);

  const handleDeployPipe = useCallback(
    (tierIndex: number) => {
      let didDeploy = false;
      persistProfileUpdate((prev) => {
        if (prev.kitchenStep !== 'COMPLETE') return prev;
        if (tierIndex < 0 || tierIndex >= prev.rackSize) return prev;
        if (prev.tiers[tierIndex]?.pipeInstalled) return prev;
        if (!prev.builtRacks.some((b) => b.rackIndex === tierIndex)) return prev;
        didDeploy = true;
        const nextTiers: TierSaveState[] = prev.tiers.map((t, idx) =>
          idx === tierIndex
            ? {
                ...t,
                pipeInstalled: true,
                wateredAtMs: t.wateredAtMs ?? Date.now(),
              }
            : t
        );
        const nextProfile: FarmerProfile = {
          ...prev,
          kitchenStep: 'GET_SAW',
          tiers: nextTiers,
          litresSaved: prev.litresSaved + 9,
        };
        sceneRef.current?.syncGardenTiers(
          prev.rackSize,
          nextTiers,
          toResilienceState(nextProfile),
          prev.builtRacks,
          prev.solar,
          prev.verticalRacks
        );
        return nextProfile;
      });
      if (!didDeploy) return;
      workshopAudio.playPickup();
      sceneRef.current?.clearCompletedPipeSilently();
      workshopVoiceover.speakCustom(
        `Rack ${tierIndex + 1} PVC manifold mounted! Pick an El Niño-resilient seed, install your JoJo tank, or add shade cloth before a heatwave hits.`
      );
    },
    [persistProfileUpdate]
  );

  const handleDeployVerticalTower = useCallback(
    (slotIndex: VerticalRackSlotIndex) => {
      let didDeploy = false;
      const now = Date.now();
      persistProfileUpdate((prev) => {
        if (prev.kitchenStep !== 'COMPLETE') return prev;
        const target = prev.verticalRacks.find((s) => s.slotIndex === slotIndex);
        if (!target || target.towerInstalled) return prev;
        didDeploy = true;
        const nextVerticalRacks = prev.verticalRacks.map((slot) =>
          slot.slotIndex === slotIndex
            ? {
                ...slot,
                built: true,
                towerInstalled: true,
                materialId: slot.materialId || 'reclaimed_pvc',
                isRecyclable: slot.built ? slot.isRecyclable : true,
                builderName: slot.built ? slot.builderName : prev.farmerName || 'Farmer',
                builtAtMs: slot.builtAtMs ?? now,
                wateredAtMs: slot.wateredAtMs ?? now,
              }
            : slot
        );
        const nextProfile: FarmerProfile = {
          ...prev,
          kitchenStep: 'GET_SAW',
          verticalRacks: nextVerticalRacks,
          litresSaved: prev.litresSaved + 9,
        };
        sceneRef.current?.syncGardenTiers(
          prev.rackSize,
          prev.tiers,
          toResilienceState(nextProfile),
          prev.builtRacks,
          prev.solar,
          nextVerticalRacks
        );
        return nextProfile;
      });
      if (!didDeploy) return;
      updateBioLabState((prevBio) => {
        const existingPod = prevBio.pods[slotIndex];
        if (existingPod && existingPod.structureType !== null && existingPod.structureType !== 'vertical') {
          return prevBio;
        }
        return {
          ...prevBio,
          pods: prevBio.pods.map((p) =>
            p.podIndex === slotIndex
              ? {
                  ...p,
                  structureType: 'vertical',
                  placedAtMs: p.placedAtMs ?? now,
                  wateredAtMs: p.wateredAtMs ?? now,
                }
              : p
          ),
        };
      });
      workshopAudio.playPickup();
      sceneRef.current?.clearCompletedPipeSilently();
      setNowMs(now);
      setElNinoHubOpen(false);
      setRackPanelTab('vertical');
      setRackPanelOpen(true);
      workshopVoiceover.speakCustom(
        `Vertical Hydroponic Tower slotted onto Bay V${slotIndex + 1}! Pick an El Niño-resilient seed for its 4 angled sponge cups.`
      );
    },
    [persistProfileUpdate, updateBioLabState]
  );

  deployVerticalTowerRef.current = handleDeployVerticalTower;

  const handlePlantSeed = useCallback(
    (tierIndex: number, cropId: CropId) => {
      if (!getCropById(cropId)) return;
      const now = Date.now();
      const limit = Math.max(1, systemConfigRef.current.compostYieldCycleLimit);
      let didPlant = false;
      let nextSnapshot: FarmerProfile | null = null;
      let blockedByCompost = false;

      persistProfileUpdate((prev) => {
        if (prev.compostYieldsSinceRefresh >= limit) {
          blockedByCompost = true;
          return prev;
        }
        if (tierIndex < 0 || tierIndex >= prev.rackSize) return prev;
        const targetTier = prev.tiers[tierIndex];
        if (!targetTier || !targetTier.pipeInstalled || targetTier.cropId !== null) return prev;
        didPlant = true;
        const nextTiers = prev.tiers.map((t, idx) =>
          idx === tierIndex
            ? {
                ...t,
                cropId,
                plantedAtMs: now,
                wateredAtMs: now,
              }
            : t
        );
        sceneRef.current?.syncGardenTiers(
          prev.rackSize,
          nextTiers,
          toResilienceState(prev),
          prev.builtRacks,
          prev.solar,
          prev.verticalRacks
        );
        nextSnapshot = { ...prev, tiers: nextTiers };
        return nextSnapshot;
      });

      if (blockedByCompost) {
        workshopVoiceover.speakCustom(
          `Your rack needs fresh compost after ${limit} yields! Head to Door 3 Compost to prepare and bring in a new batch first.`
        );
        return;
      }
      if (!didPlant || !nextSnapshot) return;

      workshopAudio.playPlanting();
      void syncStudentActiveGrows(nextSnapshot).catch((err) => {
        console.error('Failed to sync planted crop to store pipeline:', err);
      });
      setNowMs(now);
    },
    [persistProfileUpdate]
  );

  const handlePlantVerticalSeed = useCallback(
    (slotIndex: VerticalRackSlotIndex, cropId: CropId) => {
      if (!getCropById(cropId)) return;
      const now = Date.now();
      const limit = Math.max(1, systemConfigRef.current.compostYieldCycleLimit);
      let didPlant = false;
      let nextSnapshot: FarmerProfile | null = null;
      let blockedByCompost = false;

      persistProfileUpdate((prev) => {
        if (prev.compostYieldsSinceRefresh >= limit) {
          blockedByCompost = true;
          return prev;
        }
        const targetSlot = prev.verticalRacks.find((s) => s.slotIndex === slotIndex);
        if (!targetSlot || !targetSlot.built || !targetSlot.towerInstalled || targetSlot.cropId !== null) {
          return prev;
        }
        didPlant = true;
        const nextVerticalRacks = prev.verticalRacks.map((slot) =>
          slot.slotIndex === slotIndex
            ? {
                ...slot,
                cropId,
                plantedAtMs: now,
                wateredAtMs: now,
              }
            : slot
        );
        sceneRef.current?.syncGardenTiers(
          prev.rackSize,
          prev.tiers,
          toResilienceState(prev),
          prev.builtRacks,
          prev.solar,
          nextVerticalRacks
        );
        nextSnapshot = { ...prev, verticalRacks: nextVerticalRacks };
        return nextSnapshot;
      });

      if (blockedByCompost) {
        workshopVoiceover.speakCustom(
          `Your racks need fresh compost after ${limit} yields! Head to Door 3 Compost to prepare and bring in a new batch first.`
        );
        return;
      }
      if (!didPlant || !nextSnapshot) return;

      updateBioLabState((prevBio) => {
        const pod = prevBio.pods[slotIndex];
        if (pod && pod.structureType !== null && pod.structureType !== 'vertical') {
          return prevBio;
        }
        return {
          ...prevBio,
          pods: prevBio.pods.map((p) =>
            p.podIndex === slotIndex
              ? {
                  ...p,
                  structureType: 'vertical',
                  placedAtMs: p.placedAtMs ?? now,
                  cropId,
                  plantedAtMs: now,
                  wateredAtMs: now,
                  healthPct: 100,
                }
              : p
          ),
        };
      });
      workshopAudio.playPlanting();
      void syncStudentActiveGrows(nextSnapshot).catch((err) => {
        console.error('Failed to sync vertical rack planted crop to store pipeline:', err);
      });
      setNowMs(now);
    },
    [persistProfileUpdate, updateBioLabState]
  );

  const handleWaterTier = useCallback(
    (tierIndex: number) => {
      const now = Date.now();
      let didWater = false;
      persistProfileUpdate((prev) => {
        if (tierIndex < 0 || tierIndex >= prev.rackSize) return prev;
        const targetTier = prev.tiers[tierIndex];
        if (!targetTier || !targetTier.pipeInstalled || prev.jojoLitres < 3) return prev;
        const pumpEff = computeSolarTelemetry(prev.solar, prev.weatherMode).gardenPumpEfficiencyPct;
        const pvcProt = bioLabStateRef.current.pvcTierProtections[tierIndex];
        const effTier = pvcProt?.moistureLocked
          ? { ...targetTier, waterDurationHours: Math.round(targetTier.waterDurationHours * 1.45) }
          : targetTier;
        const live = computeTierLiveMetrics(
          effTier,
          now,
          prev.weatherMode,
          prev.shadeClothInstalled,
          prev.windbreakInstalled,
          prev.stormBraceInstalled,
          systemConfigRef.current.maxHarvestHoursCap,
          pumpEff
        );
        if (live.waterPct >= 95) return prev;
        didWater = true;
        const nextTiers = prev.tiers.map((t, idx) =>
          idx === tierIndex ? { ...t, wateredAtMs: now } : t
        );
        const nextProfile: FarmerProfile = {
          ...prev,
          jojoLitres: Math.max(0, prev.jojoLitres - 3),
          litresSaved: prev.litresSaved + 9,
          tiers: nextTiers,
        };
        sceneRef.current?.syncGardenTiers(
          prev.rackSize,
          nextTiers,
          toResilienceState(nextProfile),
          prev.builtRacks,
          prev.solar,
          prev.verticalRacks
        );
        return nextProfile;
      });
      if (!didWater) return;
      workshopAudio.playPourAndBloom();
      setNowMs(now);
    },
    [persistProfileUpdate]
  );

  const handleWaterVerticalRack = useCallback(
    (slotIndex: VerticalRackSlotIndex) => {
      const now = Date.now();
      let didWater = false;
      persistProfileUpdate((prev) => {
        const targetSlot = prev.verticalRacks.find((s) => s.slotIndex === slotIndex);
        if (!targetSlot || !targetSlot.built || !targetSlot.towerInstalled || prev.jojoLitres < 3) {
          return prev;
        }
        const pumpEff = computeSolarTelemetry(prev.solar, prev.weatherMode).gardenPumpEfficiencyPct;
        const vProt = bioLabStateRef.current.verticalRackProtections[slotIndex];
        const rawSlotTier = verticalRackToTierState(targetSlot);
        const effSlotTier = vProt?.moistureLocked
          ? {
              ...rawSlotTier,
              waterDurationHours: Math.round(rawSlotTier.waterDurationHours * 1.45),
            }
          : rawSlotTier;
        const live = computeTierLiveMetrics(
          effSlotTier,
          now,
          prev.weatherMode,
          prev.shadeClothInstalled,
          prev.windbreakInstalled,
          prev.stormBraceInstalled,
          systemConfigRef.current.maxHarvestHoursCap,
          pumpEff
        );
        if (live.waterPct >= 95) return prev;
        didWater = true;
        const nextVerticalRacks = prev.verticalRacks.map((slot) =>
          slot.slotIndex === slotIndex ? { ...slot, wateredAtMs: now } : slot
        );
        const nextProfile: FarmerProfile = {
          ...prev,
          jojoLitres: Math.max(0, prev.jojoLitres - 3),
          litresSaved: prev.litresSaved + 9,
          verticalRacks: nextVerticalRacks,
        };
        sceneRef.current?.syncGardenTiers(
          prev.rackSize,
          prev.tiers,
          toResilienceState(nextProfile),
          prev.builtRacks,
          prev.solar,
          nextVerticalRacks
        );
        return nextProfile;
      });
      if (!didWater) return;
      updateBioLabState((prevBio) => {
        const pod = prevBio.pods[slotIndex];
        if (!pod || pod.structureType !== 'vertical') return prevBio;
        return {
          ...prevBio,
          pods: prevBio.pods.map((p) =>
            p.podIndex === slotIndex ? { ...p, wateredAtMs: now } : p
          ),
        };
      });
      workshopAudio.playPourAndBloom();
      setNowMs(now);
    },
    [persistProfileUpdate, updateBioLabState]
  );

  const handleHarvestTier = useCallback(
    (tierIndex: number) => {
      if (harvestInFlightTiersRef.current.has(tierIndex)) return;
      harvestInFlightTiersRef.current.add(tierIndex);

      try {
        const now = Date.now();
        const limit = Math.max(1, systemConfigRef.current.compostYieldCycleLimit);
        const solarDustLimit = Math.max(1, systemConfigRef.current.solarDustYieldTriggerLimit);
        const maxCap = systemConfigRef.current.maxHarvestHoursCap;
        const compEnabled = systemConfigRef.current.competitionTimerEnabled;
        const startMs = competitionStartRef.current;
        const elapsed = compEnabled && startMs !== null ? Math.max(500, now - startMs) : null;

        let didHarvest = false;
        let harvestedCropName = 'Fresh Garden Greens';
        let harvestedCropShort = 'Crop';
        let yieldQty = 2;
        let updatedSnapshot: FarmerProfile | null = null;
        let triggeredSolarDust = false;
        let nextYieldCount = 0;

        persistProfileUpdate((prev) => {
          if (tierIndex < 0 || tierIndex >= prev.rackSize) return prev;
          const targetTier = prev.tiers[tierIndex];
          if (!targetTier || !targetTier.pipeInstalled || !targetTier.cropId) return prev;
          const pumpEff = computeSolarTelemetry(prev.solar, prev.weatherMode).gardenPumpEfficiencyPct;
          const live = computeTierLiveMetrics(
            targetTier,
            now,
            prev.weatherMode,
            prev.shadeClothInstalled,
            prev.windbreakInstalled,
            prev.stormBraceInstalled,
            maxCap,
            pumpEff
          );
          if (!live.harvestReady) return prev;

          const tierCrop = getCropById(targetTier.cropId);
          if (!tierCrop) return prev;

          didHarvest = true;
          harvestedCropName = tierCrop.name;
          harvestedCropShort = tierCrop.shortLabel;
          const pvcBoost = bioLabStateRef.current.pvcTierProtections[tierIndex]?.yieldBoostServings ?? 0;
          const servingsGain = tierCrop.servingsPerHarvest + pvcBoost;
          yieldQty = Math.max(1, Math.min(8, Math.round(servingsGain / 2)));

          const nextTiers = prev.tiers.map((t, idx) =>
            idx === tierIndex
              ? {
                  ...t,
                  cropId: null,
                  plantedAtMs: null,
                  wateredAtMs: now,
                }
              : t
          );
          const nextSolarYields = Math.min(50, prev.solar.yieldsSinceClean + 1);
          const shouldTriggerDust = prev.solar.step >= 3 && nextSolarYields >= solarDustLimit;
          triggeredSolarDust = shouldTriggerDust;
          const nextSolar: SolarProgressState = {
            ...prev.solar,
            yieldsSinceClean: nextSolarYields,
            dustLevel: shouldTriggerDust ? 100 : prev.solar.dustLevel,
          };
          sceneRef.current?.syncGardenTiers(
            prev.rackSize,
            nextTiers,
            toResilienceState(prev),
            prev.builtRacks,
            nextSolar,
            prev.verticalRacks
          );
          const nextBest =
            elapsed !== null
              ? prev.bestCompetitionMs == null
                ? elapsed
                : Math.min(prev.bestCompetitionMs, elapsed)
              : prev.bestCompetitionMs ?? null;
          nextYieldCount = Math.min(50, prev.compostYieldsSinceRefresh + 1);
          updatedSnapshot = {
            ...prev,
            totalHarvestedCount: prev.totalHarvestedCount + 1,
            foodServings: prev.foodServings + servingsGain,
            compostYieldsSinceRefresh: nextYieldCount,
            bestCompetitionMs: nextBest,
            tiers: nextTiers,
            solar: nextSolar,
          };
          return updatedSnapshot;
        });

        if (!didHarvest || !updatedSnapshot) return;

        if (bioLabStateRef.current.pvcTierProtections[tierIndex]?.yieldBoostServings) {
          updateBioLabState((prevBio) => {
            const existing = prevBio.pvcTierProtections[tierIndex];
            if (!existing) return prevBio;
            return {
              ...prevBio,
              pvcTierProtections: {
                ...prevBio.pvcTierProtections,
                [tierIndex]: { ...existing, yieldBoostServings: 0 },
              },
            };
          });
        }

        workshopAudio.playPourAndBloom();
        const savedSnapshot: FarmerProfile = updatedSnapshot;

        void recordStudentHarvest({
          profile: savedSnapshot,
          itemTitle: harvestedCropName,
          category: 'harvest_produce',
          quantity: yieldQty,
          growId: `${savedSnapshot.farmerKey.slice(0, 24)}_tier_${tierIndex}`,
        }).catch((err) => {
          console.error('Failed to record student harvest to Produce Store:', err);
          workshopVoiceover.speakCustom(
            'Your garden harvest was saved locally, but uploading to the Parent Store failed. Please check your connection and try harvesting another tier.'
          );
        });

        if (elapsed !== null) {
          void recordCompetitionRun({
            profile: savedSnapshot,
            elapsedMs: elapsed,
            milestoneLabel: `Harvest: ${harvestedCropShort}`,
          }).catch((err) => {
            console.error('Failed to record harvest competition run:', err);
          });
        }

        if (triggeredSolarDust) {
          workshopVoiceover.speakCustom(
            'Solar efficiency dropping—check your power system! Dust built up on your Room 4 solar panels. Head to Door 4 Solar Lab to spray and wipe them clean!'
          );
          void pwa.showSystemNotification({
            title: 'Emberward · Solar Efficiency Dropping',
            body: 'Dust built up on your Room 4 Solar Lab panels. Tap to clean and restore pump power.',
            zone: 'solar',
            tag: 'solar-dust',
          });
        } else if (nextYieldCount >= limit) {
          workshopVoiceover.speakCustom(
            `Great harvest! After ${limit} yield${limit === 1 ? '' : 's'}, your rack compost needs refreshing—head to Door 3 Compost to bring a fresh compost batch in before planting again!`
          );
        } else {
          workshopVoiceover.speakCustom(
            'Great harvest! Your shaded wicking pipe saved water through the dry spell. Your fresh harvest is now live on the School Produce Store!'
          );
        }
      } finally {
        harvestInFlightTiersRef.current.delete(tierIndex);
      }
    },
    [persistProfileUpdate, pwa.showSystemNotification]
  );

  const handleHarvestVerticalRack = useCallback(
    (slotIndex: VerticalRackSlotIndex) => {
      if (harvestInFlightVerticalRef.current.has(slotIndex)) return;
      harvestInFlightVerticalRef.current.add(slotIndex);

      try {
        const now = Date.now();
        const limit = Math.max(1, systemConfigRef.current.compostYieldCycleLimit);
        const solarDustLimit = Math.max(1, systemConfigRef.current.solarDustYieldTriggerLimit);
        const maxCap = systemConfigRef.current.maxHarvestHoursCap;
        const compEnabled = systemConfigRef.current.competitionTimerEnabled;
        const startMs = competitionStartRef.current;
        const elapsed = compEnabled && startMs !== null ? Math.max(500, now - startMs) : null;

        let didHarvest = false;
        let harvestedCropName = 'Fresh Tower Greens';
        let harvestedCropShort = 'Crop';
        let yieldQty = 2;
        let updatedSnapshot: FarmerProfile | null = null;
        let triggeredSolarDust = false;
        let nextYieldCount = 0;

        persistProfileUpdate((prev) => {
          const targetSlot = prev.verticalRacks.find((s) => s.slotIndex === slotIndex);
          if (!targetSlot || !targetSlot.built || !targetSlot.towerInstalled || !targetSlot.cropId) {
            return prev;
          }
          const pumpEff = computeSolarTelemetry(prev.solar, prev.weatherMode).gardenPumpEfficiencyPct;
          const live = computeTierLiveMetrics(
            verticalRackToTierState(targetSlot),
            now,
            prev.weatherMode,
            prev.shadeClothInstalled,
            prev.windbreakInstalled,
            prev.stormBraceInstalled,
            maxCap,
            pumpEff
          );
          if (!live.harvestReady) return prev;

          const slotCrop = getCropById(targetSlot.cropId);
          if (!slotCrop) return prev;

          didHarvest = true;
          harvestedCropName = slotCrop.name;
          harvestedCropShort = slotCrop.shortLabel;
          const vBoost = bioLabStateRef.current.verticalRackProtections[slotIndex]?.yieldBoostServings ?? 0;
          const servingsGain = slotCrop.servingsPerHarvest + vBoost;
          yieldQty = Math.max(1, Math.min(8, Math.round(servingsGain / 2)));

          const nextVerticalRacks = prev.verticalRacks.map((slot) =>
            slot.slotIndex === slotIndex
              ? {
                  ...slot,
                  cropId: null,
                  plantedAtMs: null,
                  wateredAtMs: now,
                }
              : slot
          );
          const nextSolarYields = Math.min(50, prev.solar.yieldsSinceClean + 1);
          const shouldTriggerDust = prev.solar.step >= 3 && nextSolarYields >= solarDustLimit;
          triggeredSolarDust = shouldTriggerDust;
          const nextSolar: SolarProgressState = {
            ...prev.solar,
            yieldsSinceClean: nextSolarYields,
            dustLevel: shouldTriggerDust ? 100 : prev.solar.dustLevel,
          };
          sceneRef.current?.syncGardenTiers(
            prev.rackSize,
            prev.tiers,
            toResilienceState(prev),
            prev.builtRacks,
            nextSolar,
            nextVerticalRacks
          );
          const nextBest =
            elapsed !== null
              ? prev.bestCompetitionMs == null
                ? elapsed
                : Math.min(prev.bestCompetitionMs, elapsed)
              : prev.bestCompetitionMs ?? null;
          nextYieldCount = Math.min(50, prev.compostYieldsSinceRefresh + 1);
          updatedSnapshot = {
            ...prev,
            totalHarvestedCount: prev.totalHarvestedCount + 1,
            foodServings: prev.foodServings + servingsGain,
            compostYieldsSinceRefresh: nextYieldCount,
            bestCompetitionMs: nextBest,
            verticalRacks: nextVerticalRacks,
            solar: nextSolar,
          };
          return updatedSnapshot;
        });

        if (!didHarvest || !updatedSnapshot) return;

        updateBioLabState((prevBio) => {
          const existingPod = prevBio.pods[slotIndex];
          const existingProt = prevBio.verticalRackProtections[slotIndex];
          const nextPods =
            existingPod && existingPod.structureType === 'vertical'
              ? prevBio.pods.map((p) =>
                  p.podIndex === slotIndex
                    ? {
                        ...p,
                        cropId: null,
                        plantedAtMs: null,
                        wateredAtMs: now,
                        yieldBoostServings: 0,
                        activeAlert: null,
                      }
                    : p
                )
              : prevBio.pods;
          const nextProtections = existingProt?.yieldBoostServings
            ? {
                ...prevBio.verticalRackProtections,
                [slotIndex]: { ...existingProt, yieldBoostServings: 0 },
              }
            : prevBio.verticalRackProtections;
          if (nextPods === prevBio.pods && nextProtections === prevBio.verticalRackProtections) {
            return prevBio;
          }
          return {
            ...prevBio,
            pods: nextPods,
            verticalRackProtections: nextProtections,
          };
        });

        workshopAudio.playPourAndBloom();
        const savedSnapshot: FarmerProfile = updatedSnapshot;

        void recordStudentHarvest({
          profile: savedSnapshot,
          itemTitle: harvestedCropName,
          category: 'harvest_produce',
          quantity: yieldQty,
          growId: `${savedSnapshot.farmerKey.slice(0, 24)}_vrack_${slotIndex}`,
        }).catch((err) => {
          console.error('Failed to record vertical tower harvest to Produce Store:', err);
          workshopVoiceover.speakCustom(
            'Your vertical tower harvest was saved locally, but uploading to the Parent Store failed. Please check your connection and try again.'
          );
        });

        if (elapsed !== null) {
          void recordCompetitionRun({
            profile: savedSnapshot,
            elapsedMs: elapsed,
            milestoneLabel: `Tower Harvest: ${harvestedCropShort}`,
          }).catch((err) => {
            console.error('Failed to record vertical tower harvest competition run:', err);
          });
        }

        if (triggeredSolarDust) {
          workshopVoiceover.speakCustom(
            'Solar efficiency dropping—check your power system! Dust built up on your Room 4 solar panels. Head to Door 4 Solar Lab to spray and wipe them clean!'
          );
          void pwa.showSystemNotification({
            title: 'Emberward · Solar Efficiency Dropping',
            body: 'Dust built up on your Room 4 Solar Lab panels. Tap to clean and restore pump power.',
            zone: 'solar',
            tag: 'solar-dust',
          });
        } else if (nextYieldCount >= limit) {
          workshopVoiceover.speakCustom(
            `Great vertical tower harvest! After ${limit} yield${limit === 1 ? '' : 's'}, your compost needs refreshing—head to Door 3 Compost to bring a fresh compost batch in!`
          );
        } else {
          workshopVoiceover.speakCustom(
            `Great harvest from Vertical Rack V${slotIndex + 1}! Your produce is live on the School Produce Store.`
          );
        }
      } finally {
        harvestInFlightVerticalRef.current.delete(slotIndex);
      }
    },
    [persistProfileUpdate, updateBioLabState, pwa.showSystemNotification]
  );

  const handleInstallJojo = useCallback(() => {
    workshopAudio.playPourAndBloom();
    persistProfileUpdate((prev) => {
      const nextProfile: FarmerProfile = {
        ...prev,
        jojoInstalled: true,
        jojoCapacity: 60,
        jojoLitres: 60,
      };
      sceneRef.current?.syncGardenTiers(
        prev.rackSize,
        prev.tiers,
        toResilienceState(nextProfile),
        prev.builtRacks,
        prev.solar,
        prev.verticalRacks
      );
      return nextProfile;
    });
    workshopVoiceover.speakCustom(
      'JoJo rainwater tank built and filled to 60 litres! Storing rainwater ahead of El Niño drought keeps your garden alive during water restrictions.'
    );
  }, [persistProfileUpdate]);

  const handleRefillJojo = useCallback(() => {
    workshopAudio.playSinkFill();
    persistProfileUpdate((prev) => {
      const gain =
        prev.weatherMode === 'rain_storm'
          ? 28
          : prev.weatherMode === 'heatwave' || prev.weatherMode === 'windy'
            ? 6
            : 20;
      const nextProfile: FarmerProfile = {
        ...prev,
        jojoLitres: Math.min(prev.jojoCapacity, prev.jojoLitres + gain),
      };
      sceneRef.current?.syncGardenTiers(
        prev.rackSize,
        prev.tiers,
        toResilienceState(nextProfile),
        prev.builtRacks,
        prev.solar,
        prev.verticalRacks
      );
      return nextProfile;
    });
  }, [persistProfileUpdate]);

  const handleToggleShadeCloth = useCallback(() => {
    workshopAudio.playPickup();
    persistProfileUpdate((prev) => {
      const nextInstalled = !prev.shadeClothInstalled;
      const nextProfile: FarmerProfile = {
        ...prev,
        shadeClothInstalled: nextInstalled,
      };
      sceneRef.current?.syncGardenTiers(
        prev.rackSize,
        prev.tiers,
        toResilienceState(nextProfile),
        prev.builtRacks,
        prev.solar,
        prev.verticalRacks
      );
      if (nextInstalled) {
        workshopVoiceover.speakCustom(
          '40% agricultural shade cloth installed! It cuts El Niño evaporation by 35% and shields leafy greens from midday scorch.'
        );
      }
      return nextProfile;
    });
  }, [persistProfileUpdate]);

  const handleToggleWindbreak = useCallback(() => {
    workshopAudio.playPickup();
    persistProfileUpdate((prev) => {
      const nextInstalled = !prev.windbreakInstalled;
      const nextProfile: FarmerProfile = {
        ...prev,
        windbreakInstalled: nextInstalled,
      };
      sceneRef.current?.syncGardenTiers(
        prev.rackSize,
        prev.tiers,
        toResilienceState(nextProfile),
        prev.builtRacks,
        prev.solar,
        prev.verticalRacks
      );
      if (nextInstalled) {
        workshopVoiceover.speakCustom(
          'Woven windbreak netting deployed around the rack! It cuts berg wind shear and stops dry gusts from stripping leaf moisture.'
        );
      }
      return nextProfile;
    });
  }, [persistProfileUpdate]);

  const handleToggleStormBrace = useCallback(() => {
    workshopAudio.playPickup();
    persistProfileUpdate((prev) => {
      const nextInstalled = !prev.stormBraceInstalled;
      const nextProfile: FarmerProfile = {
        ...prev,
        stormBraceInstalled: nextInstalled,
      };
      sceneRef.current?.syncGardenTiers(
        prev.rackSize,
        prev.tiers,
        toResilienceState(nextProfile),
        prev.builtRacks,
        prev.solar,
        prev.verticalRacks
      );
      if (nextInstalled) {
        workshopVoiceover.speakCustom(
          'Storm anchor straps latched and JoJo gutter diverter connected! Your rack stays rigid in squalls and channels stormwater straight into your tank.'
        );
      }
      return nextProfile;
    });
  }, [persistProfileUpdate]);

  const applyWeatherTransition = useCallback(
    (nextMode: WeatherMode, isAutomated: boolean) => {
      const currentProfile = profileRef.current;
      if (!currentProfile) return;
      workshopAudio.playPickup();
      const now = Date.now();
      const weatherMeta = WEATHER_FORECASTS[nextMode];
      const recommendedBioAlert = getRecommendedBioAlertForWeather(
        nextMode,
        testAlertCycleRef.current
      );
      const recommendedRecipe = BIO_RECIPES[recommendedBioAlert];

      persistProfileUpdate((prev) => {
        const bonusLitres =
          nextMode === 'rain_storm' && prev.stormBraceInstalled && prev.jojoInstalled ? 28 : 0;
        const nextProfile: FarmerProfile = {
          ...prev,
          weatherMode: nextMode,
          jojoLitres: Math.min(prev.jojoCapacity, prev.jojoLitres + bonusLitres),
          litresSaved: prev.litresSaved + bonusLitres,
        };
        sceneRef.current?.syncGardenTiers(
          prev.rackSize,
          prev.tiers,
          toResilienceState(nextProfile),
          prev.builtRacks,
          prev.solar,
          prev.verticalRacks
        );
        return nextProfile;
      });

      const hasAnyAlert = bioLabStateRef.current.pods.some((p) => p.activeAlert !== null);
      const hasOccupiedPod = bioLabStateRef.current.pods.some((p) => p.structureType !== null);
      let triggeredPodIdx: 0 | 1 | 2 | null = null;
      let triggeredAlertType: BioAlertType | null =
        nextMode === 'normal' ? null : recommendedBioAlert;

      if (nextMode !== 'normal' && hasOccupiedPod && !hasAnyAlert) {
        const seedIdx = testAlertCycleRef.current++;
        const podAlertRes = pickNextAlertForPods(
          bioLabStateRef.current.pods,
          nextMode,
          now,
          false,
          seedIdx,
          recommendedBioAlert
        );
        if (podAlertRes.alert && podAlertRes.triggeredPodIndex !== null) {
          triggeredPodIdx = podAlertRes.triggeredPodIndex;
          triggeredAlertType = podAlertRes.alert.alertType;
          if (bioLabCraftSessionRef.current.collectedIngredients.length === 0) {
            const syncedSession: BioLabCraftSession = {
              recipeType: podAlertRes.alert.alertType,
              collectedIngredients: [],
              targetPodIndex: podAlertRes.triggeredPodIndex,
            };
            bioLabCraftSessionRef.current = syncedSession;
            setBioLabCraftSession(syncedSession);
          }
          updateBioLabState((prevBio) => ({
            ...prevBio,
            pods: podAlertRes.updatedPods,
            lastAutoAlertAtMs: now,
          }));
        }
      } else if (
        nextMode !== 'normal' &&
        bioLabCraftSessionRef.current.collectedIngredients.length === 0
      ) {
        updateBioCraftSession((prevSess) => ({
          ...prevSess,
          recipeType: recommendedBioAlert,
        }));
      }

      let bannerTitle = '';
      let bannerBody = '';
      let voiceLine = '';

      if (nextMode === 'rain_storm') {
        bannerTitle = `${isAutomated ? 'El Niño Weather Alert · ' : ''}Rain & Storm (${weatherMeta.tempLabel})`;
        bannerBody = currentProfile.stormBraceInstalled
          ? `Check 2 Garden! Storm anchors active (+28L JoJo surge). Watch for ${recommendedRecipe.alertTitle} — brew ${recommendedRecipe.remedyName} in 5 Bio Lab.`
          : `Heavy rain & squalls! Check 2 Garden (latch Storm Anchors & JoJo diverter) and visit 5 Bio Lab to craft ${recommendedRecipe.remedyName} against ${recommendedRecipe.alertTitle}.`;
        voiceLine = bannerBody;
      } else if (nextMode === 'windy') {
        bannerTitle = `${isAutomated ? 'El Niño Weather Alert · ' : ''}High Berg Winds (${weatherMeta.tempLabel})`;
        bannerBody = currentProfile.windbreakInstalled
          ? `55 km/h winds blowing! Windbreak netting is protecting 2 Garden. Check Pods & craft ${recommendedRecipe.remedyName} in 5 Bio Lab.`
          : `High berg winds incoming! Check 2 Garden, deploy Windbreak Netting, and visit 5 Bio Lab to craft ${recommendedRecipe.remedyName}.`;
        voiceLine = bannerBody;
      } else if (nextMode === 'elnino_watch') {
        bannerTitle = `${isAutomated ? 'El Niño Watch · ' : ''}Rising Dry Heat (${weatherMeta.tempLabel})`;
        bannerBody = `El Niño Watch issued (32°C)! Check 2 Garden water levels and shade cloth, and prepare ${recommendedRecipe.remedyName} in 5 Bio Lab.`;
        voiceLine = voiceLine || bannerBody;
      } else if (nextMode === 'heatwave') {
        const prepared =
          currentProfile.jojoInstalled &&
          currentProfile.shadeClothInstalled &&
          currentProfile.jojoLitres >= 12;
        bannerTitle = `${isAutomated ? 'El Niño Emergency · ' : ''}38°C Heatwave & Water Cap`;
        bannerBody = prepared
          ? `38°C Heatwave hit! Shade cloth & JoJo tank are helping 2 Garden—also brew ${recommendedRecipe.remedyName} in 5 Bio Lab to lock root moisture.`
          : `Extreme 38°C Heatwave! Check 2 Garden right away (deploy 40% Shade Cloth & check water) and go to 5 Bio Lab to craft ${recommendedRecipe.remedyName}!`;
        voiceLine = bannerBody;
      } else {
        bannerTitle = `${isAutomated ? 'Weather Update · ' : ''}Calm Normal Season (24°C)`;
        bannerBody =
          'Calm seasonal weather returned! Check 2 Garden, harvest mature greens, and top up your JoJo rainwater reserve.';
        voiceLine = bannerBody;
      }

      if (triggeredPodIdx !== null) {
        bannerBody = `Pod ${triggeredPodIdx + 1} alert: ${recommendedRecipe.alertTitle}! ${bannerBody}`;
      }

      if (isAutomated || nextMode !== 'normal') {
        setWeatherAlertBanner({
          id: now,
          mode: nextMode,
          title: bannerTitle,
          body: bannerBody,
          bioAlertType: triggeredAlertType,
        });
      } else {
        setWeatherAlertBanner(null);
      }

      workshopVoiceover.speakCustom(voiceLine);

      if (nextMode !== 'normal') {
        void pwa.showSystemNotification({
          title: `Emberward · ${bannerTitle}`,
          body: bannerBody,
          zone: triggeredPodIdx !== null ? 'biolab' : 'garden',
          openBioLab: false,
          tag: 'elnino-weather',
          requireInteraction: nextMode === 'heatwave' || nextMode === 'rain_storm',
        });
      }
    },
    [
      persistProfileUpdate,
      updateBioLabState,
      updateBioCraftSession,
      pwa.showSystemNotification,
    ]
  );

  const handleSelectWeatherMode = useCallback(
    (nextMode: WeatherMode) => {
      applyWeatherTransition(nextMode, false);
    },
    [applyWeatherTransition]
  );

  // Automated El Niño weather cycle: shifts weather dynamically and alerts student to check Garden / Bio Lab
  useEffect(() => {
    if (!farmerProfile || !bioLabState.safetyChecklistDone || !autoWeatherEnabled) return;

    const triggerAutomatedShift = () => {
      const current = profileRef.current;
      if (!current) return;
      const severeCandidates = WEATHER_MODE_ORDER.filter((m) => m !== current.weatherMode);
      const nextIdx = weatherCycleIdxRef.current % severeCandidates.length;
      weatherCycleIdxRef.current += 1;
      const nextMode = severeCandidates[nextIdx] ?? 'heatwave';
      applyWeatherTransition(nextMode, true);
    };

    const initialTimer = window.setTimeout(triggerAutomatedShift, 38000);
    const repeatTimer = window.setInterval(triggerAutomatedShift, 75000);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(repeatTimer);
    };
  }, [
    farmerProfile?.farmerKey,
    bioLabState.safetyChecklistDone,
    autoWeatherEnabled,
    applyWeatherTransition,
  ]);

  // Auto-fade non-blocking weather alert banner after 16 seconds
  useEffect(() => {
    if (!weatherAlertBanner) return;
    const timer = window.setTimeout(() => {
      setWeatherAlertBanner((prev) => (prev?.id === weatherAlertBanner.id ? null : prev));
    }, 16000);
    return () => window.clearTimeout(timer);
  }, [weatherAlertBanner]);

  const handleUpdateDoor3 = useCallback(
    (
      updater: (prev: Door3ProgressState) => Door3ProgressState,
      bonusLitres = 0,
      narration?: string
    ) => {
      const prevProfile = profileRef.current;
      const nextDoor3Preview = prevProfile ? updater(prevProfile.door3) : null;
      const completedFreshCompost =
        Boolean(prevProfile && nextDoor3Preview) &&
        prevProfile!.door3.compostStep < 6 &&
        nextDoor3Preview!.compostStep >= 6;
      workshopAudio.playPickup();
      persistProfileUpdate((prev) => {
        const nextDoor3 = updater(prev.door3);
        sceneRef.current?.syncCompostProgress(nextDoor3);
        const didFinishCompost = prev.door3.compostStep < 6 && nextDoor3.compostStep >= 6;
        return {
          ...prev,
          door3: nextDoor3,
          litresSaved: prev.litresSaved + bonusLitres,
          compostYieldsSinceRefresh: didFinishCompost ? 0 : prev.compostYieldsSinceRefresh,
          compostCycleCount: didFinishCompost
            ? prev.compostCycleCount + 1
            : prev.compostCycleCount,
        };
      });
      if (prevProfile && nextDoor3Preview) {
        const nextSnapshot: FarmerProfile = {
          ...prevProfile,
          door3: nextDoor3Preview,
          litresSaved: prevProfile.litresSaved + bonusLitres,
          compostYieldsSinceRefresh: completedFreshCompost
            ? 0
            : prevProfile.compostYieldsSinceRefresh,
          compostCycleCount: completedFreshCompost
            ? prevProfile.compostCycleCount + 1
            : prevProfile.compostCycleCount,
        };
        const uidPrefix = prevProfile.farmerKey.slice(0, 24);
        if (completedFreshCompost) {
          void recordStudentHarvest({
            profile: nextSnapshot,
            itemTitle: 'Rich School Compost Batch',
            category: 'mulch_compost',
            quantity: 2,
            growId: `${uidPrefix}_door3_compost`,
          }).catch((err) => {
            console.error('Failed to publish Door 3 compost batch to store:', err);
          });
        } else if (prevProfile.door3.mulchStep < 4 && nextDoor3Preview.mulchStep >= 4) {
          void recordStudentHarvest({
            profile: nextSnapshot,
            itemTitle: 'Moisture-Shield Mulch Kit',
            category: 'mulch_compost',
            quantity: 2,
            growId: `${uidPrefix}_door3_mulch`,
          }).catch((err) => {
            console.error('Failed to publish Door 3 mulch kit to store:', err);
          });
        } else {
          void syncStudentActiveGrows(nextSnapshot).catch((err) => {
            console.error('Failed to sync Door 3 progress to store pipeline:', err);
          });
        }
      }
      if (narration) {
        workshopAudio.playPourAndBloom();
        workshopVoiceover.speakCustom(narration);
      }
    },
    [persistProfileUpdate]
  );

  const handleStartFreshCompostCycle = useCallback(() => {
    workshopAudio.playPickup();
    persistProfileUpdate((prev) => {
      const nextDoor3: Door3ProgressState = {
        ...prev.door3,
        compostContainer: null,
        compostStep: 0,
      };
      sceneRef.current?.syncCompostProgress(nextDoor3);
      return {
        ...prev,
        door3: nextDoor3,
      };
    });
    workshopVoiceover.speakCustom(
      'Starting a fresh compost batch! Choose your composter container, collect Greens and Browns, layer 2:1, and mist with water to nourish your Vertical Rack.'
    );
  }, [persistProfileUpdate]);

  const handleSnapSolarFramePart = useCallback(
    (partIndex: number) => {
      workshopAudio.playSnapComplete();
      persistProfileUpdate((prev) => {
        if (prev.solar.step !== 1 || prev.solar.framePartsDone !== partIndex) return prev;
        const nextParts = Math.min(4, prev.solar.framePartsDone + 1);
        const nextSolar: SolarProgressState = {
          ...prev.solar,
          framePartsDone: nextParts,
          step: nextParts >= 4 ? 2 : 1,
        };
        sceneRef.current?.syncSolarProgress(nextSolar);
        if (nextParts >= 4) {
          workshopVoiceover.speakCustom(
            'PVC mounting stand complete! Notice the cooling air gap underneath—this stops El Niño heatwaves from overheating your solar cells. Now assemble the Solar Panel!',
            { hideText: true }
          );
        }
        return { ...prev, solar: nextSolar };
      });
    },
    [persistProfileUpdate]
  );

  const handleSnapSolarPanelPart = useCallback(
    (partIndex: number) => {
      workshopAudio.playSnapComplete();
      persistProfileUpdate((prev) => {
        if (prev.solar.step !== 2 || prev.solar.panelPartsDone !== partIndex) return prev;
        const nextParts = Math.min(3, prev.solar.panelPartsDone + 1);
        const nextSolar: SolarProgressState = {
          ...prev.solar,
          panelPartsDone: nextParts,
          step: nextParts >= 3 ? 3 : 2,
        };
        sceneRef.current?.syncSolarProgress(nextSolar);
        if (nextParts >= 3) {
          workshopVoiceover.speakCustom(
            'Solar panel assembled and mounted! Next, test Series versus Parallel wiring on the Digital Multimeter and connect all 4 energy cables.',
            { hideText: true }
          );
        }
        return { ...prev, solar: nextSolar };
      });
    },
    [persistProfileUpdate]
  );

  const handleSetSolarWiringMode = useCallback(
    (mode: SolarWiringMode) => {
      workshopAudio.playPickup();
      persistProfileUpdate((prev) => {
        const nextSolar: SolarProgressState = { ...prev.solar, wiringMode: mode };
        sceneRef.current?.syncSolarProgress(nextSolar);
        return { ...prev, solar: nextSolar };
      });
      workshopVoiceover.speakCustom(
        mode === 'series'
          ? 'Series wiring active! Notice the multimeter boosted voltage to twenty-four volts—great for starting heavy Garden irrigation pumps.'
          : 'Parallel wiring active! Notice the multimeter boosted amperage to eight point five amps—ideal for charging your Battery Bank faster.',
        { hideText: true }
      );
    },
    [persistProfileUpdate]
  );

  const handleAdvanceSolarWiring = useCallback(
    (stageIndex: number) => {
      workshopAudio.playSnapComplete();
      persistProfileUpdate((prev) => {
        if (prev.solar.step !== 3 || prev.solar.wiredStage !== stageIndex) return prev;
        const nextStage = Math.min(4, prev.solar.wiredStage + 1);
        const nextSolar: SolarProgressState = {
          ...prev.solar,
          wiredStage: nextStage,
          step: nextStage >= 4 ? 4 : 3,
        };
        sceneRef.current?.syncSolarProgress(nextSolar);
        if (nextStage >= 4) {
          workshopAudio.playPourAndBloom();
          workshopVoiceover.speakCustom(
            'Circuit energized! Watch the glowing yellow, blue, and green pulses power your school facilities. Now tilt and rotate your panel until you reach 90% Optimal Solar Capture!',
            { hideText: true }
          );
        }
        return { ...prev, solar: nextSolar };
      });
    },
    [persistProfileUpdate]
  );

  const handleSetSolarAngles = useCallback(
    (tiltDeg: number, azimuthDeg: number) => {
      persistProfileUpdate(
        (prev) => {
          const clampedTilt = Math.max(0, Math.min(75, Math.round(tiltDeg)));
          const clampedAz = Math.max(-90, Math.min(90, Math.round(azimuthDeg)));
          const draftSolar: SolarProgressState = {
            ...prev.solar,
            tiltDeg: clampedTilt,
            azimuthDeg: clampedAz,
          };
          const tel = computeSolarTelemetry(draftSolar, prev.weatherMode);
          if (tel.isOptimalCapture && !optimalChimePlayedRef.current) {
            optimalChimePlayedRef.current = true;
            workshopAudio.playPourAndBloom();
            if (prev.solar.step === 4) {
              workshopVoiceover.speakCustom(
                'Optimal Solar Capture achieved! Your solar workshop is now running at full power for the Kitchen, Garden pumps, and Compost Lab.',
                { hideText: true }
              );
            }
          } else if (!tel.isOptimalCapture) {
            optimalChimePlayedRef.current = false;
          }
          const nextSolar: SolarProgressState = {
            ...draftSolar,
            step:
              prev.solar.step === 4 && tel.sunAlignmentPct >= 90 && prev.solar.dustLevel === 0
                ? 5
                : prev.solar.step,
          };
          sceneRef.current?.syncSolarProgress(nextSolar);
          return { ...prev, solar: nextSolar };
        },
        { coalesceMs: 220 }
      );
    },
    [persistProfileUpdate]
  );

  const handleWashSolarPanels = useCallback(() => {
    let didClean = false;
    persistProfileUpdate((prev) => {
      if (prev.solar.dustLevel <= 0 && prev.solar.yieldsSinceClean <= 0) {
        return prev;
      }
      didClean = true;
      const nextSolar: SolarProgressState = {
        ...prev.solar,
        dustLevel: 0,
        yieldsSinceClean: 0,
        cleanCount: prev.solar.cleanCount + 1,
      };
      sceneRef.current?.syncSolarProgress(nextSolar);
      return { ...prev, solar: nextSolar };
    });
    if (!didClean) {
      workshopVoiceover.speakCustom(
        'Your solar panels are already spotless at zero percent dust!',
        { hideText: true }
      );
      return;
    }
    workshopAudio.playMistSpray();
    sceneRef.current?.triggerSolarSprayAnimation();
    workshopVoiceover.speakCustom(
      'Panels washed and wiped crystal clear! Dust removed—check your Sun Alignment meter above 90% to keep Garden irrigation at 100% power.',
      { hideText: true }
    );
  }, [persistProfileUpdate]);

  useEffect(() => {
    solarActionHandlerRef.current = (target: SolarTargetKind) => {
      const snap = profileRef.current;
      if (!snap || !target) return;
      if (target === 'wash_tool') {
        handleWashSolarPanels();
        return;
      }
      if (target === 'workbench') {
        if (snap.solar.step === 1) {
          handleSnapSolarFramePart(snap.solar.framePartsDone);
        } else if (snap.solar.step === 2) {
          handleSnapSolarPanelPart(snap.solar.panelPartsDone);
        }
        return;
      }
      if (target === 'wiring_wall' && snap.solar.step === 3) {
        handleAdvanceSolarWiring(snap.solar.wiredStage);
        return;
      }
      if (target === 'telemetry' || target === 'mount_zone') {
        const tel = computeSolarTelemetry(snap.solar, snap.weatherMode);
        workshopVoiceover.speakCustom(
          `Solar Telemetry: ${tel.watts} Watts output, ${tel.sunAlignmentPct}% sun alignment, Battery Health ${tel.batteryHealthPct}%, and Garden Pump Power ${tel.gardenPumpEfficiencyPct}%.`,
          { hideText: true }
        );
      }
    };
  }, [
    handleWashSolarPanels,
    handleSnapSolarFramePart,
    handleSnapSolarPanelPart,
    handleAdvanceSolarWiring,
  ]);

  const handleBuildAnotherPipe = useCallback(() => {
    setBioLabHudOverride(null);
    kitchenHorizontalTargetRef.current = 'horizontal_rack';
    const key = profileRef.current?.farmerKey;
    if (key) {
      saveKitchenBuildOption(key, 'horizontal');
    }
    sceneRef.current?.setKitchenBuildOption('horizontal', true);
    setRackPanelOpen(false);
    setBioLabOpen(false);
    sceneRef.current?.switchZone('kitchen', true);
  }, []);

  const handleBuildHorizontalPodInKitchen = useCallback(() => {
    setBioLabHudOverride(null);
    kitchenHorizontalTargetRef.current = 'pod';
    const key = profileRef.current?.farmerKey;
    if (key) {
      saveKitchenBuildOption(key, 'horizontal');
    }
    sceneRef.current?.setKitchenBuildOption('horizontal', true);
    setRackPanelOpen(false);
    setBioLabOpen(false);
    sceneRef.current?.switchZone('kitchen', true);
  }, []);

  const handleBuildVerticalTowerInKitchen = useCallback(() => {
    setBioLabHudOverride(null);
    kitchenHorizontalTargetRef.current = 'horizontal_rack';
    const key = profileRef.current?.farmerKey;
    if (key) {
      saveKitchenBuildOption(key, 'tower');
    }
    sceneRef.current?.setKitchenBuildOption('tower', true);
    setRackPanelOpen(false);
    setBioLabOpen(false);
    sceneRef.current?.switchZone('kitchen', true);
  }, []);

  const handleCompleteSafetyChecklist = useCallback(() => {
    workshopAudio.playSnapComplete();
    updateBioLabState((prev) => ({
      ...prev,
      safetyChecklistDone: true,
    }));
  }, [updateBioLabState]);

  const handleOpenBioLab = useCallback(() => {
    setRackPanelOpen(false);
    setElNinoHubOpen(false);
    setCompostModalOpen(false);
    setBioLabHudOverride(null);
    workshopAudio.playPickup();
    setBioLabOpen(true);
  }, []);

  const handleTriggerTestAlert = useCallback(() => {
    const currentProfile = profileRef.current;
    if (!currentProfile) return;
    const now = Date.now();
    const seedIdx = testAlertCycleRef.current++;
    const res = pickNextAlertForPods(
      bioLabStateRef.current.pods,
      currentProfile.weatherMode,
      now,
      true,
      seedIdx
    );

    const triggerOsTestNotification = async (payload: {
      title: string;
      body: string;
      zone: 'kitchen' | 'garden' | 'compost' | 'solar' | 'biolab';
      openBioLab: boolean;
      alertType?: string;
    }) => {
      const perm = await pwa.requestNotificationPermission();
      if (perm === 'granted') {
        await pwa.showSystemNotification({
          title: payload.title,
          body: payload.body,
          zone: payload.zone,
          openBioLab: payload.openBioLab,
          alertType: payload.alertType,
          tag: `emberward-test-alert-${seedIdx}`,
          requireInteraction: true,
        });
      }
    };

    if (!res.alert || res.triggeredPodIndex === null) {
      const msg =
        'Build at least 1 Pod in Door 1 Kitchen first so a Test Alert can target a Garden Pod!';
      setBioLabHudOverride(msg);
      workshopVoiceover.speakCustom(msg);
      void triggerOsTestNotification({
        title: 'Emberward · Test Alert',
        body: 'Build 1 Pod in Door 1 Kitchen to activate live Garden Pod alerts. Tap to open Kitchen.',
        zone: 'kitchen',
        openBioLab: false,
      });
      return;
    }

    workshopAudio.playPickup();
    const nextCraftSess: BioLabCraftSession = {
      recipeType: res.alert.alertType,
      collectedIngredients: [],
      targetPodIndex: res.triggeredPodIndex,
    };
    bioLabCraftSessionRef.current = nextCraftSess;
    setBioLabCraftSession(nextCraftSess);

    updateBioLabState((prev) => ({
      ...prev,
      pods: res.updatedPods,
    }));
    const msg = `Test Alert: ${res.alert.description} Enter 5 Bio Lab to follow the glowing ingredient orbs step by step.`;
    setBioLabHudOverride(msg);
    workshopVoiceover.speakCustom(msg);
    void triggerOsTestNotification({
      title: `Emberward · Test Alert: ${res.alert.title}`,
      body: `Pod ${res.triggeredPodIndex + 1}: ${res.alert.description} Tap to craft the remedy in 5 Bio Lab.`,
      zone: 'biolab',
      openBioLab: true,
      alertType: res.alert.alertType,
    });
  }, [updateBioLabState, pwa.requestNotificationPermission, pwa.showSystemNotification]);

  const handleCraftBioRemedy = useCallback(
    (alertType: BioAlertType, ingredients: BioIngredientId[], targetPodIndex: 0 | 1 | 2 | null) => {
      const targetPod =
        targetPodIndex !== null
          ? bioLabStateRef.current.pods.find((p) => p.podIndex === targetPodIndex) ?? null
          : null;
      const crafted = craftBioLabRemedy(alertType, ingredients, targetPod, Date.now());
      if (!crafted) return;
      workshopAudio.playSnapComplete();
      sceneRef.current?.triggerBioLabBrewAnimation();
      const resetSess: BioLabCraftSession = {
        recipeType: alertType,
        collectedIngredients: [],
        targetPodIndex,
      };
      bioLabCraftSessionRef.current = resetSess;
      setBioLabCraftSession(resetSess);
      updateBioLabState((prev) => ({
        ...prev,
        craftedRemedy: crafted,
        unlockedRemedies: prev.unlockedRemedies.includes(alertType)
          ? prev.unlockedRemedies
          : [...prev.unlockedRemedies, alertType],
      }));
      const targetDesc =
        crafted.targetPodIndex !== null
          ? `Pod ${crafted.targetPodIndex + 1} (${crafted.targetStructureLabel}) and all PVC & Vertical Racks`
          : 'all Garden Pods, PVC Pipes, and Vertical Towers';
      const msg = `${crafted.remedyName} mixed and unlocked for ${targetDesc}! Walk through Door 2 Garden to apply it.`;
      setBioLabHudOverride(msg);
      workshopVoiceover.speakCustom(msg);
    },
    [updateBioLabState]
  );

  const handlePickBioIngredient3D = useCallback(
    (ingredientId: BioIngredientId) => {
      const sess = bioLabCraftSessionRef.current;
      const recipe = BIO_RECIPES[sess.recipeType];
      const ing = getIngredientById(ingredientId);

      if (sess.collectedIngredients.includes(ingredientId)) {
        const nextReq = getNextRequiredIngredient(sess);
        if (nextReq) {
          const nextIng = getIngredientById(nextReq);
          workshopVoiceover.speakCustom(
            `${ing.name} is already on your Mixing Bench. Follow the gold orb on ${SHELF_RACK_LABELS[nextIng.shelf]} to pick ${nextIng.name}.`
          );
        } else {
          workshopVoiceover.speakCustom(
            `All ingredients are staged! Walk to the Central Mixing Bench and mix ${recipe.remedyName}.`
          );
        }
        return;
      }

      if (!recipe.ingredients.includes(ingredientId)) {
        workshopAudio.playPickup();
        const nextReq = getNextRequiredIngredient(sess);
        const nextIng = nextReq ? getIngredientById(nextReq) : null;
        workshopVoiceover.speakCustom(
          nextIng
            ? `${ing.name} is not needed for ${recipe.remedyName}. Follow the gold glowing orb on ${SHELF_RACK_LABELS[nextIng.shelf]} to pick ${nextIng.name}!`
            : `${ing.name} is not part of ${recipe.remedyName}.`
        );
        return;
      }

      workshopAudio.playSnapComplete();
      const nextCollected = [...sess.collectedIngredients, ingredientId];
      const nextSession: BioLabCraftSession = {
        ...sess,
        collectedIngredients: nextCollected,
      };
      bioLabCraftSessionRef.current = nextSession;
      setBioLabCraftSession(nextSession);
      sceneRef.current?.syncBioLabState(
        bioLabStateRef.current.pods,
        bioLabStateRef.current.craftedRemedy,
        bioLabStateRef.current.unlockedRemedies,
        nextSession
      );

      const why = recipe.ingredientGuidance[ingredientId] ?? ing.shortDesc;
      const nextReq = getNextRequiredIngredient(nextSession);
      if (nextReq) {
        const nextIng = getIngredientById(nextReq);
        workshopVoiceover.speakCustom(
          `${ing.name} added! ${why} Next step: follow the gold orb on ${SHELF_RACK_LABELS[nextIng.shelf]} and pick ${nextIng.name}.`
        );
      } else {
        workshopVoiceover.speakCustom(
          `${ing.name} added! ${why} All ${recipe.ingredients.length} ingredients are staged—walk to the Central Mixing Bench and tap Mix & Craft ${recipe.remedyName}!`
        );
      }
    },
    []
  );

  const handleToggleBioIngredientModal = useCallback(
    (ingredientId: BioIngredientId) => {
      const sess = bioLabCraftSessionRef.current;
      if (sess.collectedIngredients.includes(ingredientId)) {
        workshopAudio.playPickup();
        updateBioCraftSession((prev) => ({
          ...prev,
          collectedIngredients: prev.collectedIngredients.filter((id) => id !== ingredientId),
        }));
        return;
      }
      const recipe = BIO_RECIPES[sess.recipeType];
      if (recipe.ingredients.includes(ingredientId)) {
        handlePickBioIngredient3D(ingredientId);
        return;
      }
      // Allow testing wrong/extra ingredient inside the modal tray cleanly while still giving audio guidance
      workshopAudio.playPickup();
      const ing = getIngredientById(ingredientId);
      updateBioCraftSession((prev) => ({
        ...prev,
        collectedIngredients: [...prev.collectedIngredients, ingredientId],
      }));
      workshopVoiceover.speakCustom(
        `${ing.name} added to bench, though it is not part of ${recipe.remedyName}.`
      );
    },
    [handlePickBioIngredient3D, updateBioCraftSession]
  );

  const handleMixAtBench3D = useCallback(() => {
    const sess = bioLabCraftSessionRef.current;
    if (isCraftSessionReadyToMix(sess)) {
      workshopAudio.playPourAndBloom();
      handleCraftBioRemedy(sess.recipeType, sess.collectedIngredients, sess.targetPodIndex);
      return;
    }
    const nextReq = getNextRequiredIngredient(sess);
    if (nextReq) {
      const nextIng = getIngredientById(nextReq);
      workshopVoiceover.speakCustom(
        `Pick ${nextIng.name} from the gold orb on ${SHELF_RACK_LABELS[nextIng.shelf]} before mixing!`
      );
    }
  }, [handleCraftBioRemedy]);

  bioIngredientPickHandlerRef.current = handlePickBioIngredient3D;
  bioMixBenchHandlerRef.current = handleMixAtBench3D;

  const handleSelectBioRecipe = useCallback(
    (alertType: BioAlertType) => {
      workshopAudio.playPickup();
      updateBioCraftSession((prev) => ({
        ...prev,
        recipeType: alertType,
        collectedIngredients: [],
      }));
      const recipe = BIO_RECIPES[alertType];
      const firstId = recipe.ingredients[0];
      const firstIng = getIngredientById(firstId);
      workshopVoiceover.speakCustom(
        `Selected ${recipe.remedyName} for ${recipe.alertTitle}. Follow the gold glowing orb on ${SHELF_RACK_LABELS[firstIng.shelf]} to pick ${firstIng.name}!`
      );
    },
    [updateBioCraftSession]
  );

  const handleSelectBioTargetPod = useCallback(
    (podIndex: 0 | 1 | 2 | null) => {
      updateBioCraftSession((prev) => {
        const pod = podIndex !== null ? bioLabStateRef.current.pods[podIndex] : null;
        const nextRecipe = pod?.activeAlert ? pod.activeAlert.alertType : prev.recipeType;
        return {
          recipeType: nextRecipe,
          collectedIngredients: nextRecipe !== prev.recipeType ? [] : prev.collectedIngredients,
          targetPodIndex: podIndex,
        };
      });
    },
    [updateBioCraftSession]
  );

  const handleClearBioCollected = useCallback(() => {
    workshopAudio.playPickup();
    updateBioCraftSession((prev) => ({
      ...prev,
      collectedIngredients: [],
    }));
  }, [updateBioCraftSession]);

  const handleDiscardBioRemedy = useCallback(() => {
    workshopAudio.playPickup();
    updateBioLabState((prev) => ({
      ...prev,
      craftedRemedy: null,
    }));
    setBioLabHudOverride(null);
  }, [updateBioLabState]);

  const handleGoToGardenPod = useCallback((_podIndex: 0 | 1 | 2 | null) => {
    setBioLabOpen(false);
    setElNinoHubOpen(false);
    setCompostModalOpen(false);
    setNowMs(Date.now());
    sceneRef.current?.switchZone('garden', true);
    setRackPanelTab('pods');
    setRackPanelOpen(true);
  }, []);

  const handlePlantPodSeed = useCallback(
    (podIndex: 0 | 1 | 2, cropId: CropId) => {
      const crop = getCropById(cropId);
      const currentProfile = profileRef.current;
      if (!crop || !currentProfile) return;
      const limit = Math.max(1, systemConfigRef.current.compostYieldCycleLimit);
      if (currentProfile.compostYieldsSinceRefresh >= limit) {
        const msg = `Your pods need fresh compost after ${limit} yields! Head to Door 3 Compost first.`;
        setBioLabHudOverride(msg);
        workshopVoiceover.speakCustom(msg);
        return;
      }
      const target = bioLabStateRef.current.pods.find((p) => p.podIndex === podIndex);
      if (!target || !target.structureType || target.cropId !== null) return;
      const now = Date.now();
      updateBioLabState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.podIndex === podIndex
            ? {
                ...p,
                cropId,
                plantedAtMs: now,
                wateredAtMs: now,
                healthPct: 100,
              }
            : p
        ),
      }));
      if (target.structureType === 'vertical') {
        persistProfileUpdate((prev) => {
          const nextVerticalRacks = prev.verticalRacks.map((slot) =>
            slot.slotIndex === podIndex
              ? {
                  ...slot,
                  built: true,
                  towerInstalled: true,
                  builtAtMs: slot.builtAtMs > 0 ? slot.builtAtMs : now,
                  cropId,
                  plantedAtMs: now,
                  wateredAtMs: now,
                }
              : slot
          );
          sceneRef.current?.syncGardenTiers(
            prev.rackSize,
            prev.tiers,
            toResilienceState(prev),
            prev.builtRacks,
            prev.solar,
            nextVerticalRacks
          );
          return { ...prev, verticalRacks: nextVerticalRacks };
        });
      }
      workshopAudio.playPlanting();
      setNowMs(now);
      const msg = `Planted ${crop.name} in Pod ${podIndex + 1} (${STRUCTURE_LABELS[target.structureType]})! Keep water topped up from your JoJo tank.`;
      workshopVoiceover.speakCustom(msg);
    },
    [persistProfileUpdate, updateBioLabState]
  );

  const handleWaterPod = useCallback(
    (podIndex: 0 | 1 | 2) => {
      const currentProfile = profileRef.current;
      if (!currentProfile || currentProfile.jojoLitres < 3) return;
      const target = bioLabStateRef.current.pods.find((p) => p.podIndex === podIndex);
      if (!target || !target.structureType) return;
      const now = Date.now();
      const pumpEff = computeSolarTelemetry(
        currentProfile.solar,
        currentProfile.weatherMode
      ).gardenPumpEfficiencyPct;
      const live = computeTierLiveMetrics(
        gardenPodToTierState(target),
        now,
        currentProfile.weatherMode,
        currentProfile.shadeClothInstalled,
        currentProfile.windbreakInstalled,
        currentProfile.stormBraceInstalled,
        systemConfigRef.current.maxHarvestHoursCap,
        pumpEff
      );
      if (live.waterPct >= 95) return;

      persistProfileUpdate((prev) => {
        const nextVerticalRacks =
          target.structureType === 'vertical'
            ? prev.verticalRacks.map((slot) =>
                slot.slotIndex === podIndex ? { ...slot, wateredAtMs: now } : slot
              )
            : prev.verticalRacks;
        const nextProfile: FarmerProfile = {
          ...prev,
          jojoLitres: Math.max(0, prev.jojoLitres - 3),
          litresSaved: prev.litresSaved + 9,
          verticalRacks: nextVerticalRacks,
        };
        if (target.structureType === 'vertical') {
          sceneRef.current?.syncGardenTiers(
            prev.rackSize,
            prev.tiers,
            toResilienceState(nextProfile),
            prev.builtRacks,
            prev.solar,
            nextVerticalRacks
          );
        }
        return nextProfile;
      });
      updateBioLabState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.podIndex === podIndex ? { ...p, wateredAtMs: now } : p
        ),
      }));
      workshopAudio.playPourAndBloom();
      setNowMs(now);
    },
    [persistProfileUpdate, updateBioLabState]
  );

  const handleApplyPodRemedy = useCallback(
    (podIndex: 0 | 1 | 2) => {
      const remedy = bioLabStateRef.current.craftedRemedy;
      if (!remedy || (remedy.targetPodIndex !== null && remedy.targetPodIndex !== podIndex)) {
        return;
      }
      const now = Date.now();
      const res = applyUnlockedRemedyToPodSlot(
        bioLabStateRef.current.pods,
        podIndex,
        remedy.alertType,
        now
      );
      if (!res.applied) return;
      workshopAudio.playPourAndBloom();
      updateBioLabState((prev) => ({
        ...prev,
        pods: res.updatedPods,
        craftedRemedy: null,
      }));
      setNowMs(now);
      setBioLabHudOverride(res.resolutionMessage);
      workshopVoiceover.speakCustom(res.resolutionMessage);
    },
    [updateBioLabState]
  );

  const handleApplyRemedyToPodSlot = useCallback(
    (podIndex: 0 | 1 | 2, alertType: BioAlertType) => {
      const now = Date.now();
      const res = applyUnlockedRemedyToPodSlot(bioLabStateRef.current.pods, podIndex, alertType, now);
      if (!res.applied) return;
      workshopAudio.playPourAndBloom();
      updateBioLabState((prev) => ({
        ...prev,
        pods: res.updatedPods,
        craftedRemedy:
          prev.craftedRemedy?.alertType === alertType ? null : prev.craftedRemedy,
      }));
      setNowMs(now);
      setBioLabHudOverride(res.resolutionMessage);
      workshopVoiceover.speakCustom(res.resolutionMessage);
    },
    [updateBioLabState]
  );

  const handleApplyRemedyToPvcTier = useCallback(
    (tierIndex: number, alertType: BioAlertType) => {
      const now = Date.now();
      const res = applyRemedyToModuleProtection(
        bioLabStateRef.current.pvcTierProtections,
        tierIndex,
        alertType,
        `Pipe Rack ${tierIndex + 1}`,
        now
      );
      workshopAudio.playPourAndBloom();
      updateBioLabState((prev) => ({
        ...prev,
        pvcTierProtections: res.updated,
        craftedRemedy:
          prev.craftedRemedy?.alertType === alertType ? null : prev.craftedRemedy,
      }));
      if (alertType === 'el_nino_heat') {
        persistProfileUpdate((prev) => ({
          ...prev,
          tiers: prev.tiers.map((t, idx) =>
            idx === tierIndex ? { ...t, wateredAtMs: now } : t
          ),
        }));
      }
      setNowMs(now);
      setBioLabHudOverride(res.resolutionMessage);
      workshopVoiceover.speakCustom(res.resolutionMessage);
    },
    [persistProfileUpdate, updateBioLabState]
  );

  const handleApplyRemedyToVerticalRack = useCallback(
    (slotIndex: VerticalRackSlotIndex, alertType: BioAlertType) => {
      const now = Date.now();
      const res = applyRemedyToModuleProtection(
        bioLabStateRef.current.verticalRackProtections,
        slotIndex,
        alertType,
        `Vertical Bay V${slotIndex + 1}`,
        now
      );
      workshopAudio.playPourAndBloom();
      updateBioLabState((prev) => ({
        ...prev,
        verticalRackProtections: res.updated,
        craftedRemedy:
          prev.craftedRemedy?.alertType === alertType ? null : prev.craftedRemedy,
      }));
      if (alertType === 'el_nino_heat') {
        persistProfileUpdate((prev) => ({
          ...prev,
          verticalRacks: prev.verticalRacks.map((slot) =>
            slot.slotIndex === slotIndex ? { ...slot, wateredAtMs: now } : slot
          ),
        }));
      }
      setNowMs(now);
      setBioLabHudOverride(res.resolutionMessage);
      workshopVoiceover.speakCustom(res.resolutionMessage);
    },
    [persistProfileUpdate, updateBioLabState]
  );

  const handleHarvestPod = useCallback(
    (podIndex: 0 | 1 | 2) => {
      if (harvestInFlightPodsRef.current.has(podIndex)) return;
      harvestInFlightPodsRef.current.add(podIndex);
      try {
        const now = Date.now();
        const currentProfile = profileRef.current;
        if (!currentProfile) return;
        const target = bioLabStateRef.current.pods.find((p) => p.podIndex === podIndex);
        if (!target || !target.structureType || !target.cropId) return;
        const crop = getCropById(target.cropId);
        if (!crop) return;

        const maxCap = systemConfigRef.current.maxHarvestHoursCap;
        const pumpEff = computeSolarTelemetry(
          currentProfile.solar,
          currentProfile.weatherMode
        ).gardenPumpEfficiencyPct;
        const live = computeTierLiveMetrics(
          gardenPodToTierState(target),
          now,
          currentProfile.weatherMode,
          currentProfile.shadeClothInstalled,
          currentProfile.windbreakInstalled,
          currentProfile.stormBraceInstalled,
          maxCap,
          pumpEff
        );
        if (!live.harvestReady) return;

        const limit = Math.max(1, systemConfigRef.current.compostYieldCycleLimit);
        const solarDustLimit = Math.max(1, systemConfigRef.current.solarDustYieldTriggerLimit);
        const compEnabled = systemConfigRef.current.competitionTimerEnabled;
        const startMs = competitionStartRef.current;
        const elapsed = compEnabled && startMs !== null ? Math.max(500, now - startMs) : null;

        const servingsGain = crop.servingsPerHarvest + target.yieldBoostServings;
        const yieldQty = Math.max(1, Math.min(8, Math.round(servingsGain / 2)));

        let updatedSnapshot: FarmerProfile | null = null;
        let triggeredSolarDust = false;
        let nextYieldCount = 0;

        persistProfileUpdate((prev) => {
          const nextSolarYields = Math.min(50, prev.solar.yieldsSinceClean + 1);
          const shouldTriggerDust = prev.solar.step >= 3 && nextSolarYields >= solarDustLimit;
          triggeredSolarDust = shouldTriggerDust;
          const nextSolar: SolarProgressState = {
            ...prev.solar,
            yieldsSinceClean: nextSolarYields,
            dustLevel: shouldTriggerDust ? 100 : prev.solar.dustLevel,
          };
          const nextBest =
            elapsed !== null
              ? prev.bestCompetitionMs == null
                ? elapsed
                : Math.min(prev.bestCompetitionMs, elapsed)
              : prev.bestCompetitionMs ?? null;
          nextYieldCount = Math.min(50, prev.compostYieldsSinceRefresh + 1);
          const nextVerticalRacks =
            target.structureType === 'vertical'
              ? prev.verticalRacks.map((slot) =>
                  slot.slotIndex === podIndex
                    ? { ...slot, cropId: null, plantedAtMs: null, wateredAtMs: now }
                    : slot
                )
              : prev.verticalRacks;
          updatedSnapshot = {
            ...prev,
            totalHarvestedCount: prev.totalHarvestedCount + 1,
            foodServings: prev.foodServings + servingsGain,
            compostYieldsSinceRefresh: nextYieldCount,
            bestCompetitionMs: nextBest,
            solar: nextSolar,
            verticalRacks: nextVerticalRacks,
          };
          if (target.structureType === 'vertical') {
            sceneRef.current?.syncGardenTiers(
              prev.rackSize,
              prev.tiers,
              toResilienceState(updatedSnapshot),
              prev.builtRacks,
              nextSolar,
              nextVerticalRacks
            );
          }
          return updatedSnapshot;
        });

        updateBioLabState((prev) => ({
          ...prev,
          pods: prev.pods.map((p) =>
            p.podIndex === podIndex
              ? {
                  ...p,
                  cropId: null,
                  plantedAtMs: null,
                  wateredAtMs: now,
                  yieldBoostServings: 0,
                  activeAlert: null,
                }
              : p
          ),
        }));

        if (!updatedSnapshot) return;
        workshopAudio.playPourAndBloom();
        const savedSnapshot: FarmerProfile = updatedSnapshot;

        void recordStudentHarvest({
          profile: savedSnapshot,
          itemTitle: crop.name,
          category: 'harvest_produce',
          quantity: yieldQty,
          growId: `${savedSnapshot.farmerKey.slice(0, 24)}_pod_${podIndex}`,
        }).catch((err) => {
          console.error('Failed to record Garden Pod harvest to Produce Store:', err);
        });

        if (elapsed !== null) {
          void recordCompetitionRun({
            profile: savedSnapshot,
            elapsedMs: elapsed,
            milestoneLabel: `Pod Harvest: ${crop.shortLabel}`,
          }).catch((err) => {
            console.error('Failed to record pod harvest competition run:', err);
          });
        }

        const msg = triggeredSolarDust
          ? `Harvested +${servingsGain} servings from Pod ${podIndex + 1}! Solar panels need wiping in Door 4 Solar Lab.`
          : nextYieldCount >= limit
            ? `Harvested +${servingsGain} servings from Pod ${podIndex + 1}! Refresh compost in Door 3 before replanting.`
            : `Great harvest (+${servingsGain} servings) from Pod ${podIndex + 1}! Produce is live in the Store for Parent Portal & Pet Sanctuary.`;
        setBioLabHudOverride(msg);
        workshopVoiceover.speakCustom(msg);
        if (triggeredSolarDust) {
          void pwa.showSystemNotification({
            title: 'Emberward · Solar Efficiency Dropping',
            body: 'Dust built up on your Room 4 Solar Lab panels. Tap to clean and restore pump power.',
            zone: 'solar',
            tag: 'solar-dust',
          });
        }
      } finally {
        harvestInFlightPodsRef.current.delete(podIndex);
      }
    },
    [persistProfileUpdate, updateBioLabState, pwa.showSystemNotification]
  );

  const handleClearPod = useCallback(
    (podIndex: 0 | 1 | 2) => {
      const existingPod = bioLabStateRef.current.pods[podIndex];
      workshopAudio.playPickup();
      updateBioLabState((prev) => ({
        ...prev,
        pods: prev.pods.map((p) =>
          p.podIndex === podIndex ? createEmptyGardenPod(podIndex) : p
        ),
        craftedRemedy:
          prev.craftedRemedy && prev.craftedRemedy.targetPodIndex === podIndex
            ? null
            : prev.craftedRemedy,
      }));
      if (existingPod?.structureType === 'vertical') {
        persistProfileUpdate((prev) => {
          const nextVerticalRacks = prev.verticalRacks.map((slot) =>
            slot.slotIndex === podIndex
              ? createEmptyVerticalRackSlot(podIndex, prev.farmerName || 'Farmer')
              : slot
          );
          sceneRef.current?.syncGardenTiers(
            prev.rackSize,
            prev.tiers,
            toResilienceState(prev),
            prev.builtRacks,
            prev.solar,
            nextVerticalRacks
          );
          return { ...prev, verticalRacks: nextVerticalRacks };
        });
      }
      workshopVoiceover.speakCustom(`Pod ${podIndex + 1} cleared and open for a new Kitchen build!`);
    },
    [persistProfileUpdate, updateBioLabState]
  );

  const currentStep = getBuildStepDef(hudState.stepId, hudState.kitchenBuildOption);
  const isKitchenComplete = hudState.activeZone === 'kitchen' && hudState.stepId === 'COMPLETE';
  const isRoom1Finished =
    farmerProfile?.kitchenStep === 'COMPLETE' || hudState.stepId === 'COMPLETE';
  const hasReadyPipe = isRoom1Finished && hudState.kitchenBuildOption === 'horizontal';
  const hasReadyTower = isRoom1Finished && hudState.kitchenBuildOption === 'tower';
  const isDoorTarget =
    (hudState.activeZone === 'garden' &&
      (hudState.gardenTarget === 'kitchen_door' ||
        hudState.gardenTarget === 'compost_door' ||
        hudState.gardenTarget === 'solar_door' ||
        hudState.gardenTarget === 'biolab_door')) ||
    (hudState.activeZone === 'compost' &&
      (hudState.compostTarget === 'garden_door' ||
        hudState.compostTarget === 'kitchen_door' ||
        hudState.compostTarget === 'solar_door' ||
        hudState.compostTarget === 'biolab_door')) ||
    (hudState.activeZone === 'solar' &&
      (hudState.solarTarget === 'kitchen_door' ||
        hudState.solarTarget === 'garden_door' ||
        hudState.solarTarget === 'biolab_door')) ||
    (hudState.activeZone === 'biolab' &&
      (hudState.bioLabTarget === 'kitchen_door' ||
        hudState.bioLabTarget === 'garden_door' ||
        hudState.bioLabTarget === 'compost_door'));

  const dualActionLabel =
    hudState.activeZone === 'garden'
      ? hudState.gardenTarget === 'biolab_door'
        ? 'Walk Through → Door 5 Bio Lab'
        : hudState.gardenTarget === 'solar_door'
          ? 'Walk Through → Door 4 Solar Lab'
          : hudState.gardenTarget === 'compost_door'
            ? 'Walk Through → Door 3 Compost'
            : hudState.gardenTarget === 'kitchen_door'
              ? 'Walk Through → Door 1 Kitchen'
              : hudState.gardenTarget === 'jojo'
                ? 'JoJo Rain Tank'
                : hudState.gardenTarget === 'weather'
                  ? 'El Niño Forecast'
                  : hudState.targetLabel
      : hudState.activeZone === 'compost' ||
          hudState.activeZone === 'solar' ||
          hudState.activeZone === 'biolab'
        ? hudState.targetLabel
        : currentStep.actionLabel;

  const dualTargetLabel =
    hudState.activeZone === 'garden'
      ? hudState.gardenTarget === 'compost_door' ||
        hudState.gardenTarget === 'kitchen_door' ||
        hudState.gardenTarget === 'solar_door' ||
        hudState.gardenTarget === 'biolab_door'
        ? dualActionLabel
        : (hudState.verticalRackBuildSession &&
              hudState.verticalRackBuildSession.activeSlotIndex !== null) ||
            (hudState.rackBuildSession && hudState.rackBuildSession.activeRackIndex !== null)
          ? hudState.targetLabel
          : 'Walk to Racks, JoJo or Doors'
      : hudState.targetLabel;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#181c20]">
      {/* 3D WebGL Kitchen Fabrication Workshop & Outdoor Garden Yard */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Dual-Touch Virtual Thumbstick + Independent Touch-Drag Camera Look */}
      {farmerProfile && (
        <>
          <DualTouchControls
            onMoveInput={handleMoveInput}
            onLookDelta={handleLookDelta}
            onTapViewport={handleTapViewport}
            onActionStart={handleActionStart}
            onActionEnd={handleActionEnd}
            actionLabel={dualActionLabel}
            targetLabel={dualTargetLabel}
            inRange={hudState.inRange}
            isBusy={hudState.isBusy}
            isComplete={isKitchenComplete}
            isDoorTarget={isDoorTarget}
            manualAimMode={hudState.manualAimMode}
            reticleAligned={hudState.reticleAligned}
            subProgress={hudState.subProgress}
            completedSubSteps={hudState.completedSubSteps}
            totalSubSteps={hudState.totalSubSteps}
          />

          <WorkshopHud
            hudState={hudState}
            gradeTier={gradeTier}
            muted={muted}
            farmerName={farmerProfile.farmerName}
            readyPipeCount={isRoom1Finished ? 1 : 0}
            jojoLitres={farmerProfile.jojoLitres}
            weatherMode={farmerProfile.weatherMode}
            shadeClothInstalled={farmerProfile.shadeClothInstalled}
            windbreakInstalled={farmerProfile.windbreakInstalled}
            stormBraceInstalled={farmerProfile.stormBraceInstalled}
            tiers={farmerProfile.tiers}
            rackSize={farmerProfile.rackSize}
            builtRacksCount={farmerProfile.builtRacks.filter((b) => b.rackIndex < farmerProfile.rackSize).length}
            verticalRacks={farmerProfile.verticalRacks}
            ecoBuilderPoints={farmerProfile.ecoBuilderPoints}
            door3={farmerProfile.door3}
            compostYieldsSinceRefresh={farmerProfile.compostYieldsSinceRefresh}
            compostYieldCycleLimit={systemConfig.compostYieldCycleLimit}
            solar={farmerProfile.solar}
            solarPumpEfficiencyPct={solarTelemetry.gardenPumpEfficiencyPct}
            maxHarvestHoursCap={systemConfig.maxHarvestHoursCap}
            competitionTimerEnabled={systemConfig.competitionTimerEnabled}
            competitionElapsedMs={competitionElapsedMs}
            bestCompetitionMs={farmerProfile.bestCompetitionMs ?? null}
            adminDocCount={adminDocs.length}
            nowMs={nowMs}
            rackDropdownOpen={rackDropdownOpen}
            compostDropdownOpen={compostDropdownOpen}
            onToggleRackDropdown={() => {
              setNowMs(Date.now());
              setRackDropdownOpen((v) => !v);
            }}
            onToggleCompostDropdown={() => setCompostDropdownOpen((v) => !v)}
            onSelectGrade={handleSelectGrade}
            onSelectKitchenBuildOption={handleSelectKitchenBuildOption}
            onSwitchZone={handleSwitchZone}
            onReplayVoiceover={handleReplayVoiceover}
            onToggleMute={handleToggleMute}
            onToggleCutaway={handleToggleCutaway}
            onReset={handleReset}
            onOpenWickExplainer={() => setWickModalOpen(true)}
            onOpenRackManager={(initialTab?: 'pods' | 'horizontal' | 'vertical') => {
              setNowMs(Date.now());
              setElNinoHubOpen(false);
              setBioLabOpen(false);
              setRackPanelTab(
                initialTab === 'vertical'
                  ? 'vertical'
                  : initialTab === 'horizontal'
                    ? 'horizontal'
                    : 'pods'
              );
              setRackPanelOpen(true);
            }}
            onOpenRackWorkbench={() => handleOpenRackWorkbench()}
            onOpenVerticalRackWorkbench={() => handleOpenVerticalRackWorkbench()}
            onOpenElNinoHub={() => {
              setRackPanelOpen(false);
              setElNinoHubOpen(true);
            }}
            onOpenCompostStation={(workstation?: 1 | 2 | 3) => {
              setCompostModalTab(workstation);
              setCompostModalOpen(true);
            }}
            onOpenAdminDocs={() => setDocsModalOpen(true)}
            gardenPods={bioLabState.pods}
            craftedRemedy={bioLabState.craftedRemedy}
            bioLabUnlockedRemedies={bioLabState.unlockedRemedies}
            bioLabOpen={bioLabOpen}
            onOpenBioLab={handleOpenBioLab}
            crisisStatus={crisisStatus}
            onTriggerTestAlert={handleTriggerTestAlert}
            profESpeaking={voiceover.speaking}
            leaderboardOpen={leaderboardOpen}
            onToggleLeaderboard={() => setLeaderboardOpen((v) => !v)}
            pwaCanInstall={pwa.canPromptInstall}
            pwaIsStandalone={pwa.isStandalone}
            pwaIsIos={pwa.isIos}
            pwaIsOnline={pwa.isOnline}
            pwaNotificationPermission={pwa.notificationPermission}
            onOpenPwaPrompt={() => {
              setPwaPromptDismissed(false);
              saveInstallBannerDismissed(false);
              setPwaPromptForcedOpen((v) => !v);
            }}
            earnedBadgeCount={badgePortfolio.earnedCount}
            totalBadgeCount={badgePortfolio.totalCoreCount}
            onOpenBadges={() => badgePortfolio.openPortfolio()}
            onLogout={handleLogout}
          />

          {/* Room 4: Solar & PVC Workshop Interactive Controls (Vocal-Only Coaching) */}
          {hudState.activeZone === 'solar' && (
            <SolarWorkshopPanel
              solar={farmerProfile.solar}
              weatherMode={farmerProfile.weatherMode}
              solarTarget={hudState.solarTarget}
              onSnapFramePart={handleSnapSolarFramePart}
              onSnapPanelPart={handleSnapSolarPanelPart}
              onSetWiringMode={handleSetSolarWiringMode}
              onAdvanceWiringStage={handleAdvanceSolarWiring}
              onSetAngles={handleSetSolarAngles}
              onWashPanels={handleWashSolarPanels}
              onSpeakGuide={() => workshopVoiceover.speakSolarStep(farmerProfile.solar.step)}
            />
          )}

          {/* Compact Non-Blocking Quick-Pick Bar for Door 3 3D Selection Steps */}
          {hudState.activeZone === 'compost' && !hudState.isBusy && (
            <>
              {hudState.compostTarget === 'drip_bench' && farmerProfile.door3.dripStep === 0 && (
                <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,36rem)] sm:w-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-slate-950/90 border border-sky-500/45 px-2.5 py-1.5 shadow-lg">
                  <span className="text-[11px] font-mono text-sky-300 px-1">Pick 2L Bottle:</span>
                  {DRIP_BOTTLE_OPTIONS.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => sceneRef.current?.selectDoor3Bottle(b.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-sky-700 text-white border border-slate-700 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      {b.badgeText}
                    </button>
                  ))}
                </div>
              )}

              {hudState.compostTarget === 'compost_bay' && farmerProfile.door3.compostStep === 0 && (
                <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,36rem)] sm:w-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-slate-950/90 border border-emerald-500/45 px-2.5 py-1.5 shadow-lg">
                  <span className="text-[11px] font-mono text-emerald-300 px-1">Pick Container:</span>
                  {COMPOST_CONTAINER_OPTIONS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => sceneRef.current?.selectDoor3Container(c.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-emerald-700 text-white border border-slate-700 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              )}

              {hudState.compostTarget === 'compost_bay' &&
                farmerProfile.door3.compostStep >= 6 &&
                farmerProfile.compostYieldsSinceRefresh >= systemConfig.compostYieldCycleLimit && (
                  <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,36rem)] sm:w-auto flex flex-wrap items-center justify-center gap-2 rounded-xl bg-amber-950/95 border border-amber-400 px-3 py-2 shadow-lg">
                    <span className="text-xs font-semibold text-amber-200">
                      Rack compost depleted after {systemConfig.compostYieldCycleLimit} yields!
                    </span>
                    <button
                      type="button"
                      onClick={handleStartFreshCompostCycle}
                      className="px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                    >
                      Bring Fresh Compost In
                    </button>
                  </div>
                )}

              {hudState.compostTarget === 'mulch_bench' && farmerProfile.door3.mulchStep === 0 && (
                <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,36rem)] sm:w-auto flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-slate-950/90 border border-amber-500/45 px-2.5 py-1.5 shadow-lg">
                  <span className="text-[11px] font-mono text-amber-300 px-1">Pick Shield:</span>
                  {MULCH_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => sceneRef.current?.selectDoor3Mulch(m.id)}
                      className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-amber-700 text-white border border-slate-700 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      {m.id === 'cardboard' ? 'Cardboard' : 'Newspaper'}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          {/* Compact Non-Blocking 3D Garden Rack Assembly & Drill Bar */}
          {hudState.activeZone === 'garden' &&
            !hudState.isBusy &&
            !rackPanelOpen &&
            !elNinoHubOpen &&
            hudState.rackBuildSession &&
            hudState.rackBuildSession.activeRackIndex !== null && (() => {
              const sess = hudState.rackBuildSession!;
              const rackIdx = sess.activeRackIndex!;
              const selectedMat = getRackMaterialById(sess.materialId);
              const drainsDoneCount = sess.drainsDone.filter(Boolean).length;
              const isDoorTargetActive =
                hudState.gardenTarget === 'kitchen_door' ||
                hudState.gardenTarget === 'compost_door' ||
                hudState.gardenTarget === 'solar_door';
              if (
                isDoorTargetActive ||
                (hudState.gardenTarget === 'vertical_racks' && sess.step === 1)
              ) {
                return null;
              }

              if (sess.step === 1) {
                const coopPresets = Array.from(
                  new Set([farmerProfile.farmerName, 'Teammate 2', 'Teammate 3'])
                );
                return (
                  <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,44rem)] rounded-2xl bg-slate-950/92 border border-amber-500/45 px-3 py-2.5 shadow-2xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-amber-300 uppercase">
                          3D Rack {rackIdx + 1}/{farmerProfile.rackSize} · Step 1/5 Material
                        </span>
                        <div className="flex items-center gap-1">
                          {coopPresets.map((name) => (
                            <button
                              key={name}
                              type="button"
                              onClick={() => setRackBuilderName(name)}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer whitespace-nowrap shrink-0 ${
                                rackBuilderName === name
                                  ? 'bg-emerald-600 text-white border-emerald-400'
                                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                              }`}
                            >
                              {name}
                            </button>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => sceneRef.current?.quickBuildActiveRack()}
                        className="text-[11px] font-mono text-slate-400 hover:text-amber-300 underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Quick-Build / Demo Skip
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {RACK_MATERIAL_CATALOG.map((mat) => {
                        const active = sess.materialId === mat.id;
                        const recyclable = mat.category === 'recyclable';
                        return (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() => sceneRef.current?.set3DRackBuildMaterial(mat.id)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? recyclable
                                  ? 'bg-emerald-600 text-white border-emerald-300'
                                  : 'bg-sky-600 text-white border-sky-300'
                                : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-slate-500'
                            }`}
                          >
                            {mat.shortName}
                            {recyclable ? ` +${mat.ecoPoints}` : ''}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[11px]">
                      <div className="text-slate-300 leading-snug min-w-0 flex-1">
                        <span className={selectedMat.category === 'recyclable' ? 'text-emerald-300 font-semibold' : 'text-sky-300 font-semibold'}>
                          {selectedMat.name}:
                        </span>{' '}
                        {selectedMat.sustainabilityTip} ·{' '}
                        <span className="text-slate-400">{selectedMat.costSavingTip}</span> ·{' '}
                        <span className="text-amber-200/90">{selectedMat.durabilityTip}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => sceneRef.current?.begin3DRackAssemblyStep2()}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Start 3D Build →
                      </button>
                    </div>
                  </div>
                );
              }

              if (sess.step === 5) {
                return (
                  <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,38rem)] sm:w-auto flex flex-wrap items-center justify-center gap-3 rounded-xl bg-slate-950/92 border border-emerald-400 px-3.5 py-2 shadow-2xl">
                    <div className="text-xs text-slate-100">
                      <span className="font-mono font-bold text-emerald-300">
                        Rack {rackIdx + 1}/{farmerProfile.rackSize} Complete ·
                      </span>{' '}
                      <span>{selectedMat.shortName}</span>
                      {selectedMat.category === 'recyclable' && (
                        <span className="text-emerald-300 font-mono font-bold ml-1.5">
                          +{selectedMat.ecoPoints} Eco-Builder pts
                        </span>
                      )}
                      <span className="text-slate-400 ml-1.5">by {rackBuilderName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => sceneRef.current?.confirmCurrentRackPlacement()}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Confirm &amp; Place Rack {rackIdx + 1}
                    </button>
                  </div>
                );
              }

              const stepInstruction =
                sess.step === 2
                  ? `Step 2/5 Uprights (${sess.uprightsDone.filter(Boolean).length}/2): Aim crosshair at yellow rings & hold E / Action`
                  : sess.step === 3
                    ? `Step 3/5 Cross Slats (${sess.slatsDone.filter(Boolean).length}/3): Aim crosshair at front slat rings & hold E / Action`
                    : drainsDoneCount < 4
                      ? `Step 4/5 3D Cordless Drill (${drainsDoneCount}/4 Holes): Aim at yellow marks & hold E / Action`
                      : `Step 4/5 Waterproof Liner (0/1): Aim at center mark & hold E / Action`;

              return (
                <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2.5 rounded-xl bg-slate-950/90 border border-amber-400/55 px-3 py-1.5 shadow-lg max-w-[92vw]">
                  <span className="text-xs font-semibold text-amber-100 tabular-nums">
                    Rack {rackIdx + 1}/{farmerProfile.rackSize} · {stepInstruction}
                  </span>
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.quickBuildActiveRack()}
                    className="text-[11px] font-mono text-slate-400 hover:text-amber-300 underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Demo Skip
                  </button>
                </div>
              );
            })()}

          {/* Compact Non-Blocking 3D Vertical Tower 3-Rack Assembly & Drill Bar */}
          {hudState.activeZone === 'garden' &&
            !hudState.isBusy &&
            !rackPanelOpen &&
            !elNinoHubOpen &&
            hudState.verticalRackBuildSession &&
            hudState.verticalRackBuildSession.activeSlotIndex !== null && (() => {
              const vsess = hudState.verticalRackBuildSession!;
              const slotIdx = vsess.activeSlotIndex!;
              const selectedMat = getRackMaterialById(vsess.materialId);
              const baseDoneCount = vsess.baseRailsDone.filter(Boolean).length;
              const collarDoneCount = vsess.collarBracesDone.filter(Boolean).length;
              const anchorsDoneCount = vsess.anchorsDone.filter(Boolean).length;
              const isDoorTargetActive =
                hudState.gardenTarget === 'kitchen_door' ||
                hudState.gardenTarget === 'compost_door' ||
                hudState.gardenTarget === 'solar_door';
              if (isDoorTargetActive) return null;

              if (vsess.step === 1) {
                const coopPresets = Array.from(
                  new Set([farmerProfile.farmerName, 'Teammate 2', 'Teammate 3'])
                );
                return (
                  <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,44rem)] rounded-2xl bg-slate-950/92 border border-emerald-500/55 px-3 py-2.5 shadow-2xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-emerald-300 uppercase">
                          3D Vertical Rack V{slotIdx + 1}/3 · Step 1/5 Material
                        </span>
                        <div className="flex items-center gap-1">
                          {coopPresets.map((name) => (
                            <button
                              key={name}
                              type="button"
                              onClick={() => setRackBuilderName(name)}
                              className={`px-2 py-0.5 rounded-md text-[11px] font-semibold border cursor-pointer whitespace-nowrap shrink-0 ${
                                rackBuilderName === name
                                  ? 'bg-emerald-600 text-white border-emerald-400'
                                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white'
                              }`}
                            >
                              {name}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => sceneRef.current?.quickBuildActiveVerticalRack()}
                          className="text-[11px] font-mono text-slate-400 hover:text-amber-300 underline cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Quick-Build / Demo Skip
                        </button>
                        <button
                          type="button"
                          onClick={() => sceneRef.current?.cancel3DVerticalRackBuild()}
                          className="text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {RACK_MATERIAL_CATALOG.map((mat) => {
                        const active = vsess.materialId === mat.id;
                        const recyclable = mat.category === 'recyclable';
                        return (
                          <button
                            key={mat.id}
                            type="button"
                            onClick={() => sceneRef.current?.set3DVerticalRackMaterial(mat.id)}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                              active
                                ? recyclable
                                  ? 'bg-emerald-600 text-white border-emerald-300'
                                  : 'bg-sky-600 text-white border-sky-300'
                                : 'bg-slate-900 text-slate-200 border-slate-700 hover:border-slate-500'
                            }`}
                          >
                            {mat.shortName}
                            {recyclable ? ` +${mat.ecoPoints}` : ''}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[11px]">
                      <div className="text-slate-300 leading-snug min-w-0 flex-1">
                        <span className={selectedMat.category === 'recyclable' ? 'text-emerald-300 font-semibold' : 'text-sky-300 font-semibold'}>
                          {selectedMat.name}:
                        </span>{' '}
                        {selectedMat.sustainabilityTip} ·{' '}
                        <span className="text-slate-400">{selectedMat.costSavingTip}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => sceneRef.current?.begin3DVerticalRackAssemblyStep2()}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Start 3D Build →
                      </button>
                    </div>
                  </div>
                );
              }

              if (vsess.step === 5) {
                return (
                  <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,38rem)] sm:w-auto flex flex-wrap items-center justify-center gap-3 rounded-xl bg-slate-950/92 border border-emerald-400 px-3.5 py-2 shadow-2xl">
                    <div className="text-xs text-slate-100">
                      <span className="font-mono font-bold text-emerald-300">
                        Vertical Rack V{slotIdx + 1}/3 Complete ·
                      </span>{' '}
                      <span>{selectedMat.shortName}</span>
                      {selectedMat.category === 'recyclable' && (
                        <span className="text-emerald-300 font-mono font-bold ml-1.5">
                          +{selectedMat.ecoPoints} Eco-Builder pts
                        </span>
                      )}
                      <span className="text-slate-400 ml-1.5">by {rackBuilderName}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => sceneRef.current?.confirmCurrentVerticalRackPlacement()}
                      className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Confirm &amp; Place Vertical Rack V{slotIdx + 1}
                    </button>
                  </div>
                );
              }

              const stepInstruction =
                vsess.step === 2
                  ? `Step 2/5 Base Rails (${baseDoneCount}/2): Aim crosshair at yellow bolts & hold E / Action`
                  : vsess.step === 3
                    ? `Step 3/5 Collar Braces (${collarDoneCount}/2): Aim crosshair at collar rings & hold E / Action`
                    : anchorsDoneCount < 2
                      ? `Step 4/5 Anchor Bolts (${anchorsDoneCount}/2): Aim & hold E / Action to drill`
                      : `Step 4/5 Sump Tray (0/1): Aim at base tray mark & hold E / Action`;

              return (
                <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2.5 rounded-xl bg-slate-950/90 border border-emerald-400/55 px-3 py-1.5 shadow-lg max-w-[92vw]">
                  <span className="text-xs font-semibold text-emerald-100 tabular-nums">
                    Vertical Rack V{slotIdx + 1}/3 · {stepInstruction}
                  </span>
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.quickBuildActiveVerticalRack()}
                    className="text-[11px] font-mono text-slate-400 hover:text-amber-300 underline cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Demo Skip
                  </button>
                  <button
                    type="button"
                    onClick={() => sceneRef.current?.cancel3DVerticalRackBuild()}
                    className="text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Cancel
                  </button>
                </div>
              );
            })()}

          {/* Compact Non-Blocking 3D Bio Lab Step-by-Step Glowing Orb Guide Bar */}
          {hudState.activeZone === 'biolab' &&
            !bioLabOpen &&
            !rackPanelOpen &&
            !elNinoHubOpen &&
            !compostModalOpen && (() => {
              const sess = bioLabCraftSession;
              const recipe = BIO_RECIPES[sess.recipeType];
              const nextReq = getNextRequiredIngredient(sess);
              const nextIng = nextReq ? getIngredientById(nextReq) : null;
              const readyMix = isCraftSessionReadyToMix(sess);
              const doneCount = recipe.ingredients.filter((id) =>
                sess.collectedIngredients.includes(id)
              ).length;
              const isDoorActive =
                hudState.bioLabTarget === 'kitchen_door' ||
                hudState.bioLabTarget === 'garden_door' ||
                hudState.bioLabTarget === 'compost_door';
              if (isDoorActive) return null;

              return (
                <div className="fixed bottom-28 sm:bottom-24 left-1/2 -translate-x-1/2 z-20 w-[min(94vw,46rem)] rounded-2xl bg-slate-950/92 border border-teal-400/50 px-3 py-2.5 shadow-2xl space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <FlaskConical className="w-3.5 h-3.5 text-teal-300 shrink-0" />
                      <span className="font-mono font-bold text-teal-300 uppercase">
                        Bio Lab Step {Math.min(recipe.ingredients.length, doneCount + (readyMix ? 0 : 1))}/
                        {recipe.ingredients.length}
                      </span>
                      <span className="text-slate-300 truncate">
                        · {recipe.alertTitle} → <strong className="text-white">{recipe.remedyName}</strong>
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {sess.collectedIngredients.length > 0 && (
                        <button
                          type="button"
                          onClick={handleClearBioCollected}
                          className="inline-flex items-center gap-1 text-[11px] font-mono text-slate-400 hover:text-white cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={handleOpenBioLab}
                        className="text-[11px] font-mono text-teal-300 hover:text-white underline cursor-pointer"
                      >
                        Full Bench
                      </button>
                    </div>
                  </div>

                  {/* Quick Formula Selector */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(Object.keys(BIO_RECIPES) as BioAlertType[]).map((rType) => {
                      const r = BIO_RECIPES[rType];
                      const active = sess.recipeType === rType;
                      const unlocked = bioLabState.unlockedRemedies.includes(rType);
                      return (
                        <button
                          key={rType}
                          type="button"
                          onClick={() => handleSelectBioRecipe(rType)}
                          className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? 'bg-teal-600/35 border-teal-400 text-white'
                              : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <span>{r.alertTitle}</span>
                          {unlocked && <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />}
                        </button>
                      );
                    })}
                  </div>

                  {/* Required Ingredients Progress Chips */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {recipe.ingredients.map((id) => {
                      const ing = getIngredientById(id);
                      const collected = sess.collectedIngredients.includes(id);
                      const isNext = id === nextReq;
                      return (
                        <span
                          key={id}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                            collected
                              ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                              : isNext
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                                : 'bg-slate-900 border-slate-700 text-slate-400'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: isNext ? '#facc15' : ing.swatchHex }}
                          />
                          <span>
                            {collected ? '✓ ' : isNext ? '★ ' : ''}
                            {ing.name}
                          </span>
                        </span>
                      );
                    })}
                  </div>

                  {/* Live Action Direction */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-800/80 text-[11px]">
                    <span className="text-slate-200 leading-snug">
                      {nextIng ? (
                        <>
                          <span className="text-amber-300 font-bold">Gold Orb:</span>{' '}
                          Walk to <span className="text-teal-300 font-semibold">{SHELF_RACK_LABELS[nextIng.shelf]}</span> and tap or press <span className="font-mono text-white">E</span> on{' '}
                          <span className="font-bold text-white">{nextIng.name}</span>.
                        </>
                      ) : (
                        <>
                          <span className="text-emerald-300 font-bold">All staged!</span>{' '}
                          Walk to the Central Mixing Bench or click Mix &amp; Craft below.
                        </>
                      )}
                    </span>

                    {readyMix && (
                      <button
                        type="button"
                        onClick={handleMixAtBench3D}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Beaker className="w-3.5 h-3.5" />
                        <span>Mix &amp; Craft {recipe.remedyName}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

          {/* Automated El Niño Weather Alert Banner (Non-Blocking HUD Strip) */}
          {weatherAlertBanner &&
            !bioLabOpen &&
            !rackPanelOpen &&
            !elNinoHubOpen &&
            !compostModalOpen && (() => {
              const Icon =
                weatherAlertBanner.mode === 'rain_storm'
                  ? CloudLightning
                  : weatherAlertBanner.mode === 'windy'
                    ? Wind
                    : weatherAlertBanner.mode === 'heatwave' ||
                        weatherAlertBanner.mode === 'elnino_watch'
                      ? Flame
                      : Sun;
              const isSevere = weatherAlertBanner.mode !== 'normal';
              return (
                <div
                  className={`fixed top-44 sm:top-28 left-1/2 -translate-x-1/2 z-30 w-[min(94vw,42rem)] rounded-xl border px-3 py-2 shadow-2xl flex flex-wrap items-center justify-between gap-2 ${
                    isSevere
                      ? 'bg-amber-950/95 border-amber-400 text-amber-50'
                      : 'bg-slate-950/95 border-sky-400/60 text-sky-50'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0 flex-1">
                    <Icon
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        isSevere ? 'text-amber-300' : 'text-sky-300'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono font-bold uppercase tracking-wider text-amber-300 truncate">
                        {weatherAlertBanner.title}
                      </div>
                      <p className="text-xs leading-snug text-slate-100">
                        {weatherAlertBanner.body}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setWeatherAlertBanner(null);
                        handleSwitchZone('garden');
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      Check 2 Garden
                    </button>
                    {weatherAlertBanner.bioAlertType && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetAlert = weatherAlertBanner.bioAlertType!;
                          if (bioLabCraftSessionRef.current.collectedIngredients.length === 0) {
                            updateBioCraftSession((prev) => ({
                              ...prev,
                              recipeType: targetAlert,
                            }));
                          }
                          setWeatherAlertBanner(null);
                          handleSwitchZone('biolab');
                        }}
                        className="px-2.5 py-1 rounded-lg bg-teal-400 hover:bg-teal-300 text-slate-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                      >
                        Go 5 Bio Lab
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setWeatherAlertBanner(null)}
                      aria-label="Dismiss weather alert"
                      className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
        </>
      )}

      {/* Session Restore Backdrop */}
      {sessionRestoring && !farmerProfile && !parentProfile && !adminProfile && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 flex items-center justify-center p-4">
          <div className="rounded-2xl bg-slate-950 border border-emerald-500/40 px-6 py-5 text-center shadow-2xl">
            <div className="text-sm font-semibold text-white">Restoring your workshop session...</div>
            <div className="mt-1 text-xs text-slate-400">Syncing saved progress with Firebase</div>
          </div>
        </div>
      )}

      {/* Split Login Overlay for Students, Parents / Sponsors, and Admin */}
      {!sessionRestoring && !farmerProfile && !parentProfile && !adminProfile && (
        <FarmerLoginOverlay
          onStudentLogin={handleStudentLogin}
          onStudentEmailAuth={handleStudentEmailAuth}
          onParentLogin={handleParentLogin}
          onParentEmailAuth={handleParentEmailAuth}
          onAdminLogin={handleAdminLogin}
          onAdminEmailAuth={handleAdminEmailAuth}
          onSendPasswordReset={handleSendPasswordReset}
          loading={loginLoading}
          errorMsg={loginError}
          onClearError={() => setLoginError(null)}
        />
      )}

      {/* Isolated Parent / Sponsor Portal */}
      {parentProfile && (
        <ParentPortal
          profile={parentProfile}
          sponsorSlots={sponsorSlots}
          onLogout={handleLogout}
        />
      )}

      {/* Isolated Admin Control Center */}
      {adminProfile && (
        <AdminPortal
          admin={adminProfile}
          systemConfig={systemConfig}
          sponsorSlots={sponsorSlots}
          onLogout={handleLogout}
        />
      )}

      {/* Interactive Passive Self-Watering Diagram Modal (Vertical Tower & Flat Pipe) */}
      <WickExplainerModal
        open={wickModalOpen}
        buildOption={hudState.kitchenBuildOption}
        onClose={() => setWickModalOpen(false)}
      />

      {/* Admin Uploaded Guides & Documents Viewer */}
      <AdminDocumentsModal
        open={docsModalOpen}
        documents={adminDocs}
        onClose={() => setDocsModalOpen(false)}
      />

      {/* Garden Rack Manager (Vertical Towers 3 Racks + Original PVC Pipe Rack) */}
      {farmerProfile && (
        <GardenRackPanel
          open={rackPanelOpen}
          initialTab={rackPanelTab}
          rackSize={farmerProfile.rackSize}
          tiers={farmerProfile.tiers}
          builtRacks={farmerProfile.builtRacks}
          verticalRacks={farmerProfile.verticalRacks}
          ecoBuilderPoints={farmerProfile.ecoBuilderPoints}
          hasReadyPipe={hasReadyPipe}
          hasReadyTower={hasReadyTower}
          totalHarvestedCount={farmerProfile.totalHarvestedCount}
          jojoLitres={farmerProfile.jojoLitres}
          shadeClothInstalled={farmerProfile.shadeClothInstalled}
          windbreakInstalled={farmerProfile.windbreakInstalled}
          stormBraceInstalled={farmerProfile.stormBraceInstalled}
          weatherMode={farmerProfile.weatherMode}
          litresSaved={farmerProfile.litresSaved}
          foodServings={farmerProfile.foodServings}
          compostYieldsSinceRefresh={farmerProfile.compostYieldsSinceRefresh}
          compostYieldCycleLimit={systemConfig.compostYieldCycleLimit}
          compostCycleCount={farmerProfile.compostCycleCount}
          maxHarvestHoursCap={systemConfig.maxHarvestHoursCap}
          solarPumpEfficiencyPct={solarTelemetry.gardenPumpEfficiencyPct}
          solarDustWarning={farmerProfile.solar.dustLevel > 0}
          nowMs={nowMs}
          onClose={() => setRackPanelOpen(false)}
          onChangeRackSize={handleChangeRackSize}
          onOpenRackWorkbench={handleOpenRackWorkbench}
          onDeployPipe={handleDeployPipe}
          onPlantSeed={handlePlantSeed}
          onWaterTier={handleWaterTier}
          onHarvestTier={handleHarvestTier}
          onBuildAnotherPipe={handleBuildAnotherPipe}
          onOpenVerticalRackWorkbench={handleOpenVerticalRackWorkbench}
          onDeployVerticalTower={handleDeployVerticalTower}
          onPlantVerticalSeed={handlePlantVerticalSeed}
          onWaterVerticalRack={handleWaterVerticalRack}
          onHarvestVerticalRack={handleHarvestVerticalRack}
          onBuildVerticalTowerInKitchen={handleBuildVerticalTowerInKitchen}
          onOpenElNinoHub={() => {
            setRackPanelOpen(false);
            setElNinoHubOpen(true);
          }}
          onSwitchToCompost={() => handleGuideToDoor('compost')}
          gardenPods={bioLabState.pods}
          craftedRemedy={bioLabState.craftedRemedy}
          unlockedRemedies={bioLabState.unlockedRemedies}
          pvcTierProtections={bioLabState.pvcTierProtections}
          verticalRackProtections={bioLabState.verticalRackProtections}
          onPlantPodSeed={handlePlantPodSeed}
          onWaterPod={handleWaterPod}
          onApplyPodRemedy={handleApplyPodRemedy}
          onApplyRemedyToPodSlot={handleApplyRemedyToPodSlot}
          onApplyRemedyToPvcTier={handleApplyRemedyToPvcTier}
          onApplyRemedyToVerticalRack={handleApplyRemedyToVerticalRack}
          onHarvestPod={handleHarvestPod}
          onClearPod={handleClearPod}
          onOpenBioLab={() => handleOpenBioLab()}
          onBuildPodInKitchen={(opt) =>
            opt === 'tower' ? handleBuildVerticalTowerInKitchen() : handleBuildHorizontalPodInKitchen()
          }
        />
      )}

      {/* Door 5: Bio Lab Remedy Crafting & Guided Glowing Orbs */}
      {farmerProfile && (
        <BioLabModal
          open={bioLabOpen}
          pods={bioLabState.pods}
          craftedRemedy={bioLabState.craftedRemedy}
          unlockedRemedies={bioLabState.unlockedRemedies}
          crisisStatus={crisisStatus}
          profESpeaking={voiceover.speaking}
          craftSession={bioLabCraftSession}
          onSelectRecipe={handleSelectBioRecipe}
          onToggleIngredient={handleToggleBioIngredientModal}
          onSelectTargetPod={handleSelectBioTargetPod}
          onClearCollected={handleClearBioCollected}
          onClose={() => setBioLabOpen(false)}
          onHudGuidance={(text) => workshopVoiceover.speakCustom(text)}
          onReplayVoiceover={handleReplayVoiceover}
          onTriggerTestAlert={handleTriggerTestAlert}
          onCraftRemedy={handleCraftBioRemedy}
          onDiscardRemedy={handleDiscardBioRemedy}
          onGoToGardenPod={handleGoToGardenPod}
        />
      )}

      {/* Lean Safety Checklist Gate */}
      {farmerProfile && (
        <SafetyChecklistGate
          open={!bioLabState.safetyChecklistDone}
          farmerName={farmerProfile.farmerName}
          onComplete={handleCompleteSafetyChecklist}
        />
      )}

      {/* Separate Live 3D Weather & Precautions Hub */}
      {farmerProfile && (
        <ElNinoDefenseModal
          open={elNinoHubOpen}
          jojoInstalled={farmerProfile.jojoInstalled}
          jojoLitres={farmerProfile.jojoLitres}
          jojoCapacity={farmerProfile.jojoCapacity}
          shadeClothInstalled={farmerProfile.shadeClothInstalled}
          windbreakInstalled={farmerProfile.windbreakInstalled}
          stormBraceInstalled={farmerProfile.stormBraceInstalled}
          weatherMode={farmerProfile.weatherMode}
          autoWeatherEnabled={autoWeatherEnabled}
          onToggleAutoWeather={() => setAutoWeatherEnabled((v) => !v)}
          litresSaved={farmerProfile.litresSaved}
          compostCycleCount={farmerProfile.compostCycleCount}
          onClose={() => setElNinoHubOpen(false)}
          onInstallJojo={handleInstallJojo}
          onRefillJojo={handleRefillJojo}
          onToggleShadeCloth={handleToggleShadeCloth}
          onToggleWindbreak={handleToggleWindbreak}
          onToggleStormBrace={handleToggleStormBrace}
          onSelectWeatherMode={handleSelectWeatherMode}
          onOpenRackManager={() => {
            setNowMs(Date.now());
            setElNinoHubOpen(false);
            setRackPanelTab('pods');
            setRackPanelOpen(true);
          }}
          onSwitchToCompost={() => handleGuideToDoor('compost')}
        />
      )}

      {/* Door 3: Recycling & Composting Station (3 Sequential Workstations + Refresh Cycle) */}
      {farmerProfile && (
        <CompostStationModal
          open={compostModalOpen}
          initialWorkstation={compostModalTab}
          gradeTier={gradeTier}
          progress={farmerProfile.door3}
          litresSaved={farmerProfile.litresSaved}
          compostYieldsSinceRefresh={farmerProfile.compostYieldsSinceRefresh}
          compostYieldCycleLimit={systemConfig.compostYieldCycleLimit}
          compostCycleCount={farmerProfile.compostCycleCount}
          onClose={() => setCompostModalOpen(false)}
          onUpdateProgress={handleUpdateDoor3}
          onStartFreshCompostCycle={handleStartFreshCompostCycle}
          onSwitchToGarden={() => handleGuideToDoor('garden')}
        />
      )}

      {/* Full-Screen Live Leaderboard Accessible from Student HUD */}
      {farmerProfile && (
        <LeaderboardModal
          open={leaderboardOpen}
          onClose={() => setLeaderboardOpen(false)}
          viewerRole="student"
          currentStudentUid={farmerProfile.farmerKey}
          currentSchoolName={farmerProfile.schoolName}
          currentGrade={farmerProfile.grade}
          sponsorSlot={sponsorSlots['platform_leaderboard']}
        />
      )}

      {/* Pop-Up Animated Einstein Mentor (Wordless in Solar Room) */}
      <EinsteinNarrator
        voiceover={voiceover}
        isSolarRoom={Boolean(farmerProfile && hudState.activeZone === 'solar')}
        onDismiss={handleDismissNarrator}
      />

      {/* Unobtrusive PWA Install & Mobile Push Notification Prompt */}
      {farmerProfile && (
        <PwaInstallPrompt
          visible={
            pwaPromptForcedOpen ||
            (!pwaPromptDismissed &&
              bioLabState.safetyChecklistDone &&
              !bioLabOpen &&
              !rackPanelOpen &&
              !elNinoHubOpen &&
              !compostModalOpen &&
              !docsModalOpen &&
              !leaderboardOpen &&
              !wickModalOpen &&
              !badgePortfolio.portfolioOpen &&
              !badgePortfolio.pendingReveal &&
              (pwa.canPromptInstall || (pwa.isIos && !pwa.isStandalone) || !pwa.isOnline))
          }
          canPromptInstall={pwa.canPromptInstall}
          isStandalone={pwa.isStandalone}
          isIos={pwa.isIos}
          isOnline={pwa.isOnline}
          notificationPermission={pwa.notificationPermission}
          onInstallAndEnable={() => {
            void (async () => {
              const outcome = await pwa.promptInstall();
              await pwa.requestNotificationPermission();
              if (outcome === 'accepted') {
                setPwaPromptForcedOpen(false);
                setPwaPromptDismissed(true);
                saveInstallBannerDismissed(true);
              }
            })();
          }}
          onEnableAlertsOnly={() => {
            void (async () => {
              const perm = await pwa.requestNotificationPermission();
              if (perm === 'granted') {
                await pwa.showSystemNotification({
                  title: 'Emberward · Phone Alerts Enabled',
                  body: 'You will now receive lock-screen & banner alerts for 15:00–19:00 Crisis Windows, harvests, and Bio Lab emergencies.',
                  zone: 'biolab',
                  tag: 'alerts-enabled',
                });
                setPwaPromptForcedOpen(false);
              }
            })();
          }}
          onDismiss={() => {
            setPwaPromptForcedOpen(false);
            setPwaPromptDismissed(true);
            saveInstallBannerDismissed(true);
          }}
        />
      )}

      {/* Non-Destructive Badges & Portfolio Reveal + Profile Inspection */}
      {farmerProfile && (
        <>
          <BadgeRevealModal
            badge={badgePortfolio.pendingReveal?.badge ?? null}
            isFirstUnlock={badgePortfolio.pendingReveal?.isFirstUnlock ?? true}
            onClose={badgePortfolio.dismissReveal}
            onViewInProfile={badgePortfolio.viewRevealedInProfile}
          />
          <BadgePortfolioModal
            open={badgePortfolio.portfolioOpen}
            farmerName={farmerProfile.farmerName}
            schoolName={farmerProfile.schoolName}
            grade={farmerProfile.grade}
            badges={badgePortfolio.badges}
            earnedBadgesList={badgePortfolio.earnedBadgesList}
            inspectBadgeId={badgePortfolio.inspectBadgeId}
            onSelectInspectBadge={badgePortfolio.setInspectBadgeId}
            onSaveNote={badgePortfolio.updateBadgeNote}
            onClose={badgePortfolio.closePortfolio}
          />
        </>
      )}
    </div>
  );
}

export default App;
