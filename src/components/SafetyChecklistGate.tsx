import React, { useState } from 'react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';

interface SafetyChecklistGateProps {
  open: boolean;
  farmerName: string;
  onComplete: () => void;
}

const SAFETY_ITEMS = [
  {
    id: 'tools',
    title: '1. Hacksaw & Drill Control',
    detail: 'Keep fingers clear of the blade and hold the cordless hole-saw steady on each glowing mark.',
  },
  {
    id: 'workspace',
    title: '2. Clean Lab Bench & Floor',
    detail: 'Sweep PVC shavings clear of walkways and walk calmly between doors.',
  },
  {
    id: 'biolab',
    title: '3. Bio Lab & Compost Hygiene',
    detail: 'Wash hands after handling compost, planting sponges, or Chilli-Garlic Bio Lab sprays.',
  },
] as const;

export const SafetyChecklistGate: React.FC<SafetyChecklistGateProps> = ({
  open,
  farmerName,
  onComplete,
}) => {
  const [checked, setChecked] = useState<Record<string, boolean>>({
    tools: false,
    workspace: false,
    biolab: false,
  });

  if (!open) return null;

  const allChecked = SAFETY_ITEMS.every((item) => checked[item.id]);

  const toggleItem = (id: string) => {
    setChecked((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/82 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-slate-950 border border-emerald-500/45 p-5 shadow-2xl space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center text-emerald-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
              Safety Gate · {farmerName}
            </div>
            <h2 className="text-base font-bold text-white">
              Quick Workshop Safety Check
            </h2>
          </div>
        </div>

        <div className="space-y-2">
          {SAFETY_ITEMS.map((item) => {
            const isDone = checked[item.id];
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => toggleItem(item.id)}
                className={`w-full flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  isDone
                    ? 'bg-emerald-950/50 border-emerald-500/50 text-white'
                    : 'bg-slate-900/90 border-slate-800 hover:border-slate-600 text-slate-200'
                }`}
              >
                <span
                  className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 ${
                    isDone
                      ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                      : 'border-slate-600 bg-slate-950'
                  }`}
                >
                  {isDone && <CheckCircle2 className="w-3.5 h-3.5" />}
                </span>
                <div className="min-w-0">
                  <div className="text-xs font-bold">{item.title}</div>
                  <div className="text-[11px] text-slate-400 leading-snug mt-0.5">
                    {item.detail}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setChecked({ tools: true, workspace: true, biolab: true });
            }}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 cursor-pointer"
          >
            Check All
          </button>

          <button
            type="button"
            disabled={!allChecked}
            onClick={onComplete}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
              allChecked
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                : 'bg-slate-800 text-slate-500 cursor-not-allowed'
            }`}
          >
            Enter Workshop →
          </button>
        </div>
      </div>
    </div>
  );
};
