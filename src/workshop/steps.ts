export type KitchenBuildOption = 'tower' | 'horizontal';

export type BuildStepId =
  | 'GET_SAW'
  | 'CUT_AND_ASSEMBLE_PVC'
  | 'FIT_END_CAPS'
  | 'GET_DRILL'
  | 'DRILL_PORTS'
  | 'INSERT_NET_CUPS'
  | 'GET_WICKS'
  | 'THREAD_WICKS_AND_PLANT'
  | 'FILL_AT_SINK'
  | 'POUR_AND_GROW'
  | 'COMPLETE';

export type ToolId =
  | 'none'
  | 'hacksaw'
  | 'end_caps'
  | 'tower_base'
  | 'drill'
  | 'net_cups'
  | 'wicks'
  | 'tower_pods'
  | 'pitcher_empty'
  | 'pitcher_full';

export type TargetZoneId =
  | 'saw_station'
  | 'workbench'
  | 'drill_station'
  | 'wick_station'
  | 'tower_base_station'
  | 'tower_workbench'
  | 'tower_drill_station'
  | 'tower_supply_station'
  | 'sink'
  | 'garden_exit';

export type GradeTier = '4-6' | '7-9' | '10-12';

export interface StepDefinition {
  id: BuildStepId;
  stepNumber: number;
  totalSteps: number;
  title: string;
  instruction: string;
  actionLabel: string;
  holdMode?: boolean;
  targetZone: TargetZoneId;
  scienceNote: string;
  gradeNotes: Record<GradeTier, string>;
}

