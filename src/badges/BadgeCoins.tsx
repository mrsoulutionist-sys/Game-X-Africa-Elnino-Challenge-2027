import React, { useId } from 'react';

export interface BadgeCoinProps {
  className?: string;
  title?: string;
}

interface CoinShellProps {
  uid: string;
  title: string;
  className?: string;
  outerRimStart: string;
  outerRimMid: string;
  outerRimEnd: string;
  ringBg: string;
  ringTextColor: string;
  innerCoreStart: string;
  innerCoreEnd: string;
  bezelColor: string;
  bottomArcText: string;
  bezelDecoration?: React.ReactNode;
  children: React.ReactNode;
}

const CoinShell: React.FC<CoinShellProps> = ({
  uid,
  title,
  className = 'w-24 h-24',
  outerRimStart,
  outerRimMid,
  outerRimEnd,
  ringBg,
  ringTextColor,
  innerCoreStart,
  innerCoreEnd,
  bezelColor,
  bottomArcText,
  bezelDecoration,
  children,
}) => {
  const rimGradId = `${uid}-rim`;
  const coreGradId = `${uid}-core`;
  const glossGradId = `${uid}-gloss`;
  const topArcId = `${uid}-top-arc`;
  const bottomArcId = `${uid}-bot-arc`;

  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      role="img"
      aria-label={`${title} GameX Africa coin badge`}
    >
      <title>{title} — GAMEX AFRICA</title>
      <defs>
        <linearGradient id={rimGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={outerRimStart} />
          <stop offset="48%" stopColor={outerRimMid} />
          <stop offset="100%" stopColor={outerRimEnd} />
        </linearGradient>

        <radialGradient id={coreGradId} cx="38%" cy="32%" r="72%">
          <stop offset="0%" stopColor={innerCoreStart} />
          <stop offset="100%" stopColor={innerCoreEnd} />
        </radialGradient>

        <linearGradient id={glossGradId} x1="15%" y1="0%" x2="85%" y2="70%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.28" />
          <stop offset="42%" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.18" />
        </linearGradient>

        {/* Top text path embossed along upper outer coin ring */}
        <path id={topArcId} d="M 24,100 A 76,76 0 1,1 176,100" fill="none" />
        {/* Bottom text path embossed along lower outer coin ring */}
        <path id={bottomArcId} d="M 176,100 A 76,76 0 1,1 24,100" fill="none" />
      </defs>

      {/* Outer scalloped metallic coin edge */}
      <circle cx="100" cy="100" r="97" fill={`url(#${rimGradId})`} />
      <circle
        cx="100"
        cy="100"
        r="93.5"
        fill="none"
        stroke="#0f172a"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />

      {/* Embossed outer ring channel */}
      <circle cx="100" cy="100" r="88.5" fill={ringBg} />
      <circle
        cx="100"
        cy="100"
        r="88.5"
        fill="none"
        stroke={bezelColor}
        strokeWidth="2.5"
        strokeOpacity="0.9"
      />

      {/* Embossed metallic ring text */}
      <text
        fill={ringTextColor}
        fontSize="12.5"
        fontWeight="800"
        letterSpacing="2.4"
        fontFamily="Outfit, system-ui, sans-serif"
      >
        <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
          GAMEX AFRICA
        </textPath>
      </text>

      <text
        fill={ringTextColor}
        fontSize="10.2"
        fontWeight="700"
        letterSpacing="1.8"
        opacity="0.92"
        fontFamily="Outfit, system-ui, sans-serif"
      >
        <textPath href={`#${bottomArcId}`} startOffset="50%" textAnchor="middle">
          {bottomArcText}
        </textPath>
      </text>

      {/* Side coin studs separating top and bottom embossed text */}
      <circle cx="24.5" cy="100" r="3" fill={bezelColor} />
      <circle cx="175.5" cy="100" r="3" fill={bezelColor} />

      {/* Inner metallic collar */}
      <circle cx="100" cy="100" r="64" fill={`url(#${rimGradId})`} />

      {/* Optional inner bezel decoration (e.g., Ndebele chevron ring) */}
      {bezelDecoration}

      {/* Core enamel medallion */}
      <circle cx="100" cy="100" r="54" fill={`url(#${coreGradId})`} />
      <circle
        cx="100"
        cy="100"
        r="54"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />

      {/* Emblem artwork */}
      <g>{children}</g>

      {/* Specular coin sheen */}
      <circle cx="100" cy="100" r="95" fill={`url(#${glossGradId})`} pointerEvents="none" />
    </svg>
  );
};

