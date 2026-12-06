import React, { useId } from 'react';
import { HandType, SkinId } from '../types/game';

interface HandIconProps {
  hand: HandType;
  size?: number;
  skinId?: SkinId;
  isWinner?: boolean;
  className?: string;
}

const HAND_VISUAL: Record<HandType, { emoji: string; bg: string; label: string }> = {
  rock: { emoji: '✊', bg: '#FF4D4D', label: '바위' },
  scissors: { emoji: '✌️', bg: '#FFD60A', label: '가위' },
  paper: { emoji: '🖐️', bg: '#2563EB', label: '보' },
};

const SKIN_IMAGE_ASSETS: Partial<Record<SkinId, Partial<Record<HandType, string>>>> = {
  retro_pixel: {
    rock: '/skins/retro_pixel_rock.jpg',
    scissors: '/skins/retro_pixel_scissors.jpg',
    paper: '/skins/retro_pixel_paper.jpg',
  },
  crystal_ice: {
    rock: '/skins/crystal_ice_rock.jpg',
    scissors: '/skins/crystal_ice_scissors.jpg',
    paper: '/skins/crystal_ice_paper.jpg',
  },
  golden_gauntlet: {
    rock: '/skins/golden_gauntlet_rock.jpg',
    scissors: '/skins/golden_gauntlet_scissors.jpg',
    paper: '/skins/golden_gauntlet_paper.jpg',
  },
  neon_cyber: {
    rock: '/skins/neon_cyber_rock.jpg',
  },
};

/**
 * Clean anatomical vector hand paths (80x80 viewBox) used for themed custom SVG skins
 */