export const BUILD_STEPS: Record<BuildStepId, StepDefinition> = {
  GET_SAW: {
    id: 'GET_SAW',
    stepNumber: 1,
    totalSteps: 10,
    title: 'Pick Up Hacksaw',
    instruction: 'Walk to the West quartz counter and pick up the Hacksaw.',
    actionLabel: 'Pick Up Hacksaw',
    targetZone: 'saw_station',
    scienceNote: 'Fine-toothed hacksaw blades cut rigid Schedule-40 PVC cleanly without cracking the pipe walls.',
    gradeNotes: {
      '4-6': 'A fine-toothed hacksaw slices PVC pipe cleanly so the pieces fit together without leaks.',
      '7-9': 'Fine-toothed blades distribute cutting force across small teeth, cutting rigid PVC without cracking.',
      '10-12': 'High-TPI hacksaw blades minimize kerf stress concentration in Schedule-40 PVC for tight interference joints.',
    },
  },
  CUT_AND_ASSEMBLE_PVC: {
    id: 'CUT_AND_ASSEMBLE_PVC',
    stepNumber: 2,
    totalSteps: 10,
    title: 'Aim & Saw PVC Pipe',
    instruction: 'At the island, aim the center reticle at each glowing cut mark and hold to saw both ends of the PVC pipe.',
    actionLabel: 'Hold to Saw Cut',
    holdMode: true,
    targetZone: 'workbench',
    scienceNote: 'Square perpendicular hacksaw cuts leave smooth pipe ends ready to receive watertight side caps and elbows.',
    gradeNotes: {
      '4-6': 'Cutting straight marks lets the end caps and elbow slide cleanly onto the PVC pipe without leaks.',
      '7-9': 'Accurate perpendicular cuts ensure tight socket contact before fitting the end caps on both sides.',
      '10-12': 'Square kerf cuts minimize stress risers and maximize socket contact area in PVC manifold fittings.',
    },
  },
  FIT_END_CAPS: {
    id: 'FIT_END_CAPS',
    stepNumber: 3,
    totalSteps: 10,
    title: 'Fit End Caps (Both Sides)',
    instruction: 'Aim at the left elbow & riser and right end cap on the cut PVC pipe (hold Action or tap each end) to seal both sides.',
    actionLabel: 'Hold to Fit End Cap',
    holdMode: true,
    targetZone: 'workbench',
    scienceNote: 'Sealing one end with an end cap and the other with a 90° fill elbow turns the pipe into a passive horizontal reservoir.',
    gradeNotes: {
      '4-6': 'Snap the elbow onto the left end and the cap onto the right end so water stays safely inside the pipe!',
      '7-9': 'Fitting caps on both ends encloses the horizontal water channel with a side fill riser—no glue fumes or pumps needed.',
      '10-12': 'An end-cap seal paired with a 90° elbow riser forms a watertight zero-pump hydrostatic manifold.',
    },
  },
  GET_DRILL: {
    id: 'GET_DRILL',
    stepNumber: 4,
    totalSteps: 10,
    title: 'Equip Hole-Saw Drill',
    instruction: 'Walk to the North-East counter to grab the Cordless Drill with a Hole-Saw bit.',
    actionLabel: 'Equip Drill',
    targetZone: 'drill_station',
    scienceNote: 'A 50 mm hole-saw cuts uniform circular ports so net-cups seat flush above the reservoir water line.',
    gradeNotes: {
      '4-6': 'The round hole-saw bit cuts neat circles so each plant cup sits right on top of the pipe.',
      '7-9': 'A 50 mm hole-saw bores uniform ports along the pipe crown so net-cups stay suspended above water.',
      '10-12': 'A cylindrical hole-saw removes only the circular perimeter ring, leaving clean port collars for 50 mm net-cups.',
    },
  },
  DRILL_PORTS: {
    id: 'DRILL_PORTS',
    stepNumber: 5,
    totalSteps: 10,
    title: 'Aim & Drill 4 Planting Ports',
    instruction: 'Aim your reticle at each of the 4 top port marks on the PVC pipe and hold to bore every hole.',
    actionLabel: 'Hold to Drill Port',
    holdMode: true,
    targetZone: 'workbench',
    scienceNote: 'Spacing ports 28 cm apart gives leafy greens airflow and prevents root crowding.',
    gradeNotes: {
      '4-6': 'Spacing the 4 holes evenly gives every leafy green enough room and sunlight to grow.',
      '7-9': 'Centering each hole along the top ridge keeps structural stiffness while leaving 28 cm for leaf canopy airflow.',
      '10-12': 'Axial spacing (28 cm) balances pipe beam rigidity against photosynthetic canopy spacing and root zone separation.',
    },
  },
  INSERT_NET_CUPS: {
    id: 'INSERT_NET_CUPS',
    stepNumber: 6,
    totalSteps: 10,
    title: 'Insert 4 Net Cups Individually',
    instruction: 'Aim at each of the 4 drilled holes one by one (hold Action or tap each hole) to seat all 4 net cups.',
    actionLabel: 'Insert Net Cup',
    holdMode: true,
    targetZone: 'workbench',
    scienceNote: 'Slotted net cups suspend roots securely in the upper air gap while leaving openings for cotton capillary wicks.',
    gradeNotes: {
      '4-6': 'Drop one black net cup into each hole you drilled so every seed has its own little basket!',
      '7-9': 'Seating each net cup individually checks hole fit and keeps roots suspended above the waterline.',
      '10-12': 'Flanged net-cup baskets rest on the drilled PVC crown, isolating the aerobic root crown above the channel water level.',
    },
  },
  GET_WICKS: {
    id: 'GET_WICKS',
    stepNumber: 7,
    totalSteps: 10,
    title: 'Collect Wicks, Soil/LECA & Seeds',
    instruction: 'Pick up the cotton Capillary Wicks and Soil/LECA caddy from the South-East counter.',
    actionLabel: 'Take Wicks & Soil',
    targetZone: 'wick_station',
    scienceNote: 'Porous expanded clay (LECA) and light potting mix hold oxygen around roots while braided cotton wicks draw water upward.',
    gradeNotes: {
      '4-6': 'Cotton wicks drink water upward like a straw, while clay pebbles give plant roots air to breathe.',
      '7-9': 'Porous LECA clay balls trap oxygen around roots while cotton fibers pull moisture up from the reservoir.',
      '10-12': 'Expanded clay (LECA) provides aerobic pore spaces while braided cellulose fibers create narrow capillary conduits.',
    },
  },
  THREAD_WICKS_AND_PLANT: {
    id: 'THREAD_WICKS_AND_PLANT',
    stepNumber: 8,
    totalSteps: 10,
    title: 'Thread Wicks & Pack Soil',
    instruction: 'At the island workbench, thread a cotton wick through each seated net cup into the PVC channel and pack soil/LECA.',
    actionLabel: 'Install Wicks & Soil',
    targetZone: 'workbench',
    scienceNote: 'Adhesion and cohesion inside narrow cotton fibers pull water upward across the root air gap via capillary action.',
    gradeNotes: {
      '4-6': 'The cup stays above the water so roots can breathe, while the cotton wick reaches down to pull water up.',
      '7-9': 'Leaving an oxygen air gap under the cup prevents root rot while capillary adhesion lifts water up the wick.',
      '10-12': 'Capillary rise h = 2γ cosθ / (ρgr) lifts water across the oxygenated air gap at the exact rate plants transpire.',
    },
  },
  FILL_AT_SINK: {
    id: 'FILL_AT_SINK',
    stepNumber: 9,
    totalSteps: 10,
    title: 'Fill Pitcher at Kitchen Sink',
    instruction: 'Walk to the kitchen sink basin and fill the water pitcher under the gooseneck faucet.',
    actionLabel: 'Turn On Tap & Fill',
    targetZone: 'sink',
    scienceNote: 'Fresh tap water fills the lower PVC reservoir, keeping roots moist without electricity or submerged pumps.',
    gradeNotes: {
      '4-6': 'One pitcher of water feeds all four plants passively—no electric pumps or plugs needed.',
      '7-9': 'Storing water inside the enclosed PVC channel cuts evaporation during hot El Niño dry spells.',
      '10-12': 'Enclosed reservoir storage minimizes evaporative loss, critical for off-grid food security during El Niño droughts.',
    },
  },
  POUR_AND_GROW: {
    id: 'POUR_AND_GROW',
    stepNumber: 10,
    totalSteps: 10,
    title: 'Test Wicking & Stabilize Water',
    instruction: 'Return to the island workbench and pour water into the PVC riser to prime capillary action.',
    actionLabel: 'Prime & Test Pipe',
    targetZone: 'workbench',
    scienceNote: 'Gravity levels water across the PVC channel, then capillary wicking hydrates the soil above the air gap.',
    gradeNotes: {
      '4-6': 'Gravity spreads the water evenly down the pipe, and the cotton wicks feed the soil automatically.',
      '7-9': 'Hydrostatic pressure equalizes the waterline across the manifold, priming all four cotton wicks evenly.',
      '10-12': 'Pascal equilibrium stabilizes the hydrostatic head across the horizontal channel, sustaining passive transpiration-driven uptake.',
    },
  },
  COMPLETE: {
    id: 'COMPLETE',
    stepNumber: 10,
    totalSteps: 10,
    title: 'Pipe Ready · Walk to Garden',
    instruction: 'Walk through the South Garden Yard door behind you to mount this PVC pipe on your rack!',
    actionLabel: 'Walk Through Door',
    targetZone: 'garden_exit',
    scienceNote: 'Capillary wicking delivers moisture only as fast as the plant transpires, preventing overwatering and waste.',
    gradeNotes: {
      '4-6': 'Your self-watering PVC pipe is ready! Walk straight through the Garden Door behind you to place it on your rack.',
      '7-9': 'Pipe complete! Walk through the Garden Yard door behind you to mount this tier on your vertical stand and pick seeds.',
      '10-12': 'PVC manifold primed and verified. Walk through the Garden Yard exit door to deploy onto your multi-tier vertical rack.',
    },
  },
};