/**
 * Build Room (badge_build_room): Fynbos green & gold rim, workshop spanner/pipe-joint emblem, Ndebele chevron border.
 */
export const BuildRoomCoin: React.FC<BadgeCoinProps> = ({
  className,
  title = 'Hydroponic Builder',
}) => {
  const uid = useId();
  const chevronCount = 16;
  const chevrons = Array.from({ length: chevronCount }, (_, i) => {
    const angle = (i * 360) / chevronCount;
    return (
      <g key={i} transform={`rotate(${angle} 100 100)`}>
        <polygon
          points="94.5,41 100,47 105.5,41"
          fill="none"
          stroke={i % 2 === 0 ? '#14532d' : '#fef08a'}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <circle cx="100" cy="39" r="1.4" fill={i % 2 === 0 ? '#fef08a' : '#14532d'} />
      </g>
    );
  });

  return (
    <CoinShell
      uid={uid}
      title={title}
      className={className}
      outerRimStart="#f9e08a"
      outerRimMid="#d4a238"
      outerRimEnd="#8a5a12"
      ringBg="#143a2a"
      ringTextColor="#fde68a"
      innerCoreStart="#2d7a57"
      innerCoreEnd="#0f3425"
      bezelColor="#f3cf6a"
      bottomArcText="BUILD ROOM"
      bezelDecoration={<g>{chevrons}</g>}
    >
      {/* PVC T-joint pipe */}
      <rect x="64" y="92" width="72" height="16" rx="4" fill="#e2e8f0" stroke="#0f3425" strokeWidth="2.5" />
      <rect x="92" y="92" width="16" height="40" rx="4" fill="#cbd5e1" stroke="#0f3425" strokeWidth="2.5" />
      {/* Joint collars */}
      <rect x="62" y="89" width="11" height="22" rx="2.5" fill="#f8fafc" stroke="#0f3425" strokeWidth="2" />
      <rect x="127" y="89" width="11" height="22" rx="2.5" fill="#f8fafc" stroke="#0f3425" strokeWidth="2" />
      <rect x="89" y="124" width="22" height="10" rx="2.5" fill="#f8fafc" stroke="#0f3425" strokeWidth="2" />

      {/* Workshop spanner crossing diagonally */}
      <g transform="rotate(-38 100 97)">
        <rect x="94.5" y="64" width="11" height="58" rx="4" fill="#f6d878" stroke="#5c3b07" strokeWidth="2.2" />
        <path
          d="M 88,63 C 88,52 112,52 112,63 C 112,68 108,71 105,72 L 105,63 L 100,66 L 95,63 L 95,72 C 92,71 88,68 88,63 Z"
          fill="#fef08a"
          stroke="#5c3b07"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        <circle cx="100" cy="122" r="9.5" fill="#f6d878" stroke="#5c3b07" strokeWidth="2.2" />
        <circle cx="100" cy="122" r="4" fill="#143a2a" />
      </g>
    </CoinShell>
  );
};

/**
 * Compost (badge_compost): Terracotta & emerald rim, circular leaf/earth spiral emblem.
 */
export const CompostCoin: React.FC<BadgeCoinProps> = ({
  className,
  title = 'Soil Regenerator',
}) => {
  const uid = useId();

  return (
    <CoinShell
      uid={uid}
      title={title}
      className={className}
      outerRimStart="#f0a27a"
      outerRimMid="#c45c35"
      outerRimEnd="#6b2b14"
      ringBg="#133d2e"
      ringTextColor="#fbcfa8"
      innerCoreStart="#0f6b4b"
      innerCoreEnd="#1f1a16"
      bezelColor="#34d399"
      bottomArcText="COMPOST LAB"
      bezelDecoration={
        <circle
          cx="100"
          cy="100"
          r="59"
          fill="none"
          stroke="#10b981"
          strokeWidth="3"
          strokeDasharray="10 5"
        />
      }
    >
      {/* Earth spiral base */}
      <path
        d="M 100,100 m -32,0 a 32,32 0 1,1 64,0 a 24,24 0 1,1 -48,0 a 15,15 0 1,1 30,0 a 7,7 0 1,1 -14,0"
        fill="none"
        stroke="#e89a6f"
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      {/* Circular regeneration leaf 1 (top-right) */}
      <path
        d="M 100,62 C 120,62 134,76 130,96 C 116,96 102,84 100,62 Z"
        fill="#4ade80"
        stroke="#064e3b"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M 103,66 Q 116,78 126,92" fill="none" stroke="#065f46" strokeWidth="1.8" strokeLinecap="round" />
      {/* Circular regeneration leaf 2 (bottom-left) */}
      <path
        d="M 100,138 C 80,138 66,124 70,104 C 84,104 98,116 100,138 Z"
        fill="#34d399"
        stroke="#064e3b"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M 97,134 Q 84,122 74,108" fill="none" stroke="#065f46" strokeWidth="1.8" strokeLinecap="round" />
      {/* Rich soil core dot */}
      <circle cx="100" cy="100" r="6" fill="#fde68a" stroke="#6b2b14" strokeWidth="2" />
    </CoinShell>
  );
};

