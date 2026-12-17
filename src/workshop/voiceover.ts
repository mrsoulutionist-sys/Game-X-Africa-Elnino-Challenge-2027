import type { BuildStepId, GradeTier, KitchenBuildOption } from './steps';

export interface VoiceoverState {
  active: boolean;
  speaking: boolean;
  text: string;
  hideText?: boolean;
}

export interface VoiceoverSpeakOptions {
  hideText?: boolean;
}

type VoiceoverListener = (state: VoiceoverState) => void;

const INTRO_NARRATION: Record<GradeTier, string> = {
  '4-6':
    'Aha! Welcome to The El Niño Challenge! When droughts and power cuts hit, we can still grow fresh food with zero electricity. Grab the hacksaw on the West counter!',
  '7-9':
    'Greetings, young engineer! Welcome to the Game X Africa Lab for The El Niño Challenge. Let us build a self-watering PVC garden—start by grabbing the hacksaw on the West counter.',
  '10-12':
    'Welcome to The El Niño Challenge by Game X Africa. To safeguard food security when outdoor crops fail, fabricate passive capillary PVC tiers. Pick up the hacksaw on the West counter.',
};

const TOWER_INTRO_NARRATION: Record<GradeTier, string> = {
  '4-6':
    'Aha! Welcome to The El Niño Challenge! Walk straight through the open East archway into the Vertical Tower Bay to collect the round water base—or toggle Option 2 Flat PVC Pipe anytime!',
  '7-9':
    'Greetings, young engineer! Step into the open East Vertical Bay in this kitchen to build Option 1—our Vertical Tower—starting with the Circular Reservoir Base on the Bay North counter.',
  '10-12':
    'Welcome to The El Niño Challenge by Game X Africa. Enter the open East Vertical Fabrication Bay to collect the Circular Reservoir Base, or toggle Option 2 Flat PVC Pipe on the central island.',
};

const STEP_NARRATION: Record<BuildStepId, string> = {
  GET_SAW: INTRO_NARRATION['7-9'],
  CUT_AND_ASSEMBLE_PVC:
    'Bring that hacksaw to the island workbench! Aim your center reticle at each glowing mark on the PVC pipe and hold to saw it cleanly.',
  FIT_END_CAPS:
    'Clean cuts! Now seal both ends of the pipe yourself—fit the 90 degree fill elbow on the left side and the PVC end cap on the right side.',
  GET_DRILL:
    'Both ends sealed! Now walk to the North-East counter and equip the cordless drill with the hole-saw bit.',
  DRILL_PORTS:
    'Line up your reticle with each of the four marks along the top of the PVC pipe and hold to bore every planting port yourself.',
  INSERT_NET_CUPS:
    'Nice drilling! Now drop each of the four net cups individually into its drilled hole on top of the pipe.',
  GET_WICKS:
    'All four net cups seated! Grab the braided cotton capillary wicks and porous soil caddy from the South-East counter.',
  THREAD_WICKS_AND_PLANT:
    'Notice why we keep the net-cup above the bottom of the pipe! That air gap lets roots breathe oxygen so they never rot, while the cotton wick reaches down to pull water upward by capillary action.',
  FILL_AT_SINK:
    'Over to the kitchen sink! Turn on the gooseneck tap to fill your reservoir pitcher with fresh water.',
  POUR_AND_GROW:
    'Pour water into the PVC fill funnel! Watch gravity equalize the waterline across the pipe, while cotton wicks silently draw moisture upward into the dry soil—zero pumps or wires!',
  COMPLETE:
    'Pipe ready! Turn around and walk out the Garden Exit Door behind you to mount this PVC tier on your vertical rack and plant El Niño-resilient seeds!',
};

