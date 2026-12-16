import React from 'react';
import {
  Eye,
  RotateCcw,
  Volume2,
  VolumeX,
  Sparkles,
  Droplets,
  LogOut,
  Sprout,
  ChevronDown,
  ChevronUp,
  Clock,
  Recycle,
  CheckCircle2,
  Sun,
  Lock,
  Timer,
  FileText,
  Megaphone,
  Trophy,
  X,
  Footprints,
  Hammer,
  Layers,
  FlaskConical,
  AlertTriangle,
} from 'lucide-react';
import { EinsteinSvgPortrait } from './EinsteinNarrator';
import type { ActiveZone } from '../firebase/firebaseClient';
import {
  BANNER_STAGE_OPTIONS,
  formatStopwatchMs,
  type ChallengeBannerItem,
} from '../firebase/adminService';
import {
  STRUCTURE_LABELS,
  gardenPodToTierState,
  type BioAlertType,
  type CraftedRemedyItem,
  type CrisisWindowStatus,
  type GardenPodSlot,
} from '../workshop/bioLabData';
import {
  countDoor3CompletedWorkstations,
  type Door3ProgressState,
} from '../workshop/compostData';
import type { WorkshopHudState, WorkshopZone } from '../workshop/KitchenWorkshopScene';
import {
  WEATHER_FORECASTS,
  computeTierLiveMetrics,
  getCropById,
  type TierSaveState,
  type WeatherMode,
} from '../workshop/crops';
import type { SolarProgressState } from '../workshop/solarData';
import { getBuildStepDef, type GradeTier, type KitchenBuildOption } from '../workshop/steps';
import type { VerticalTowerRackSlot } from '../workshop/verticalRacks';

interface WorkshopHudProps {
  hudState: WorkshopHudState;
  gradeTier: GradeTier;
  muted: boolean;
  farmerName: string | null;
  readyPipeCount: number;
  jojoLitres: number;
  weatherMode: WeatherMode;
  shadeClothInstalled: boolean;
  windbreakInstalled: boolean;
  stormBraceInstalled: boolean;
  tiers: TierSaveState[];
  rackSize: number;
  builtRacksCount: number;
  verticalRacks: VerticalTowerRackSlot[];
  ecoBuilderPoints: number;
  door3: Door3ProgressState;
  compostYieldsSinceRefresh: number;
  compostYieldCycleLimit: number;
  solar: SolarProgressState;
  solarPumpEfficiencyPct: number;
  maxHarvestHoursCap: number;
  competitionTimerEnabled: boolean;
  competitionElapsedMs: number;
  bestCompetitionMs: number | null;
  activeBanner: ChallengeBannerItem | null;
  onDismissBanner: () => void;
  adminDocCount: number;
  nowMs: number;
  rackDropdownOpen: boolean;
  compostDropdownOpen: boolean;
  onToggleRackDropdown: () => void;
  onToggleCompostDropdown: () => void;
  onSelectGrade: (tier: GradeTier) => void;
  onSelectKitchenBuildOption: (option: KitchenBuildOption) => void;
  onSwitchZone: (zone: WorkshopZone) => void;
  onReplayVoiceover: () => void;
  onToggleMute: () => void;
  onToggleCutaway: () => void;
  onReset: () => void;
  onOpenWickExplainer: () => void;
  onOpenRackManager: (initialTab?: 'pods' | 'horizontal' | 'vertical') => void;
  onOpenRackWorkbench: () => void;
  onOpenVerticalRackWorkbench: () => void;
  onOpenElNinoHub: () => void;
  onOpenCompostStation: (workstation?: 1 | 2 | 3) => void;
  onOpenAdminDocs: () => void;
  gardenPods: GardenPodSlot[];
  craftedRemedy: CraftedRemedyItem | null;
  bioLabUnlockedRemedies: BioAlertType[];
  bioLabOpen: boolean;
  onOpenBioLab: () => void;
  crisisStatus: CrisisWindowStatus;
  onTriggerTestAlert: () => void;
  hudInstructionText: string;
  profESpeaking: boolean;
  leaderboardOpen: boolean;
  onToggleLeaderboard: () => void;
  onLogout: () => void;
}

const GRADE_TIERS: Array<{ id: GradeTier; label: string }> = [
  { id: '4-6', label: 'G4–6' },
  { id: '7-9', label: 'G7–9' },
  { id: '10-12', label: 'G10–12' },
];

