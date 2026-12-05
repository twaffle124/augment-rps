import React, { useEffect, useState } from 'react';
import { PlayerState } from '../types/game';
import { AugmentBadge } from './AugmentBadge';

interface HealthBarProps {
  player: PlayerState;
  label: string;
  accentColor: 'blue' | 'red';
  align: 'left' | 'right';
  isActiveTurn?: boolean;
}

export const HealthBar: React.FC<HealthBarProps> = ({
  player,
  label,
  accentColor,
  align,
  isActiveTurn = false,
}) => {
  const hpPct = Math.max(0, Math.min(100, (player.hp / player.maxHp) * 100));
  const [trailPct, setTrailPct] = useState(hpPct);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setTrailPct(hpPct);
    }, 340);
    return () => window.clearTimeout(t);
  }, [hpPct]);

  const isLowHp = player.hp <= 30 && player.hp > 0;
  const hasLastStand = player.augments.includes('last_stand') && isLowHp;

  const badgeColor =
    accentColor === 'blue' ? 'bg-[#2563EB] text-white' : 'bg-[#FF4D4D] text-white';
  const hpFillColor = isLowHp
    ? 'bg-[#FF4D4D]'
    : accentColor === 'blue'
      ? 'bg-[#2563EB]'
      : 'bg-[#FF4D4D]';

  return (
    <div
      className={`brutal-panel relative rounded-xl bg-[#FFFDF7] p-3 sm:p-4 ${
        isActiveTurn ? 'ring-4 ring-[#FFD60A]' : ''
      }`}
    >
      {/* Top Row: Identity + Numeric HP */}
      <div
        className={`mb-2 flex items-center justify-between gap-2 ${
          align === 'right' ? 'flex-row-reverse' : ''
        }`}
      >
        <div
          className={`flex items-center gap-2 ${
            align === 'right' ? 'flex-row-reverse text-right' : ''
          }`}
        >
          <span
            className={`rounded-md border-2 border-black px-2 py-0.5 text-[11px] font-black uppercase shadow-[2px_2px_0px_#111] ${badgeColor}`}
          >
            {label}
          </span>
          <span className="font-display max-w-[120px] truncate text-lg sm:max-w-[160px] sm:text-xl">
            {player.name}
          </span>
        </div>

        <div className="flex items-baseline gap-1 rounded-lg border-2 border-black bg-[#F4F1EA] px-2.5 py-0.5">
          <span
            className={`font-num text-xl font-black leading-none sm:text-2xl ${
              isLowHp ? 'text-[#FF4D4D]' : 'text-black'
            }`}
          >
            {player.hp}
          </span>
          <span className="font-num text-xs font-bold text-neutral-600">/{player.maxHp}</span>
        </div>
      </div>

      {/* Chunky Neo-Brutalist HP Bar */}
      <div className="relative h-6 w-full overflow-hidden rounded-lg border-[3px] border-black bg-[#E5E0D5]">
        {/* Trailing damage yellow bar */}
        <div
          className={`absolute top-0 bottom-0 bg-[#FFD60A] transition-all duration-500 ease-out ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          style={{ width: `${trailPct}%` }}
        />
        {/* Current HP fill */}
        <div
          className={`absolute top-0 bottom-0 transition-all duration-200 ease-out ${hpFillColor} ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
          style={{ width: `${hpPct}%` }}
        />
        {/* Subtle tick marks every 20 HP */}
        <div className="pointer-events-none absolute inset-0 flex justify-between px-[20%]">
          <div className="h-full w-[2px] bg-black/25" />
          <div className="h-full w-[2px] bg-black/25" />
          <div className="h-full w-[2px] bg-black/25" />
        </div>
      </div>

      {/* Active Status Chips */}
      <div
        className={`mt-2 flex flex-wrap items-center gap-1.5 ${
          align === 'right' ? 'justify-end' : 'justify-start'
        }`}
      >
        {player.shieldReady && (
          <span className="rounded border-2 border-black bg-[#FFD60A] px-1.5 py-0.5 text-[10px] font-black">
            ✨ 황금 방어막 ON
          </span>
        )}
        {!player.shieldReady &&
          player.augments.includes('aegis_barrier') &&
          player.shieldCooldown > 0 && (
            <span className="rounded border border-black bg-neutral-200 px-1.5 py-0.5 text-[10px] font-bold text-neutral-700">
              🛡️ 방어막 {player.shieldCooldown}R 후
            </span>
          )}
        {hasLastStand && (
          <span className="animate-pulse rounded border-2 border-black bg-[#FF4D4D] px-1.5 py-0.5 text-[10px] font-black text-white">
            🔥 배수의 진 2x!
          </span>
        )}
        {player.winStreak >= 2 && (
          <span className="rounded border-2 border-black bg-[#FFD60A] px-1.5 py-0.5 text-[10px] font-black">
            🚀 {player.winStreak}연승
          </span>
        )}
        {player.pendingNextAttackBonus > 0 && (
          <span className="rounded border-2 border-black bg-[#C4B5FD] px-1.5 py-0.5 text-[10px] font-black">
            🪞 다음공격 +{player.pendingNextAttackBonus}
          </span>
        )}
        {player.augments.includes('phoenix_ember') && !player.phoenixUsed && (
          <span className="rounded border-2 border-black bg-[#FED7AA] px-1.5 py-0.5 text-[10px] font-black">
            🦅 부활 대기
          </span>
        )}
      </div>

      {/* Equipped Augment Badges */}
      <div
        className={`mt-2.5 flex flex-wrap items-center gap-1.5 border-t-2 border-dashed border-black/20 pt-2 ${
          align === 'right' ? 'justify-end' : 'justify-start'
        }`}
      >
        <span className="text-[10px] font-black uppercase tracking-wide text-neutral-500">
          {align === 'left' ? '장착 증강' : '상대 증강'}
        </span>
        {player.augments.length === 0 ? (
          <span className="text-[11px] font-bold text-neutral-400">없음</span>
        ) : (
          player.augments.map((augId) => (
            <AugmentBadge key={augId} augmentId={augId} align={align} />
          ))
        )}
      </div>
    </div>
  );
};
