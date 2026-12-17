import React, { useEffect, useState } from 'react';
import {
  X,
  Droplets,
  Sprout,
  Hammer,
  CheckCircle2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Clock,
  Recycle,
  Sun,
  AlertTriangle,
  Layers,
  FlaskConical,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  BIO_RECIPES,
  STRUCTURE_LABELS,
  gardenPodToTierState,
  type AppliedModuleProtection,
  type BioAlertType,
  type CraftedRemedyItem,
  type GardenPodSlot,
} from '../workshop/bioLabData';
import {
  EL_NINO_CROPS,
  computeTierLiveMetrics,
  getCropById,
  type CropId,
  type TierSaveState,
  type WeatherMode,
} from '../workshop/crops';
import { getRackMaterialById, type BuiltRackRecord } from '../workshop/rackMaterials';
import {
  verticalRackToTierState,
  type VerticalRackSlotIndex,
  type VerticalTowerRackSlot,
} from '../workshop/verticalRacks';

export type GardenRackPanelTab = 'pods' | 'horizontal' | 'vertical';

interface GardenRackPanelProps {
  open: boolean;
  initialTab?: GardenRackPanelTab;
  rackSize: number;
  tiers: TierSaveState[];
  builtRacks: BuiltRackRecord[];
  verticalRacks: VerticalTowerRackSlot[];
  ecoBuilderPoints: number;
  hasReadyPipe: boolean;
  hasReadyTower: boolean;
  totalHarvestedCount: number;
  jojoLitres: number;
  shadeClothInstalled: boolean;
  windbreakInstalled: boolean;
  stormBraceInstalled: boolean;
  weatherMode: WeatherMode;
  litresSaved: number;
  foodServings: number;
  compostYieldsSinceRefresh: number;
  compostYieldCycleLimit: number;
  compostCycleCount: number;
  maxHarvestHoursCap?: number;
  solarPumpEfficiencyPct?: number;
  solarDustWarning?: boolean;
  nowMs: number;
  onClose: () => void;
  onChangeRackSize: (size: number) => void;
  onOpenRackWorkbench: (rackIndex: number) => void;
  onDeployPipe: (tierIndex: number) => void;
  onPlantSeed: (tierIndex: number, cropId: CropId) => void;
  onWaterTier: (tierIndex: number) => void;
  onHarvestTier: (tierIndex: number) => void;
  onBuildAnotherPipe: () => void;
  onOpenVerticalRackWorkbench: (slotIndex: VerticalRackSlotIndex) => void;
  onDeployVerticalTower: (slotIndex: VerticalRackSlotIndex) => void;
  onPlantVerticalSeed: (slotIndex: VerticalRackSlotIndex, cropId: CropId) => void;
  onWaterVerticalRack: (slotIndex: VerticalRackSlotIndex) => void;
  onHarvestVerticalRack: (slotIndex: VerticalRackSlotIndex) => void;
  onBuildVerticalTowerInKitchen: () => void;
  onOpenElNinoHub: () => void;
  onSwitchToCompost: () => void;
  gardenPods: GardenPodSlot[];
  craftedRemedy: CraftedRemedyItem | null;
  unlockedRemedies: BioAlertType[];
  pvcTierProtections: Record<number, AppliedModuleProtection>;
  verticalRackProtections: Record<number, AppliedModuleProtection>;
  onPlantPodSeed: (podIndex: 0 | 1 | 2, cropId: CropId) => void;
  onWaterPod: (podIndex: 0 | 1 | 2) => void;
  onApplyPodRemedy: (podIndex: 0 | 1 | 2) => void;
  onApplyRemedyToPodSlot: (podIndex: 0 | 1 | 2, alertType: BioAlertType) => void;
  onApplyRemedyToPvcTier: (tierIndex: number, alertType: BioAlertType) => void;
  onApplyRemedyToVerticalRack: (slotIndex: VerticalRackSlotIndex, alertType: BioAlertType) => void;
  onHarvestPod: (podIndex: 0 | 1 | 2) => void;
  onClearPod: (podIndex: 0 | 1 | 2) => void;
  onOpenBioLab: (podIndex?: 0 | 1 | 2) => void;
  onBuildPodInKitchen: (option: 'tower' | 'horizontal') => void;
}

const RACK_OPTIONS = [
  { size: 1, label: '1 Rack' },
  { size: 2, label: '2 Racks' },
  { size: 3, label: '3 Racks' },
  { size: 4, label: '4 Racks' },
  { size: 5, label: '5 Racks' },
  { size: 6, label: '6 Racks' },
];

function getGrowthStageLabel(pct: number, harvestReady: boolean): string {
  if (harvestReady) return 'Mature · Harvest Ready';
  if (pct < 10) return 'Germinating (Capillary Uptake)';
  if (pct < 35) return 'Early Sprout';
  if (pct < 70) return 'Active Leaf Canopy';
  return 'Late Maturation';
}

