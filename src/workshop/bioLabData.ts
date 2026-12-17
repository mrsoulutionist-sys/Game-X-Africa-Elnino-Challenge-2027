import { getCropById, type CropId, type TierSaveState, type WeatherMode } from './crops';

export type PodStructureType = 'vertical' | 'horizontal';

export type BioIngredientId =
  | 'chilli_garlic'
  | 'steeped_water'
  | 'mild_soap'
  | 'vegetable_oil'
  | 'potato_peels'
  | 'clean_water'
  | 'baking_soda'
  | 'dry_mulch'
  | 'finished_compost';

export type BioAlertType =
  | 'pest_chewing'
  | 'low_potassium'
  | 'el_nino_heat'
  | 'fungal_spot';

export interface BioIngredientDef {
  id: BioIngredientId;
  name: string;
  shelf: 'botanical' | 'liquid' | 'shield';
  shelfLabel: string;
  shortDesc: string;
  swatchHex: string;
}

export interface BioRecipeDef {
  alertType: BioAlertType;
  alertTitle: string;
  remedyName: string;
  remedyEffectLabel: string;
  ingredients: BioIngredientId[];
  hudSummary: string;
  ingredientGuidance: Partial<Record<BioIngredientId, string>>;
}

export interface GardenPodAlert {
  id: string;
  alertType: BioAlertType;
  title: string;
  description: string;
  triggeredAtMs: number;
  isTestAlert: boolean;
}

export interface GardenPodSlot {
  podIndex: 0 | 1 | 2;
  structureType: PodStructureType | null;
  placedAtMs: number | null;
  cropId: CropId | null;
  plantedAtMs: number | null;
  wateredAtMs: number | null;
  waterDurationHours: number;
  healthPct: number;
  yieldBoostServings: number;
  moistureLocked: boolean;
  leafShielded: boolean;
  pestShieldedUntilMs: number | null;
  activeAlert: GardenPodAlert | null;
}

export interface CraftedRemedyItem {
  id: string;
  alertType: BioAlertType;
  remedyName: string;
  remedyEffectLabel: string;
  ingredients: BioIngredientId[];
  targetPodIndex: 0 | 1 | 2 | null;
  targetStructureType: PodStructureType | 'all';
  targetStructureLabel: 'Vertical Upright' | 'Horizontal Aeroponic' | 'Any Pod or PVC Rack';
  targetCropName: string;
  craftedAtMs: number;
}

export interface AppliedModuleProtection {
  appliedRemedies: BioAlertType[];
  yieldBoostServings: number;
  moistureLocked: boolean;
  leafShielded: boolean;
  pestShieldedUntilMs: number | null;
  lastAppliedAtMs: number | null;
}

export interface BioLabLocalState {
  pods: GardenPodSlot[];
  craftedRemedy: CraftedRemedyItem | null;
  unlockedRemedies: BioAlertType[];
  pvcTierProtections: Record<number, AppliedModuleProtection>;
  verticalRackProtections: Record<number, AppliedModuleProtection>;
  lastAutoAlertAtMs: number | null;
  safetyChecklistDone: boolean;
}

export const STRUCTURE_LABELS: Record<PodStructureType, 'Vertical Upright' | 'Horizontal Aeroponic'> = {
  vertical: 'Vertical Upright',
  horizontal: 'Horizontal Aeroponic',
};

