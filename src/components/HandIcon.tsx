import React from 'react';
import { HandType } from '../types/game';

interface HandIconProps {
  hand: HandType;
  size?: number;
  className?: string;
}

const HAND_VISUAL: Record<HandType, { emoji: string; bg: string; label: string }> = {
  rock: { emoji: '✊🏻', bg: '#FF4D4D', label: '바위' },
  scissors: { emoji: '✌🏻', bg: '#FFD60A', label: '가위' },
  paper: { emoji: '✋🏻', bg: '#2563EB', label: '보' },
};

export const HandIcon: React.FC<HandIconProps> = ({ hand, size = 64, className = '' }) => {
  const { emoji, bg, label } = HAND_VISUAL[hand];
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
};
