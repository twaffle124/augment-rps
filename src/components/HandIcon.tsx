import React from 'react';
import { HandType } from '../types/game';

interface HandIconProps {
  hand: HandType;
  size?: number;
  className?: string;
}

export const HandIcon: React.FC<HandIconProps> = ({ hand, size = 64, className = '' }) => {
  if (hand === 'rock') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="바위"
      >
        {/* Chunky Comic Fist */}
        <rect x="14" y="26" width="52" height="38" rx="14" fill="#FFD60A" stroke="#111111" strokeWidth="4" />
        {/* Knuckles */}
        <rect x="17" y="18" width="13" height="22" rx="6" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
        <rect x="29" y="15" width="13" height="24" rx="6" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
        <rect x="41" y="16" width="13" height="23" rx="6" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
        <rect x="53" y="20" width="12" height="20" rx="6" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
        {/* Folded Thumb */}
        <path
          d="M15 41C15 35.5 19.5 31 25 31H38C42.5 31 46 34.5 46 39C46 43.5 42.5 47 38 47H24C19 47 15 45 15 41Z"
          fill="#FF4D4D"
          stroke="#111111"
          strokeWidth="3.5"
        />
        {/* Wrist */}
        <path d="M24 64H56V71C56 73.2 54.2 75 52 75H28C25.8 75 24 73.2 24 71V64Z" fill="#111111" />
        {/* Comic highlight line */}
        <path d="M24 55H52" stroke="#111111" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }

  if (hand === 'scissors') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 80 80"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-label="가위"
      >
        {/* V Fingers */}
        <rect
          x="22"
          y="9"
          width="13"
          height="36"
          rx="6.5"
          transform="rotate(-14 22 9)"
          fill="#FFFDF7"
          stroke="#111111"
          strokeWidth="3.5"
        />
        <rect
          x="45"
          y="7"
          width="13"
          height="37"
          rx="6.5"
          transform="rotate(14 45 7)"
          fill="#FFFDF7"
          stroke="#111111"
          strokeWidth="3.5"
        />
        {/* Palm */}
        <rect x="19" y="34" width="42" height="32" rx="13" fill="#FFD60A" stroke="#111111" strokeWidth="4" />
        {/* Curled Ring & Pinky */}
        <rect x="44" y="34" width="11" height="16" rx="5.5" fill="#FF4D4D" stroke="#111111" strokeWidth="3.2" />
        <rect x="53" y="37" width="10" height="15" rx="5" fill="#FF4D4D" stroke="#111111" strokeWidth="3.2" />
        {/* Folded Thumb */}
        <path
          d="M17 47C17 42.5 20.5 39 25 39H39C43 39 46 42 46 46C46 50 43 53 39 53H25C20.5 53 17 51 17 47Z"
          fill="#2563EB"
          stroke="#111111"
          strokeWidth="3.5"
        />
        {/* Wrist */}
        <path d="M26 66H54V72C54 74 52.4 75 50 75H30C27.6 75 26 74 26 72V66Z" fill="#111111" />
      </svg>
    );
  }

  // Paper
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="보"
    >
      {/* 4 Upright Fingers */}
      <rect x="17" y="14" width="11" height="31" rx="5.5" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
      <rect x="28" y="8" width="11" height="35" rx="5.5" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
      <rect x="39" y="10" width="11" height="34" rx="5.5" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
      <rect x="50" y="17" width="11" height="29" rx="5.5" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
      {/* Open Thumb */}
      <rect
        x="7"
        y="36"
        width="12"
        height="22"
        rx="6"
        transform="rotate(-32 7 36)"
        fill="#FFD60A"
        stroke="#111111"
        strokeWidth="3.5"
      />
      {/* Open Palm */}
      <rect x="17" y="34" width="44" height="32" rx="13" fill="#2563EB" stroke="#111111" strokeWidth="4" />
      {/* Palm Star Emblem */}
      <circle cx="39" cy="50" r="7" fill="#FFD60A" stroke="#111111" strokeWidth="3" />
      {/* Wrist */}
      <path d="M25 66H53V72C53 74 51.4 75 49 75H29C26.6 75 25 74 25 72V66Z" fill="#111111" />
    </svg>
  );
};
