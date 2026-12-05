import React, { useState, useRef, useEffect } from 'react';
import { X } from 'lucide-react';
import { AUGMENT_MAP, TIER_META } from '../data/augments';
import { sound } from '../utils/sound';

interface AugmentBadgeProps {
  augmentId: string;
  align?: 'left' | 'right';
  compact?: boolean;
  highlighted?: boolean;
  stolenCount?: number;
}

export const AugmentBadge: React.FC<AugmentBadgeProps> = ({
  augmentId,
  align = 'left',
  compact = false,
  highlighted = false,
  stolenCount = 0,
}) => {
  const [hovered, setHovered] = useState(false);
  const [pinned, setPinned] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const aug = AUGMENT_MAP[augmentId];

  const open = hovered || pinned;

  useEffect(() => {
    if (!pinned) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setPinned(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [pinned]);

  if (!aug) return null;

  const tier = TIER_META[aug.tier];
  const stolenSuffix = stolenCount > 0 ? '(훔침)'.repeat(stolenCount) : '';
  const displayName = `${aug.name}${stolenSuffix}`;

  return (
    <div
      ref={containerRef}
      className="relative inline-block"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Mini Name Tag Popup when triggered during Reveal */}
      {highlighted && (
        <div className="animate-mini-tag-pop pointer-events-none absolute -top-7 left-1/2 z-50 whitespace-nowrap rounded-md border-2 border-black bg-[#FFD60A] px-2 py-0.5 text-[10px] font-black text-black shadow-[2px_2px_0px_#111]">
          ⚡ {displayName} 발동!
        </div>
      )}

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          sound.playClick();
          setPinned((v) => !v);
        }}
        className={`brutal-btn flex items-center gap-1 rounded-md px-2 py-1 text-xs font-black ${tier.cardClass} border-2! shadow-[2px_2px_0px_#111]! hover:shadow-[3px_3px_0px_#111]! ${
          pinned ? 'ring-2 ring-black' : ''
        } ${highlighted ? 'animate-augment-trigger ring-2 ring-[#FFD60A]' : ''}`}
        title={displayName}
      >
        <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden whitespace-nowrap text-sm leading-none">
          {aug.icon}
        </span>
        {!compact && (
          <span className="max-w-[110px] truncate rounded bg-white/95 px-1 py-0.5 text-[11px] leading-none text-black border border-black/80">
            {displayName}
          </span>
        )}
      </button>

      {/* Desktop Hover/Click Tooltip */}
      {open && (
        <div
          className={`hidden sm:block absolute top-full z-50 mt-2 w-64 rounded-lg border-[3px] border-black bg-[#FFFDF7] p-3 text-left shadow-[5px_5px_0px_#111] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xl leading-none">{aug.icon}</span>
              <span className="font-display text-base leading-tight text-black">{displayName}</span>
            </div>
            <span
              className={`shrink-0 rounded border-2 border-black px-1.5 py-0.5 text-[10px] font-black uppercase ${tier.badgeBg} ${tier.badgeText}`}
            >
              {tier.label}
            </span>
          </div>
          <div className="mb-1.5 inline-block rounded border border-black bg-[#FFD60A] px-1.5 py-0.5 text-[10px] font-black text-black">
            {aug.shortTag}
          </div>
          <p className="text-xs font-bold leading-snug text-neutral-800">{aug.description}</p>
        </div>
      )}

      {/* Mobile Tap Card Popup (never clips off-screen) */}
      {pinned && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center bg-black/45 p-4 sm:hidden"
          onClick={(e) => {
            e.stopPropagation();
            sound.playClick();
            setPinned(false);
          }}
        >
          <div
            className={`w-full max-w-sm rounded-2xl border-[3px] border-black p-1.5 shadow-[6px_6px_0px_#111] ${tier.cardClass}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4 text-left">
              <div className="mb-2 flex items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-black bg-[#F4F1EA] text-2xl">
                    {aug.icon}
                  </span>
                  <div>
                    <div className="font-display text-xl leading-tight text-black">{displayName}</div>
                    <span
                      className={`mt-1 inline-block rounded border-2 border-black px-2 py-0.5 text-[10px] font-black uppercase ${tier.badgeBg} ${tier.badgeText}`}
                    >
                      {tier.label}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setPinned(false);
                  }}
                  className="brutal-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#F4F1EA]"
                  aria-label="닫기"
                >
                  <X className="h-4 w-4 stroke-[3]" />
                </button>
              </div>
              <div className="mb-2 inline-block rounded border border-black bg-[#FFD60A] px-2 py-0.5 text-xs font-black text-black">
                {aug.shortTag}
              </div>
              <p className="text-sm font-bold leading-relaxed text-neutral-800">{aug.description}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