export const TOWER_BUILD_STEPS: Record<BuildStepId, StepDefinition> = {
  GET_SAW: {
    id: 'GET_SAW',
    stepNumber: 1,
    totalSteps: 10,
    title: 'Collect Reservoir Base',
    instruction: 'Walk into the open East Vertical Bay and pick up the Circular Reservoir Base & Lid from the North counter.',
    actionLabel: 'Pick Up Reservoir Base',
    targetZone: 'tower_base_station',
    scienceNote: 'A wide circular reservoir tank anchors the upright PVC tower and stores recirculating nutrient water away from sunlight.',
    gradeNotes: {
      '4-6': 'The wide round base holds water at the bottom so the tall plant tower never tips over.',
      '7-9': 'A low-center-of-gravity reservoir tank stabilizes the vertical column while shading stored water from evaporation.',
      '10-12': 'The cylindrical sump provides hydrostatic reserve capacity and lowers the center of mass for a multi-tier vertical column.',
    },
  },
  CUT_AND_ASSEMBLE_PVC: {
    id: 'CUT_AND_ASSEMBLE_PVC',
    stepNumber: 2,
    totalSteps: 10,
    title: 'Lock Tower onto Base',
    instruction: 'At the Vertical Bay pedestal, aim your reticle at both glowing base clamps and hold to seat the upright PVC tower on the base.',
    actionLabel: 'Hold to Lock Base',
    holdMode: true,
    targetZone: 'tower_workbench',
    scienceNote: 'Seating the vertical PVC column into the flanged base lid forms a stable upright growing tower with zero sawing needed.',
    gradeNotes: {
      '4-6': 'Snap both clamps on the white lid to lock the tall PVC pipe straight up into the water base!',
      '7-9': 'Clamping the upright PVC sleeve onto the circular reservoir lid creates a vertical growing tower with tiny footprint.',
      '10-12': 'Dual flange locking aligns the vertical column concentrically over the sump riser, multiplying crop density per square meter.',
    },
  },
  FIT_END_CAPS: {
    id: 'FIT_END_CAPS',
    stepNumber: 3,
    totalSteps: 10,
    title: 'Fit Base Collar & Top Cap',
    instruction: 'Aim at the lower base collar and top distributor cap on the tower column (hold Action or tap each end) to seal both ends.',
    actionLabel: 'Hold to Fit Cap',
    holdMode: true,
    targetZone: 'tower_workbench',
    scienceNote: 'Fitting the base mounting collar and top distributor cap encloses the upright shaft and guides top-down irrigation flow.',
    gradeNotes: {
      '4-6': 'Snap on the bottom ring collar and top water cap so water rains cleanly inside the tower!',
      '7-9': 'The base collar seals the column onto the sump lid while the top distributor cap channels poured water evenly.',
      '10-12': 'Sealing both column ends prevents splash loss and establishes controlled downward trickle irrigation.',
    },
  },
  GET_DRILL: {
    id: 'GET_DRILL',
    stepNumber: 4,
    totalSteps: 10,
    title: 'Equip Hole-Saw Drill',
    instruction: 'Walk to the Bay North-East counter to grab the Cordless Drill with a Hole-Saw bit.',
    actionLabel: 'Equip Drill',
    targetZone: 'tower_drill_station',
    scienceNote: 'A circular hole-saw bores neat round ports into the side walls of the upright tower so angled cup pods lock snugly.',
    gradeNotes: {
      '4-6': 'The round hole-saw bit drills neat circles on either side of the tower for each angled plant cup.',
      '7-9': 'Boring circular ports on opposite sides lets plants grow outward in staggered tiers without blocking sunlight.',
      '10-12': 'Staggered circular ports on opposing azimuths maximize photosynthetically active radiation capture around the column.',
    },
  },
  DRILL_PORTS: {
    id: 'DRILL_PORTS',
    stepNumber: 5,
    totalSteps: 10,
    title: 'Drill Side Circular Holes',
    instruction: 'At the Vertical Bay pedestal, aim your reticle at all 4 circular hole marks on either side of the tower and hold to drill.',
    actionLabel: 'Hold to Drill Side Hole',
    holdMode: true,
    targetZone: 'tower_workbench',
    scienceNote: 'Staggering circular side holes vertically ensures upper cups never drip onto or shade the leaves below.',
    gradeNotes: {
      '4-6': 'Drilling holes on the left and right sides lets four plants share one narrow tower.',
      '7-9': 'Staggered side openings let cascading water droplets reach every pocket while keeping airflow high.',
      '10-12': 'Offsetting radial ports along height increments minimizes shading and distributes falling trickle uniformly.',
    },
  },
  INSERT_NET_CUPS: {
    id: 'INSERT_NET_CUPS',
    stepNumber: 6,
    totalSteps: 10,
    title: 'Insert 4 Angled Cups Individually',
    instruction: 'Aim at each of the 4 drilled side holes one by one (hold Action or tap each port) to slot every angled cup.',
    actionLabel: 'Insert Angled Cup',
    holdMode: true,
    targetZone: 'tower_workbench',
    scienceNote: 'Slotting each small cup downward at ~36° lets it catch descending water inside the tower without spilling media.',
    gradeNotes: {
      '4-6': 'Push one tilted cup into each hole you drilled so your four plants have cozy pockets!',
      '7-9': 'Each angled pocket cup locks tightly into its drilled side port before you add sponges and seeds.',
      '10-12': 'Tilted pocket sockets create gravity-assisted catchment sleeves along the vertical wall.',
    },
  },
  GET_WICKS: {
    id: 'GET_WICKS',
    stepNumber: 7,
    totalSteps: 10,
    title: 'Collect Sponges & Seeds',
    instruction: 'Pick up the porous sponges and seeds caddy from the Bay South counter.',
    actionLabel: 'Take Sponges & Seeds',
    targetZone: 'tower_supply_station',
    scienceNote: 'Porous sponges hold water and oxygen right around the seed inside each angled cup without loose soil spilling out.',
    gradeNotes: {
      '4-6': 'Sponges act like soft damp pillows inside each angled cup so seeds stay moist and cozy!',
      '7-9': 'Open-cell planting sponges soak up dripping water while leaving tiny air pockets so young roots breathe.',
      '10-12': 'Hydroponic foam sponges maintain high air-filled porosity while retaining capillary moisture inside angled pockets.',
    },
  },
  THREAD_WICKS_AND_PLANT: {
    id: 'THREAD_WICKS_AND_PLANT',
    stepNumber: 8,
    totalSteps: 10,
    title: 'Add Sponges & Plant Seeds',
    instruction: 'At the Vertical Bay pedestal, tuck a porous sponge and seed into each of the 4 seated angled cups.',
    actionLabel: 'Add Sponges & Seeds',
    targetZone: 'tower_workbench',
    scienceNote: 'Porous sponges inside tilted cups soak up internal cascading water while cradling seeds securely.',
    gradeNotes: {
      '4-6': 'Pop a sponge and seed into every angled cup you slotted so nothing washes away!',
      '7-9': 'Sponges expand inside each angled cup to catch trickling droplets while letting excess drain back to the base.',
      '10-12': 'Open-cell foam plugs establish capillary hydration inside the angled socket without particulate soil washout.',
    },
  },
  FILL_AT_SINK: {
    id: 'FILL_AT_SINK',
    stepNumber: 9,
    totalSteps: 10,
    title: 'Fill Pitcher at Kitchen Sink',
    instruction: 'Walk back into the main kitchen to the sink basin and fill the water pitcher under the gooseneck faucet.',
    actionLabel: 'Turn On Tap & Fill',
    targetZone: 'sink',
    scienceNote: 'Recirculating vertical towers use up to 90% less water than open soil beds during hot El Niño dry spells.',
    gradeNotes: {
      '4-6': 'Just one pitcher fills the tower reservoir so water cycles past every sponge again and again.',
      '7-9': 'Enclosed tower circulation traps evaporated moisture inside the column instead of losing it to dry wind.',
      '10-12': 'Closed-loop vertical irrigation virtually eliminates runoff and surface evaporation in drought-prone climates.',
    },
  },
  POUR_AND_GROW: {
    id: 'POUR_AND_GROW',
    stepNumber: 10,
    totalSteps: 10,
    title: 'Irrigate Tower & Soak Sponges',
    instruction: 'Return to the Vertical Bay pedestal and pour water into the tower distributor cap to soak the sponges and fill the base.',
    actionLabel: 'Irrigate & Sprout Tower',
    targetZone: 'tower_workbench',
    scienceNote: 'Water cascades down inside the PVC tower, saturating each angled sponge before collecting back into the base reservoir.',
    gradeNotes: {
      '4-6': 'Watch water rain down inside the tower, soak every dark sponge, and collect in the round base!',
      '7-9': 'Trickling droplets hydrate each angled sponge on the way down while draining excess water into the sump base.',
      '10-12': 'Gravity percolation coats each angled sponge plug along the tower interior and returns unused filtrate to the base sump.',
    },
  },
  COMPLETE: {
    id: 'COMPLETE',
    stepNumber: 10,
    totalSteps: 10,
    title: 'Tower Ready · Walk to Garden',
    instruction: 'Your vertical tower is sprouting! Walk through South Door 2 into the Garden Yard to place it on one of your 3 vertical bays!',
    actionLabel: 'Walk Through Door',
    targetZone: 'garden_exit',
    scienceNote: 'Vertical towers stack multiple leafy harvests above a single circular reservoir—ideal for tight urban or school spaces.',
    gradeNotes: {
      '4-6': 'Your vertical tower is lush and ready! Walk through Door 2 into the Garden to place it on a vertical rack!',
      '7-9': 'Vertical tower complete! Walk through South Door 2 into the Garden Yard to place it in your 3-bay vertical space.',
      '10-12': 'Vertical tower irrigation verified. Walk through South Door 2 to mount onto one of your 3 allocated Garden vertical bays.',
    },
  },
};

export function getBuildStepDef(stepId: BuildStepId, option: KitchenBuildOption): StepDefinition {
  return option === 'tower' ? TOWER_BUILD_STEPS[stepId] : BUILD_STEPS[stepId];
}

export function getStationLabel(zoneId: TargetZoneId, _option: KitchenBuildOption): string {
  switch (zoneId) {
    case 'saw_station':
      return 'Hacksaw (West Counter)';
    case 'workbench':
      return 'Island Workbench';
    case 'drill_station':
      return 'Hole-Saw Drill (North-East Counter)';
    case 'wick_station':
      return 'Wicks & Seed Caddy (South-East Counter)';
    case 'tower_base_station':
      return 'Reservoir Base (Vertical Bay North)';
    case 'tower_workbench':
      return 'Vertical Bay Pedestal';
    case 'tower_drill_station':
      return 'Hole-Saw Drill (Vertical Bay NE)';
    case 'tower_supply_station':
      return 'Angled Cups, Sponges & Seeds (Bay South)';
    case 'sink':
      return 'Kitchen Sink & Pitcher';
    case 'garden_exit':
      return 'Walk Through Door 2: Garden';
  }
}
