export interface BadgeDefinition {
  badgeId: string;
  roomSlug: string;
  roomLabel: string;
  title: string;
  subtitle: string;
  howToEarn: string;
  accentColor: string;
  order: number;
  aliases?: readonly string[];
}

export interface EarnedBadgeRecord {
  badgeId: string;
  roomSlug: string;
  title: string;
  firstEarnedAtMs: number;
  lastVerifiedAtMs: number;
  completionCount: number;
  portfolioNote: string;
}

export type BadgeMap = Record<string, EarnedBadgeRecord>;

export const CORE_BADGE_DEFINITIONS: readonly BadgeDefinition[] = [
  {
    badgeId: 'badge_build_room',
    roomSlug: 'kitchen',
    roomLabel: '1 · Build Room',
    title: 'Hydroponic Builder',
    subtitle: 'Completed a PVC pipe or vertical tower fabrication in the Kitchen Build Room.',
    howToEarn: 'Finish cutting, fitting, and assembling your first build in Room 1 (Kitchen).',
    accentColor: '#d4a238',
    order: 1,
  },
  {
    badgeId: 'badge_compost',
    roomSlug: 'compost',
    roomLabel: '3 · Compost Lab',
    title: 'Soil Regenerator',
    subtitle: 'Layered and activated a balanced 2:1 aerobic compost system for the garden.',
    howToEarn: 'Complete all 6 layering steps of the composter in Door 3 (Compost Lab).',
    accentColor: '#cf6d44',
    order: 2,
  },
  {
    badgeId: 'badge_garden',
    roomSlug: 'garden',
    roomLabel: '2 · Garden Yard',
    title: 'El Niño Grower',
    subtitle: 'Harvested your first self-watering crop from the outdoor hydroponic garden.',
    howToEarn: 'Plant, water, and harvest any crop tier, vertical tower, or pod in Door 2 (Garden).',
    accentColor: '#2dd4bf',
    order: 3,
  },
  {
    badgeId: 'badge_solar',
    roomSlug: 'solar',
    roomLabel: '4 · Solar Lab',
    title: 'Solar Engineer',
    subtitle: 'Built, wired, and sun-aligned the off-grid PV array to operational power.',
    howToEarn: 'Complete assembly, wiring, and optimal sun alignment in Door 4 (Solar Lab).',
    accentColor: '#fbbf24',
    order: 4,
  },
  {
    badgeId: 'badge_diy_bio_lab',
    roomSlug: 'biolab',
    roomLabel: '5 · DIY Bio Lab',
    title: 'Bio-Remedy Alchemist',
    subtitle: 'Mixed an organic plant-care remedy to protect crops from El Niño stress.',
    howToEarn: 'Collect ingredients and mix any remedy at the bench in Door 5 (Bio Lab).',
    accentColor: '#14b8a6',
    order: 5,
    aliases: ['badge_diy_bio_lab_'],
  },
] as const;

/**
 * Room-slug to badge-ID config table.
 * Any additional room slug not explicitly listed auto-maps to `badge_<room_slug>`.
 */
export const ROOM_BADGE_CONFIG: Record<string, string> = {
  kitchen: 'badge_build_room',
  build_room: 'badge_build_room',
  compost: 'badge_compost',
  garden: 'badge_garden',
  solar: 'badge_solar',
  biolab: 'badge_diy_bio_lab',
  diy_bio_lab: 'badge_diy_bio_lab',
};

const ALIAS_TO_CANONICAL_ID: Record<string, string> = (() => {
  const map: Record<string, string> = {};
  for (const def of CORE_BADGE_DEFINITIONS) {
    map[def.badgeId] = def.badgeId;
    if (def.aliases) {
      for (const alias of def.aliases) {
        map[alias] = def.badgeId;
      }
    }
  }
  return map;
})();

const DEFINITION_BY_ID: Record<string, BadgeDefinition> = (() => {
  const map: Record<string, BadgeDefinition> = {};
  for (const def of CORE_BADGE_DEFINITIONS) {
    map[def.badgeId] = def;
  }
  return map;
})();

export function normalizeBadgeId(rawBadgeId: string): string {
  const cleaned = rawBadgeId
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_');
  if (ALIAS_TO_CANONICAL_ID[cleaned]) {
    return ALIAS_TO_CANONICAL_ID[cleaned];
  }
  const withoutTrailing = cleaned.replace(/_+$/, '');
  if (ALIAS_TO_CANONICAL_ID[withoutTrailing]) {
    return ALIAS_TO_CANONICAL_ID[withoutTrailing];
  }
  const prefixed = withoutTrailing.startsWith('badge_')
    ? withoutTrailing
    : `badge_${withoutTrailing}`;
  return prefixed.slice(0, 62);
}

export function getBadgeIdForRoom(roomSlug: string): string {
  const normalized = roomSlug
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (!normalized) return 'badge_milestone';
  if (ROOM_BADGE_CONFIG[normalized]) {
    return ROOM_BADGE_CONFIG[normalized];
  }
  return normalizeBadgeId(`badge_${normalized}`);
}

export function getBadgeDefinition(rawBadgeId: string, fallbackRoomSlug?: string): BadgeDefinition {
  const id = normalizeBadgeId(rawBadgeId);
  const existing = DEFINITION_BY_ID[id];
  if (existing) return existing;

  const slug =
    (fallbackRoomSlug || id.replace(/^badge_/, '')).trim().toLowerCase() || 'milestone';
  const readable = slug
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());

  return {
    badgeId: id,
    roomSlug: slug,
    roomLabel: readable,
    title: `${readable} Explorer`,
    subtitle: `Completed the ${readable} milestone in the El Niño Challenge.`,
    howToEarn: `Complete the ${readable} activity to unlock this badge.`,
    accentColor: '#eab308',
    order: 99,
  };
}