export const BIO_INGREDIENTS: BioIngredientDef[] = [
  {
    id: 'chilli_garlic',
    name: 'Chilli-Garlic Mix',
    shelf: 'botanical',
    shelfLabel: 'Shelf 1 · Botanical Actives',
    shortDesc: 'Capsaicin & allicin deterrent that stops leaf-chewing insects.',
    swatchHex: '#ef4444',
  },
  {
    id: 'potato_peels',
    name: 'Potato Peels',
    shelf: 'botanical',
    shelfLabel: 'Shelf 1 · Botanical Actives',
    shortDesc: 'Potassium-rich kitchen scraps that strengthen stems and boost harvest yield.',
    swatchHex: '#d97706',
  },
  {
    id: 'baking_soda',
    name: 'Baking Soda',
    shelf: 'botanical',
    shelfLabel: 'Shelf 1 · Botanical Actives',
    shortDesc: 'Raises leaf surface pH to halt fungal leaf spot spores.',
    swatchHex: '#e2e8f0',
  },
  {
    id: 'steeped_water',
    name: 'Steeped Water',
    shelf: 'liquid',
    shelfLabel: 'Shelf 2 · Carriers & Surfactants',
    shortDesc: 'Warm steeped infusion liquid that extracts soluble plant nutrients.',
    swatchHex: '#fbbf24',
  },
  {
    id: 'clean_water',
    name: 'Clean Water',
    shelf: 'liquid',
    shelfLabel: 'Shelf 2 · Carriers & Surfactants',
    shortDesc: 'Fresh filtered water to dilute DIY mixes safely for delicate leaves and roots.',
    swatchHex: '#38bdf8',
  },
  {
    id: 'mild_soap',
    name: 'Mild Soap',
    shelf: 'liquid',
    shelfLabel: 'Shelf 2 · Carriers & Surfactants',
    shortDesc: 'Gentle wetting agent that lowers surface tension so spray coats leaves.',
    swatchHex: '#a78bfa',
  },
  {
    id: 'vegetable_oil',
    name: 'Vegetable Oil',
    shelf: 'liquid',
    shelfLabel: 'Shelf 2 · Carriers & Surfactants',
    shortDesc: 'Natural sticker-binder so wetting spray clings to foliage longer.',
    swatchHex: '#facc15',
  },
  {
    id: 'dry_mulch',
    name: 'Dry Mulch',
    shelf: 'shield',
    shelfLabel: 'Shelf 3 · Moisture Shields',
    shortDesc: 'Shredded dry straw & leaves that shade roots and block evaporation.',
    swatchHex: '#a16207',
  },
  {
    id: 'finished_compost',
    name: 'Finished Compost',
    shelf: 'shield',
    shelfLabel: 'Shelf 3 · Moisture Shields',
    shortDesc: 'Spongy humus from Door 3 that locks moisture around root zones.',
    swatchHex: '#65a30d',
  },
];

