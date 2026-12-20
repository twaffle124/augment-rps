import React, { useEffect, useState } from 'react';
import { BG_MAP } from '../data/backgrounds';
import { getTierByRating } from '../data/tiers';
import { BgId, PlayerState } from '../types/game';
import { sound } from '../utils/sound';
import { AugmentBadge } from './AugmentBadge';

interface HealthBarProps {
  player: PlayerState;
  label: string;
  accentColor: 'blue' | 'red';
  align: 'left' | 'right';
  bgId?: BgId;
  isActiveTurn?: boolean;
  highlightedAugments?: string[];
  hideTier?: boolean;
  augmentsExpanded?: boolean;
  onToggleAugmentsExpanded?: () => void;
}

export const HealthBar: React.FC<HealthBarProps> = ({
  player,
  label,
  accentColor,
  align,
  bgId,
  isActiveTurn = false,
  highlightedAugments = [],
  hideTier = false,
  augmentsExpanded: controlledExpanded,
  onToggleAugmentsExpanded,
}) => {
  const resolvedBgId: BgId = bgId ?? player.bgId ?? 'default_cream';
  const bgDef = BG_MAP[resolvedBgId];
  const isDarkBg = Boolean(bgDef?.isDark);
  const bgThemeClass = bgDef?.cssClass ?? 'bg-theme-default_cream';
  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const [trailPct, setTrailPct] = useState(hpPct);
  const [localExpanded, setLocalExpanded] = useState(false);
  const augmentsExpanded = controlledExpanded ?? localExpanded;
  const toggleAugmentsExpanded =
    onToggleAugmentsExpanded ?? (() => setLocalExpanded((prev) => !prev));
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(max-width: 639px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setTrailPct(hpPct);
    }, 340);
    return () => window.clearTimeout(t);
  }, [hpPct]);

  const isLowHp = player.hp <= 30 && player.hp > 0;
  const isOverheal = player.hp > player.maxHp;
  const bombTurns = player.bombTurnsLeft ?? 0;

  const badgeColor =
    accentColor === 'blue' ? 'bg-[#2563EB] text-white' : 'bg-[#FF4D4D] text-white';
  const hpFillColor = isOverheal
    ? 'bg-[#22C55E]'
    : isLowHp
      ? 'bg-[#FF4D4D]'
      : accentColor === 'blue'
        ? 'bg-[#2563EB]'
        : 'bg-[#FF4D4D]';

  return (
    <div
      className={`brutal-panel relative rounded-xl p-2.5 sm:p-4 ${bgThemeClass} ${
        isActiveTurn ? 'ring-4 ring-[#FFD60A]' : ''
      }`}
    >
      {/* Top Row: Identity + Numeric HP */}
      <div
        className={`mb-1.5 flex items-center justify-between gap-1 sm:mb-2 sm:gap-2 ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        <div
          className={`flex min-w-0 items-center gap-1 sm:gap-2 ${
            align === 'right' ? 'flex-row-reverse text-right' : ''
          }`}
        >
          <span
            className={`shrink-0 rounded-md border-2 border-black px-1.5 py-0.5 text-[9px] font-black uppercase shadow-[2px_2px_0px_#111] sm:px-2 sm:text-[11px] ${badgeColor}`}
          >
            {label}
          </span>
          <span
            className={`font-display hidden truncate text-sm sm:inline sm:text-xl ${
              isDarkBg ? 'text-[#FFFDF7] drop-shadow-[0_2px_0_#000]' : 'text-black'
            }`}
          >
            {player.name}
          </span>
          {!hideTier && player.rating !== undefined && (() => {
            const tier = getTierByRating(player.rating);
            return (
              <>
                <span
                  className={`inline-flex shrink-0 items-center justify-center rounded border border-black px-1 py-0.5 text-[10px] leading-none sm:hidden ${tier.badgeClass}`}
                  title={`${tier.name} (⭐ ${player.rating})`}
                >
                  {tier.icon}
                </span>
                <div className="hidden shrink-0 items-center gap-1 sm:inline-flex">
                  <span
                    className={`inline-flex items-center gap-0.5 rounded border border-black px-1.5 py-0.5 text-[10px] font-black ${tier.badgeClass}`}
                  >
                    <span>{tier.icon}</span>
                    <span>{tier.name}</span>
                  </span>
                  <span className="rounded border border-black bg-[#FFF3B0] px-1.5 py-0.5 font-num text-[10px] font-black text-black">
                    ⭐ {player.rating}
                  </span>
                </div>
              </>
            );
          })()}
        </div>

        <div
          className={`flex shrink-0 items-center gap-1 sm:gap-1.5 ${
            align === 'right' ? 'flex-row-reverse' : ''
          }`}
        >
          {bombTurns > 0 && (
            <span
              className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg border-2 border-black px-1.5 py-0.5 font-num text-[10px] font-black shadow-[2px_2px_0px_#111] sm:px-2 sm:text-xs ${
                bombTurns === 1
                  ? 'animate-pulse bg-[#FF4D4D] text-white'
                  : 'bg-[#FFD60A] text-black'
              }`}
              title={`폭탄 보유 중! ${bombTurns}턴 후 피해량 20 폭발 (승리 시 상대에게 넘김)`}
            >
              <span>💣</span>
              <span>{bombTurns}</span>
              <span className="hidden sm:inline">턴</span>
            </span>
          )}
          <div className="flex shrink-0 items-baseline gap-0.5 rounded-lg border-2 border-black bg-[#F4F1EA] px-1.5 py-0.5 sm:gap-1 sm:px-2.5">
            <span
              className={`font-num text-sm font-black leading-none sm:text-2xl ${
                isOverheal
                  ? 'text-[#16A34A]'
                  : isLowHp
                    ? 'text-[#FF4D4D]'
                    : 'text-black'
              }`}
            >
              {player.hp}
            </span>
            <span className="font-num text-[10px] font-bold text-neutral-600 sm:text-xs">
              /{player.maxHp}
            </span>
          </div>
        </div>
      </div>

      {/* Chunky Neo-Brutalist HP Bar */}
      <div className="relative h-4 w-full overflow-hidden rounded-lg border-[2.5px] border-black bg-[#E5E0D5] sm:h-6 sm:border-[3px]">
        <div
          className={`absolute top-0 bottom-0 bg-[#FFD60A] transition-all duration-500 ease-out ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          style={{ width: `${trailPct}%` }}
        />
        <div
          className={`absolute top-0 bottom-0 transition-all duration-200 ease-out ${hpFillColor} ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          style={{ width: `${hpPct}%` }}
        />
        <div className="pointer-events-none absolute inset-0 flex justify-between px-[10%]">
          {Array.from({ length: 9 }).map((_, idx) => (
            <div key={idx} className="h-full w-[2px] bg-black/25" />
          ))}
        </div>
      </div>

      {/* Equipped Augment Badges */}
      <div
        className={`mt-2.5 flex flex-wrap items-center gap-1.5 border-t-2 border-dashed pt-2 ${
          isDarkBg ? 'border-white/25' : 'border-black/20'
        } ${align === 'right' ? 'justify-end' : 'justify-start'}`}
      >
        {player.augments.length === 0 ? (
          <span className="text-[11px] font-bold text-neutral-400">없음</span>
        ) : (
          (() => {
            const canCollapse = isMobile && player.augments.length > 3;
            const visibleAugments =
              canCollapse && !augmentsExpanded ? player.augments.slice(-3) : player.augments;
            const hiddenCount = player.augments.length - visibleAugments.length;

            return (
              <>
                {visibleAugments.map((augId) => (
                  <AugmentBadge
                    key={augId}
                    augmentId={augId}
                    align={align}
                    highlighted={highlightedAugments.includes(augId)}
                    stolenCount={player.stolenCounts?.[augId] ?? 0}
                  />
                ))}
                {canCollapse && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      toggleAugmentsExpanded();
                    }}
                    className="rounded-md border-2 border-black bg-[#FFD60A] px-1.5 py-0.5 font-num text-[10px] font-black text-black shadow-[1px_1px_0px_#111]"
                    aria-label={augmentsExpanded ? '증강 접기' : `숨겨진 증강 ${hiddenCount}개 더보기`}
                  >
                    {augmentsExpanded ? '접기' : `+${hiddenCount}`}
                  </button>
                )}
              </>
            );
          })()
        )}
      </div>
    </div>
  );
};
