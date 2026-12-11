import React, { useEffect, useState } from 'react';
import { HAND_META } from '../data/augments';
import { BG_MAP } from '../data/backgrounds';
import { getTierByRating } from '../data/tiers';
import { BgId, PlayerState } from '../types/game';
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
}) => {
  const resolvedBgId: BgId = bgId ?? player.bgId ?? 'default_cream';
  const bgDef = BG_MAP[resolvedBgId];
  const isDarkBg = Boolean(bgDef?.isDark);
  const bgThemeClass = bgDef?.cssClass ?? 'bg-theme-default_cream';
  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const [trailPct, setTrailPct] = useState(hpPct);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setTrailPct(hpPct);
    }, 340);
    return () => window.clearTimeout(t);
  }, [hpPct]);

  const isLowHp = player.hp <= 30 && player.hp > 0;
  const hasNowForReal = player.augments.includes('now_for_real') && isLowHp;

  const badgeColor =
    accentColor === 'blue' ? 'bg-[#2563EB] text-white' : 'bg-[#FF4D4D] text-white';
  const hpFillColor = isLowHp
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

        <div className="flex shrink-0 items-baseline gap-0.5 rounded-lg border-2 border-black bg-[#F4F1EA] px-1.5 py-0.5 sm:gap-1 sm:px-2.5">
          <span
            className={`font-num text-sm font-black leading-none sm:text-2xl ${
              isLowHp ? 'text-[#FF4D4D]' : 'text-black'
            }`}
          >
            {player.hp}
          </span>
          <span className="font-num text-[10px] font-bold text-neutral-600 sm:text-xs">
            /{player.maxHp}
          </span>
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

      {/* Active Status Chips */}
      <div
        className={`mt-2 flex flex-wrap items-center gap-1.5 ${
          align === 'right' ? 'justify-end' : 'justify-start'
        }`}
      >
        {player.shieldReady && (
          <span className="rounded border-2 border-black bg-[#FFD60A] px-1.5 py-0.5 text-[10px] font-black text-black">
            💎 방패 충전됨 (상한 10)
          </span>
        )}
        {!player.shieldReady &&
          player.augments.includes('insane_shield') &&
          player.shieldCooldown > 0 && (
            <span className="rounded border border-black bg-neutral-200 px-1.5 py-0.5 text-[10px] font-bold text-neutral-700">
              💎 방패 {player.shieldCooldown}R 후
            </span>
          )}
        {player.mjpReady && (
          <span className="rounded border-2 border-black bg-[#C084FC] px-1.5 py-0.5 text-[10px] font-black text-black">
            ⚔️ 묵찌빠 ON
          </span>
        )}
        {!player.mjpReady &&
          player.augments.includes('muk_jji_ppa') &&
          player.mjpCooldown > 0 && (
            <span className="rounded border border-black bg-neutral-200 px-1.5 py-0.5 text-[10px] font-bold text-neutral-700">
              ⚔️ 묵찌빠 {player.mjpCooldown}R 후
            </span>
          )}
        {hasNowForReal && (
          <span className="animate-pulse rounded border-2 border-black bg-[#FF4D4D] px-1.5 py-0.5 text-[10px] font-black text-white">
            🔥 지금부터가 진짜 +15!
          </span>
        )}
        {player.augments.includes('play_it_again') && player.lastWonHand && (
          <span className="rounded border-2 border-black bg-[#E9D5FF] px-1.5 py-0.5 text-[10px] font-black text-black">
            🔁 직전승: {HAND_META[player.lastWonHand].label}
          </span>
        )}
        {player.augments.includes('last_spark') && !player.phoenixUsed && (
          <span className="rounded border-2 border-black bg-[#FED7AA] px-1.5 py-0.5 text-[10px] font-black text-black">
            🦅 마지막 불꽃 대기
          </span>
        )}
        {player.augments.includes('adrenaline') && (player.adrenalineRoundsLeft ?? 0) > 0 && (
          <span className="rounded border-2 border-black bg-[#FECACA] px-1.5 py-0.5 text-[10px] font-black text-black">
            💉 아드레날린 {player.adrenalineRoundsLeft}R
          </span>
        )}
        {player.augments.includes('revenge') && player.lostLastRound && (
          <span className="animate-pulse rounded border-2 border-black bg-[#FF4D4D] px-1.5 py-0.5 text-[10px] font-black text-white">
            🗡️ 복수극 +11!
          </span>
        )}
        {player.augments.includes('butterfly_effect') && (player.butterflyStacks ?? 0) > 0 && (
          <span className="rounded border-2 border-black bg-[#E9D5FF] px-1.5 py-0.5 text-[10px] font-black text-black">
            🦋 나비효과 +{(player.butterflyStacks ?? 0) * 5}
          </span>
        )}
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
          player.augments.map((augId) => (
            <AugmentBadge
              key={augId}
              augmentId={augId}
              align={align}
              highlighted={highlightedAugments.includes(augId)}
              stolenCount={player.stolenCounts?.[augId] ?? 0}
            />
          ))
        )}
      </div>
    </div>
  );
};
