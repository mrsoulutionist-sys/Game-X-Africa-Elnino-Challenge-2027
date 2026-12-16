import { EL_NINO_CROPS, type CropId, type TierSaveState } from './crops';
import {
  getRackMaterialById,
  isValidRackMaterialId,
  type RackMaterialId,
} from './rackMaterials';

export const VERTICAL_RACK_SLOT_COUNT = 3;

export type VerticalRackSlotIndex = 0 | 1 | 2;
export type VerticalRackBuildStep = 1 | 2 | 3 | 4 | 5;

export interface VerticalTowerRackSlot {
  slotIndex: VerticalRackSlotIndex;
  built: boolean;
  materialId: RackMaterialId;
  isRecyclable: boolean;
  builderName: string;
  builtAtMs: number;
  quickBuilt: boolean;
  towerInstalled: boolean;
  cropId: CropId | null;
  plantedAtMs: number | null;
  wateredAtMs: number | null;
  waterDurationHours: number;
  harvested: boolean;
}

export interface VerticalRackBuildSessionState {
  activeSlotIndex: VerticalRackSlotIndex | null;
  step: VerticalRackBuildStep;
  materialId: RackMaterialId;
  baseRailsDone: [boolean, boolean];
  collarBracesDone: [boolean, boolean];
  anchorsDone: [boolean, boolean];
  trayDone: boolean;
  quickBuilt?: boolean;
}

const VALID_CROP_IDS = new Set<string>(EL_NINO_CROPS.map((c) => c.id));

export function createEmptyVerticalRackSlot(
  slotIndex: VerticalRackSlotIndex,
  fallbackBuilderName = 'Farmer'
): VerticalTowerRackSlot {
  const cleanBuilder = fallbackBuilderName.trim().slice(0, 40) || 'Farmer';
  return {
    slotIndex,
    built: false,
    materialId: 'reclaimed_pvc',
    isRecyclable: true,
    builderName: cleanBuilder,
    builtAtMs: 0,
    quickBuilt: false,
    towerInstalled: false,
    cropId: null,
    plantedAtMs: null,
    wateredAtMs: null,
    waterDurationHours: 84,
    harvested: false,
  };
}

export function createDefaultVerticalRacks(fallbackBuilderName = 'Farmer'): VerticalTowerRackSlot[] {
  return [
    createEmptyVerticalRackSlot(0, fallbackBuilderName),
    createEmptyVerticalRackSlot(1, fallbackBuilderName),
    createEmptyVerticalRackSlot(2, fallbackBuilderName),
  ];
}

export function sanitizeVerticalRacks(
  raw: unknown,
  fallbackBuilderName = 'Farmer'
): VerticalTowerRackSlot[] {
  const cleanFallback = fallbackBuilderName.trim().slice(0, 40) || 'Farmer';
  const result = createDefaultVerticalRacks(cleanFallback);

  if (!Array.isArray(raw)) {
    return result;
  }

  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!entry || typeof entry !== 'object') continue;
    const src = entry as Partial<VerticalTowerRackSlot>;
    const rawIdx =
      typeof src.slotIndex === 'number' && Number.isFinite(src.slotIndex)
        ? Math.round(src.slotIndex)
        : i;
    if (rawIdx < 0 || rawIdx >= VERTICAL_RACK_SLOT_COUNT) continue;
    const slotIdx = rawIdx as VerticalRackSlotIndex;

    const matId = isValidRackMaterialId(src.materialId) ? src.materialId : 'reclaimed_pvc';
    const matDef = getRackMaterialById(matId);
    const built = Boolean(src.built);
    const towerInstalled = built && Boolean(src.towerInstalled);
    const rawCropId = typeof src.cropId === 'string' && VALID_CROP_IDS.has(src.cropId)
      ? (src.cropId as CropId)
      : null;

    result[slotIdx] = {
      slotIndex: slotIdx,
      built,
      materialId: matDef.id,
      isRecyclable: matDef.category === 'recyclable',
      builderName:
        typeof src.builderName === 'string' && src.builderName.trim().length > 0
          ? src.builderName.trim().slice(0, 40)
          : cleanFallback,
      builtAtMs:
        typeof src.builtAtMs === 'number' && Number.isFinite(src.builtAtMs) && src.builtAtMs >= 0
          ? Math.round(src.builtAtMs)
          : 0,
      quickBuilt: Boolean(src.quickBuilt),
      towerInstalled,
      cropId: towerInstalled ? rawCropId : null,
      plantedAtMs:
        towerInstalled &&
        typeof src.plantedAtMs === 'number' &&
        Number.isFinite(src.plantedAtMs) &&
        src.plantedAtMs >= 0
          ? Math.round(src.plantedAtMs)
          : null,
      wateredAtMs:
        towerInstalled &&
        typeof src.wateredAtMs === 'number' &&
        Number.isFinite(src.wateredAtMs) &&
        src.wateredAtMs >= 0
          ? Math.round(src.wateredAtMs)
          : null,
      waterDurationHours:
        typeof src.waterDurationHours === 'number' &&
        Number.isFinite(src.waterDurationHours) &&
        src.waterDurationHours >= 1 &&
        src.waterDurationHours <= 500
          ? Math.round(src.waterDurationHours * 10) / 10
          : 84,
      harvested: Boolean(src.harvested),
    };
  }

  return result;
}

export function verticalRackToTierState(slot: VerticalTowerRackSlot): TierSaveState {
  return {
    tierIndex: slot.slotIndex,
    pipeInstalled: slot.built && slot.towerInstalled,
    cropId: slot.cropId,
    plantedAtMs: slot.plantedAtMs,
    wateredAtMs: slot.wateredAtMs,
    waterDurationHours: slot.waterDurationHours,
    harvested: slot.harvested,
  };
}