/**
 * Garden (badge_garden): Hydroponic green & teal rim, water droplet & sprout emblem.
 */
export const GardenCoin: React.FC<BadgeCoinProps> = ({
  className,
  title = 'El Niño Grower',
}) => {
  const uid = useId();

  return (
    <CoinShell
      uid={uid}
      title={title}
      className={className}
      outerRimStart="#7ef2e2"
      outerRimMid="#0d9488"
      outerRimEnd="#115e59"
      ringBg="#0c3a2c"
      ringTextColor="#bbf7d0"
      innerCoreStart="#15803d"
      innerCoreEnd="#0b3b3d"
      bezelColor="#4ade80"
      bottomArcText="GARDEN YARD"
      bezelDecoration={
        <circle
          cx="100"
          cy="100"
          r="59"
          fill="none"
          stroke="#5eead4"
          strokeWidth="2.2"
          strokeOpacity="0.85"
        />
      }
    >
      {/* Hydroponic water droplet cradle */}
      <path
        d="M 100,56 C 100,56 131,91 131,111 C 131,129 117,142 100,142 C 83,142 69,129 69,111 C 69,91 100,56 100,56 Z"
        fill="#0ea5e9"
        fillOpacity="0.88"
        stroke="#ccfbf1"
        strokeWidth="2.8"
      />
      {/* Highlight crescent on droplet */}
      <path
        d="M 81,110 C 81,98 92,80 96,74"
        fill="none"
        stroke="#e0f2fe"
        strokeWidth="3"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
      {/* Rising hydroponic sprout inside droplet */}
      <path d="M 100,131 L 100,98" stroke="#ecfccb" strokeWidth="3.8" strokeLinecap="round" />
      <path
        d="M 100,108 C 87,108 79,99 81,88 C 91,88 99,96 100,108 Z"
        fill="#86efac"
        stroke="#064e3b"
        strokeWidth="1.8"
      />
      <path
        d="M 100,103 C 113,103 121,94 119,83 C 109,83 101,91 100,103 Z"
        fill="#bbf7d0"
        stroke="#064e3b"
        strokeWidth="1.8"
      />
      {/* Gentle ripple arc at base */}
      <path
        d="M 83,128 Q 100,135 117,128"
        fill="none"
        stroke="#99f6e4"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </CoinShell>
  );
};

/**
 * Solar (badge_solar): Solar gold & dark slate rim, sun/PV panel starburst.
 */
export const SolarCoin: React.FC<BadgeCoinProps> = ({
  className,
  title = 'Solar Engineer',
}) => {
  const uid = useId();
  const rays = Array.from({ length: 12 }, (_, i) => {
    const angle = (i * 360) / 12;
    return (
      <line
        key={i}
        x1="100"
        y1="57"
        x2="100"
        y2={i % 2 === 0 ? '68' : '64'}
        stroke="#fde047"
        strokeWidth={i % 2 === 0 ? '3.5' : '2.2'}
        strokeLinecap="round"
        transform={`rotate(${angle} 100 84)`}
      />
    );
  });

  return (
    <CoinShell
      uid={uid}
      title={title}
      className={className}
      outerRimStart="#fef08a"
      outerRimMid="#eab308"
      outerRimEnd="#92400e"
      ringBg="#0f172a"
      ringTextColor="#fde047"
      innerCoreStart="#334155"
      innerCoreEnd="#0f172a"
      bezelColor="#fbbf24"
      bottomArcText="SOLAR LAB"
      bezelDecoration={
        <circle
          cx="100"
          cy="100"
          r="59"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="2"
          strokeDasharray="4 4"
        />
      }
    >
      {/* Sun starburst behind panel */}
      <g>{rays}</g>
      <circle cx="100" cy="84" r="16" fill="#fbbf24" stroke="#fef9c3" strokeWidth="2" />

      {/* Angled monocrystalline PV panel */}
      <polygon
        points="68,128 79,98 121,98 132,128"
        fill="#1e3a8a"
        stroke="#fde68a"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* PV grid lines */}
      <line x1="74" y1="113" x2="126" y2="113" stroke="#93c5fd" strokeWidth="1.6" />
      <line x1="90" y1="98" x2="86" y2="128" stroke="#93c5fd" strokeWidth="1.6" />
      <line x1="110" y1="98" x2="114" y2="128" stroke="#93c5fd" strokeWidth="1.6" />
      <line x1="100" y1="98" x2="100" y2="128" stroke="#dbeafe" strokeWidth="1.8" />
      {/* Stand base */}
      <line x1="96" y1="128" x2="96" y2="136" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="104" y1="128" x2="104" y2="136" stroke="#cbd5e1" strokeWidth="3.5" strokeLinecap="round" />
      <line x1="84" y1="137" x2="116" y2="137" stroke="#fde047" strokeWidth="3" strokeLinecap="round" />
    </CoinShell>
  );
};

