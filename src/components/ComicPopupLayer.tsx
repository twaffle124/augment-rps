import React from 'react';
import { CombatPopup } from '../types/game';

interface ComicPopupLayerProps {
  popups: CombatPopup[];
  leftSlot: 'p1' | 'p2';
}

export const ComicPopupLayer: React.FC<ComicPopupLayerProps> = ({ popups, leftSlot }) => {
  if (popups.length === 0) return null;

  return (
    <div className="pointer-events-none absolute inset-0 z-40 overflow-visible">
      {popups.map((p, idx) => {
        const isLeft = p.target === leftSlot;
        const isCenter = p.target === 'center';

        const posClass = isCenter
          ? 'left-1/2 top-1/3 -translate-x-1/2'
          : isLeft
            ? 'left-[18%] top-[24%] -translate-x-1/2'
            : 'left-[82%] top-[24%] -translate-x-1/2';

        const offsetY = (idx % 3) * 38;

        const styleByVariant: Record<CombatPopup['variant'], string> = {
          damage: 'bg-[#FF4D4D] text-white',
          crit: 'bg-[#FFD60A] text-[#111111] scale-110',
          heal: 'bg-[#22C55E] text-white',
          block: 'bg-[#2563EB] text-white',
          reflect: 'bg-[#FB923C] text-black',
          special: 'bg-white text-black',
        };

        return (
          <div
            key={p.id}
            style={{ marginTop: `${offsetY}px` }}
            className={`absolute ${posClass} animate-comic-pop flex flex-col items-center`}
          >
            <div
              className={`rounded-xl border-[3px] border-black px-4 py-1.5 shadow-[4px_4px_0px_#111] ${styleByVariant[p.variant]}`}
            >
              {p.subtext && (
                <div className="text-center text-[11px] font-black uppercase tracking-wider leading-none opacity-95">
                  {p.subtext}
                </div>
              )}
              <div className="font-display text-center text-2xl leading-tight sm:text-3xl">
                {p.text}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
