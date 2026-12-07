import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { AUGMENTS, TIER_META } from '../data/augments';
import { AugmentTier } from '../types/game';
import { sound } from '../utils/sound';

interface AugmentCodexModalProps {
  onClose: () => void;
  myAugments?: string[];
  opponentAugments?: string[];
}

export const AugmentCodexModal: React.FC<AugmentCodexModalProps> = ({
  onClose,
  myAugments = [],
  opponentAugments = [],
}) => {
  const [filter, setFilter] = useState<'all' | AugmentTier>('all');

  const filtered =
    filter === 'all' ? AUGMENTS : AUGMENTS.filter((a) => a.tier === filter);

  const countByTier = (t: AugmentTier) => AUGMENTS.filter((a) => a.tier === t).length;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sound.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="brutal-card relative flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-black bg-[#FFD60A] px-5 py-4">
          <div>
            <span className="font-num text-xs font-black uppercase tracking-wider text-black/80">
              AUGMENT CODEX ({AUGMENTS.length} CARDS)
            </span>
            <h2 className="font-display text-2xl sm:text-3xl">전체 증강 도감</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="brutal-btn flex h-10 w-10 items-center justify-center rounded-lg bg-[#FFFDF7]"
            aria-label="닫기"
          >
            <X className="h-6 w-6 stroke-[3]" />
          </button>
        </div>

        {/* 4-Tier Filter Tabs */}
        <div className="flex flex-wrap gap-2 border-b-2 border-black bg-[#FFFDF7] px-5 py-3">
          {(
            [
              { id: 'all', label: `전체 (${AUGMENTS.length})` },
              { id: 'common', label: `일반 (${countByTier('common')})` },
              { id: 'rare', label: `희귀 (${countByTier('rare')})` },
              { id: 'epic', label: `영웅 (${countByTier('epic')})` },
              { id: 'legendary', label: `전설 (${countByTier('legendary')})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                sound.playClick();
                setFilter(tab.id);
              }}
              className={`brutal-btn rounded-lg px-3 py-1.5 text-xs font-black ${
                filter === tab.id ? 'bg-black text-white' : 'bg-[#F4F1EA] text-black'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Cards Grid */}
        <div className="grid flex-1 grid-cols-1 gap-3 overflow-y-auto p-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((aug) => {
            const tier = TIER_META[aug.tier];
            const isMine = myAugments.includes(aug.id);
            const isOpp = opponentAugments.includes(aug.id);
            return (
              <div
                key={aug.id}
                className={`rounded-xl border-[3px] border-black p-1.5 shadow-[4px_4px_0px_#111] ${tier.cardClass}`}
              >
                <div className="flex h-full flex-col rounded-lg border-2 border-black bg-[#FFFDF7] p-3">
                  <div className="mb-2 flex items-center justify-between gap-1">
                    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden whitespace-nowrap rounded-lg border-2 border-black bg-[#F4F1EA] text-2xl leading-none">
                      {aug.icon}
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      {isMine && (
                        <span className="rounded border border-black bg-[#2563EB] px-1.5 py-0.5 text-[10px] font-black text-white">
                          내 보유
                        </span>
                      )}
                      {isOpp && (
                        <span className="rounded border border-black bg-[#FF4D4D] px-1.5 py-0.5 text-[10px] font-black text-white">
                          상대 보유
                        </span>
                      )}
                      <span
                        className={`rounded border-2 border-black px-2 py-0.5 text-[10px] font-black ${tier.badgeBg} ${tier.badgeText}`}
                      >
                        {tier.label}
                      </span>
                    </div>
                  </div>
                  <h3 className="font-display text-lg text-black">{aug.name}</h3>
                  <div className="mt-1 inline-block w-fit rounded border border-black bg-[#FFD60A] px-1.5 py-0.5 text-[11px] font-black">
                    {aug.shortTag}
                  </div>
                  <p className="mt-2 text-xs font-bold leading-relaxed text-neutral-700">
                    {aug.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
