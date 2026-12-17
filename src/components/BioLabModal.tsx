import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Beaker,
  CheckCircle2,
  Clock,
  FlaskConical,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { EinsteinSvgPortrait } from './EinsteinNarrator';
import {
  BIO_INGREDIENTS,
  BIO_RECIPES,
  STRUCTURE_LABELS,
  getIngredientById,
  getNextRequiredIngredient,
  type BioAlertType,
  type BioIngredientId,
  type BioLabCraftSession,
  type CraftedRemedyItem,
  type CrisisWindowStatus,
  type GardenPodSlot,
} from '../workshop/bioLabData';
import { getCropById } from '../workshop/crops';

interface BioLabModalProps {
  open: boolean;
  pods: GardenPodSlot[];
  craftedRemedy: CraftedRemedyItem | null;
  unlockedRemedies: BioAlertType[];
  crisisStatus: CrisisWindowStatus;
  profESpeaking: boolean;
  craftSession?: BioLabCraftSession;
  onSelectRecipe?: (alertType: BioAlertType) => void;
  onToggleIngredient?: (id: BioIngredientId) => void;
  onSelectTargetPod?: (podIndex: 0 | 1 | 2 | null) => void;
  onClearCollected?: () => void;
  onClose: () => void;
  onHudGuidance: (text: string) => void;
  onReplayVoiceover?: () => void;
  onTriggerTestAlert: () => void;
  onCraftRemedy: (
    alertType: BioAlertType,
    ingredients: BioIngredientId[],
    targetPodIndex: 0 | 1 | 2 | null
  ) => void;
  onDiscardRemedy: () => void;
  onGoToGardenPod: (podIndex: 0 | 1 | 2 | null) => void;
}

const SHELVES: Array<{
  id: 'botanical' | 'liquid' | 'shield';
  title: string;
}> = [
  { id: 'botanical', title: 'Rack 1 · Botanical Actives' },
  { id: 'liquid', title: 'Rack 2 · Carriers & Wetting Agents' },
  { id: 'shield', title: 'Rack 3 · Compost & Moisture Shields' },
];

