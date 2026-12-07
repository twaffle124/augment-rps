import React from 'react';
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

const SKIN_IMAGE_ASSETS: Record<Exclude<SkinId, 'default'>, Record<HandType, string>> = {
  neon_cyber: {
    rock: '/skins/neon_cyber_rock.jpg',
    scissors: '/skins/neon_cyber_scissors.jpg',
    paper: '/skins/neon_cyber_paper.jpg',
  },
  retro_pixel: {
    rock: '/skins/retro_pixel_rock.png',
    scissors: '/skins/retro_pixel_scissors.png',
    paper: '/skins/retro_pixel_paper.png',
  },
  crystal_ice: {
    rock: '/skins/crystal_ice_rock.jpg',
    scissors: '/skins/crystal_ice_scissors.jpg',
    paper: '/skins/crystal_ice_paper.jpg',
  },
  lava_magma: {
    rock: '/skins/lava_magma_rock.jpg',
    scissors: '/skins/lava_magma_scissors.jpg',
    paper: '/skins/lava_magma_paper.jpg',
  },
  golden_gauntlet: {
    rock: '/skins/golden_gauntlet_rock.jpg',
    scissors: '/skins/golden_gauntlet_scissors.jpg',
    paper: '/skins/golden_gauntlet_paper.jpg',
  },
};

export const HandIcon: React.FC<HandIconProps> = ({
  hand,
  size = 64,
  skinId = 'default',
  isWinner = false,
  className = '',
}) => {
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

  // 2) CUSTOM ILLUSTRATED SKINS (all 5 paid skins x 3 hands, right-hand aligned)
  const imageSrc = SKIN_IMAGE_ASSETS[skinId][hand];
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
};
