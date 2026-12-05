import React from 'react';
import { Dices } from 'lucide-react';
import { AUGMENT_MAP, TIER_META } from '../data/augments';
import { sound } from '../utils/sound';

interface AugmentModalProps {
  round: number;
  pickerName: string;
  pickerAccent: 'blue' | 'red';
  choices: string[];
  pickedId: string | null;
  rerollsLeft: number;
  waitingForOpponent: boolean;
  onSelect: (augmentId: string) => void;
  onReroll: () => void;
}

export const AugmentModal: React.FC<AugmentModalProps> = ({
  round,
  pickerName,
  pickerAccent,
  choices,
  pickedId,
  rerollsLeft,
  waitingForOpponent,
  onSelect,
  onReroll,
}) => {
  const canReroll = rerollsLeft > 0 && pickedId === null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6">
      <div className="brutal-card relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-[#F4F1EA] p-5 sm:p-7">
        {/* Top Header */}
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-md border-2 border-black bg-[#FFD60A] px-3 py-0.5 font-num text-xs font-black uppercase shadow-[2px_2px_0px_#111]">
              ROUND {round} AUGMENT DRAFT
            </span>
            <span
              className={`rounded-md border-2 border-black px-3 py-0.5 text-xs font-black text-white shadow-[2px_2px_0px_#111] ${
                pickerAccent === 'blue' ? 'bg-[#2563EB]' : 'bg-[#FF4D4D]'
              }`}
            >
              {pickerName} 선택 차례
            </span>
          </div>
          <h2 className="font-display text-3xl tracking-tight text-black sm:text-4xl">
            증강 카드를 1장 선택하세요!
          </h2>
          <p className="mt-1 text-sm font-bold text-neutral-700">
            선택한 증강은 이번 매치 동안 계속 유지됩니다. (매 2라운드마다 추가 획득!)
          </p>

          {/* Reroll Button (1 per match per player) */}
          <div className="mt-3">
            <button
              type="button"
              disabled={!canReroll}
              onClick={() => {
                sound.playCardFlip();
                onReroll();
              }}
              className={`brutal-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black sm:text-sm ${
                canReroll
                  ? 'bg-[#FFD60A] text-black'
                  : 'bg-[#E5E0D5] text-neutral-600'
              }`}
            >
              <Dices className="h-4 w-4 stroke-[2.8]" />
              {rerollsLeft > 0 ? `리롤 (${rerollsLeft}회 남음)` : '리롤 (소진됨)'}
            </button>
          </div>
        </div>

        {/* 3 Augment Cards */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {choices.map((augId, idx) => {
            const aug = AUGMENT_MAP[augId];
            if (!aug) return null;
            const tier = TIER_META[aug.tier];
            const isPicked = pickedId === augId;
            const isDimmed = pickedId !== null && !isPicked;

            return (
              <button
                key={augId}
                type="button"
                disabled={pickedId !== null}
                style={{ animationDelay: `${idx * 75}ms` }}
                onClick={() => {
                  sound.playAugmentPick(aug.tier);
                  onSelect(augId);
                }}
                className={`brutal-card-interactive animate-deal-in group relative flex flex-col rounded-2xl p-2 text-left ${tier.cardClass} ${
                  isPicked ? 'ring-4 ring-black scale-[1.02]' : ''
                } ${isDimmed ? 'opacity-45 grayscale-[30%]' : ''}`}
              >
                {/* Inner Crisp White Board-Game Card */}
                <div className="flex h-full flex-col justify-between rounded-xl border-[2.5px] border-black bg-[#FFFDF7] p-4">
                  <div>
                    {/* Tier Pill + English Code */}
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <span
                        className={`rounded-md border-2 border-black px-2.5 py-0.5 text-xs font-black shadow-[2px_2px_0px_#111] ${tier.badgeBg} ${tier.badgeText}`}
                      >
                        ★ {tier.label}
                      </span>
                      <span className="font-num text-[10px] font-black tracking-wider text-neutral-500">
                        {aug.enName}
                      </span>
                    </div>

                    {/* Icon Medallion */}
                    <div className="mb-3 flex h-16 w-16 items-center justify-center overflow-hidden whitespace-nowrap rounded-xl border-[3px] border-black bg-[#F4F1EA] text-3xl shadow-[3px_3px_0px_#111] transition-transform duration-150 group-hover:rotate-[-6deg] group-hover:scale-105">
                      {aug.icon}
                    </div>

                    {/* Title & Short Tag */}
                    <h3 className="font-display text-2xl leading-tight text-black">{aug.name}</h3>
                    <div className="mt-1.5 inline-block rounded border-2 border-black bg-[#FFD60A] px-2 py-0.5 text-xs font-black text-black">
                      {aug.shortTag}
                    </div>

                    {/* Description */}
                    <p className="mt-3 text-sm font-bold leading-relaxed text-neutral-800">
                      {aug.description}
                    </p>
                  </div>

                  {/* Bottom CTA Strip */}
                  <div className="mt-5">
                    <div
                      className={`w-full rounded-lg border-2 border-black py-2 text-center text-sm font-black shadow-[2px_2px_0px_#111] transition-colors ${
                        isPicked
                          ? 'bg-[#22C55E] text-white'
                          : 'bg-black text-white group-hover:bg-[#2563EB]'
                      }`}
                    >
                      {isPicked ? '✓ 장착 완료!' : '이 증강 장착하기'}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Waiting Banner for Online Mode */}
        {waitingForOpponent && (
          <div className="mt-5 flex items-center justify-center gap-3 rounded-xl border-[3px] border-black bg-[#FFD60A] px-4 py-3 shadow-[4px_4px_0px_#111]">
            <span className="inline-block h-3 w-3 animate-ping rounded-full bg-black" />
            <span className="font-display text-lg text-black">
              선택 완료! 상대방이 증강을 고르는 중입니다...
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