export const WorkshopHud: React.FC<WorkshopHudProps> = ({
  hudState,
  gradeTier,
  muted,
  farmerName,
  readyPipeCount,
  jojoLitres,
  weatherMode,
  shadeClothInstalled,
  windbreakInstalled,
  stormBraceInstalled,
  tiers,
  rackSize,
  builtRacksCount,
  verticalRacks,
  ecoBuilderPoints,
  door3,
  compostYieldsSinceRefresh,
  compostYieldCycleLimit,
  solar,
  solarPumpEfficiencyPct,
  maxHarvestHoursCap,
  competitionTimerEnabled,
  competitionElapsedMs,
  bestCompetitionMs,
  activeBanner,
  onDismissBanner,
  adminDocCount,
  nowMs,
  rackDropdownOpen,
  compostDropdownOpen,
  onToggleRackDropdown,
  onToggleCompostDropdown,
  onSelectGrade,
  onSelectKitchenBuildOption,
  onSwitchZone,
  onReplayVoiceover,
  onToggleMute,
  onToggleCutaway,
  onReset,
  onOpenWickExplainer,
  onOpenRackManager,
  onOpenRackWorkbench,
  onOpenVerticalRackWorkbench,
  onOpenElNinoHub,
  onOpenCompostStation,
  onOpenAdminDocs,
  gardenPods,
  craftedRemedy,
  bioLabUnlockedRemedies,
  bioLabOpen,
  onOpenBioLab,
  crisisStatus,
  onTriggerTestAlert,
  hudInstructionText,
  profESpeaking,
  leaderboardOpen,
  onToggleLeaderboard,
  onLogout,
}) => {
  const step = getBuildStepDef(hudState.stepId, hudState.kitchenBuildOption);
  const isKitchen = hudState.activeZone === 'kitchen';
  const isGarden = hudState.activeZone === 'garden';
  const isCompost = hudState.activeZone === 'compost';
  const isSolar = hudState.activeZone === 'solar';
  const isBioLab = hudState.activeZone === 'biolab';
  const isComplete = hudState.stepId === 'COMPLETE';
  const vBuiltCount = verticalRacks.filter((v) => v.built).length;
  const occupiedPodsCount = gardenPods.filter((p) => p.structureType !== null).length;
  const activePodAlert = gardenPods.find((p) => p.activeAlert !== null) ?? null;
  const solarDustAlert = solar.dustLevel > 0;
  const door3DoneCount = countDoor3CompletedWorkstations(door3);
  const safeLimit = Math.max(1, compostYieldCycleLimit);
  const yieldsRemaining = Math.max(0, safeLimit - compostYieldsSinceRefresh);
  const compostNeedsRefresh = compostYieldsSinceRefresh >= safeLimit;
  const ringCircumference = 2 * Math.PI * 16;
  const ringOffset = ringCircumference * (1 - hudState.subProgress);
  const activeBannerStageLabel = activeBanner
    ? BANNER_STAGE_OPTIONS.find((s) => s.id === activeBanner.stage)?.label ?? 'Game Alert'
    : '';

  return (
    <>
      {/* Center Aiming Reticle */}
      <div className="fixed inset-0 pointer-events-none z-20 flex items-center justify-center">
        {hudState.manualAimMode && hudState.inRange ? (
          <div className="relative flex flex-col items-center justify-center">
            <svg width="44" height="44" viewBox="0 0 44 44" className="-rotate-90">
              <circle
                cx="22"
                cy="22"
                r="16"
                fill="none"
                stroke={hudState.reticleAligned ? 'rgba(52,211,153,0.4)' : 'rgba(251,191,36,0.48)'}
                strokeWidth="2.5"
              />
              {hudState.subProgress > 0 && (
                <circle
                  cx="22"
                  cy="22"
                  r="16"
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                />
              )}
            </svg>
            <div
              className={`absolute w-2 h-2 rounded-full ${
                hudState.reticleAligned ? 'bg-emerald-400' : 'bg-amber-300'
              }`}
            />
          </div>
        ) : (
          <div
            className={`w-1.5 h-1.5 rounded-full transition-transform ${
              hudState.inRange && (!isKitchen || !isComplete)
                ? 'bg-emerald-400 scale-150'
                : 'bg-white/60'
            }`}
          />
        )}
      </div>

      {/* Unified Responsive Top HUD Stack (Zero Mobile Portrait / Landscape Collision) */}
      <div className="fixed top-2 inset-x-2 sm:top-3 sm:inset-x-3 z-20 pointer-events-none flex flex-col gap-1.5">
        {/* Row 1: Step / Zone Status (Left) + Global Utilities (Right) */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={onReplayVoiceover}
            title="Summon Prof. E Voice Guide"
            className="pointer-events-auto flex items-center gap-1.5 rounded-xl bg-slate-950/90 hover:bg-slate-900 border border-slate-700/80 px-2 py-1 sm:px-2.5 sm:py-1.5 shadow-lg transition-colors cursor-pointer max-w-full min-w-0"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            {isKitchen ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-mono font-semibold text-emerald-400 tabular-nums shrink-0">
                  {isComplete ? '8/8' : `${step.stepNumber}/${step.totalSteps}`}
                </span>
                <span className="text-[11px] sm:text-sm font-semibold text-white truncate max-w-[44vw] sm:max-w-none">
                  {step.title}
                </span>
                {hudState.manualAimMode && (
                  <span className="text-[11px] sm:text-xs font-mono font-semibold text-amber-300 tabular-nums shrink-0">
                    {hudState.completedSubSteps}/{hudState.totalSubSteps}
                  </span>
                )}
              </div>
            ) : isGarden ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-mono font-semibold text-emerald-400 shrink-0">
                  DOOR 2
                </span>
                <span className="text-[11px] sm:text-sm font-semibold text-white truncate max-w-[44vw] sm:max-w-none">
                  {hudState.verticalRackBuildSession &&
                  hudState.verticalRackBuildSession.activeSlotIndex !== null
                    ? `Vertical Bay V${hudState.verticalRackBuildSession.activeSlotIndex + 1}/3 · Step ${hudState.verticalRackBuildSession.step}/5`
                    : hudState.rackBuildSession && hudState.rackBuildSession.activeRackIndex !== null
                      ? `Rack ${hudState.rackBuildSession.activeRackIndex + 1}/${rackSize} · Step ${hudState.rackBuildSession.step}/5`
                      : WEATHER_FORECASTS[weatherMode].label}
                </span>
                {hudState.manualAimMode && (
                  <span className="text-[11px] sm:text-xs font-mono font-semibold text-amber-300 tabular-nums shrink-0">
                    {hudState.completedSubSteps}/{hudState.totalSubSteps}
                  </span>
                )}
              </div>
            ) : isCompost ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-mono font-semibold text-amber-300 shrink-0">
                  DOOR 3 · COMPOST
                </span>
                <span className="text-[11px] sm:text-sm font-semibold text-white tabular-nums shrink-0">
                  {door3DoneCount}/3 Done
                </span>
              </div>
            ) : isBioLab ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-mono font-semibold text-teal-300 shrink-0">
                  DOOR 5 · BIO LAB
                </span>
                <span className="text-[11px] sm:text-sm font-semibold text-white tabular-nums truncate">
                  {bioLabUnlockedRemedies.length}/4 Unlocked
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] sm:text-xs font-mono font-semibold text-yellow-300 shrink-0">
                  DOOR 4 · SOLAR LAB
                </span>
                <span className="text-[11px] sm:text-sm font-semibold text-white tabular-nums truncate">
                  {solar.step >= 5 ? 'Operational Hub' : `Step ${solar.step}/4`}
                </span>
              </div>
            )}
          </button>

          <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5 flex-wrap justify-end ml-auto">
            <div
              role="group"
              aria-label="Grade Tier"
              className="hidden md:flex items-center rounded-lg bg-slate-950/90 border border-slate-700/80 p-0.5 text-[11px] font-mono"
            >
              {GRADE_TIERS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGrade(g.id)}
                  className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                    gradeTier === g.id
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleLeaderboard}
              aria-expanded={leaderboardOpen}
              title="View Full-Screen Harvest & Grade Sales Leaderboard"
              className={`flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-bold border transition-colors cursor-pointer ${
                leaderboardOpen
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-950/90 text-amber-300 border-amber-400/50 hover:bg-slate-900'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">Ranks</span>
              <span className="hidden sm:inline">Leaderboard</span>
            </button>

            <button
              type="button"
              onClick={onOpenWickExplainer}
              title="How Self-Watering Builds Work"
              className="flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold bg-slate-950/90 text-sky-300 border border-sky-500/40 hover:bg-slate-900 transition-colors cursor-pointer"
            >
              <Droplets className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden md:inline">
                {isKitchen && hudState.kitchenBuildOption === 'tower' ? 'How Tower Works' : 'How Wicks Work'}
              </span>
            </button>

            {adminDocCount > 0 && (
              <button
                type="button"
                onClick={onOpenAdminDocs}
                title="View Guides & Admin Documents"
                className="flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold bg-slate-950/90 text-amber-300 border border-amber-500/40 hover:bg-slate-900 transition-colors cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span className="md:hidden font-mono">{adminDocCount}</span>
                <span className="hidden md:inline">Guides ({adminDocCount})</span>
              </button>
            )}

            {hudState.cutawayAvailable && (
              <button
                type="button"
                onClick={onToggleCutaway}
                title={hudState.cutawayMode ? 'Disable Cutaway View' : 'Enable Cutaway View'}
                className={`flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold border transition-colors cursor-pointer ${
                  hudState.cutawayMode
                    ? 'bg-sky-600 text-white border-sky-400'
                    : 'bg-slate-950/90 text-slate-200 border-slate-700/80 hover:bg-slate-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{hudState.cutawayMode ? 'Cutaway On' : 'Cutaway'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Unmute audio and voiceover' : 'Mute audio and voiceover'}
              className="p-1.5 sm:p-2 rounded-lg bg-slate-950/90 text-slate-200 border border-slate-700/80 hover:bg-slate-900 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
            </button>

            {isKitchen && (
              <button
                type="button"
                onClick={onReset}
                aria-label="Reset current Room 1 build"
                title="Reset Current Build"
                className="p-1.5 sm:p-2 rounded-lg bg-slate-950/90 text-slate-200 border border-slate-700/80 hover:bg-slate-900 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>
            )}

            {farmerName && (
              <button
                type="button"
                onClick={onLogout}
                title={`Switch Farmer (${farmerName})`}
                className="flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-slate-950/90 text-slate-200 border border-slate-700/80 hover:bg-slate-900 text-[11px] sm:text-xs font-medium transition-colors cursor-pointer"
              >
                <span className="max-w-[56px] sm:max-w-[84px] truncate">{farmerName}</span>
                <LogOut className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </button>
            )}

            {/* Desktop/Tablet Inline Competition Timer Pill */}
            <div
              title="Competition Speed Timer toggle is restricted to Admin"
              className="hidden md:flex items-center gap-2 rounded-xl bg-slate-950/90 border border-slate-800 px-2.5 py-1 shadow-lg"
            >
              <Timer
                className={`w-3.5 h-3.5 shrink-0 ${
                  competitionTimerEnabled ? 'text-amber-300' : 'text-slate-500'
                }`}
              />
              <div className="flex flex-col leading-tight">
                <span
                  className={`text-[11px] font-mono font-bold tabular-nums ${
                    competitionTimerEnabled ? 'text-amber-200' : 'text-slate-400'
                  }`}
                >
                  {competitionTimerEnabled
                    ? `RACE ${formatStopwatchMs(competitionElapsedMs)}`
                    : 'Timer Off'}
                </span>
                {competitionTimerEnabled && bestCompetitionMs !== null ? (
                  <span className="text-[9px] font-mono text-emerald-400 tabular-nums">
                    Best {formatStopwatchMs(bestCompetitionMs)}
                  </span>
                ) : (
                  <span className="text-[9px] font-mono text-slate-500 flex items-center gap-0.5">
                    <Lock className="w-2.5 h-2.5" />
                    <span>Admin Only</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={competitionTimerEnabled}
                aria-label="Competition timer toggle (Admin only)"
                disabled
                className="relative inline-flex h-4 w-8 shrink-0 items-center rounded-full border border-slate-700 bg-slate-800/80 opacity-45 cursor-not-allowed grayscale"
              >
                <span
                  className={`inline-block h-3 w-3 transform rounded-full bg-slate-400 transition-transform ${
                    competitionTimerEnabled ? 'translate-x-4' : 'translate-x-0.5'
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Room 1–4 Switcher + Contextual Room Controls + Mobile Grade/Timer */}
        <div className="flex flex-wrap items-center justify-between gap-1 sm:gap-1.5">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 sm:gap-1.5 min-w-0">
            <div
              role="group"
              aria-label="Workshop Rooms"
              className="flex items-center gap-0.5 sm:gap-1 rounded-xl bg-slate-950/90 border border-slate-700/80 p-0.5 sm:p-1 shadow-lg"
            >
              {(
                [
                  { id: 'kitchen' as const, label: '1 Kitchen' },
                  { id: 'garden' as const, label: '2 Garden' },
                  { id: 'compost' as const, label: '3 Compost' },
                  { id: 'solar' as const, label: '4 Solar Lab' },
                ] as const
              ).map((room) => {
                const active = hudState.activeZone === room.id && !bioLabOpen;
                const isSolarAlertPill = room.id === 'solar' && solarDustAlert;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => onSwitchZone(room.id)}
                    className={`px-1.5 py-1 sm:px-2 sm:py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isSolarAlertPill
                        ? 'animate-solar-warning bg-amber-500 text-slate-950 border border-amber-200 font-bold'
                        : active
                          ? room.id === 'solar'
                            ? 'bg-amber-400 text-slate-950 font-bold'
                            : 'bg-emerald-600 text-white font-bold'
                          : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                    }`}
                  >
                    {room.label}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => onSwitchZone('biolab')}
                className={`inline-flex items-center gap-1 px-1.5 py-1 sm:px-2 sm:py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isBioLab
                    ? 'bg-emerald-600 text-white font-bold'
                    : bioLabOpen
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : activePodAlert && !craftedRemedy
                        ? 'animate-solar-warning bg-amber-500 text-slate-950 font-bold'
                        : craftedRemedy
                          ? 'animate-crafted-glow bg-emerald-700 text-white font-bold'
                          : 'text-emerald-300 hover:text-white hover:bg-slate-800/80'
                }`}
              >
                <FlaskConical className="w-3 h-3 shrink-0" />
                <span>5 Bio Lab</span>
              </button>
            </div>

            {!isSolar && (
              <div
                title="Walk toward the glowing doors inside the 3D workshop to step straight into the next zone"
                className="hidden xl:flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold border bg-slate-950/90 text-slate-200 border-slate-700/80 shadow-lg select-none"
              >
                <Footprints className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-slate-300">
                  {isKitchen
                    ? 'South Doors → Garden (2) · Compost (3) · Bio Lab (5)'
                    : isGarden
                      ? 'Doors → Kitchen (1) · Compost (3) · Solar (4) · Bio Lab (5)'
                      : isBioLab
                        ? 'Doors → Kitchen (1) · Garden (2) · Compost (3)'
                        : 'Doors → Garden (2) · Kitchen (1) · Solar (4) · Bio Lab (5)'}
                </span>
                {isKitchen && isComplete && readyPipeCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200 font-mono text-[10px]">
                    {hudState.kitchenBuildOption === 'tower'
                      ? 'Tower Ready · Walk Door 2'
                      : 'Pipe Ready · Walk Door 2'}
                  </span>
                )}
              </div>
            )}

            {isKitchen && (
              <div
                role="group"
                aria-label="Room 1 Build Option"
                className="flex items-center gap-0.5 sm:gap-1 rounded-xl bg-slate-950/90 border border-slate-700/80 p-0.5 sm:p-1 shadow-lg"
              >
                <button
                  type="button"
                  onClick={() => onSelectKitchenBuildOption('tower')}
                  className={`px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hudState.kitchenBuildOption === 'tower'
                      ? 'bg-emerald-600 text-white font-bold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <span className="sm:hidden">1 · Vertical Bay</span>
                  <span className="hidden sm:inline">Option 1 · Vertical Tower (Base)</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSelectKitchenBuildOption('horizontal')}
                  className={`px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    hudState.kitchenBuildOption === 'horizontal'
                      ? 'bg-sky-600 text-white font-bold'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/80'
                  }`}
                >
                  <span className="sm:hidden">2 · Flat PVC</span>
                  <span className="hidden sm:inline">Option 2 · Flat PVC Pipe (Hacksaw)</span>
                </button>
              </div>
            )}

            {solarDustAlert && !isSolar && (
              <button
                type="button"
                onClick={() => onSwitchZone('solar')}
                className="animate-solar-warning flex items-center gap-1 rounded-xl px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-bold border bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-200 shadow-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Sun className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Solar Alert</span>
                <span className="hidden sm:inline">Solar efficiency dropping—check your power system!</span>
              </button>
            )}

            {compostNeedsRefresh && !isCompost && (
              <div className="flex items-center gap-1 rounded-xl px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-bold border bg-amber-500/95 text-slate-950 border-amber-300 shadow-lg select-none whitespace-nowrap">
                <Recycle className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Compost Due</span>
                <span className="hidden sm:inline">Door 3: Compost Needs Batch (Walk South)</span>
              </div>
            )}

            {isGarden && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenRackManager('pods')}
                  className={`flex items-center gap-1 rounded-xl border px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    craftedRemedy
                      ? 'animate-crafted-glow bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-300 font-bold'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-400'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>Garden Pods</span>
                  <span className="px-1 py-0.5 rounded bg-slate-950/40 text-emerald-100 font-mono text-[10px] tabular-nums">
                    {occupiedPodsCount}/3
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenRackManager('horizontal')}
                  className="flex items-center gap-1 rounded-xl bg-sky-700/90 hover:bg-sky-600 text-white border border-sky-400/70 px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sprout className="w-3.5 h-3.5 shrink-0" />
                  <span>Pipe Rack</span>
                  <span className="px-1 py-0.5 rounded bg-slate-950/40 text-sky-100 font-mono text-[10px] tabular-nums">
                    {builtRacksCount}/{rackSize}
                    <span className="hidden sm:inline"> · {yieldsRemaining}/{safeLimit}</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (builtRacksCount < rackSize) {
                      onOpenRackWorkbench();
                    } else if (hudState.gardenTarget === 'vertical_racks' && vBuiltCount < 3) {
                      onOpenVerticalRackWorkbench();
                    } else {
                      onOpenRackWorkbench();
                    }
                  }}
                  className={`flex items-center gap-1 rounded-xl px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold border shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    builtRacksCount < rackSize
                      ? 'bg-amber-500 hover:bg-amber-400 text-slate-950 border-amber-300 font-bold'
                      : 'bg-slate-950/90 hover:bg-slate-900 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  <Hammer className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {builtRacksCount < rackSize
                      ? `Build Rack (${builtRacksCount}/${rackSize})`
                      : `Eco · ${ecoBuilderPoints} pts`}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onOpenElNinoHub}
                  className="flex items-center gap-1 rounded-xl bg-sky-700/90 hover:bg-sky-600 text-white border border-sky-400/70 px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sun className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                  <span className="hidden sm:inline">Weather</span>
                  <span className="px-1 py-0.5 rounded bg-slate-950/50 text-sky-200 font-mono text-[10px] tabular-nums">
                    {WEATHER_FORECASTS[weatherMode].tempLabel.split('·')[0].trim()} · {Math.round(jojoLitres)}L
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleRackDropdown}
                  aria-expanded={rackDropdownOpen}
                  className="flex items-center gap-1 rounded-xl bg-slate-950/90 hover:bg-slate-900 text-slate-100 border border-slate-700/80 px-2 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="sm:hidden">Progress</span>
                  <span className="hidden sm:inline">Crop Progress</span>
                  {rackDropdownOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </button>
              </>
            )}

            {isCompost && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenCompostStation()}
                  className="flex items-center gap-1 rounded-xl bg-slate-950/90 hover:bg-slate-900 text-emerald-300 border border-emerald-500/45 px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold shadow-lg transition-colors cursor-pointer"
                >
                  <Recycle className="w-3.5 h-3.5 shrink-0" />
                  <span>Guide &amp; Sort Check</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleCompostDropdown}
                  aria-expanded={compostDropdownOpen}
                  className="flex items-center gap-1 rounded-xl bg-slate-950/90 hover:bg-slate-900 text-slate-100 border border-slate-700/80 px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold shadow-lg transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Station Checklist</span>
                  {compostDropdownOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  )}
                </button>
              </>
            )}

            {isBioLab && (
              <>
                <button
                  type="button"
                  onClick={onOpenBioLab}
                  className="flex items-center gap-1 rounded-xl bg-teal-600 hover:bg-teal-500 text-white border border-teal-400/80 px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-bold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FlaskConical className="w-3.5 h-3.5 shrink-0" />
                  <span>Open Mixing Bench</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenRackManager('pods')}
                  className="flex items-center gap-1 rounded-xl bg-slate-950/90 hover:bg-slate-900 text-emerald-300 border border-emerald-500/45 px-2.5 py-1 sm:px-3 sm:py-1.5 text-[11px] sm:text-xs font-semibold shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>Pods &amp; PVC ({bioLabUnlockedRemedies.length}/4 Ready)</span>
                </button>
              </>
            )}
          </div>

          {/* Mobile Grade Selector & Compact Timer Pill */}
          <div className="pointer-events-auto flex md:hidden items-center gap-1 ml-auto">
            <div
              role="group"
              aria-label="Grade Tier Mobile"
              className="flex items-center rounded-lg bg-slate-950/90 border border-slate-700/80 p-0.5 text-[10px] font-mono"
            >
              {GRADE_TIERS.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onSelectGrade(g.id)}
                  className={`px-1.5 py-0.5 rounded-md transition-colors cursor-pointer ${
                    gradeTier === g.id
                      ? 'bg-emerald-600 text-white font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            <div
              title="Competition Speed Timer (Admin Only)"
              className="flex items-center gap-1 rounded-lg bg-slate-950/90 border border-slate-800 px-1.5 py-1 text-[10px] font-mono"
            >
              <Timer
                className={`w-3 h-3 shrink-0 ${
                  competitionTimerEnabled ? 'text-amber-300' : 'text-slate-500'
                }`}
              />
              <span
                className={`font-bold tabular-nums ${
                  competitionTimerEnabled ? 'text-amber-200' : 'text-slate-400'
                }`}
              >
                {competitionTimerEnabled ? formatStopwatchMs(competitionElapsedMs) : 'Off'}
              </span>
            </div>
          </div>
        </div>

        {/* Row 2b: Fixed Non-Overlapping Prof. E HUD Instruction Strip & 15:00–19:00 Crisis Status */}
        <div className="pointer-events-auto w-full rounded-xl bg-slate-950/92 border border-emerald-500/40 px-2.5 py-1.5 sm:px-3 sm:py-2 shadow-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2.5 min-w-0 w-full sm:w-auto sm:flex-1">
            <div className="shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-900 border border-emerald-500/45 overflow-hidden flex items-end justify-center">
              <EinsteinSvgPortrait speaking={profESpeaking} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
                <span>Prof. E · Walkthrough Guide</span>
                {activePodAlert && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-amber-300">
                    <AlertTriangle className="w-2.5 h-2.5" />
                    <span>
                      Pod {activePodAlert.podIndex + 1}: {activePodAlert.activeAlert?.title}
                    </span>
                  </span>
                )}
              </div>
              <p className="text-[11px] sm:text-xs text-slate-100 leading-snug line-clamp-2">
                {hudInstructionText}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto sm:ml-auto">
            {activePodAlert ? (
              <button
                type="button"
                onClick={onOpenBioLab}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                <FlaskConical className="w-3 h-3" />
                <span>Open Bio Lab</span>
              </button>
            ) : craftedRemedy ? (
              <button
                type="button"
                onClick={() => onOpenRackManager('pods')}
                className="animate-crafted-glow inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3" />
                <span>
                  {craftedRemedy.targetPodIndex !== null
                    ? `Apply to Pod ${craftedRemedy.targetPodIndex + 1}`
                    : 'Apply to Pods & Racks'}
                </span>
              </button>
            ) : (
              <>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono border whitespace-nowrap ${
                    crisisStatus.isActiveWindow
                      ? 'bg-amber-500/15 text-amber-200 border-amber-400/45'
                      : 'bg-slate-900 text-slate-300 border-slate-700'
                  }`}
                >
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>{crisisStatus.badgeText}</span>
                </span>
                <button
                  type="button"
                  onClick={onTriggerTestAlert}
                  title="Trigger a sample Bio Lab alert for facilitator testing"
                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-amber-300 border border-amber-500/35 text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                >
                  Test Alert
                </button>
              </>
            )}
          </div>
        </div>

        {/* Row 3: Intermittent Admin Banner (In Normal Flow — Never Overlaps Row 1 or Row 2) */}
        {activeBanner && (
          activeBanner.style === 'scroll' ? (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto w-full"
            >
              <div className="relative w-full overflow-hidden rounded-xl bg-slate-950/95 border border-amber-400/85 py-1.5 pr-10 shadow-2xl">
                <div className="animate-banner-marquee items-center gap-4 text-xs sm:text-sm font-bold text-amber-100">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-400 text-slate-950 font-mono text-[10px] uppercase tracking-wider shrink-0">
                    <Megaphone className="w-3 h-3" />
                    <span>{activeBannerStageLabel}</span>
                  </span>
                  <span>{activeBanner.text}</span>
                  <span className="text-emerald-400 font-mono text-xs px-4" aria-hidden="true">
                    ★ GAME X AFRICA · EL NIÑO CHALLENGE ★
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onDismissBanner}
                  aria-label="Dismiss announcement banner"
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-auto w-full max-w-xl mx-auto"
            >
              <div className="animate-banner-flash rounded-xl bg-slate-950/95 border-2 border-amber-400 px-3 py-2 flex items-center justify-between gap-2.5 shadow-2xl">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-amber-400 text-slate-950 flex items-center justify-center shrink-0">
                    <Megaphone className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-emerald-400 truncate">
                      {activeBannerStageLabel}
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-amber-100 leading-snug">
                      {activeBanner.text}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onDismissBanner}
                  aria-label="Dismiss announcement banner"
                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )
        )}

        {/* Row 4: Collapsible Live Crop Progress Dropdown Overlay (Door 2) */}
        {isGarden && rackDropdownOpen && (
          <div className="pointer-events-auto self-start w-[min(92vw,20rem)] rounded-xl bg-slate-950/95 border border-emerald-500/40 p-3 shadow-2xl space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-emerald-400">
              <span>Live Wall-Clock Rack Status</span>
              <span className="text-slate-400">24/7 Real Time</span>
            </div>
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
              {tiers.map((t, idx) => {
                const live = computeTierLiveMetrics(
                  t,
                  nowMs,
                  weatherMode,
                  shadeClothInstalled,
                  windbreakInstalled,
                  stormBraceInstalled,
                  maxHarvestHoursCap,
                  solarPumpEfficiencyPct
                );
                const crop = getCropById(t.cropId);
                return (
                  <div
                    key={`h-${idx}`}
                    className="rounded-lg bg-slate-900/90 border border-slate-800 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-sky-300">
                        T{idx + 1} · {crop ? crop.shortLabel : t.pipeInstalled ? 'Pipe Ready' : 'Empty'}
                      </span>
                      <span className="font-mono text-[11px] text-slate-200 tabular-nums">
                        {crop ? live.countdownLabel : '—'}
                      </span>
                    </div>
                    {crop && (
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400 font-mono tabular-nums">
                        <div className="flex-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            style={{ width: `${Math.max(2, live.growthPctExact)}%` }}
                            className="h-full bg-emerald-500"
                          />
                        </div>
                        <span>{live.growthPctExact.toFixed(1)}%</span>
                        <span className="text-sky-300">H₂O {live.waterPct}%</span>
                      </div>
                    )}
                  </div>
                );
              })}

              <div className="pt-1 text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                Garden Pods (3 Slots)
              </div>
              {gardenPods.map((pod) => {
                const live = computeTierLiveMetrics(
                  gardenPodToTierState(pod),
                  nowMs,
                  weatherMode,
                  shadeClothInstalled,
                  windbreakInstalled,
                  stormBraceInstalled,
                  maxHarvestHoursCap,
                  solarPumpEfficiencyPct
                );
                const crop = getCropById(pod.cropId);
                const structText = pod.structureType
                  ? STRUCTURE_LABELS[pod.structureType]
                  : 'Open Pod Slot';
                return (
                  <div
                    key={`pod-${pod.podIndex}`}
                    className="rounded-lg bg-slate-900/90 border border-slate-800 px-2.5 py-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-emerald-300 truncate">
                        Pod {pod.podIndex + 1} · {crop ? crop.shortLabel : structText}
                      </span>
                      <span className="font-mono text-[11px] text-slate-200 tabular-nums shrink-0">
                        {crop ? live.countdownLabel : pod.structureType ? structText : 'Empty'}
                      </span>
                    </div>
                    {crop && (
                      <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400 font-mono tabular-nums">
                        <div className="flex-1 h-1 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            style={{ width: `${Math.max(2, live.growthPctExact)}%` }}
                            className="h-full bg-emerald-500"
                          />
                        </div>
                        <span>{live.growthPctExact.toFixed(1)}%</span>
                        <span className="text-sky-300">H₂O {live.waterPct}%</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Row 4: Collapsible Door 3 Workstation Checklist Dropdown */}
        {isCompost && compostDropdownOpen && (
          <div className="pointer-events-auto self-start w-[min(92vw,20rem)] rounded-xl bg-slate-950/95 border border-amber-500/40 p-3 shadow-2xl space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-amber-300">
              <span>Door 3 Eco-Shield Checklist</span>
              <span className="text-emerald-400 tabular-nums">{door3DoneCount}/3 Done</span>
            </div>
            <div className="space-y-1.5">
              {[
                {
                  tab: 1 as const,
                  title: '1 · 2L Bottle Drip-Feeder',
                  done: door3.dripStep >= 4,
                  unlocked: true,
                  status: door3.dripStep >= 4 ? 'Active Root Drip' : `Step ${door3.dripStep}/4`,
                },
                {
                  tab: 2 as const,
                  title: '2 · Bucket / Crate / Pallet Composter',
                  done: door3.compostStep >= 6,
                  unlocked: true,
                  status:
                    door3.compostStep >= 6
                      ? '2:1 Layered & Misted'
                      : `Step ${door3.compostStep}/6`,
                },
                {
                  tab: 3 as const,
                  title: '3 · Cardboard Mulch Shield',
                  done: door3.mulchStep >= 4,
                  unlocked: true,
                  status:
                    door3.mulchStep >= 4
                      ? 'Leaf-Anchored Collar'
                      : `Step ${door3.mulchStep}/4`,
                },
              ].map((ws) => (
                <button
                  key={ws.tab}
                  type="button"
                  disabled={!ws.unlocked}
                  onClick={() => onOpenCompostStation(ws.tab)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 border text-left text-xs transition-colors ${
                    ws.unlocked
                      ? 'bg-slate-900/90 border-slate-800 hover:border-emerald-500/50 text-slate-100 cursor-pointer'
                      : 'bg-slate-900/40 border-slate-800/60 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{ws.title}</div>
                    <div className="text-[10px] font-mono text-slate-400">{ws.status}</div>
                  </div>
                  {ws.done && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
};