function HandShapePaths({
  hand,
  fill,
  stroke,
  strokeWidth = 3,
  detailStroke,
  innerAccent,
}: {
  hand: HandType;
  fill: string;
  stroke: string;
  strokeWidth?: number;
  detailStroke: string;
  innerAccent?: string;
}) {
  if (hand === 'rock') {
    return (
      <g>
        {/* Wrist */}
        <path
          d="M27 60 L27 71 C27 73 29 74 31 74 L49 74 C51 74 53 73 53 71 L53 60 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
        {/* Main Fist Silhouette */}
        <path
          d="M17 34 C17 25 22 21 27 22 C28 17 34 16 38 19 C41 16 47 17 49 21 C53 19 59 22 60 28 L61 45 C61 56 54 63 42 63 L34 63 C22 63 16 55 16 44 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
        {/* Knuckle creases */}
        <path d="M27 22 L27 36" stroke={detailStroke} strokeWidth={2.5} strokeLinecap="round" />
        <path d="M38 19 L38 35" stroke={detailStroke} strokeWidth={2.5} strokeLinecap="round" />
        <path d="M49 21 L49 36" stroke={detailStroke} strokeWidth={2.5} strokeLinecap="round" />
        {/* Wrapped Thumb */}
        <path
          d="M18 42 C18 36 24 34 32 35 L42 36 C46 37 47 42 44 45 C41 48 33 48 25 47 C20 47 18 45 18 42 Z"
          fill={innerAccent ?? fill}
          stroke={stroke}
          strokeWidth={strokeWidth * 0.9}
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (hand === 'scissors') {
    return (
      <g>
        {/* Wrist */}
        <path
          d="M28 60 L28 71 C28 73 30 74 32 74 L48 74 C50 74 52 73 52 71 L52 60 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
        {/* Index & Middle V-Fingers + Palm */}
        <path
          d="M24 38 L18 16 C17 12 20 9 24 10 C27 11 29 14 31 19 L36 33 L42 15 C43 11 47 9 51 10 C54 12 55 15 54 19 L49 36 C54 36 59 39 59 45 L58 51 C57 59 50 64 40 64 L35 64 C24 64 19 57 19 47 C19 42 21 39 24 38 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
        {/* Curled Ring & Pinky */}
        <path
          d="M44 39 C47 37 52 38 53 42 C53 45 50 48 46 48"
          fill={innerAccent ?? fill}
          stroke={detailStroke}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        <path
          d="M50 43 C54 42 58 44 58 48 C58 51 54 53 50 52"
          fill={innerAccent ?? fill}
          stroke={detailStroke}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        {/* Folded Thumb across palm */}
        <path
          d="M20 47 C20 43 24 41 30 42 L41 44 C45 45 46 49 43 52 C40 54 32 54 25 53 C21 52 20 50 20 47 Z"
          fill={innerAccent ?? fill}
          stroke={stroke}
          strokeWidth={strokeWidth * 0.85}
          strokeLinejoin="round"
        />
      </g>
    );
  }

  // Paper (splayed 5 fingers)
  return (
    <g>
      {/* Wrist */}
      <path
        d="M28 60 L28 71 C28 73 30 74 32 74 L48 74 C50 74 52 73 52 71 L52 60 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {/* Open 5-finger palm */}
      <path
        d="M22 45 L11 36 C8 34 8 30 11 28 C14 26 17 28 20 31 L24 35 L21 17 C20 13 23 11 26 11 C29 11 31 14 32 18 L34 31 L36 12 C36 9 39 7 42 8 C45 8 46 11 46 14 L45 31 L50 15 C51 11 54 10 57 12 C60 13 60 16 59 20 L54 35 L60 25 C62 22 65 21 68 24 C70 26 69 29 67 32 L59 48 C56 58 49 64 39 64 C28 64 21 57 22 45 Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      {/* Palm detail arc */}
      <path
        d="M30 48 C35 45 44 45 49 49"
        stroke={detailStroke}
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  );
}

/** 8-bit Pixel Art Hands (16x16 grid scaled to 80x80 with crispEdges) */
function RetroPixelHandSvg({ hand, size }: { hand: HandType; size: number }) {
  const bgColor = hand === 'rock' ? '#EF4444' : hand === 'scissors' ? '#FACC15' : '#3B82F6';
  const pixelRects: Array<[number, number, number, number, string]> =
    hand === 'rock'
      ? [
          // Outline
          [3, 4, 10, 8, '#111111'],
          [4, 3, 8, 1, '#111111'],
          [5, 12, 6, 3, '#111111'],
          // Fill skin
          [4, 4, 8, 7, '#FDE68A'],
          [5, 3, 2, 1, '#FEF3C7'],
          [8, 3, 3, 1, '#FEF3C7'],
          // Shading
          [4, 9, 8, 2, '#F59E0B'],
          [6, 12, 4, 2, '#F59E0B'],
          // Knuckle pixels
          [6, 4, 1, 3, '#111111'],
          [9, 4, 1, 3, '#111111'],
          // Thumb across
          [3, 7, 6, 2, '#111111'],
          [4, 7, 4, 2, '#FFFBEB'],
        ]
      : hand === 'scissors'
        ? [
            // V-fingers outline
            [4, 2, 3, 6, '#111111'],
            [9, 2, 3, 6, '#111111'],
            // Palm outline
            [4, 7, 9, 5, '#111111'],
            [5, 12, 6, 3, '#111111'],
            // Finger fills
            [5, 2, 1, 5, '#FFFBEB'],
            [10, 2, 1, 5, '#FFFBEB'],
            // Palm fill
            [5, 8, 7, 3, '#FDE68A'],
            [5, 10, 7, 1, '#F59E0B'],
            [6, 12, 4, 2, '#F59E0B'],
            // Thumb pixel
            [4, 8, 5, 2, '#111111'],
            [5, 8, 3, 2, '#FEF3C7'],
          ]
        : [
            // 4 upright fingers outline
            [4, 2, 2, 6, '#111111'],
            [6, 1, 2, 7, '#111111'],
            [8, 1, 2, 7, '#111111'],
            [10, 2, 2, 6, '#111111'],
            // Thumb
            [2, 6, 3, 4, '#111111'],
            // Palm
            [4, 7, 8, 5, '#111111'],
            [5, 12, 6, 3, '#111111'],
            // Fills
            [4, 3, 1, 4, '#FFFBEB'],
            [7, 2, 1, 5, '#FFFBEB'],
            [9, 2, 1, 5, '#FFFBEB'],
            [11, 3, 1, 4, '#FFFBEB'],
            [3, 7, 1, 2, '#FEF3C7'],
            [5, 7, 6, 4, '#FDE68A'],
            [5, 10, 6, 1, '#F59E0B'],
            [6, 12, 4, 2, '#F59E0B'],
          ];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className="block"
    >
      <rect x="0" y="0" width="16" height="16" fill={bgColor} />
      {/* Retro pixel corner accents */}
      <rect x="1" y="1" width="1" height="1" fill="#FFFFFF" opacity="0.55" />
      <rect x="14" y="1" width="1" height="1" fill="#FFFFFF" opacity="0.55" />
      <rect x="1" y="14" width="1" height="1" fill="#111111" opacity="0.25" />
      <rect x="14" y="14" width="1" height="1" fill="#111111" opacity="0.25" />
      {pixelRects.map(([x, y, w, h, c], idx) => (
        <rect key={idx} x={x} y={y} width={w} height={h} fill={c} />
      ))}
    </svg>
  );
}

export const HandIcon: React.FC<HandIconProps> = ({
  hand,
  size = 64,
  skinId = 'default',
  isWinner = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const { emoji, bg, label } = HAND_VISUAL[hand];

  // 1) DEFAULT SKIN: Classic System Emoji preserved
  if (skinId === 'default') {
    const fontSize = Math.round(size * 0.56);
    return (
      <div
        role="img"
        aria-label={label}
        style={{
          width: size,
          height: size,
          backgroundColor: bg,
          fontSize: `${fontSize}px`,
        }}
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-black shadow-[3px_3px_0px_#111] select-none ${className}`}
      >
        <span className="leading-none drop-shadow-[0_2px_0_rgba(0,0,0,0.35)]">{emoji}</span>
      </div>
    );
  }

  // 1b) HIGH-QUALITY GENERATED ILLUSTRATION SKINS
  const imageSrc = SKIN_IMAGE_ASSETS[skinId]?.[hand];
  if (imageSrc) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-black bg-black shadow-[3px_3px_0px_#111] select-none ${className}`}
      >
        <img
          src={imageSrc}
          alt={label}
          draggable={false}
          className="h-full w-full object-cover"
        />
        {skinId === 'golden_gauntlet' && isWinner && (
          <svg
            viewBox="0 0 80 80"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <g fill="#FEF08A" className="animate-golden-spark">
              <path d="M14 12 L16 17 L21 19 L16 21 L14 26 L12 21 L7 19 L12 17 Z" />
              <path d="M65 14 L66.5 18 L70.5 19.5 L66.5 21 L65 25 L63.5 21 L59.5 19.5 L63.5 18 Z" />
              <path d="M64 56 L66 61 L71 63 L66 65 L64 70 L62 65 L57 63 L62 61 Z" />
              <path d="M15 55 L16.5 59 L20.5 60.5 L16.5 62 L15 66 L13.5 62 L9.5 60.5 L13.5 59 Z" />
            </g>
          </svg>
        )}
      </div>
    );
  }

  // 2) RETRO PIXEL SKIN
  if (skinId === 'retro_pixel') {
    return (
      <div
        role="img"
        aria-label={`${label} (도트 픽셀)`}
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-black shadow-[3px_3px_0px_#111] select-none ${className}`}
      >
        <RetroPixelHandSvg hand={hand} size={size} />
      </div>
    );
  }

  // 3) NEON CYBER SKIN
  if (skinId === 'neon_cyber') {
    const glowColor = hand === 'rock' ? '#F43F5E' : hand === 'scissors' ? '#22D3EE' : '#E879F9';
    return (
      <div
        role="img"
        aria-label={`${label} (네온 사이버)`}
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-black bg-[#0B1120] shadow-[3px_3px_0px_#111] select-none ${className}`}
      >
        <svg width={size} height={size} viewBox="0 0 80 80">
          <defs>
            <linearGradient id={`cyber-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0F172A" />
              <stop offset="100%" stopColor="#1E1B4B" />
            </linearGradient>
            <linearGradient id={`cyber-hand-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <filter id={`cyber-glow-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2.4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          <rect x="0" y="0" width="80" height="80" fill={`url(#cyber-bg-${uid})`} />
          {/* Cyber grid lines */}
          <path
            d="M0 20 H80 M0 40 H80 M0 60 H80 M20 0 V80 M40 0 V80 M60 0 V80"
            stroke="#22D3EE"
            strokeOpacity="0.16"
            strokeWidth="1"
          />
          <g filter={`url(#cyber-glow-${uid})`}>
            <HandShapePaths
              hand={hand}
              fill={`url(#cyber-hand-${uid})`}
              stroke={glowColor}
              strokeWidth={3.2}
              detailStroke="#22D3EE"
              innerAccent="#1E293B"
            />
          </g>
          {/* Neon circuit core dot */}
          <circle cx="38" cy="51" r="4" fill="#22D3EE" stroke="#F472B6" strokeWidth="1.5" />
        </svg>
      </div>
    );
  }

  // 4) CRYSTAL ICE SKIN
  if (skinId === 'crystal_ice') {
    return (
      <div
        role="img"
        aria-label={`${label} (크리스탈 빙결)`}
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-black bg-[#0EA5E9] shadow-[3px_3px_0px_#111] select-none ${className}`}
      >
        <svg width={size} height={size} viewBox="0 0 80 80">
          <defs>
            <linearGradient id={`ice-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0284C7" />
              <stop offset="55%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#BAE6FD" />
            </linearGradient>
            <linearGradient id={`ice-hand-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop offset="55%" stopColor="#BAE6FD" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.92" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="80" height="80" fill={`url(#ice-bg-${uid})`} />
          {/* Background ice facets */}
          <polygon points="0,0 32,0 14,26" fill="#FFFFFF" opacity="0.22" />
          <polygon points="80,80 48,80 70,50" fill="#0369A1" opacity="0.25" />
          <HandShapePaths
            hand={hand}
            fill={`url(#ice-hand-${uid})`}
            stroke="#0C4A6E"
            strokeWidth={3.2}
            detailStroke="#0284C7"
            innerAccent="#E0F2FE"
          />
          {/* Crystal facet gleam */}
          <polygon points="31,42 40,36 44,48 35,53" fill="#FFFFFF" opacity="0.55" />
          {/* Snowflake particles */}
          <g stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round">
            <path d="M13 15 V23 M9 19 H17 M10.5 16.5 L15.5 21.5 M15.5 16.5 L10.5 21.5" />
            <path d="M66 13 V19 M63 16 H69" />
            <circle cx="67" cy="58" r="2.2" fill="#FFFFFF" stroke="none" />
            <circle cx="14" cy="61" r="1.8" fill="#E0F2FE" stroke="none" />
          </g>
        </svg>
      </div>
    );
  }

  // 5) LAVA MAGMA SKIN
  if (skinId === 'lava_magma') {
    return (
      <div
        role="img"
        aria-label={`${label} (용암 마그마)`}
        style={{ width: size, height: size }}
        className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-black bg-[#1C1917] shadow-[3px_3px_0px_#111] select-none ${className}`}
      >
        <svg width={size} height={size} viewBox="0 0 80 80">
          <defs>
            <radialGradient id={`lava-bg-${uid}`} cx="50%" cy="60%" r="60%">
              <stop offset="0%" stopColor="#991B1B" />
              <stop offset="65%" stopColor="#450A0A" />
              <stop offset="100%" stopColor="#1C1917" />
            </radialGradient>
            <linearGradient id={`lava-hand-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#44403C" />
              <stop offset="100%" stopColor="#1C1917" />
            </linearGradient>
          </defs>
          <rect x="0" y="0" width="80" height="80" fill={`url(#lava-bg-${uid})`} />
          <HandShapePaths
            hand={hand}
            fill={`url(#lava-hand-${uid})`}
            stroke="#FF4D4D"
            strokeWidth={3.2}
            detailStroke="#F97316"
            innerAccent="#292524"
          />
          {/* Glowing magma cracks across basalt */}
          <path
            d="M32 38 L39 46 L35 55 M39 46 L49 48 M28 53 L35 55 L42 60"
            stroke="#FDE047"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <path
            d="M32 38 L39 46 L35 55 M39 46 L49 48"
            stroke="#FF4D4D"
            strokeWidth="4.2"
            strokeOpacity="0.45"
            strokeLinecap="round"
            fill="none"
          />
          {/* Ember sparks */}
          <circle cx="15" cy="18" r="2.5" fill="#FDE047" />
          <circle cx="66" cy="22" r="2" fill="#FB923C" />
          <circle cx="62" cy="63" r="2.5" fill="#FF4D4D" />
        </svg>
      </div>
    );
  }

  // 6) GOLDEN GAUNTLET SKIN (Legendary + Golden Victory Spark Effect)
  return (
    <div
      role="img"
      aria-label={`${label} (순금 건틀릿)`}
      style={{ width: size, height: size }}
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border-[3px] border-black bg-[#78350F] shadow-[3px_3px_0px_#111] select-none ${
        isWinner ? 'ring-4 ring-[#FFD60A]' : ''
      } ${className}`}
    >
      <svg width={size} height={size} viewBox="0 0 80 80">
        <defs>
          <linearGradient id={`gold-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#92400E" />
            <stop offset="50%" stopColor="#D97706" />
            <stop offset="100%" stopColor="#FEF08A" />
          </linearGradient>
          <linearGradient id={`gold-hand-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FEF9C3" />
            <stop offset="40%" stopColor="#FACC15" />
            <stop offset="75%" stopColor="#EA580C" />
            <stop offset="100%" stopColor="#FDE047" />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="80" height="80" fill={`url(#gold-bg-${uid})`} />
        {/* Sunburst rays */}
        <polygon points="40,40 0,10 18,0" fill="#FEF08A" opacity="0.22" />
        <polygon points="40,40 80,12 62,0" fill="#FEF08A" opacity="0.22" />
        <polygon points="40,40 80,70 62,80" fill="#FEF08A" opacity="0.18" />
        <HandShapePaths
          hand={hand}
          fill={`url(#gold-hand-${uid})`}
          stroke="#111111"
          strokeWidth={3.2}
          detailStroke="#78350F"
          innerAccent="#FDE047"
        />
        {/* Gauntlet royal ruby gem */}
        <polygon
          points="39,45 45,51 39,57 33,51"
          fill="#EF4444"
          stroke="#111111"
          strokeWidth="2"
        />
        {/* Golden sparkles (intensified on victory!) */}
        <g
          fill="#FFFFFF"
          className={isWinner ? 'animate-golden-spark' : ''}
        >
          <path d="M14 12 L16 17 L21 19 L16 21 L14 26 L12 21 L7 19 L12 17 Z" />
          <path d="M65 14 L66.5 18 L70.5 19.5 L66.5 21 L65 25 L63.5 21 L59.5 19.5 L63.5 18 Z" />
          {isWinner && (
            <>
              <path d="M64 56 L66 61 L71 63 L66 65 L64 70 L62 65 L57 63 L62 61 Z" fill="#FEF08A" />
              <path d="M15 55 L16.5 59 L20.5 60.5 L16.5 62 L15 66 L13.5 62 L9.5 60.5 L13.5 59 Z" fill="#FEF08A" />
            </>
          )}
        </g>
      </svg>
    </div>
  );
};
