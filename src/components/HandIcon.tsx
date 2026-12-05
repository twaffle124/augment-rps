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
        {/* Red Background Medallion */}
        <rect x="4" y="4" width="72" height="72" rx="18" fill="#FF4D4D" stroke="#111111" strokeWidth="4" />
        {/* White Fist */}
        <rect x="17" y="29" width="46" height="33" rx="12" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
        {/* Knuckles */}
        <rect x="19" y="21" width="11" height="19" rx="5.5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
        <rect x="30" y="19" width="11" height="21" rx="5.5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
        <rect x="41" y="20" width="11" height="20" rx="5.5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
        <rect x="52" y="23" width="10" height="18" rx="5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
        {/* Folded Thumb */}
        <rect x="18" y="38" width="26" height="13" rx="6.5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
        {/* Wrist */}
        <rect x="27" y="61" width="26" height="8" rx="4" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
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
        {/* Yellow Background Medallion */}
        <rect x="4" y="4" width="72" height="72" rx="18" fill="#FFD60A" stroke="#111111" strokeWidth="4" />
        {/* V Fingers (White) */}
        <rect
          x="23"
          y="13"
          width="11"
          height="32"
          rx="5.5"
          transform="rotate(-14 23 13)"
          fill="#FFFDF7"
          stroke="#111111"
          strokeWidth="3"
        />
        <rect
          x="45"
          y="11"
          width="11"
          height="33"
          rx="5.5"
          transform="rotate(14 45 11)"
          fill="#FFFDF7"
          stroke="#111111"
          strokeWidth="3"
        />
        {/* Palm */}
        <rect x="21" y="35" width="38" height="28" rx="11" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
        {/* Curled Ring & Pinky */}
        <rect x="43" y="35" width="9" height="14" rx="4.5" fill="#FFFDF7" stroke="#111111" strokeWidth="2.8" />
        <rect x="51" y="37" width="8" height="13" rx="4" fill="#FFFDF7" stroke="#111111" strokeWidth="2.8" />
        {/* Folded Thumb */}
        <rect x="20" y="42" width="23" height="11" rx="5.5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
        {/* Wrist */}
        <rect x="27" y="62" width="26" height="8" rx="4" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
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
      {/* Blue Background Medallion */}
      <rect x="4" y="4" width="72" height="72" rx="18" fill="#2563EB" stroke="#111111" strokeWidth="4" />
      {/* 4 Upright Fingers (White) */}
      <rect x="19" y="17" width="10" height="27" rx="5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
      <rect x="29" y="12" width="10" height="31" rx="5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
      <rect x="39" y="14" width="10" height="30" rx="5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
      <rect x="49" y="20" width="10" height="25" rx="5" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
      {/* Open Thumb */}
      <rect
        x="10"
        y="36"
        width="10"
        height="19"
        rx="5"
        transform="rotate(-30 10 36)"
        fill="#FFFDF7"
        stroke="#111111"
        strokeWidth="3"
      />
      {/* Open Palm */}
      <rect x="20" y="35" width="39" height="28" rx="11" fill="#FFFDF7" stroke="#111111" strokeWidth="3.5" />
      {/* Wrist */}
      <rect x="27" y="62" width="26" height="8" rx="4" fill="#FFFDF7" stroke="#111111" strokeWidth="3" />
    </svg>
  );
};
