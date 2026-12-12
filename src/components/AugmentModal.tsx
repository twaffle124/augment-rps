import React, { useEffect, useRef, useState } from 'react';
import { Dices, Timer } from 'lucide-react';
import { AUGMENT_MAP, TIER_META } from '../data/augments';
import { EMOTE_MAP } from '../data/emotes';
import { DRAFT_TIMER_SECONDS } from '../engine/gameLogic';
import { GameMode, PlayerState } from '../types/game';
import { sound } from '../utils/sound';
import { EmotePicker } from './EmotePicker';

interface AugmentModalProps {
  mode: GameMode;
  round: number;
  me: PlayerState;
  opponent: PlayerState;
  pickerName: string;
  pickerAccent: 'blue' | 'red';
  choices: string[];
  pickedId: string | null;
  rerollsLeft: number;
  draftTimeoutCount: number;
  waitingForOpponent: boolean;
  onSelect: (augmentId: string, isTimeout?: boolean) => void;
  onReroll: () => void;
  equippedEmotes?: string[];
  emoteOpen?: boolean;
  onToggleEmoteOpen?: () => void;
  onCloseEmote?: () => void;
  emoteCooldownSec?: number;
  emoteMuted?: boolean;
  onToggleEmoteMute?: () => void;
  onSendEmote?: (emoteId: string) => void;
  myEmoteBubble?: { emoteId: string; key: number } | null;
  oppEmoteBubble?: { emoteId: string; key: number } | null;
}

