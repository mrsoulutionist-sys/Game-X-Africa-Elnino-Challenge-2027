import React, { useState } from 'react';
import {
  BioLabCoin,
  BuildRoomCoin,
  CompostCoin,
  GardenCoin,
  GenericRoomCoin,
  SolarCoin,
  type BadgeCoinProps,
} from './BadgeCoins';
import { normalizeBadgeId } from './badgeConfig';

export interface BadgeAssetEntry {
  /** Built-in fast React SVG coin component. */
  svg: React.FC<BadgeCoinProps>;
  /**
   * Optional uploaded image path or URL.
   * Set this one property (e.g. '/assets/badges/build_room.png') to override the SVG coin
   * without touching any room, trigger, or profile logic.
   */
  imageUrl?: string | null;
}

/**
 * Single source of truth mapping every badge ID to its visual asset.
 * Supports swapping any generated SVG component for an uploaded image path/URL in one line.
 */
export const BADGE_ASSETS: Record<string, BadgeAssetEntry> = {
  badge_build_room: { svg: BuildRoomCoin, imageUrl: null },
  badge_compost: { svg: CompostCoin, imageUrl: null },
  badge_garden: { svg: GardenCoin, imageUrl: null },
  badge_solar: { svg: SolarCoin, imageUrl: null },
  badge_diy_bio_lab: { svg: BioLabCoin, imageUrl: null },
};

interface BadgeArtworkProps {
  badgeId: string;
  title?: string;
  className?: string;
  locked?: boolean;
}

export const BadgeArtwork: React.FC<BadgeArtworkProps> = ({
  badgeId,
  title,
  className = 'w-20 h-20',
  locked = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const canonicalId = normalizeBadgeId(badgeId);
  const entry = BADGE_ASSETS[canonicalId];
  const SvgComponent = entry?.svg ?? GenericRoomCoin;
  const imageUrl = entry?.imageUrl;

  if (imageUrl && !imgFailed) {
    return (
      <img
        src={imageUrl}
        alt={`${title ?? canonicalId} badge`}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} rounded-full object-cover select-none ${
          locked ? 'grayscale opacity-35' : ''
        }`}
      />
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 select-none ${
        locked ? 'grayscale opacity-35' : ''
      }`}
    >
      <SvgComponent className={className} title={title} />
    </div>
  );
};
