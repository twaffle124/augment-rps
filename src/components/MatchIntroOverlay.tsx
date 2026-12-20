import React from 'react';
import { BgId, PlayerState } from '../types/game';
import { BG_MAP } from '../data/backgrounds';
import { getTierByRating } from '../data/tiers';
import { HandIcon } from './HandIcon';

interface MatchIntroOverlayProps {
  isRandomMatch: boolean;
  leftPlayer: PlayerState;
  rightPlayer: PlayerState;
  leftBgId: BgId;
  rightBgId: BgId;
}

export const MatchIntroOverlay: React.FC<MatchIntroOverlayProps> = ({
  isRandomMatch,
  leftPlayer,
  rightPlayer,
  leftBgId,
  rightBgId,
}) => {
  const myTier = leftPlayer.rating !== undefined ? getTierByRating(leftPlayer.rating) : null;
  const myBgDef = BG_MAP[leftBgId];
  const myBgClass = myBgDef?.cssClass ?? 'bg-theme-default_cream';
  const myDark = Boolean(myBgDef?.isDark);

  const oppTier = rightPlayer.rating !== undefined ? getTierByRating(rightPlayer.rating) : null;
  const oppBgDef = BG_MAP[rightBgId];
  const oppBgClass = oppBgDef?.cssClass ?? 'bg-theme-default_cream';
  const oppDark = Boolean(oppBgDef?.isDark);

  return (
    <div className="fixed inset-0 z-[75] flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="mb-4 rounded-full border-2 border-black bg-[#FFD60A] px-4 py-1 text-xs font-black tracking-wide text-black shadow-[3px_3px_0px_#000] sm:mb-6 sm:text-sm">
        {isRandomMatch ? '🏆 랭크전 매칭 완료!' : '⚔️ 비공개 대전 시작!'}
      </div>

      <div className="flex w-full max-w-2xl flex-col-reverse items-center justify-center gap-4 sm:flex-row sm:gap-5">
        {/* My Player Card */}
        <div
          className={`animate-vs-left flex w-full max-w-[260px] flex-col items-center rounded-2xl border-[3px] border-black p-4 text-center shadow-[6px_6px_0px_#2563EB] sm:p-5 ${myBgClass}`}
        >
          <span className="rounded-md border-2 border-black bg-[#2563EB] px-2.5 py-0.5 text-[10px] font-black text-white">
            ME
          </span>
          <div className="my-2.5">
            <HandIcon hand="rock" skinId={leftPlayer.skinId} size={64} />
          </div>
          <div
            className={`font-display max-w-full truncate text-xl sm:text-2xl ${
              myDark ? 'text-[#FFFDF7] drop-shadow-[0_2px_0_#000]' : 'text-black'
            }`}
          >
            {leftPlayer.name}
          </div>
          {myTier && leftPlayer.rating !== undefined && (
            <div className="mt-2 flex items-center justify-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-lg border-2 border-black px-2 py-0.5 text-xs font-black ${myTier.badgeClass}`}
              >
                <span>{myTier.icon}</span>
                <span>{myTier.name}</span>
              </span>
              <span className="rounded-lg border-2 border-black bg-[#FFF3B0] px-2 py-0.5 font-num text-xs font-black text-black">
                ⭐ {leftPlayer.rating.toLocaleString()}
              </span>
            </div>
          )}
        </div>

        {/* Center VS Slam Badge */}
        <div className="animate-vs-slam flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-[4px] border-black bg-[#FFD60A] font-display text-3xl text-black shadow-[4px_4px_0px_#000] sm:h-20 sm:w-20 sm:text-4xl">
          VS
        </div>

        {/* Opponent Player Card */}
        <div
          className={`animate-vs-right flex w-full max-w-[260px] flex-col items-center rounded-2xl border-[3px] border-black p-4 text-center shadow-[6px_6px_0px_#FF4D4D] sm:p-5 ${oppBgClass}`}
        >
          <span className="rounded-md border-2 border-black bg-[#FF4D4D] px-2.5 py-0.5 text-[10px] font-black text-white">
            OPPONENT
          </span>
          <div className="my-2.5">
            <HandIcon hand="scissors" skinId={rightPlayer.skinId} size={64} />
          </div>
          <div
            className={`font-display max-w-full truncate text-xl sm:text-2xl ${
              oppDark ? 'text-[#FFFDF7] drop-shadow-[0_2px_0_#000]' : 'text-black'
            }`}
          >
            {rightPlayer.name}
          </div>
          {oppTier && rightPlayer.rating !== undefined && (
            <div className="mt-2 flex items-center justify-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1 rounded-lg border-2 border-black px-2 py-0.5 text-xs font-black ${oppTier.badgeClass}`}
              >
                <span>{oppTier.icon}</span>
                <span>{oppTier.name}</span>
              </span>
              <span className="rounded-lg border-2 border-black bg-[#FFF3B0] px-2 py-0.5 font-num text-xs font-black text-black">
                ⭐ {rightPlayer.rating.toLocaleString()}
              </span>
            </div>
          )}
        </div>
      </div>

      <p className="mt-5 text-[11px] font-bold text-white/70">잠시 후 대전이 시작됩니다...</p>
    </div>
  );
};