export const BIO_RECIPES: Record<BioAlertType, BioRecipeDef> = {
  pest_chewing: {
    alertType: 'pest_chewing',
    alertTitle: 'Leaf-Eating Bugs',
    remedyName: 'Chilli-Garlic Wetting Spray',
    remedyEffectLabel: 'Clears chewing pests & restores foliage health',
    ingredients: ['chilli_garlic', 'steeped_water', 'mild_soap', 'vegetable_oil'],
    hudSummary:
      'Leaf-Eating Bugs detected! Follow the glowing orbs on the racks: steep Chilli-Garlic Mix in Steeped Water, then add Mild Soap + Vegetable Oil as a wetting agent so the spray clings to leaves.',
    ingredientGuidance: {
      chilli_garlic:
        'Chilli-Garlic Mix releases natural capsaicin and sulfur compounds that repel leaf-chewing bugs without toxic chemicals.',
      steeped_water:
        'Steeped Water carries the spicy botanical extract evenly through your sprayer.',
      mild_soap:
        'Mild Soap breaks water surface tension so droplets spread smoothly across waxy leaves instead of beading off.',
      vegetable_oil:
        'Mild Soap + Vegetable Oil act together as a wetting agent so Chilli-Garlic spray clings to leaves under sun and breeze.',
    },
  },
  low_potassium: {
    alertType: 'low_potassium',
    alertTitle: 'Slow Growth / Weak Stems',
    remedyName: 'Potato-Peel Potassium Tea',
    remedyEffectLabel: 'Strengthens stems & boosts harvest yield (+2 servings)',
    ingredients: ['potato_peels', 'steeped_water', 'clean_water'],
    hudSummary:
      'Slow Growth / Weak Stems detected! Follow the glowing orbs to brew Potato-Peel Potassium Tea with Potato Peels, Steeped Water, and Clean Water to boost harvest yield.',
    ingredientGuidance: {
      potato_peels:
        'Potato Peels are packed with natural potassium to thicken stems and improve sugar transport to leaves and fruit.',
      steeped_water:
        'Steeped Water draws dissolved potassium ions out of the peels into a liquid plant booster.',
      clean_water:
        'Clean Water dilutes the potassium tea so roots absorb nutrients gently without fertilizer burn.',
    },
  },
  el_nino_heat: {
    alertType: 'el_nino_heat',
    alertTitle: 'El Niño Heatwave',
    remedyName: 'Moisture-Lock Mix',
    remedyEffectLabel: 'Prevents evaporation stress & locks root moisture',
    ingredients: ['dry_mulch', 'finished_compost', 'clean_water'],
    hudSummary:
      'El Niño Heatwave alert! Follow the glowing orbs to mix Dry Mulch, Finished Compost, and Clean Water into Moisture-Lock Mix to stop evaporation stress.',
    ingredientGuidance: {
      dry_mulch:
        'Dry Mulch forms a cool reflective blanket over the cup/pipe collar to block harsh El Niño sunlight.',
      finished_compost:
        'Finished Compost acts like a dark organic sponge that holds extra water right near the root zone.',
      clean_water:
        'Clean Water pre-wets the compost and mulch blanket so moisture immediately stabilizes around thirsty roots.',
    },
  },
  fungal_spot: {
    alertType: 'fungal_spot',
    alertTitle: 'Fungal Leaf Spot',
    remedyName: 'Bicarbonate Leaf Shield',
    remedyEffectLabel: 'Halts fungal leaf spots & protects canopy',
    ingredients: ['baking_soda', 'clean_water', 'mild_soap'],
    hudSummary:
      'Fungal Leaf Spot detected! Follow the glowing orbs to blend Baking Soda, Clean Water, and Mild Soap into a protective Bicarbonate Leaf Shield.',
    ingredientGuidance: {
      baking_soda:
        'Baking Soda gently raises leaf surface pH, making it inhospitable for fungal leaf spot spores.',
      clean_water:
        'Clean Water dissolves the bicarbonate cleanly so it sprays into an even mist.',
      mild_soap:
        'Mild Soap helps the Bicarbonate Leaf Shield adhere evenly across both upper and lower leaf surfaces.',
    },
  },
};

export function getIngredientById(id: BioIngredientId): BioIngredientDef {
  return BIO_INGREDIENTS.find((i) => i.id === id) ?? BIO_INGREDIENTS[0];
}

export function createEmptyGardenPod(podIndex: 0 | 1 | 2): GardenPodSlot {
  return {
    podIndex,
    structureType: null,
    placedAtMs: null,
    cropId: null,
    plantedAtMs: null,
    wateredAtMs: null,
    waterDurationHours: 84,
    healthPct: 100,
    yieldBoostServings: 0,
    moistureLocked: false,
    leafShielded: false,
    pestShieldedUntilMs: null,
    activeAlert: null,
  };
}

export function createDefaultGardenPods(): GardenPodSlot[] {
  return [createEmptyGardenPod(0), createEmptyGardenPod(1), createEmptyGardenPod(2)];
}

export function gardenPodToTierState(pod: GardenPodSlot): TierSaveState {
  const effectiveWaterHours = pod.moistureLocked
    ? Math.round(pod.waterDurationHours * 1.45)
    : pod.waterDurationHours;
  return {
    tierIndex: pod.podIndex,
    pipeInstalled: pod.structureType !== null,
    cropId: pod.cropId,
    plantedAtMs: pod.plantedAtMs,
    wateredAtMs: pod.wateredAtMs,
    waterDurationHours: effectiveWaterHours,
    harvested: false,
  };
}

export function assignCompletedKitchenBuildToPod(
  pods: GardenPodSlot[],
  structureType: PodStructureType,
  nowMs = Date.now()
): { updatedPods: GardenPodSlot[]; assignedPodIndex: 0 | 1 | 2 | null } {
  const openPod = pods.find((p) => p.structureType === null);
  if (!openPod) {
    return { updatedPods: pods, assignedPodIndex: null };
  }
  const updatedPods = pods.map((p) =>
    p.podIndex === openPod.podIndex
      ? {
          ...createEmptyGardenPod(p.podIndex),
          structureType,
          placedAtMs: nowMs,
          wateredAtMs: nowMs,
          healthPct: 100,
        }
      : p
  );
  return { updatedPods, assignedPodIndex: openPod.podIndex };
}