const TOWER_STEP_NARRATION: Record<BuildStepId, string> = {
  GET_SAW: TOWER_INTRO_NARRATION['7-9'],
  CUT_AND_ASSEMBLE_PVC:
    'Place the circular Reservoir Base onto the Vertical Bay pedestal! Aim your reticle at both glowing base clamps and hold to lock the upright PVC tower straight into the base lid.',
  FIT_END_CAPS:
    'Base clamped! Now fit the lower mounting collar and the top distributor cap onto both ends of the upright tower.',
  GET_DRILL:
    'Tower sealed and locked! Walk to the Bay North-East counter and grab the cordless drill with the circular hole-saw bit.',
  DRILL_PORTS:
    'Aim your drill reticle at the circular hole marks on both the left and right sides of the upright tower and hold to drill staggered side ports.',
  INSERT_NET_CUPS:
    'Clean side holes! Now individually slot each of the four angled planting cups into its drilled side port.',
  GET_WICKS:
    'All four angled cups seated! Walk to the Bay South counter to collect your porous sponges and seeds.',
  THREAD_WICKS_AND_PLANT:
    'Tuck a damp-ready sponge plug and seed into each of the four angled cups so nothing spills out.',
  FILL_AT_SINK:
    'Walk back into the main kitchen sink! Turn on the gooseneck tap to fill your pitcher with fresh water for the tower reservoir.',
  POUR_AND_GROW:
    'Return to the Vertical Bay pedestal and pour water into the tower distributor cap! Water trickles down inside past every angled sponge and collects safely in the circular reservoir base.',
  COMPLETE:
    'Vertical Tower ready and sprouting! Walk out South Door 2 into the Garden Yard to place it onto one of your 3 allocated vertical bays!',
};

const CUTAWAY_NARRATION =
  'Look closely inside! Below is the shaded water reservoir. Above it sits an oxygen air gap so roots stay healthy. And those cotton wicks use adhesion and cohesion to pull water upward automatically—pure physics!';

const CUTAWAY_TOWER_NARRATION =
  'Look closely inside the Vertical Tower! Below is the circular reservoir base and submersible riser. Water trickles down inside the column to soak each angled sponge and seed without wasting a drop!';

export function getSolarStepVocalGuide(step: 1 | 2 | 3 | 4 | 5, gradeTier: GradeTier): string {
  if (step === 1) {
    return gradeTier === '4-6'
      ? 'Welcome to the Solar Workshop! Step 1: Snap the four PVC stand parts together on the workbench. Raising the panels lets cool air flow underneath so hot El Niño days do not overheat them!'
      : 'Welcome to the Solar and PVC Lab! Step 1: Assemble the four elevated PVC frame parts on the workbench. Air circulation beneath the rig prevents thermal efficiency loss during El Niño heatwaves.';
  }
  if (step === 2) {
    return gradeTier === '4-6'
      ? 'Step 2: Snap on the aluminum frame, photovoltaic cells, and protective glass! PV cells catch sunlight photons and turn them straight into electricity!'
      : 'Step 2: Build the solar panel stack—aluminum border, photovoltaic cells, and tempered glass. Photovoltaic cells convert incoming solar photons into direct current electricity.';
  }
  if (step === 3) {
    return gradeTier === '10-12'
      ? 'Step 3: Compare Series versus Parallel wiring on the Digital Multimeter, then route cables in order—Charge Controller, Battery Bank, Inverter, and Facility Bus. Series sums voltage for heavy pumps; Parallel sums current for faster battery charging.'
      : 'Step 3: Connect the four power cables in order—Charge Controller, Battery Bank, Inverter, and Facility Bus! Try Series for higher voltage to run water pumps, or Parallel for higher amps to charge batteries faster.';
  }
  if (step === 4) {
    return 'Step 4: Adjust the Tilt and Rotate sliders to point your solar panel straight into the sun! Aim for ninety percent or higher to unlock Optimal Solar Capture!';
  }
  return 'Your Solar Power Hub is active! Keep the panel angled toward the sun and wash off El Niño dust whenever output drops so the Kitchen, Garden pumps, and Compost Lab stay powered!';
}

class WorkshopVoiceover {
  private muted = false;
  private unlocked = false;
  private state: VoiceoverState = { active: false, speaking: false, text: '', hideText: false };
  private hideTimer: number | null = null;
  private listeners = new Set<VoiceoverListener>();
  private gradeTier: GradeTier = '7-9';
  private pendingIntro = false;
  private pendingIntroOption: KitchenBuildOption = 'tower';