/**
 * DIY Bio Lab (badge_diy_bio_lab): Deep teal & gold rim, ripple/watering crest.
 */
export const BioLabCoin: React.FC<BadgeCoinProps> = ({
  className,
  title = 'Bio-Remedy Alchemist',
}) => {
  const uid = useId();

  return (
    <CoinShell
      uid={uid}
      title={title}
      className={className}
      outerRimStart="#fae199"
      outerRimMid="#cfa035"
      outerRimEnd="#7c5812"
      ringBg="#0a333f"
      ringTextColor="#fde68a"
      innerCoreStart="#116774"
      innerCoreEnd="#072730"
      bezelColor="#2dd4bf"
      bottomArcText="DIY BIO LAB"
      bezelDecoration={
        <circle
          cx="100"
          cy="100"
          r="59"
          fill="none"
          stroke="#f6d878"
          strokeWidth="2"
          strokeOpacity="0.85"
        />
      }
    >
      {/* Concentric water ripples */}
      <ellipse
        cx="100"
        cy="122"
        rx="34"
        ry="11"
        fill="none"
        stroke="#5eead4"
        strokeWidth="2.4"
        strokeOpacity="0.7"
      />
      <ellipse
        cx="100"
        cy="122"
        rx="22"
        ry="7"
        fill="none"
        stroke="#fde68a"
        strokeWidth="2.2"
        strokeOpacity="0.9"
      />

      {/* Watering crest / botanical flask-droplet */}
      <path
        d="M 93,65 L 107,65 L 107,79 L 122,110 C 125,117 120,124 113,124 L 87,124 C 80,124 75,117 78,110 L 93,79 Z"
        fill="#0d9488"
        stroke="#fef08a"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Flask rim */}
      <rect x="89" y="61" width="22" height="6" rx="3" fill="#fde68a" stroke="#072730" strokeWidth="1.5" />
      {/* Bio liquid crest */}
      <path
        d="M 82,111 C 89,106 96,114 104,108 C 110,104 115,108 119,111 L 116,119 C 115,121 113,122 111,122 L 89,122 C 87,122 85,121 84,119 Z"
        fill="#34d399"
      />
      {/* Floating botanical bubbles / drops */}
      <circle cx="95" cy="96" r="3" fill="#ccfbf1" />
      <circle cx="105" cy="87" r="2.2" fill="#fde68a" />
      <circle cx="100" cy="74" r="1.8" fill="#99f6e4" />
    </CoinShell>
  );
};

/**
 * Fallback coin for any future room auto-mapped via `badge_<room_slug>`.
 */
export const GenericRoomCoin: React.FC<BadgeCoinProps> = ({
  className,
  title = 'Milestone Achieved',
}) => {
  const uid = useId();
  return (
    <CoinShell
      uid={uid}
      title={title}
      className={className}
      outerRimStart="#f8df89"
      outerRimMid="#ca9932"
      outerRimEnd="#785012"
      ringBg="#1e293b"
      ringTextColor="#fde68a"
      innerCoreStart="#334155"
      innerCoreEnd="#0f172a"
      bezelColor="#fbbf24"
      bottomArcText="MILESTONE"
    >
      <polygon
        points="100,66 109,88 132,90 114,105 120,128 100,115 80,128 86,105 68,90 91,88"
        fill="#fbbf24"
        stroke="#fef9c3"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </CoinShell>
  );
};