export function isWithinCrisisWindow(date: Date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= 15 && hour < 19;
}

export interface CrisisWindowStatus {
  isActiveWindow: boolean;
  currentHour: number;
  badgeText: string;
}

export function getCrisisWindowStatus(date: Date = new Date()): CrisisWindowStatus {
  const currentHour = date.getHours();
  const isActiveWindow = currentHour >= 15 && currentHour < 19;
  return {
    isActiveWindow,
    currentHour,
    badgeText: isActiveWindow ? '15:00–19:00 Crisis Window Active' : 'Scheduled for 15:00–19:00 Window',
  };
}

const ALERT_TYPE_CYCLE: BioAlertType[] = [
  'pest_chewing',
  'low_potassium',
  'el_nino_heat',
  'fungal_spot',
];

export interface BioLabCraftSession {
  recipeType: BioAlertType;
  collectedIngredients: BioIngredientId[];
  targetPodIndex: 0 | 1 | 2 | null;
}

export const SHELF_RACK_LABELS: Record<'botanical' | 'liquid' | 'shield', string> = {
  botanical: 'Rack 1 (West · Botanical Actives)',
  liquid: 'Rack 2 (North · Carriers & Surfactants)',
  shield: 'Rack 3 (East · Moisture Shields)',
};

export function getNextRequiredIngredient(
  session: BioLabCraftSession
): BioIngredientId | null {
  const recipe = BIO_RECIPES[session.recipeType];
  if (!recipe) return null;
  const collected = new Set(session.collectedIngredients);
  return recipe.ingredients.find((id) => !collected.has(id)) ?? null;
}

export function isCraftSessionReadyToMix(session: BioLabCraftSession): boolean {
  const recipe = BIO_RECIPES[session.recipeType];
  if (!recipe) return false;
  const collected = new Set(session.collectedIngredients);
  return recipe.ingredients.every((id) => collected.has(id));
}

export function getRecommendedBioAlertForWeather(
  weatherMode: WeatherMode,
  seedIdx = 0
): BioAlertType {
  if (weatherMode === 'heatwave' || weatherMode === 'elnino_watch') {
    return 'el_nino_heat';
  }
  if (weatherMode === 'rain_storm') {
    return 'fungal_spot';
  }
  if (weatherMode === 'windy') {
    return seedIdx % 2 === 0 ? 'pest_chewing' : 'low_potassium';
  }
  return ALERT_TYPE_CYCLE[seedIdx % ALERT_TYPE_CYCLE.length];
}

export function pickNextAlertForPods(
  pods: GardenPodSlot[],
  weatherMode: WeatherMode,
  nowMs: number,
  isTestAlert: boolean,
  preferredSeedIdx = 0,
  forcedAlertType?: BioAlertType
): { updatedPods: GardenPodSlot[]; triggeredPodIndex: 0 | 1 | 2 | null; alert: GardenPodAlert | null } {
  // Prefer a planted pod with no active alert, then any occupied pod with no active alert
  const candidatePods = pods.filter((p) => p.structureType !== null && !p.activeAlert);
  const plantedCandidate = candidatePods.find((p) => p.cropId !== null);
  const targetPod = plantedCandidate ?? candidatePods[0];

  if (!targetPod || !targetPod.structureType) {
    return { updatedPods: pods, triggeredPodIndex: null, alert: null };
  }

  const alertType: BioAlertType =
    forcedAlertType ??
    (isTestAlert
      ? ALERT_TYPE_CYCLE[preferredSeedIdx % ALERT_TYPE_CYCLE.length]
      : getRecommendedBioAlertForWeather(weatherMode, preferredSeedIdx));

  const recipe = BIO_RECIPES[alertType];
  const crop = getCropById(targetPod.cropId);
  const structLabel = STRUCTURE_LABELS[targetPod.structureType];
  const plantLabel = crop ? crop.shortLabel : 'Mounted Pod';

  const alert: GardenPodAlert = {
    id: `alert_${targetPod.podIndex}_${nowMs}_${alertType}`,
    alertType,
    title: recipe.alertTitle,
    description: `${recipe.alertTitle} on ${plantLabel} in Pod ${targetPod.podIndex + 1} (${structLabel}). Craft ${recipe.remedyName} in the Bio Lab!`,
    triggeredAtMs: nowMs,
    isTestAlert,
  };

  const updatedPods = pods.map((p) =>
    p.podIndex === targetPod.podIndex
      ? {
          ...p,
          healthPct: Math.max(58, p.healthPct - 24),
          activeAlert: alert,
        }
      : p
  );

  return { updatedPods, triggeredPodIndex: targetPod.podIndex, alert };
}