function formatShortTimestamp(ms: number | null): string {
  if (ms === null) return '—';
  return new Date(ms).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const GardenRackPanel: React.FC<GardenRackPanelProps> = ({
  open,
  initialTab = 'pods',
  rackSize,
  tiers,
  builtRacks,
  verticalRacks,
  ecoBuilderPoints,
  hasReadyPipe,
  hasReadyTower,
  totalHarvestedCount,
  jojoLitres,
  shadeClothInstalled,
  windbreakInstalled,
  stormBraceInstalled,
  weatherMode,
  litresSaved,
  foodServings,
  compostYieldsSinceRefresh,
  compostYieldCycleLimit,
  compostCycleCount,
  maxHarvestHoursCap = 24,
  solarPumpEfficiencyPct = 100,
  solarDustWarning = false,
  nowMs,
  onClose,
  onChangeRackSize,
  onOpenRackWorkbench,
  onDeployPipe,
  onPlantSeed,
  onWaterTier,
  onHarvestTier,
  onBuildAnotherPipe,
  onOpenVerticalRackWorkbench,
  onDeployVerticalTower,
  onPlantVerticalSeed,
  onWaterVerticalRack,
  onHarvestVerticalRack,
  onBuildVerticalTowerInKitchen,
  onOpenElNinoHub,
  onSwitchToCompost,
  gardenPods,
  craftedRemedy,
  unlockedRemedies,
  pvcTierProtections,
  verticalRackProtections,
  onPlantPodSeed,
  onWaterPod,
  onApplyPodRemedy,
  onApplyRemedyToPodSlot,
  onApplyRemedyToPvcTier,
  onApplyRemedyToVerticalRack,
  onHarvestPod,
  onClearPod,
  onOpenBioLab,
  onBuildPodInKitchen,
}) => {
  const [activeTab, setActiveTab] = useState<GardenRackPanelTab>(initialTab);
  const [plantingPod, setPlantingPod] = useState<0 | 1 | 2 | null>(null);
  const [expandedPod, setExpandedPod] = useState<0 | 1 | 2 | null>(0);
  const [plantingTier, setPlantingTier] = useState<number | null>(null);
  const [expandedTier, setExpandedTier] = useState<number | null>(0);
  const [plantingVerticalSlot, setPlantingVerticalSlot] = useState<VerticalRackSlotIndex | null>(null);
  const [expandedVerticalSlot, setExpandedVerticalSlot] = useState<VerticalRackSlotIndex | null>(0);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
      setPlantingPod(null);
      setPlantingTier(null);
      setPlantingVerticalSlot(null);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const builtMap = new Map<number, BuiltRackRecord>();
  builtRacks.forEach((b) => builtMap.set(b.rackIndex, b));
  const builtCount = Array.from({ length: rackSize }, (_, idx) => builtMap.has(idx)).filter(
    Boolean
  ).length;
  const firstUnbuiltIndex = Array.from({ length: rackSize }, (_, idx) => idx).find(
    (idx) => !builtMap.has(idx)
  );

  const occupiedPodsCount = gardenPods.filter((p) => p.structureType !== null).length;
  const vBuiltCount = verticalRacks.filter((v) => v.built).length;
  const vTowerCount = verticalRacks.filter((v) => v.built && v.towerInstalled).length;
  const firstUnbuiltVertical = verticalRacks.find((v) => !v.built)?.slotIndex;

  const minAllowedSize = Math.max(
    1,
    tiers.reduce((max, t, idx) => (t.pipeInstalled ? Math.max(max, idx + 1) : max), 1)
  );
  const canWaterFromSupply = jojoLitres >= 3;
  const safeLimit = Math.max(1, compostYieldCycleLimit);
  const yieldsRemaining = Math.max(0, safeLimit - compostYieldsSinceRefresh);
  const compostNeedsRefresh = compostYieldsSinceRefresh >= safeLimit;

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/75 flex items-center justify-center p-3 sm:p-5">
      <div className="relative w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-slate-950 border border-emerald-500/40 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-400 font-semibold flex flex-wrap items-center gap-x-3 gap-y-0.5">
              <span>Harvested: {totalHarvestedCount}</span>
              <span>Servings: {foodServings}</span>
              <span className="text-sky-300">Water Saved: {Math.round(litresSaved)} L</span>
              <span className="text-amber-300">Eco-Builder: {ecoBuilderPoints} pts</span>
              <span className={solarDustWarning ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                Solar Pumps: {solarPumpEfficiencyPct}%
              </span>
              <span className="text-slate-400 flex items-center gap-1">
                <Clock className="w-3 h-3 text-emerald-400" />
                Live 24/7 Growth Clock
              </span>
            </div>
            <h2 className="text-base sm:text-lg font-bold text-white">
              {activeTab === 'pods'
                ? 'Garden Pods (3 Open Pod Slots)'
                : activeTab === 'vertical'
                  ? 'Vertical Tower Space (3 Racks)'
                  : 'Original PVC Pipe Rack'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close rack manager"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Garden Area Switcher Tabs */}
        <div className="px-5 py-2 border-b border-slate-800 bg-slate-900/90 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pods')}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'pods'
                ? 'bg-emerald-600 text-white border-emerald-400'
                : 'bg-slate-950 text-slate-300 border-slate-700 hover:text-white'
            }`}
          >
            <Sprout className="w-3.5 h-3.5" />
            <span>Garden Pods (3 Slots)</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-950/50 text-[10px] font-mono tabular-nums">
              {occupiedPodsCount}/3
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('vertical')}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'vertical'
                ? 'bg-teal-600 text-white border-teal-400'
                : 'bg-slate-950 text-slate-300 border-slate-700 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Vertical Towers (3 Racks)</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-950/50 text-[10px] font-mono tabular-nums">
              {vBuiltCount}/3
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('horizontal')}
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'horizontal'
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-slate-950 text-slate-300 border-slate-700 hover:text-white'
            }`}
          >
            <Sprout className="w-3.5 h-3.5" />
            <span>Original PVC Pipe Rack</span>
            <span className="px-1.5 py-0.5 rounded bg-slate-950/50 text-[10px] font-mono tabular-nums">
              {builtCount}/{rackSize}
            </span>
          </button>
        </div>

        {/* Compost Nutrient Cycle Status Bar (Separate Door 3 Compost Loop) */}
        <div
          className={`px-5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 text-xs ${
            compostNeedsRefresh
              ? 'bg-amber-950/55 border-amber-500/45 text-amber-100'
              : 'bg-slate-900/70 border-slate-800 text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {compostNeedsRefresh ? (
              <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Recycle className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span>
              {compostNeedsRefresh
                ? `Compost depleted after ${safeLimit} yields! Bring fresh compost in from Door 3 before planting new seeds.`
                : `Compost Vitality: ${yieldsRemaining} of ${safeLimit} yield${safeLimit === 1 ? '' : 's'} remaining · Cycles applied: ${compostCycleCount}`}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchToCompost();
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                compostNeedsRefresh
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-200 border border-amber-500/35'
              }`}
            >
              {compostNeedsRefresh ? 'Redo Compost (Door 3)' : 'Door 3: Compost'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenElNinoHub();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 border border-sky-500/35 text-[11px] font-semibold cursor-pointer whitespace-nowrap shrink-0"
            >
              <Sun className="w-3 h-3" />
              <span>El Niño Hub</span>
            </button>
          </div>
        </div>

        {activeTab === 'pods' ? (
          <>
            <div className="px-5 py-2.5 bg-slate-900/50 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-300 font-mono">
                3 Open Pod Slots ·{' '}
                <strong className={occupiedPodsCount === 3 ? 'text-emerald-300' : 'text-sky-300'}>
                  {occupiedPodsCount} of 3 Placed
                </strong>
                <span className="text-slate-500"> · </span>
                <span className="text-slate-400">Auto-transferred from Door 1 Kitchen builds</span>
              </div>

              {occupiedPodsCount < 3 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBuildPodInKitchen('tower');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Hammer className="w-3 h-3" />
                    <span>+ Vertical Upright</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onBuildPodInKitchen('horizontal');
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Hammer className="w-3 h-3" />
                    <span>+ Horizontal Aeroponic</span>
                  </button>
                </div>
              )}
            </div>

            {craftedRemedy && (
              <div className="mx-4 sm:mx-5 mt-3 rounded-xl border border-emerald-400 bg-emerald-950/55 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 animate-crafted-glow">
                <div className="flex items-center gap-2 text-xs text-emerald-100">
                  <FlaskConical className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>
                    <strong className="text-white">{craftedRemedy.remedyName}</strong> unlocked for{' '}
                    <strong className="text-emerald-300">
                      {craftedRemedy.targetPodIndex !== null
                        ? `Pod ${craftedRemedy.targetPodIndex + 1} (${craftedRemedy.targetStructureLabel}) & All PVC/Tower Racks`
                        : 'All Garden Pods, PVC Pipes & Vertical Towers'}
                    </strong>
                    !
                  </span>
                </div>
                {craftedRemedy.targetPodIndex !== null && (
                  <button
                    type="button"
                    onClick={() => onApplyPodRemedy(craftedRemedy.targetPodIndex!)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Apply to Pod {craftedRemedy.targetPodIndex + 1} →
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {gardenPods.map((pod) => {
                const tierEquivalent = gardenPodToTierState(pod);
                const live = computeTierLiveMetrics(
                  tierEquivalent,
                  nowMs,
                  weatherMode,
                  shadeClothInstalled,
                  windbreakInstalled,
                  stormBraceInstalled,
                  maxHarvestHoursCap,
                  solarPumpEfficiencyPct
                );
                const crop = getCropById(pod.cropId);
                const structLabel = pod.structureType ? STRUCTURE_LABELS[pod.structureType] : null;
                const isPickingSeed = plantingPod === pod.podIndex && !compostNeedsRefresh;
                const isExpanded = expandedPod === pod.podIndex;
                const canApplyCrafted = Boolean(
                  craftedRemedy &&
                    pod.structureType &&
                    (craftedRemedy.targetPodIndex === pod.podIndex ||
                      craftedRemedy.targetPodIndex === null)
                );
                const hasPestShield =
                  pod.pestShieldedUntilMs !== null && pod.pestShieldedUntilMs > nowMs;
                const effectiveServings = crop ? crop.servingsPerHarvest + pod.yieldBoostServings : 0;

                return (
                  <div
                    key={pod.podIndex}
                    className={`rounded-xl border p-3.5 transition-colors ${
                      pod.activeAlert
                        ? 'bg-amber-950/35 border-amber-500/60'
                        : canApplyCrafted
                          ? 'bg-emerald-950/35 border-emerald-400'
                          : pod.structureType
                            ? 'bg-slate-900 border-slate-800'
                            : 'bg-slate-900/55 border-slate-800 border-dashed'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-300 tabular-nums shrink-0">
                          POD {pod.podIndex + 1}
                        </span>
                        {structLabel ? (
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded border shrink-0 ${
                              pod.structureType === 'vertical'
                                ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/45'
                                : 'bg-sky-950/70 text-sky-300 border-sky-500/45'
                            }`}
                          >
                            {structLabel}
                          </span>
                        ) : (
                          <span className="text-sm font-semibold text-slate-300">
                            Open Pod Slot · Build in Kitchen Door 1
                          </span>
                        )}

                        {pod.structureType && (
                          <span className="text-sm font-semibold text-white truncate tabular-nums">
                            {crop ? `${crop.shortLabel} · ${live.statusText}` : 'Ready for Seed'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {!pod.structureType ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onBuildPodInKitchen('tower');
                              }}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Hammer className="w-3.5 h-3.5" />
                              <span>Build Vertical Upright</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onBuildPodInKitchen('horizontal');
                              }}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Hammer className="w-3.5 h-3.5" />
                              <span>Build Horizontal Aeroponic</span>
                            </button>
                          </>
                        ) : (
                          <>
                            {canApplyCrafted && craftedRemedy && (
                              <button
                                type="button"
                                onClick={() => onApplyPodRemedy(pod.podIndex)}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer animate-crafted-glow whitespace-nowrap shrink-0"
                              >
                                <FlaskConical className="w-3.5 h-3.5" />
                                <span>Apply {craftedRemedy.remedyName}</span>
                              </button>
                            )}

                            {pod.activeAlert && !canApplyCrafted && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenBioLab(pod.podIndex);
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <FlaskConical className="w-3.5 h-3.5" />
                                <span>Open Bio Lab →</span>
                              </button>
                            )}

                            {!pod.cropId ? (
                              compostNeedsRefresh ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    onClose();
                                    onSwitchToCompost();
                                  }}
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Recycle className="w-3.5 h-3.5" />
                                  <span>Bring Compost First</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPlantingPod(isPickingSeed ? null : pod.podIndex)
                                  }
                                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Sprout className="w-3.5 h-3.5" />
                                  <span>{isPickingSeed ? 'Close Seeds' : 'Choose Seed (10)'}</span>
                                </button>
                              )
                            ) : (
                              <>
                                {live.waterPct < 90 && (
                                  <button
                                    type="button"
                                    disabled={!canWaterFromSupply}
                                    onClick={() => onWaterPod(pod.podIndex)}
                                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                      canWaterFromSupply
                                        ? 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                                        : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                    }`}
                                  >
                                    <Droplets className="w-3.5 h-3.5" />
                                    <span>
                                      {!canWaterFromSupply
                                        ? 'Refill JoJo (3 L)'
                                        : pod.wateredAtMs === null
                                          ? 'Water (-3 L)'
                                          : 'Refill (-3 L)'}
                                    </span>
                                  </button>
                                )}
                                {live.harvestReady && (
                                  <button
                                    type="button"
                                    onClick={() => onHarvestPod(pod.podIndex)}
                                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                                  >
                                    <Sparkles className="w-3.5 h-3.5" />
                                    <span>Harvest (+{effectiveServings})</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedPod(isExpanded ? null : pod.podIndex)
                                  }
                                  aria-expanded={isExpanded}
                                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
                                >
                                  <span>Details</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => onClearPod(pod.podIndex)}
                              title={`Clear Pod ${pod.podIndex + 1}`}
                              aria-label={`Clear Pod ${pod.podIndex + 1}`}
                              className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/80 text-slate-400 hover:text-rose-200 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Health, Shield Boosts & Active Alert Summary */}
                    {pod.structureType && (
                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`font-mono font-semibold ${
                            pod.healthPct >= 85
                              ? 'text-emerald-300'
                              : pod.healthPct >= 65
                                ? 'text-amber-300'
                                : 'text-rose-300'
                          }`}
                        >
                          Health: {pod.healthPct}%
                        </span>
                        {pod.yieldBoostServings > 0 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-amber-200 font-semibold">
                            <Sparkles className="w-3 h-3" />+{pod.yieldBoostServings} Yield Boost
                          </span>
                        )}
                        {pod.moistureLocked && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-950/70 border border-sky-500/40 text-sky-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            Moisture-Locked
                          </span>
                        )}
                        {pod.leafShielded && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            Leaf Shielded
                          </span>
                        )}
                        {hasPestShield && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            Pest Shield Active
                          </span>
                        )}
                      </div>
                    )}

                    {/* Unlocked Bio Lab Sprays & Boosters (Direct Apply) */}
                    {pod.structureType && unlockedRemedies.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono uppercase tracking-wider text-teal-300">
                          Bio Lab:
                        </span>
                        {unlockedRemedies.map((alertType) => {
                          const r = BIO_RECIPES[alertType];
                          return (
                            <button
                              key={alertType}
                              type="button"
                              onClick={() => onApplyRemedyToPodSlot(pod.podIndex, alertType)}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-950/70 hover:bg-teal-600/35 border border-teal-500/45 text-[10px] font-semibold text-teal-200 cursor-pointer"
                            >
                              <FlaskConical className="w-2.5 h-2.5" />
                              <span>Apply {r.remedyName}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {pod.activeAlert && (
                      <div className="mt-2 rounded-lg border border-amber-500/50 bg-amber-950/60 px-3 py-2 text-xs text-amber-100 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="font-bold text-amber-200">{pod.activeAlert.title}</div>
                          <div className="text-[11px] text-amber-100/90 mt-0.5">
                            {pod.activeAlert.description}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Live Growth & Reservoir Bars */}
                    {pod.structureType && pod.cropId && (
                      <div className="mt-2.5 grid grid-cols-2 gap-3 text-[11px]">
                        <div>
                          <div className="flex justify-between text-slate-400 mb-1">
                            <span>Growth</span>
                            <span className="tabular-nums text-emerald-300 font-mono">
                              {live.growthPctExact.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              style={{ width: `${Math.max(2, live.growthPctExact)}%` }}
                              className="h-full bg-emerald-500 transition-all duration-500"
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-slate-400 mb-1">
                            <span>Water Reserve</span>
                            <span className="tabular-nums text-sky-300 font-mono">
                              {live.waterPct}% ({live.waterCountdownLabel})
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              style={{ width: `${live.waterPctExact}%` }}
                              className="h-full bg-sky-500 transition-all duration-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Expandable Details */}
                    {pod.structureType && crop && isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-800/90 rounded-lg bg-slate-950/70 p-3 text-xs space-y-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Stage
                            </div>
                            <div className="text-slate-100 font-semibold mt-0.5">
                              {getGrowthStageLabel(live.growthPctExact, live.harvestReady)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Time Remaining
                            </div>
                            <div className="text-emerald-300 font-mono font-semibold tabular-nums mt-0.5">
                              {live.countdownLabel}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Harvest Ready At
                            </div>
                            <div className="text-slate-200 font-medium mt-0.5">
                              {formatShortTimestamp(live.harvestAtMs)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Water Lasts
                            </div>
                            <div className="text-sky-300 font-mono font-semibold tabular-nums mt-0.5">
                              {live.waterCountdownLabel}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/70 text-[11px] text-slate-400">
                          <span>
                            Planted:{' '}
                            <strong className="text-slate-200">
                              {formatShortTimestamp(pod.plantedAtMs)}
                            </strong>
                            {' · '}
                            Yield:{' '}
                            <strong className="text-amber-300">
                              +{effectiveServings} servings
                            </strong>
                          </span>
                          <span className="text-emerald-400/90">
                            {crop.heatResilient ? 'El Niño Heat-Hardy' : 'Shade Cloth Recommended'}
                          </span>
                        </div>
                        {pod.structureType === 'horizontal' && (
                          <div className="pt-1.5 border-t border-slate-800/70 text-[11px] text-sky-200/90">
                            Capillary Wick: White cotton cord draws water passively from the PVC reservoir up to each net cup (zero pumps).
                          </div>
                        )}
                      </div>
                    )}

                    {/* 10 El Niño Seed Picker */}
                    {isPickingSeed && (
                      <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {EL_NINO_CROPS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              onPlantPodSeed(pod.podIndex, c.id);
                              setPlantingPod(null);
                              setExpandedPod(pod.podIndex);
                            }}
                            className="text-left rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700/80 p-2.5 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">{c.name}</span>
                              <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                                {c.maturityHours}h · +{c.servingsPerHarvest} srv
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                              {c.heatResilient ? 'Heat-Hardy · ' : ''}
                              {c.droughtTrait}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : activeTab === 'vertical' ? (
          <>
            {/* Allocated West Patio Vertical Tower Zone Summary */}
            <div className="px-5 py-2.5 bg-slate-900/50 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="text-slate-300 font-mono">
                West Patio Space ·{' '}
                <strong className={vTowerCount === 3 ? 'text-emerald-300' : 'text-sky-300'}>
                  {vTowerCount} of 3 Vertical Towers Placed
                </strong>
                <span className="text-slate-500"> · </span>
                <span className="text-slate-400">Built in Kitchen Room 1 Open Bay</span>
              </div>

              {!hasReadyTower && vTowerCount < 3 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onBuildVerticalTowerInKitchen();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>Build Vertical Tower in Kitchen</span>
                </button>
              )}
            </div>

            {/* 3 Vertical Tower Rack Slots */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {verticalRacks.map((slot) => {
                const vProt = verticalRackProtections[slot.slotIndex];
                const rawTierEq = verticalRackToTierState(slot);
                const tierEquivalent = vProt?.moistureLocked
                  ? {
                      ...rawTierEq,
                      waterDurationHours: Math.round(rawTierEq.waterDurationHours * 1.45),
                    }
                  : rawTierEq;
                const live = computeTierLiveMetrics(
                  tierEquivalent,
                  nowMs,
                  weatherMode,
                  shadeClothInstalled,
                  windbreakInstalled,
                  stormBraceInstalled,
                  maxHarvestHoursCap,
                  solarPumpEfficiencyPct
                );
                const crop = getCropById(slot.cropId);
                const matDef = slot.built ? getRackMaterialById(slot.materialId) : null;
                const isPickingSeed =
                  plantingVerticalSlot === slot.slotIndex && !compostNeedsRefresh;
                const isExpanded = expandedVerticalSlot === slot.slotIndex;
                const vHasPestShield = Boolean(
                  vProt?.pestShieldedUntilMs && vProt.pestShieldedUntilMs > nowMs
                );

                return (
                  <div
                    key={slot.slotIndex}
                    className={`rounded-xl border p-3.5 ${
                      slot.towerInstalled
                        ? 'bg-slate-900 border-slate-800'
                        : 'bg-slate-900/65 border-emerald-500/35'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-300 tabular-nums shrink-0">
                          BAY V{slot.slotIndex + 1}
                        </span>
                        {slot.towerInstalled ? (
                          <>
                            <span className="text-sm font-semibold text-white truncate tabular-nums">
                              {live.statusText}
                            </span>
                            {matDef && (
                              <span className="text-[11px] font-mono text-slate-400 truncate">
                                · {matDef.shortName} · by {slot.builderName}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-sm font-semibold text-emerald-200 truncate">
                            {hasReadyTower
                              ? 'Open Vertical Bay · Ready to Place Kitchen Tower'
                              : slot.built
                                ? 'Stand Ready · Build Vertical Tower in Kitchen Bay'
                                : 'Open Vertical Bay · Build Tower in Kitchen Room 1'}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {!slot.towerInstalled ? (
                          <>
                            {hasReadyTower ? (
                              <button
                                type="button"
                                onClick={() => onDeployVerticalTower(slot.slotIndex)}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Place Vertical Tower Here</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onBuildVerticalTowerInKitchen();
                                }}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Hammer className="w-3.5 h-3.5" />
                                <span>Build in Kitchen Open Bay</span>
                              </button>
                            )}
                            {!slot.built && (
                              <button
                                type="button"
                                onClick={() => onOpenVerticalRackWorkbench(slot.slotIndex)}
                                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                              >
                                <Hammer className="w-3 h-3" />
                                <span>Customize Stand</span>
                              </button>
                            )}
                          </>
                        ) : !slot.cropId ? (
                          compostNeedsRefresh ? (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onSwitchToCompost();
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Recycle className="w-3.5 h-3.5" />
                              <span>Bring Compost First</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setPlantingVerticalSlot(isPickingSeed ? null : slot.slotIndex)
                              }
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Sprout className="w-3.5 h-3.5" />
                              <span>{isPickingSeed ? 'Close Seeds' : 'Choose Seed (10)'}</span>
                            </button>
                          )
                        ) : (
                          <>
                            {live.waterPct < 90 && (
                              <button
                                type="button"
                                disabled={!canWaterFromSupply}
                                onClick={() => onWaterVerticalRack(slot.slotIndex)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                  canWaterFromSupply
                                    ? 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Droplets className="w-3.5 h-3.5" />
                                <span>
                                  {!canWaterFromSupply
                                    ? 'Refill JoJo (3 L)'
                                    : slot.wateredAtMs === null
                                      ? 'Water (-3 L)'
                                      : 'Refill (-3 L)'}
                                </span>
                              </button>
                            )}
                            {live.harvestReady && (
                              <button
                                type="button"
                                onClick={() => onHarvestVerticalRack(slot.slotIndex)}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>
                                  {crop && vProt?.yieldBoostServings
                                    ? `Harvest (+${crop.servingsPerHarvest + vProt.yieldBoostServings})`
                                    : 'Harvest Crop'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedVerticalSlot(isExpanded ? null : slot.slotIndex)
                              }
                              aria-expanded={isExpanded}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
                            >
                              <span>Details</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Bio Lab Unlocked Boosts & Direct Apply for Vertical Tower */}
                    {slot.built && slot.towerInstalled && (unlockedRemedies.length > 0 || vProt) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                        {vProt && vProt.yieldBoostServings > 0 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-amber-200 font-semibold">
                            <Sparkles className="w-3 h-3" />+{vProt.yieldBoostServings} Yield Boost
                          </span>
                        )}
                        {vProt?.moistureLocked && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-950/70 border border-sky-500/40 text-sky-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            Moisture-Locked
                          </span>
                        )}
                        {vProt?.leafShielded && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            Leaf Shielded
                          </span>
                        )}
                        {vHasPestShield && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            Pest Shield Active
                          </span>
                        )}
                        {unlockedRemedies.map((alertType) => (
                          <button
                            key={alertType}
                            type="button"
                            onClick={() => onApplyRemedyToVerticalRack(slot.slotIndex, alertType)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-950/70 hover:bg-teal-600/35 border border-teal-500/45 font-semibold text-teal-200 cursor-pointer"
                          >
                            <FlaskConical className="w-2.5 h-2.5" />
                            <span>Apply {BIO_RECIPES[alertType].remedyName}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Live Growth & Reservoir Bars */}
                    {slot.built && slot.towerInstalled && slot.cropId && (
                      <div className="mt-2.5 grid grid-cols-2 gap-3 text-[11px]">
                        <div>
                          <div className="flex justify-between text-slate-400 mb-1">
                            <span>Growth</span>
                            <span className="tabular-nums text-emerald-300 font-mono">
                              {live.growthPctExact.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              style={{ width: `${Math.max(2, live.growthPctExact)}%` }}
                              className="h-full bg-emerald-500 transition-all duration-500"
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-slate-400 mb-1">
                            <span>Water Reserve</span>
                            <span className="tabular-nums text-sky-300 font-mono">
                              {live.waterPct}% ({live.waterCountdownLabel})
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              style={{ width: `${live.waterPctExact}%` }}
                              className="h-full bg-sky-500 transition-all duration-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Expandable Details */}
                    {slot.built && slot.towerInstalled && crop && isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-800/90 rounded-lg bg-slate-950/70 p-3 text-xs space-y-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Stage
                            </div>
                            <div className="text-slate-100 font-semibold mt-0.5">
                              {getGrowthStageLabel(live.growthPctExact, live.harvestReady)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Time Remaining
                            </div>
                            <div className="text-emerald-300 font-mono font-semibold tabular-nums mt-0.5">
                              {live.countdownLabel}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Harvest Ready At
                            </div>
                            <div className="text-slate-200 font-medium mt-0.5">
                              {formatShortTimestamp(live.harvestAtMs)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Water Lasts
                            </div>
                            <div className="text-sky-300 font-mono font-semibold tabular-nums mt-0.5">
                              {live.waterCountdownLabel}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/70 text-[11px] text-slate-400">
                          <span>
                            Planted:{' '}
                            <strong className="text-slate-200">
                              {formatShortTimestamp(slot.plantedAtMs)}
                            </strong>
                            {' · '}
                            Yield:{' '}
                            <strong className="text-amber-300">
                              +{crop.servingsPerHarvest} servings
                            </strong>
                          </span>
                          <span className="text-emerald-400/90">
                            {crop.heatResilient ? 'El Niño Heat-Hardy' : 'Shade Cloth Recommended'}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* 10 El Niño Seed Picker */}
                    {isPickingSeed && (
                      <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {EL_NINO_CROPS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              onPlantVerticalSeed(slot.slotIndex, c.id);
                              setPlantingVerticalSlot(null);
                              setExpandedVerticalSlot(slot.slotIndex);
                            }}
                            className="text-left rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700/80 p-2.5 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">{c.name}</span>
                              <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                                {c.maturityHours}h · +{c.servingsPerHarvest} srv
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                              {c.heatResilient ? 'Heat-Hardy · ' : ''}
                              {c.droughtTrait}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {/* Rack Size Selector (1 to 6 Racks) + Multi-Rack Assembly Progress */}
            <div className="px-5 py-2.5 bg-slate-900/50 border-b border-slate-800 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-300">
                  Choose Rack Count (1–6):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {RACK_OPTIONS.map((opt) => {
                    const disabled = opt.size < minAllowedSize;
                    const active = rackSize === opt.size;
                    return (
                      <button
                        key={opt.size}
                        type="button"
                        disabled={disabled}
                        onClick={() => onChangeRackSize(opt.size)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-400 cursor-pointer'
                            : disabled
                              ? 'bg-slate-900 text-slate-600 border-slate-800 cursor-not-allowed'
                              : 'bg-slate-900 text-slate-300 border-slate-700 hover:text-white cursor-pointer'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-300 font-mono">
                  Racks Built:{' '}
                  <strong className={builtCount === rackSize ? 'text-emerald-300' : 'text-amber-300'}>
                    {builtCount} of {rackSize} Built
                  </strong>
                  <span className="text-slate-500"> · </span>
                  <span className="text-slate-400">
                    {firstUnbuiltIndex !== undefined
                      ? 'Assemble each rack before placing pipes or planting'
                      : 'All selected racks assembled & ready'}
                  </span>
                </span>

                {firstUnbuiltIndex !== undefined && (
                  <button
                    type="button"
                    onClick={() => onOpenRackWorkbench(firstUnbuiltIndex)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Hammer className="w-3.5 h-3.5" />
                    <span>
                      Build Rack {firstUnbuiltIndex + 1} of {rackSize} in 3D
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Tier List with Expandable Real-Time Crop Progress Dropdowns */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
              {tiers.slice(0, Math.max(1, Math.min(6, rackSize))).map((tier, idx) => {
                const pvcProt = pvcTierProtections[idx];
                const effectiveTier = pvcProt?.moistureLocked
                  ? { ...tier, waterDurationHours: Math.round(tier.waterDurationHours * 1.45) }
                  : tier;
                const live = computeTierLiveMetrics(
                  effectiveTier,
                  nowMs,
                  weatherMode,
                  shadeClothInstalled,
                  windbreakInstalled,
                  stormBraceInstalled,
                  maxHarvestHoursCap,
                  solarPumpEfficiencyPct
                );
                const crop = getCropById(tier.cropId);
                const builtInfo = builtMap.get(idx);
                const matDef = builtInfo ? getRackMaterialById(builtInfo.materialId) : null;
                const isPickingSeed = plantingTier === idx && !compostNeedsRefresh;
                const isExpanded = expandedTier === idx;
                const pvcHasPestShield = Boolean(
                  pvcProt?.pestShieldedUntilMs && pvcProt.pestShieldedUntilMs > nowMs
                );

                return (
                  <div
                    key={idx}
                    className={`group rounded-xl border p-3.5 ${
                      builtInfo
                        ? 'bg-slate-900 border-slate-800'
                        : 'bg-slate-900/55 border-amber-500/35'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-slate-800 text-emerald-300 tabular-nums shrink-0">
                          RACK {idx + 1}
                        </span>
                        {builtInfo && matDef ? (
                          <>
                            <span className="text-sm font-semibold text-white truncate tabular-nums">
                              {live.statusText}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400 truncate">
                              · {matDef.shortName} · by {builtInfo.builderName}
                            </span>
                          </>
                        ) : (
                          <span className="text-sm font-semibold text-amber-200 truncate">
                            Needs 3D 5-Step Frame &amp; Drill Build
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {!builtInfo ? (
                          <button
                            type="button"
                            onClick={() => onOpenRackWorkbench(idx)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <Hammer className="w-3.5 h-3.5" />
                            <span>Build Rack {idx + 1} in 3D</span>
                          </button>
                        ) : !tier.pipeInstalled ? (
                          hasReadyPipe ? (
                            <button
                              type="button"
                              onClick={() => onDeployPipe(idx)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Place PVC Pipe Here</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={onBuildAnotherPipe}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Hammer className="w-3.5 h-3.5" />
                              <span>Build Flat Pipe in Kitchen</span>
                            </button>
                          )
                        ) : !tier.cropId ? (
                          compostNeedsRefresh ? (
                            <button
                              type="button"
                              onClick={() => {
                                onClose();
                                onSwitchToCompost();
                              }}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Recycle className="w-3.5 h-3.5" />
                              <span>Bring Compost First</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPlantingTier(isPickingSeed ? null : idx)}
                              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Sprout className="w-3.5 h-3.5" />
                              <span>{isPickingSeed ? 'Close Seeds' : 'Choose Seed (10)'}</span>
                            </button>
                          )
                        ) : (
                          <>
                            {live.waterPct < 90 && (
                              <button
                                type="button"
                                disabled={!canWaterFromSupply}
                                onClick={() => onWaterTier(idx)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                                  canWaterFromSupply
                                    ? 'bg-sky-600 hover:bg-sky-500 text-white cursor-pointer'
                                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                                }`}
                              >
                                <Droplets className="w-3.5 h-3.5" />
                                <span>
                                  {!canWaterFromSupply
                                    ? 'Refill JoJo (3 L)'
                                    : tier.wateredAtMs === null
                                      ? 'Water (-3 L)'
                                      : 'Refill (-3 L)'}
                                </span>
                              </button>
                            )}
                            {live.harvestReady && (
                              <button
                                type="button"
                                onClick={() => onHarvestTier(idx)}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                              >
                                <Sparkles className="w-3.5 h-3.5" />
                                <span>
                                  {crop && pvcProt?.yieldBoostServings
                                    ? `Harvest (+${crop.servingsPerHarvest + pvcProt.yieldBoostServings})`
                                    : 'Harvest Crop'}
                                </span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setExpandedTier(isExpanded ? null : idx)}
                              aria-expanded={isExpanded}
                              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium cursor-pointer"
                            >
                              <span>Details</span>
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Bio Lab Unlocked Sprays & Boosters for PVC Pipe Rack */}
                    {tier.pipeInstalled && (unlockedRemedies.length > 0 || pvcProt) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                        {pvcProt && pvcProt.yieldBoostServings > 0 && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-950/70 border border-amber-500/40 text-amber-200 font-semibold">
                            <Sparkles className="w-3 h-3" />+{pvcProt.yieldBoostServings} Yield Boost
                          </span>
                        )}
                        {pvcProt?.moistureLocked && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-950/70 border border-sky-500/40 text-sky-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            Moisture-Locked
                          </span>
                        )}
                        {pvcProt?.leafShielded && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            Leaf Shielded
                          </span>
                        )}
                        {pvcHasPestShield && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/70 border border-emerald-500/40 text-emerald-200 font-semibold">
                            <ShieldCheck className="w-3 h-3" />
                            Pest Shield Active
                          </span>
                        )}
                        {unlockedRemedies.map((alertType) => (
                          <button
                            key={alertType}
                            type="button"
                            onClick={() => onApplyRemedyToPvcTier(idx, alertType)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-teal-950/70 hover:bg-teal-600/35 border border-teal-500/45 font-semibold text-teal-200 cursor-pointer"
                          >
                            <FlaskConical className="w-2.5 h-2.5" />
                            <span>Apply {BIO_RECIPES[alertType].remedyName}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Live Growth & Reservoir Bars */}
                    {tier.pipeInstalled && tier.cropId && (
                      <div className="mt-2.5 grid grid-cols-2 gap-3 text-[11px]">
                        <div>
                          <div className="flex justify-between text-slate-400 mb-1">
                            <span>Growth</span>
                            <span className="tabular-nums text-emerald-300 font-mono">
                              {live.growthPctExact.toFixed(1)}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              style={{ width: `${Math.max(2, live.growthPctExact)}%` }}
                              className="h-full bg-emerald-500 transition-all duration-500"
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-slate-400 mb-1">
                            <span>Water Reserve</span>
                            <span className="tabular-nums text-sky-300 font-mono">
                              {live.waterPct}% ({live.waterCountdownLabel})
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                            <div
                              style={{ width: `${live.waterPctExact}%` }}
                              className="h-full bg-sky-500 transition-all duration-500"
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {tier.pipeInstalled && (
                      <div className="mt-1.5 hidden group-hover:flex items-center gap-1.5 text-[11px] text-sky-200/90">
                        <Droplets className="w-3 h-3 text-sky-400 shrink-0" />
                        <span>
                          Capillary Wick: Draws water passively from the PVC reservoir up to each net cup.
                        </span>
                      </div>
                    )}

                    {/* Expandable Real-Time Crop Progress Dropdown */}
                    {tier.pipeInstalled && crop && isExpanded && (
                      <div className="mt-3 pt-3 border-t border-slate-800/90 rounded-lg bg-slate-950/70 p-3 text-xs space-y-2">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Stage
                            </div>
                            <div className="text-slate-100 font-semibold mt-0.5">
                              {getGrowthStageLabel(live.growthPctExact, live.harvestReady)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Time Remaining
                            </div>
                            <div className="text-emerald-300 font-mono font-semibold tabular-nums mt-0.5">
                              {live.countdownLabel}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Harvest Ready At
                            </div>
                            <div className="text-slate-200 font-medium mt-0.5">
                              {formatShortTimestamp(live.harvestAtMs)}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] uppercase tracking-wider text-slate-400">
                              Water Lasts
                            </div>
                            <div className="text-sky-300 font-mono font-semibold tabular-nums mt-0.5">
                              {live.waterCountdownLabel}
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-800/70 text-[11px] text-slate-400">
                          <span>
                            Planted:{' '}
                            <strong className="text-slate-200">
                              {formatShortTimestamp(tier.plantedAtMs)}
                            </strong>
                            {' · '}
                            Yield:{' '}
                            <strong className="text-amber-300">
                              +{crop.servingsPerHarvest} servings
                            </strong>
                          </span>
                          <span className="text-emerald-400/90">
                            {crop.heatResilient ? 'El Niño Heat-Hardy' : 'Shade Cloth Recommended'}
                          </span>
                        </div>
                        <div className="pt-1.5 border-t border-slate-800/70 text-[11px] text-sky-200/90">
                          Capillary Wick: White cotton cord draws water passively from the PVC reservoir up to each net cup (zero pumps).
                        </div>
                      </div>
                    )}

                    {/* 10 El Niño Seed Picker */}
                    {isPickingSeed && (
                      <div className="mt-3 pt-3 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {EL_NINO_CROPS.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              onPlantSeed(idx, c.id);
                              setPlantingTier(null);
                              setExpandedTier(idx);
                            }}
                            className="text-left rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700/80 p-2.5 transition-colors cursor-pointer"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white">{c.name}</span>
                              <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                                {c.maturityHours}h · +{c.servingsPerHarvest} srv
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                              {c.heatResilient ? 'Heat-Hardy · ' : ''}
                              {c.droughtTrait}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