export const BioLabModal: React.FC<BioLabModalProps> = ({
  open,
  pods,
  craftedRemedy,
  unlockedRemedies,
  crisisStatus,
  profESpeaking,
  craftSession,
  onSelectRecipe,
  onToggleIngredient,
  onSelectTargetPod,
  onClearCollected,
  onClose,
  onHudGuidance,
  onReplayVoiceover,
  onTriggerTestAlert,
  onCraftRemedy,
  onDiscardRemedy,
  onGoToGardenPod,
}) => {
  const occupiedPods = useMemo(
    () => pods.filter((p) => p.structureType !== null),
    [pods]
  );
  const alertedPods = useMemo(
    () => occupiedPods.filter((p) => p.activeAlert !== null),
    [occupiedPods]
  );

  const [localPodIndex, setLocalPodIndex] = useState<0 | 1 | 2 | null>(null);
  const [localRecipeType, setLocalRecipeType] = useState<BioAlertType>('pest_chewing');
  const [localTrayIngredients, setLocalTrayIngredients] = useState<BioIngredientId[]>([]);

  const isControlled = Boolean(craftSession);
  const selectedPodIndex = craftSession ? craftSession.targetPodIndex : localPodIndex;
  const selectedRecipeType = craftSession ? craftSession.recipeType : localRecipeType;
  const trayIngredients = craftSession ? craftSession.collectedIngredients : localTrayIngredients;

  const setSelectedPodIndex = (podIdx: 0 | 1 | 2 | null) => {
    if (onSelectTargetPod) {
      onSelectTargetPod(podIdx);
    } else {
      setLocalPodIndex(podIdx);
    }
  };

  useEffect(() => {
    if (!open || isControlled) return;
    const primaryAlertPod = alertedPods[0] ?? occupiedPods[0] ?? null;
    if (primaryAlertPod) {
      setLocalPodIndex(primaryAlertPod.podIndex);
      if (primaryAlertPod.activeAlert) {
        setLocalRecipeType(primaryAlertPod.activeAlert.alertType);
      }
    } else {
      setLocalPodIndex(null);
    }
    setLocalTrayIngredients([]);
  }, [open, isControlled, alertedPods.length, occupiedPods.length]);

  useEffect(() => {
    if (!open || isControlled || selectedPodIndex === null) return;
    const currentPod = pods.find((p) => p.podIndex === selectedPodIndex);
    if (currentPod?.activeAlert) {
      setLocalRecipeType(currentPod.activeAlert.alertType);
    }
  }, [open, isControlled, selectedPodIndex, pods]);

  if (!open) return null;

  const targetPod =
    selectedPodIndex !== null
      ? pods.find((p) => p.podIndex === selectedPodIndex && p.structureType !== null) ?? null
      : null;
  const activeAlertOnTarget = targetPod?.activeAlert ?? null;
  const activeAlertAnywhere = alertedPods[0] ?? null;

  // Determine which recipe should show guided glowing orbs
  const guidedRecipe: typeof BIO_RECIPES[BioAlertType] | null = isControlled
    ? BIO_RECIPES[selectedRecipeType]
    : activeAlertOnTarget
      ? BIO_RECIPES[activeAlertOnTarget.alertType]
      : activeAlertAnywhere?.activeAlert
        ? BIO_RECIPES[activeAlertAnywhere.activeAlert.alertType]
        : null;

  const activeRecipe = guidedRecipe ?? BIO_RECIPES[selectedRecipeType];
  const traySet = new Set(trayIngredients);
  const requiredSet = new Set(activeRecipe.ingredients);
  const hasAllRequired = activeRecipe.ingredients.every((id) => traySet.has(id));
  const hasExtraIngredients = trayIngredients.some((id) => !requiredSet.has(id));
  const canCraft = Boolean(hasAllRequired && !hasExtraIngredients);
  const nextRequiredId = getNextRequiredIngredient({
    recipeType: activeRecipe.alertType,
    collectedIngredients: trayIngredients,
    targetPodIndex: selectedPodIndex,
  });

  const targetCrop = getCropById(targetPod?.cropId ?? null);
  const targetStructLabel =
    targetPod?.structureType ? STRUCTURE_LABELS[targetPod.structureType] : 'All Pods & PVC Racks';

  const handleToggleIngredient = (id: BioIngredientId) => {
    if (onToggleIngredient) {
      onToggleIngredient(id);
      return;
    }
    const ingDef = getIngredientById(id);
    const exists = traySet.has(id);
    const next = exists
      ? trayIngredients.filter((item) => item !== id)
      : [...trayIngredients, id];
    setLocalTrayIngredients(next);

    if (!exists) {
      const recipeNote = activeRecipe.ingredientGuidance[id];
      const msg = recipeNote
        ? `${ingDef.name} added: ${recipeNote}`
        : `${ingDef.name} added to mixing bench (${ingDef.shortDesc})`;
      onHudGuidance(msg);
    }
  };

  const handleSelectRecipeCard = (alertType: BioAlertType) => {
    if (onSelectRecipe) {
      onSelectRecipe(alertType);
    } else {
      setLocalRecipeType(alertType);
    }
    onHudGuidance(BIO_RECIPES[alertType].hudSummary);
  };

  const handleClearTray = () => {
    if (onClearCollected) {
      onClearCollected();
    } else {
      setLocalTrayIngredients([]);
    }
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/88 flex flex-col p-2.5 sm:p-4 overflow-hidden">
      <div className="w-full max-w-5xl mx-auto flex-1 min-h-0 flex flex-col rounded-2xl bg-slate-950 border border-emerald-500/45 shadow-2xl overflow-hidden">
        {/* Top Modal Header */}
        <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-slate-900/75">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
              <FlaskConical className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                Door 5 · Bio Lab &amp; Natural Remedies
              </div>
              <h2 className="text-sm sm:text-base font-bold text-white truncate">
                DIY Organic Plant Care &amp; Crisis Crafting Bench
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                onReplayVoiceover
                  ? onReplayVoiceover()
                  : onHudGuidance(
                      guidedRecipe
                        ? guidedRecipe.hudSummary
                        : 'Select a recipe or follow glowing orbs during an active 15:00–19:00 alert to brew organic plant protection.'
                    )
              }
              title="Play Prof. E spoken audio guide"
              aria-label="Play Prof. E spoken audio guide"
              className="shrink-0 w-8 h-8 rounded-lg bg-slate-950 hover:bg-slate-800 border border-emerald-500/45 overflow-hidden flex items-end justify-center cursor-pointer"
            >
              <EinsteinSvgPortrait speaking={profESpeaking} />
            </button>

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border ${
                crisisStatus.isActiveWindow
                  ? 'bg-amber-500/20 text-amber-200 border-amber-400/50'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              <Clock className="w-3 h-3 shrink-0" />
              <span>{crisisStatus.badgeText}</span>
            </span>

            <button
              type="button"
              onClick={onTriggerTestAlert}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/40 text-[11px] font-semibold cursor-pointer whitespace-nowrap"
              title="Trigger a sample Garden Pod alert for facilitator testing"
            >
              Test Alert
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Bio Lab"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Scrollable Bio Lab Workspace */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left 7 Cols: Organized Ingredient Racks (with Glowing Orb Guidance) */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-mono uppercase tracking-wider text-slate-300 font-bold">
                Ingredient Shelves (9 Organic Supplies)
              </div>
              {guidedRecipe ? (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-400/50 text-[11px] font-semibold text-emerald-300">
                  <Sparkles className="w-3 h-3" />
                  <span>Glowing orbs mark needed items for {guidedRecipe.alertTitle}</span>
                </span>
              ) : (
                <span className="text-[11px] text-slate-400">
                  Click any ingredient to stage it on your mixing bench
                </span>
              )}
            </div>

            <div className="space-y-3">
              {SHELVES.map((shelf) => {
                const shelfItems = BIO_INGREDIENTS.filter((i) => i.shelf === shelf.id);
                return (
                  <div
                    key={shelf.id}
                    className="rounded-xl bg-slate-900/75 border border-slate-800 p-3 space-y-2"
                  >
                    <div className="text-[11px] font-mono uppercase tracking-wider text-amber-300 font-semibold">
                      {shelf.title}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {shelfItems.map((ing) => {
                        const inTray = traySet.has(ing.id);
                        const isRequiredForGuided = Boolean(
                          guidedRecipe && guidedRecipe.ingredients.includes(ing.id)
                        );
                        const showOrb = isRequiredForGuided && !inTray;
                        const isNextOrb = ing.id === nextRequiredId;

                        return (
                          <button
                            key={ing.id}
                            type="button"
                            onClick={() => handleToggleIngredient(ing.id)}
                            className={`relative text-left rounded-xl border p-2.5 transition-all cursor-pointer ${
                              inTray
                                ? 'bg-emerald-950/65 border-emerald-400 text-white'
                                : isNextOrb
                                  ? 'bg-slate-950 border-amber-400 text-white'
                                  : showOrb
                                    ? 'bg-slate-950 border-emerald-400/80 text-white'
                                    : 'bg-slate-950/90 border-slate-800 hover:border-slate-600 text-slate-200'
                            }`}
                          >
                            {/* Guided Pulsing Glowing Orb Indicator */}
                            {showOrb && (
                              <span
                                aria-label={isNextOrb ? 'Next step orb' : 'Required ingredient orb'}
                                className={`animate-bio-orb absolute -top-2 -right-2 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center z-10 ${
                                  isNextOrb ? 'bg-amber-400' : 'bg-emerald-400'
                                }`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-950" />
                              </span>
                            )}

                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className="w-3 h-3 rounded-full shrink-0 border border-white/30"
                                  style={{ backgroundColor: ing.swatchHex }}
                                />
                                <span className="text-xs font-bold truncate">{ing.name}</span>
                              </div>
                              {inTray && (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              )}
                            </div>
                            <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                              {ing.shortDesc}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 5 Cols: Target Pod + Mixing Bench + Crafted Glowing Slot */}
          <div className="lg:col-span-5 space-y-3">
            {/* Target Pod / Rack Selector */}
            <div className="rounded-xl bg-slate-900/85 border border-slate-800 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-sky-300 font-bold">
                  1 · Target Pod / PVC / Tower Rack
                </div>
                {unlockedRemedies.length > 0 && (
                  <span className="text-[10px] font-mono text-emerald-300">
                    {unlockedRemedies.length}/4 Unlocked
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedPodIndex(null)}
                  className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                    selectedPodIndex === null
                      ? 'bg-emerald-950/60 border-emerald-400 text-white'
                      : 'bg-slate-950 border-slate-800 hover:border-slate-600 text-slate-200'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold">All Garden Pods &amp; PVC / Tower Racks</div>
                    <div className="text-[11px] text-slate-400">
                      Crafting unlocks this item directly for Pods, Pipe Racks &amp; Vertical Towers
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-emerald-300 shrink-0">Universal</span>
                </button>

                {pods.map((pod) => {
                  if (!pod.structureType) {
                    return (
                      <div
                        key={pod.podIndex}
                        className="rounded-lg bg-slate-950/50 border border-slate-800/70 px-2.5 py-1.5 text-[11px] text-slate-500 flex items-center justify-between"
                      >
                        <span>Pod {pod.podIndex + 1} · Open Slot</span>
                        <span>Empty</span>
                      </div>
                    );
                  }
                  const crop = getCropById(pod.cropId);
                  const selected = selectedPodIndex === pod.podIndex;
                  return (
                    <button
                      key={pod.podIndex}
                      type="button"
                      onClick={() => setSelectedPodIndex(pod.podIndex)}
                      className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                        selected
                          ? 'bg-sky-950/60 border-sky-400 text-white'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-600 text-slate-200'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold flex items-center gap-1.5">
                          <span>Pod {pod.podIndex + 1}</span>
                          <span className="text-emerald-300 font-mono text-[10px]">
                            {STRUCTURE_LABELS[pod.structureType]}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 truncate">
                          {crop ? crop.name : 'Structure ready (unplanted)'} · Health {pod.healthPct}%
                        </div>
                      </div>
                      {pod.activeAlert ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300 text-[10px] font-bold shrink-0">
                          <AlertTriangle className="w-3 h-3" />
                          <span>{pod.activeAlert.title}</span>
                        </span>
                      ) : (
                        <span className="text-[10px] font-mono text-emerald-400 shrink-0">
                          Healthy
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recipe Selector + Mixing Bench */}
            <div className="rounded-xl bg-slate-900/85 border border-slate-800 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] font-mono uppercase tracking-wider text-emerald-300 font-bold">
                  2 · Bio Lab Mixing Bench
                </div>
                {trayIngredients.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearTray}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Clear Mix</span>
                  </button>
                )}
              </div>

              {/* 4 Remedy Formula Tabs */}
              <div className="grid grid-cols-2 gap-1.5">
                {(Object.keys(BIO_RECIPES) as BioAlertType[]).map((type) => {
                  const r = BIO_RECIPES[type];
                  const isActive = activeRecipe.alertType === type;
                  const isAlertMatch = activeAlertOnTarget?.alertType === type;
                  const isUnlocked = unlockedRemedies.includes(type);
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => handleSelectRecipeCard(type)}
                      className={`rounded-lg border px-2 py-1.5 text-left text-[11px] transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-600/25 border-emerald-400 text-white font-bold'
                          : 'bg-slate-950 border-slate-800 hover:border-slate-600 text-slate-300'
                      }`}
                    >
                      <div className="truncate flex items-center justify-between gap-1">
                        <span className="truncate">{r.remedyName}</span>
                        {isUnlocked && (
                          <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 truncate">
                        {isAlertMatch
                          ? '★ Matches Active Alert'
                          : isUnlocked
                            ? 'Unlocked for Pods & Racks'
                            : r.alertTitle}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Required Checklist */}
              <div className="rounded-lg bg-slate-950 border border-slate-800 p-2.5 space-y-1.5">
                <div className="text-[11px] font-semibold text-white flex items-center justify-between">
                  <span>{activeRecipe.remedyName}</span>
                  <span className="text-[10px] font-mono text-emerald-400">
                    {activeRecipe.ingredients.filter((id) => traySet.has(id)).length}/
                    {activeRecipe.ingredients.length} Ready
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeRecipe.ingredients.map((id) => {
                    const ing = getIngredientById(id);
                    const done = traySet.has(id);
                    return (
                      <span
                        key={id}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-mono border ${
                          done
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : 'bg-slate-900 border-slate-700 text-slate-400'
                        }`}
                      >
                        {done ? '✓ ' : '+ '}
                        {ing.name}
                      </span>
                    );
                  })}
                </div>
                {hasExtraIngredients && (
                  <p className="text-[11px] text-amber-300">
                    Remove extra ingredients that do not belong in {activeRecipe.remedyName}.
                  </p>
                )}
              </div>

              <button
                type="button"
                disabled={!canCraft}
                onClick={() =>
                  onCraftRemedy(
                    activeRecipe.alertType,
                    trayIngredients,
                    targetPod?.structureType ? targetPod.podIndex : null
                  )
                }
                className={`w-full py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors ${
                  canCraft
                    ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                    : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                }`}
              >
                <Beaker className="w-4 h-4" />
                <span>
                  {targetPod?.structureType
                    ? `Craft & Unlock ${activeRecipe.remedyName} (Pod ${targetPod.podIndex + 1})`
                    : `Craft & Unlock ${activeRecipe.remedyName}`}
                </span>
              </button>

              <div className="text-[10px] font-mono text-slate-400 text-center">
                {targetPod?.structureType
                  ? `Target: ${targetCrop ? targetCrop.name : 'Pod Crop'} · Pod ${targetPod.podIndex + 1} (${targetStructLabel})`
                  : 'Unlocks directly for any Garden Pod, Horizontal PVC Pipe, or Vertical Tower'}
              </div>
            </div>

            {/* Active Crafted Item Slot with Persistent Glow & Target Tag */}
            <div
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                craftedRemedy
                  ? 'animate-crafted-glow bg-emerald-950/60 border-emerald-400'
                  : 'bg-slate-900/60 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono uppercase tracking-wider font-bold text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Active Crafted Remedy Slot</span>
                </span>
                {craftedRemedy && (
                  <button
                    type="button"
                    onClick={onDiscardRemedy}
                    className="text-[10px] font-mono text-slate-400 hover:text-white cursor-pointer"
                  >
                    Discard
                  </button>
                )}
              </div>

              {craftedRemedy ? (
                <>
                  <div>
                    <div className="text-sm font-bold text-white">{craftedRemedy.remedyName}</div>
                    <div className="text-[11px] text-emerald-200">
                      {craftedRemedy.remedyEffectLabel}
                    </div>
                  </div>

                  {/* Exact Ingredients Inside */}
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1">
                      Ingredients Inside:
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {craftedRemedy.ingredients.map((id) => (
                        <span
                          key={id}
                          className="px-2 py-0.5 rounded bg-slate-950/85 border border-emerald-500/40 text-[10px] font-mono text-emerald-200"
                        >
                          {getIngredientById(id).name}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Explicit Target Tag */}
                  <div className="rounded-lg bg-slate-950/90 border border-amber-400/50 px-2.5 py-2 text-xs text-amber-100">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-amber-300 font-bold block">
                      Unlocked &amp; Ready For:
                    </span>
                    <span className="font-semibold">
                      {craftedRemedy.targetPodIndex !== null
                        ? `${craftedRemedy.targetCropName} · Pod ${craftedRemedy.targetPodIndex + 1} (${craftedRemedy.targetStructureLabel}) + All PVC & Tower Racks`
                        : 'All Garden Pods, Original PVC Pipes & Vertical Towers'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onGoToGardenPod(craftedRemedy.targetPodIndex)}
                    className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>
                      {craftedRemedy.targetPodIndex !== null
                        ? `Go to Garden Pod ${craftedRemedy.targetPodIndex + 1} (Apply to Pods & Racks)`
                        : 'Go to 2 Garden (Apply to Pods & Racks)'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </>
              ) : unlockedRemedies.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-emerald-200">
                    Unlocked items ready in Door 2 Garden for Pods, PVC Pipes &amp; Vertical Racks:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {unlockedRemedies.map((rt) => (
                      <span
                        key={rt}
                        className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-mono text-emerald-200"
                      >
                        ✓ {BIO_RECIPES[rt].remedyName}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => onGoToGardenPod(null)}
                    className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>Go to 2 Garden (Apply to Pods &amp; Racks)</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <p className="text-xs text-slate-400">
                  No remedy crafted yet. Select ingredients above and click Craft to unlock it for Pods &amp; PVC racks.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