export function craftBioLabRemedy(
  alertType: BioAlertType,
  selectedIngredients: BioIngredientId[],
  targetPod: GardenPodSlot | null,
  nowMs = Date.now()
): CraftedRemedyItem | null {
  const recipe = BIO_RECIPES[alertType];
  const selectedSet = new Set(selectedIngredients);
  const hasAll = recipe.ingredients.every((req) => selectedSet.has(req));
  if (!hasAll) return null;

  const hasPodTarget = Boolean(targetPod && targetPod.structureType);
  const crop = hasPodTarget && targetPod ? getCropById(targetPod.cropId) : null;
  return {
    id: `remedy_${alertType}_${hasPodTarget && targetPod ? targetPod.podIndex : 'all'}_${nowMs}`,
    alertType,
    remedyName: recipe.remedyName,
    remedyEffectLabel: recipe.remedyEffectLabel,
    ingredients: [...recipe.ingredients],
    targetPodIndex: hasPodTarget && targetPod ? targetPod.podIndex : null,
    targetStructureType: hasPodTarget && targetPod?.structureType ? targetPod.structureType : 'all',
    targetStructureLabel:
      hasPodTarget && targetPod?.structureType
        ? STRUCTURE_LABELS[targetPod.structureType]
        : 'Any Pod or PVC Rack',
    targetCropName: crop ? crop.name : 'All Pods & PVC Racks',
    craftedAtMs: nowMs,
  };
}

export function applyRemedyToPod(
  pods: GardenPodSlot[],
  remedy: CraftedRemedyItem,
  nowMs = Date.now()
): { updatedPods: GardenPodSlot[]; applied: boolean; resolutionMessage: string } {
  const fallbackPod =
    pods.find((p) => p.podIndex === remedy.targetPodIndex && p.structureType !== null) ??
    pods.find((p) => p.structureType !== null);
  if (!fallbackPod) {
    return {
      updatedPods: pods,
      applied: false,
      resolutionMessage: 'No installed Garden Pod found yet.',
    };
  }
  return applyUnlockedRemedyToPodSlot(pods, fallbackPod.podIndex, remedy.alertType, nowMs);
}

export function applyUnlockedRemedyToPodSlot(
  pods: GardenPodSlot[],
  podIndex: 0 | 1 | 2,
  alertType: BioAlertType,
  nowMs = Date.now()
): { updatedPods: GardenPodSlot[]; applied: boolean; resolutionMessage: string } {
  const target = pods.find((p) => p.podIndex === podIndex);
  if (!target || !target.structureType) {
    return {
      updatedPods: pods,
      applied: false,
      resolutionMessage: `Pod ${podIndex + 1} has no installed structure yet.`,
    };
  }

  const recipe = BIO_RECIPES[alertType];
  const structLabel = STRUCTURE_LABELS[target.structureType];
  const updatedPods = pods.map((p) => {
    if (p.podIndex !== podIndex) return p;
    return {
      ...p,
      healthPct: 100,
      yieldBoostServings:
        alertType === 'low_potassium'
          ? Math.min(6, p.yieldBoostServings + 2)
          : p.yieldBoostServings,
      moistureLocked: alertType === 'el_nino_heat' ? true : p.moistureLocked,
      leafShielded: alertType === 'fungal_spot' ? true : p.leafShielded,
      pestShieldedUntilMs:
        alertType === 'pest_chewing' ? nowMs + 12 * 3600000 : p.pestShieldedUntilMs,
      wateredAtMs: alertType === 'el_nino_heat' ? nowMs : p.wateredAtMs ?? nowMs,
      activeAlert:
        p.activeAlert && (p.activeAlert.alertType === alertType || p.activeAlert.alertType in BIO_RECIPES)
          ? p.activeAlert.alertType === alertType
            ? null
            : p.activeAlert
          : null,
    };
  });

  const boostSuffix =
    alertType === 'low_potassium'
      ? ' Harvest yield boosted (+2 servings)!'
      : alertType === 'el_nino_heat'
        ? ' Evaporation stress stopped and root moisture locked!'
        : alertType === 'pest_chewing'
          ? ' DIY bug sprayer coating active for 12h!'
          : ' Crop health restored to 100%!';

  return {
    updatedPods,
    applied: true,
    resolutionMessage: `${recipe.remedyName} applied to Pod ${podIndex + 1} (${structLabel})!${boostSuffix}`,
  };
}