export const AugmentModal: React.FC<AugmentModalProps> = ({
  mode,
  round,
  me,
  opponent,
  pickerName,
  pickerAccent,
  choices,
  pickedId,
  rerollsLeft,
  draftTimeoutCount,
  waitingForOpponent,
  onSelect,
  onReroll,
  equippedEmotes,
  emoteOpen = false,
  onToggleEmoteOpen,
  onCloseEmote,
  emoteCooldownSec = 0,
  emoteMuted = false,
  onToggleEmoteMute,
  onSendEmote,
  myEmoteBubble,
  oppEmoteBubble,
}) => {
  const canReroll = rerollsLeft > 0 && pickedId === null;
  const [timeLeft, setTimeLeft] = useState<number>(DRAFT_TIMER_SECONDS);
  const deadlineRef = useRef<number>(Date.now() + DRAFT_TIMER_SECONDS * 1000);
  const prevWholeRef = useRef<number>(DRAFT_TIMER_SECONDS);
  const autoPickedRef = useRef<boolean>(false);
  const cardsRowRef = useRef<HTMLDivElement>(null);
  const [activeCardIndex, setActiveCardIndex] = useState<number>(1);

  const choicesKey = choices.join(',');

  // Start mobile horizontal scroll centered on the middle card (index 1)
  useEffect(() => {
    setActiveCardIndex(1);
    const container = cardsRowRef.current;
    if (!container) return;
    const centerMiddleCard = () => {
      if (window.innerWidth >= 768) return; // md+ uses 3-col grid
      const middleCard = container.children[1] as HTMLElement | undefined;
      if (!middleCard) return;
      const targetLeft =
        middleCard.offsetLeft - (container.clientWidth - middleCard.clientWidth) / 2;
      container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'auto' });
    };
    const rafId = window.requestAnimationFrame(centerMiddleCard);
    return () => window.cancelAnimationFrame(rafId);
  }, [round, pickerName, choicesKey]);

  const handleCardsScroll = () => {
    const container = cardsRowRef.current;
    if (!container || window.innerWidth >= 768) return;
    const centerX = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let closestDist = Infinity;
    Array.from(container.children).forEach((child, idx) => {
      const el = child as HTMLElement;
      const elCenter = el.offsetLeft + el.clientWidth / 2;
      const dist = Math.abs(elCenter - centerX);
      if (dist < closestDist) {
        closestDist = dist;
        closestIdx = idx;
      }
    });
    setActiveCardIndex(closestIdx);
  };

  const scrollToCard = (idx: number) => {
    const container = cardsRowRef.current;
    if (!container) return;
    const target = container.children[idx] as HTMLElement | undefined;
    if (!target) return;
    const targetLeft = target.offsetLeft - (container.clientWidth - target.clientWidth) / 2;
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    setActiveCardIndex(idx);
  };

  // Reset Wall-clock 30s deadline whenever a new draft round/turn opens
  useEffect(() => {
    deadlineRef.current = Date.now() + DRAFT_TIMER_SECONDS * 1000;
    prevWholeRef.current = DRAFT_TIMER_SECONDS;
    setTimeLeft(DRAFT_TIMER_SECONDS);
    autoPickedRef.current = false;
  }, [round, pickerName]);

  // Countdown tick (only in online mode; silent until <= 10s, then audible & visible)
  useEffect(() => {
    if (mode === 'local' || pickedId !== null) return;

    const syncRemaining = () => {
      const remaining = Math.max(0, Math.ceil((deadlineRef.current - Date.now()) / 1000));
      if (remaining < prevWholeRef.current && remaining <= 10 && remaining > 0) {
        sound.playTick(remaining <= 3);
      }
      prevWholeRef.current = remaining;
      setTimeLeft(remaining);
    };

    const interval = window.setInterval(syncRemaining, 250);
    const handleResume = () => {
      if (document.visibilityState === 'visible' || document.hasFocus()) {
        syncRemaining();
      }
    };
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, [mode, pickedId, round, pickerName]);

  // Auto-select a random augment when 30s expires (online mode only)
  useEffect(() => {
    if (mode === 'local' || pickedId !== null || timeLeft > 0 || autoPickedRef.current) return;
    if (choices.length === 0) return;

    autoPickedRef.current = true;
    const randomPick = choices[Math.floor(Math.random() * choices.length)];
    const aug = AUGMENT_MAP[randomPick];
    if (aug) {
      sound.playAugmentPick(aug.tier);
    }
    onSelect(randomPick, true);
  }, [timeLeft, pickedId, choices, onSelect]);

  const showUrgentCountdown = mode !== 'local' && pickedId === null && timeLeft <= 10;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6">
      <div className="brutal-card relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-[#F4F1EA] p-5 sm:p-7">
        {/* Draft Floating Emote Bubbles (Online / Ranked) */}
        {mode !== 'local' && (myEmoteBubble || oppEmoteBubble) && (
          <div className="pointer-events-none mb-2 flex w-full items-center justify-between gap-2">
            <div>
              {myEmoteBubble && EMOTE_MAP[myEmoteBubble.emoteId] && (
                <div
                  key={myEmoteBubble.key}
                  className="animate-emote-pop inline-flex items-center gap-1.5 rounded-2xl border-[3px] border-black bg-[#EFF6FF] px-3 py-1.5 shadow-[3px_3px_0px_#111]"
                >
                  <span className="text-[11px] font-black text-[#2563EB]">{me.name}</span>
                  <span className="text-2xl leading-none">
                    {EMOTE_MAP[myEmoteBubble.emoteId].emoji}
                  </span>
                </div>
              )}
            </div>
            <div>
              {oppEmoteBubble && EMOTE_MAP[oppEmoteBubble.emoteId] && (
                <div
                  key={oppEmoteBubble.key}
                  className="animate-emote-pop inline-flex items-center gap-1.5 rounded-2xl border-[3px] border-black bg-[#FEF2F2] px-3 py-1.5 shadow-[3px_3px_0px_#111]"
                >
                  <span className="text-2xl leading-none">
                    {EMOTE_MAP[oppEmoteBubble.emoteId].emoji}
                  </span>
                  <span className="text-[11px] font-black text-[#FF4D4D]">{opponent.name}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Top Header */}
        <div className="mb-5 flex flex-col items-center text-center">
          <div className="mb-2 flex flex-wrap items-center justify-center gap-2">
            <span className="rounded-md border-2 border-black bg-[#FFD60A] px-3 py-0.5 font-num text-xs font-black uppercase shadow-[2px_2px_0px_#111]">
              ROUND {round} AUGMENT DRAFT
            </span>
            {mode === 'local' && (
              <span
                className={`rounded-md border-2 border-black px-3 py-0.5 text-xs font-black text-white shadow-[2px_2px_0px_#111] ${
                  pickerAccent === 'blue' ? 'bg-[#2563EB]' : 'bg-[#FF4D4D]'
                }`}
              >
                {pickerName} 선택 차례
              </span>
            )}
            {draftTimeoutCount > 0 && (
              <span className="rounded-md border-2 border-black bg-[#FF4D4D] px-2.5 py-0.5 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
                시간초과 {draftTimeoutCount}/2 (2회 시 이탈 패배)
              </span>
            )}
          </div>

          <h2 className="font-display text-3xl tracking-tight text-black sm:text-4xl">
            증강 카드를 1장 선택하세요!
          </h2>
          <p className="mt-1 text-sm font-bold text-neutral-700">
            선택한 증강은 이번 매치 동안 계속 유지됩니다. (매 2라운드마다 추가 획득!)
          </p>

          {/* 10-second urgent countdown banner (only visible when <= 10s left) */}
          {showUrgentCountdown && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border-[3px] border-black bg-[#FF4D4D] px-4 py-1.5 text-white shadow-[3px_3px_0px_#111] animate-pulse">
              <Timer className="h-4 w-4 stroke-[3]" />
              <span className="font-display text-base sm:text-lg">
                {timeLeft}초 남았습니다! (초과 시 랜덤 선택)
              </span>
            </div>
          )}

          {/* Compact Current HP & Equipped Augments Summary Bar */}
          {round > 1 && (
            <div className="mt-3 grid w-full grid-cols-2 gap-2 rounded-xl border-2 border-black bg-[#FFFDF7] p-2.5 text-left shadow-[2px_2px_0px_#111]">
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-1 text-[11px] font-black">
                  <span className="truncate text-[#2563EB]">{me.name}</span>
                  <span className="font-num shrink-0 rounded border border-black bg-[#EFF6FF] px-1.5 py-0.5 text-[10px]">
                    ♥ {me.hp}/{me.maxHp}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {me.augments.length === 0 ? (
                    <span className="text-[10px] font-bold text-neutral-400">증강 없음</span>
                  ) : (
                    me.augments.map((id) => {
                      const def = AUGMENT_MAP[id];
                      return (
                        <span
                          key={id}
                          title={def?.name ?? id}
                          className="inline-flex items-center gap-0.5 rounded border border-black bg-[#F4F1EA] px-1.5 py-0.5 text-[10px] font-black text-black"
                        >
                          <span>{def?.icon}</span>
                          <span className="hidden sm:inline">{def?.name}</span>
                        </span>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="min-w-0 border-l-2 border-dashed border-black/20 pl-2">
                <div className="flex items-center justify-between gap-1 text-[11px] font-black">
                  <span className="truncate text-[#FF4D4D]">{opponent.name}</span>
                  <span className="font-num shrink-0 rounded border border-black bg-[#FEF2F2] px-1.5 py-0.5 text-[10px]">
                    ♥ {opponent.hp}/{opponent.maxHp}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {opponent.augments.length === 0 ? (
                    <span className="text-[10px] font-bold text-neutral-400">증강 없음</span>
                  ) : (
                    opponent.augments.map((id) => {
                      const def = AUGMENT_MAP[id];
                      return (
                        <span
                          key={id}
                          title={def?.name ?? id}
                          className="inline-flex items-center gap-0.5 rounded border border-black bg-[#F4F1EA] px-1.5 py-0.5 text-[10px] font-black text-black"
                        >
                          <span>{def?.icon}</span>
                          <span className="hidden sm:inline">{def?.name}</span>
                        </span>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Reroll Button (centered) + Emote Picker (far right) */}
          <div className="relative mt-3 flex w-full items-center justify-center">
            <button
              type="button"
              disabled={!canReroll}
              onClick={() => {
                sound.playCardFlip();
                onReroll();
              }}
              className={`brutal-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-black sm:text-sm ${
                canReroll ? 'bg-[#FFD60A] text-black' : 'bg-[#E5E0D5] text-neutral-600'
              }`}
            >
              <Dices className="h-4 w-4 stroke-[2.8]" />
              {rerollsLeft > 0
                ? me.augments.includes('reroll_again')
                  ? `리롤 (${rerollsLeft}회 · +5♥)`
                  : `리롤 (${rerollsLeft}회 남음)`
                : '리롤 (소진됨)'}
            </button>

            {mode !== 'local' &&
              equippedEmotes &&
              onSendEmote &&
              onToggleEmoteMute &&
              onToggleEmoteOpen &&
              onCloseEmote && (
                <div className="absolute right-0">
                  <EmotePicker
                    equippedEmotes={equippedEmotes}
                    open={emoteOpen}
                    onToggleOpen={onToggleEmoteOpen}
                    onClose={onCloseEmote}
                    cooldownSec={emoteCooldownSec}
                    muted={emoteMuted}
                    onToggleMute={onToggleEmoteMute}
                    onSelectEmote={onSendEmote}
                    popoverAlign="right"
                    popoverDirection="down"
                  />
                </div>
              )}
          </div>
        </div>

        {/* 3 Augment Cards (Horizontal swipe scroll on mobile centered on card #2, 3-col grid on md+) */}
        <div
          ref={cardsRowRef}
          onScroll={handleCardsScroll}
          className="no-scrollbar flex gap-3 overflow-x-auto px-[14vw] pb-2 snap-x snap-mandatory md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:px-0 md:pb-0"
        >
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
                  onSelect(augId, false);
                }}
                className={`brutal-card-interactive animate-deal-in group relative flex w-[72vw] max-w-[260px] shrink-0 snap-center snap-always flex-col rounded-2xl p-2 text-left md:w-auto md:max-w-none ${tier.cardClass} ${
                  isPicked ? 'ring-4 ring-black scale-[1.02]' : ''
                } ${isDimmed ? 'opacity-45 grayscale-[30%]' : ''}`}
              >
                <div className="flex h-full flex-col justify-between rounded-xl border-[2.5px] border-black bg-[#FFFDF7] p-4">
                  <div>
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

                    <div className="mb-3 flex h-16 w-16 items-center justify-center overflow-hidden whitespace-nowrap rounded-xl border-[3px] border-black bg-[#F4F1EA] text-3xl shadow-[3px_3px_0px_#111] transition-transform duration-150 group-hover:rotate-[-6deg] group-hover:scale-105">
                      {aug.icon}
                    </div>

                    <h3 className="font-display text-2xl leading-tight text-black">{aug.name}</h3>
                    <div className="mt-1.5 inline-block rounded border-2 border-black bg-[#FFD60A] px-2 py-0.5 text-xs font-black text-black">
                      {aug.shortTag}
                    </div>

                    <p className="mt-3 text-sm font-bold leading-relaxed text-neutral-800">
                      {aug.description}
                    </p>
                  </div>

                  <div className="mt-5">
                    <div
                      className={`w-full rounded-lg border-2 border-black py-2 text-center text-sm font-black shadow-[2px_2px_0px_#111] transition-colors ${
                        isPicked
                          ? 'bg-[#22C55E] text-white'
                          : 'bg-black text-white group-hover:bg-[#2563EB]'
                      }`}
                    >
                      {isPicked ? '✅ 선택 완료!' : '선택하기'}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Mobile Page Indicator Dots */}
        {choices.length > 1 && (
          <div className="mt-2.5 flex items-center justify-center gap-2 md:hidden">
            {choices.map((augId, idx) => {
              const isActive = activeCardIndex === idx;
              return (
                <button
                  key={augId}
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    scrollToCard(idx);
                  }}
                  aria-label={`${idx + 1}번 증강 카드로 이동`}
                  className={`h-2.5 rounded-full border-2 border-black transition-all duration-150 ${
                    isActive ? 'w-6 bg-[#FFD60A]' : 'w-2.5 bg-[#FFFDF7]'
                  }`}
                />
              );
            })}
          </div>
        )}

        {/* Waiting Banner for Online Mode */}
        {waitingForOpponent && (
          <div className="mt-5 flex items-center justify-center gap-3 rounded-xl border-[3px] border-black bg-[#FFD60A] px-4 py-3 shadow-[4px_4px_0px_#111]">
            <span className="inline-block h-3 w-3 animate-ping rounded-full bg-black" />
            <span className="font-display text-lg text-black">
              {pickedId === '__DONE__'
                ? '🩸 상대방이 [피의 계약] 추가 증강을 고르는 중입니다...'
                : '선택 완료! 상대방이 증강을 고르는 중입니다...'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