  public isMuted(): boolean {
    return this.muted;
  }

  public setGradeTier(tier: GradeTier): void {
    this.gradeTier = tier;
  }

  public getGradeTier(): GradeTier {
    return this.gradeTier;
  }

  public subscribe(listener: VoiceoverListener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(next: VoiceoverState): void {
    this.state = next;
    this.listeners.forEach((fn) => fn(next));
  }

  public unlockAndSpeakPending(): void {
    if (!this.unlocked) {
      this.unlocked = true;
      if (this.pendingIntro) {
        this.pendingIntro = false;
        const map = this.pendingIntroOption === 'tower' ? TOWER_INTRO_NARRATION : INTRO_NARRATION;
        this.speak(map[this.gradeTier], { hideText: true });
      }
    }
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.muted) {
      this.stop();
    }
    return this.muted;
  }

  public dismiss(): void {
    this.stop();
  }

  public stop(): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore restricted speechSynthesis
      }
    }
    this.emit({ active: false, speaking: false, text: '', hideText: true });
  }

  public speakStep(
    stepId: BuildStepId,
    isResetOrInit = false,
    buildOption: KitchenBuildOption = 'tower'
  ): void {
    if (stepId === 'GET_SAW') {
      const introMap = buildOption === 'tower' ? TOWER_INTRO_NARRATION : INTRO_NARRATION;
      const text = introMap[this.gradeTier];
      if (!this.unlocked && isResetOrInit) {
        this.pendingIntro = true;
        this.pendingIntroOption = buildOption;
        this.showPopupOnly(text, 6200, true);
        return;
      }
      this.speak(text, { hideText: true });
      return;
    }
    const narrationMap = buildOption === 'tower' ? TOWER_STEP_NARRATION : STEP_NARRATION;
    this.speak(narrationMap[stepId], { hideText: true });
  }

  public speakCutawayInsight(buildOption: KitchenBuildOption = 'tower'): void {
    this.speak(buildOption === 'tower' ? CUTAWAY_TOWER_NARRATION : CUTAWAY_NARRATION, {
      hideText: true,
    });
  }

  public speakSolarStep(step: 1 | 2 | 3 | 4 | 5): void {
    this.speak(getSolarStepVocalGuide(step, this.gradeTier), { hideText: true });
  }

  public speakCustom(text: string, options?: VoiceoverSpeakOptions): void {
    this.speak(text, options);
  }

  private showPopupOnly(text: string, durationMs: number, hideText = true): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
    }
    this.emit({ active: true, speaking: true, text, hideText });
    this.hideTimer = window.setTimeout(() => {
      this.hideTimer = null;
      this.emit({ active: false, speaking: false, text: '', hideText: true });
    }, durationMs);
  }

  public speak(text: string, options?: VoiceoverSpeakOptions): void {
    const hideText = options?.hideText ?? true;
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }

    if (this.muted) {
      this.showPopupOnly(text, 4800, hideText);
      return;
    }

    this.emit({ active: true, speaking: true, text, hideText });

    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      this.showPopupOnly(text, Math.max(4200, text.length * 52), hideText);
      return;
    }

    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = this.gradeTier === '4-6' ? 0.94 : 1.02;
      utter.pitch = 0.96;
      utter.volume = 0.94;

      const finish = () => {
        if (this.hideTimer !== null) {
          window.clearTimeout(this.hideTimer);
          this.hideTimer = null;
        }
        this.emit({ active: false, speaking: false, text: '', hideText: true });
      };

      utter.onend = finish;
      utter.onerror = () => {
        this.showPopupOnly(text, 4800, hideText);
      };

      synth.speak(utter);

      this.hideTimer = window.setTimeout(finish, Math.max(5800, text.length * 66));
    } catch {
      this.showPopupOnly(text, 4800, hideText);
    }
  }
}

export const workshopVoiceover = new WorkshopVoiceover();