export function createEmptyModuleProtection(): AppliedModuleProtection {
  return {
    appliedRemedies: [],
    yieldBoostServings: 0,
    moistureLocked: false,
    leafShielded: false,
    pestShieldedUntilMs: null,
    lastAppliedAtMs: null,
  };
}

export function applyRemedyToModuleProtection(
  protections: Record<number, AppliedModuleProtection>,
  moduleIndex: number,
  alertType: BioAlertType,
  moduleLabel: string,
  nowMs = Date.now()
): { updated: Record<number, AppliedModuleProtection>; resolutionMessage: string } {
  const existing = protections[moduleIndex] ?? createEmptyModuleProtection();
  const nextApplied = existing.appliedRemedies.includes(alertType)
    ? existing.appliedRemedies
    : [...existing.appliedRemedies, alertType];
  const recipe = BIO_RECIPES[alertType];
  const nextEntry: AppliedModuleProtection = {
    appliedRemedies: nextApplied,
    yieldBoostServings:
      alertType === 'low_potassium'
        ? Math.min(6, existing.yieldBoostServings + 2)
        : existing.yieldBoostServings,
    moistureLocked: alertType === 'el_nino_heat' ? true : existing.moistureLocked,
    leafShielded: alertType === 'fungal_spot' ? true : existing.leafShielded,
    pestShieldedUntilMs:
      alertType === 'pest_chewing' ? nowMs + 12 * 3600000 : existing.pestShieldedUntilMs,
    lastAppliedAtMs: nowMs,
  };
  return {
    updated: {
      ...protections,
      [moduleIndex]: nextEntry,
    },
    resolutionMessage: `${recipe.remedyName} applied directly to ${moduleLabel}!`,
  };
}

const BIO_LAB_STORAGE_PREFIX = 'gxa_biolab_v1_';

function sanitizePod(raw: unknown, podIndex: 0 | 1 | 2): GardenPodSlot {
  if (!raw || typeof raw !== 'object') return createEmptyGardenPod(podIndex);
  const src = raw as Partial<GardenPodSlot>;
  const structureType: PodStructureType | null =
    src.structureType === 'vertical' || src.structureType === 'horizontal'
      ? src.structureType
      : null;
  if (!structureType) return createEmptyGardenPod(podIndex);

  const cropDef = src.cropId ? getCropById(src.cropId) : null;
  const activeAlert =
    src.activeAlert &&
    typeof src.activeAlert === 'object' &&
    src.activeAlert.alertType in BIO_RECIPES
      ? (src.activeAlert as GardenPodAlert)
      : null;

  return {
    podIndex,
    structureType,
    placedAtMs: typeof src.placedAtMs === 'number' ? src.placedAtMs : Date.now(),
    cropId: cropDef ? cropDef.id : null,
    plantedAtMs: cropDef && typeof src.plantedAtMs === 'number' ? src.plantedAtMs : null,
    wateredAtMs: typeof src.wateredAtMs === 'number' ? src.wateredAtMs : null,
    waterDurationHours:
      typeof src.waterDurationHours === 'number' && src.waterDurationHours > 0
        ? src.waterDurationHours
        : 84,
    healthPct:
      typeof src.healthPct === 'number'
        ? Math.max(40, Math.min(100, Math.round(src.healthPct)))
        : 100,
    yieldBoostServings:
      typeof src.yieldBoostServings === 'number' && src.yieldBoostServings >= 0
        ? Math.min(6, Math.round(src.yieldBoostServings))
        : 0,
    moistureLocked: Boolean(src.moistureLocked),
    leafShielded: Boolean(src.leafShielded),
    pestShieldedUntilMs:
      typeof src.pestShieldedUntilMs === 'number' ? src.pestShieldedUntilMs : null,
    activeAlert,
  };
}

function sanitizeModuleProtections(
  raw: unknown
): Record<number, AppliedModuleProtection> {
  if (!raw || typeof raw !== 'object') return {};
  const result: Record<number, AppliedModuleProtection> = {};
  Object.entries(raw as Record<string, unknown>).forEach(([k, val]) => {
    const idx = Number(k);
    if (!Number.isInteger(idx) || idx < 0 || !val || typeof val !== 'object') return;
    const src = val as Partial<AppliedModuleProtection>;
    const appliedRemedies = Array.isArray(src.appliedRemedies)
      ? src.appliedRemedies.filter((r): r is BioAlertType => typeof r === 'string' && r in BIO_RECIPES)
      : [];
    result[idx] = {
      appliedRemedies,
      yieldBoostServings:
        typeof src.yieldBoostServings === 'number' && src.yieldBoostServings >= 0
          ? Math.min(6, Math.round(src.yieldBoostServings))
          : 0,
      moistureLocked: Boolean(src.moistureLocked),
      leafShielded: Boolean(src.leafShielded),
      pestShieldedUntilMs:
        typeof src.pestShieldedUntilMs === 'number' ? src.pestShieldedUntilMs : null,
      lastAppliedAtMs:
        typeof src.lastAppliedAtMs === 'number' ? src.lastAppliedAtMs : null,
    };
  });
  return result;
}

export function createDefaultBioLabLocalState(): BioLabLocalState {
  return {
    pods: createDefaultGardenPods(),
    craftedRemedy: null,
    unlockedRemedies: [],
    pvcTierProtections: {},
    verticalRackProtections: {},
    lastAutoAlertAtMs: null,
    safetyChecklistDone: false,
  };
}

export function loadBioLabLocalState(farmerKey: string): BioLabLocalState {
  const fallback = createDefaultBioLabLocalState();
  try {
    const raw = window.localStorage.getItem(`${BIO_LAB_STORAGE_PREFIX}${farmerKey}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BioLabLocalState>;
    const pods = ([0, 1, 2] as const).map((idx) =>
      sanitizePod(Array.isArray(parsed.pods) ? parsed.pods[idx] : null, idx)
    );
    const craftedRemedy =
      parsed.craftedRemedy &&
      typeof parsed.craftedRemedy === 'object' &&
      parsed.craftedRemedy.alertType in BIO_RECIPES
        ? (parsed.craftedRemedy as CraftedRemedyItem)
        : null;
    const unlockedSet = new Set<BioAlertType>(
      Array.isArray(parsed.unlockedRemedies)
        ? parsed.unlockedRemedies.filter((r): r is BioAlertType => typeof r === 'string' && r in BIO_RECIPES)
        : []
    );
    if (craftedRemedy) {
      unlockedSet.add(craftedRemedy.alertType);
    }
    return {
      pods,
      craftedRemedy,
      unlockedRemedies: Array.from(unlockedSet),
      pvcTierProtections: sanitizeModuleProtections(parsed.pvcTierProtections),
      verticalRackProtections: sanitizeModuleProtections(parsed.verticalRackProtections),
      lastAutoAlertAtMs:
        typeof parsed.lastAutoAlertAtMs === 'number' ? parsed.lastAutoAlertAtMs : null,
      safetyChecklistDone: Boolean(parsed.safetyChecklistDone),
    };
  } catch {
    return fallback;
  }
}

export function saveBioLabLocalState(farmerKey: string, state: BioLabLocalState): void {
  try {
    window.localStorage.setItem(`${BIO_LAB_STORAGE_PREFIX}${farmerKey}`, JSON.stringify(state));
  } catch {
    // ignore storage quota
  }
}
