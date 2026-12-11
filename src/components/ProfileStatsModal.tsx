import React, { useMemo } from 'react';
import { BarChart3, X, Flame, Swords } from 'lucide-react';
import { PlayerStatsState } from '../data/statsAndAchievements';
import { AUGMENT_MAP } from '../data/augments';
import { getTierByRating } from '../data/tiers';
import { HandType, UserProfile } from '../types/game';
import { sound } from '../utils/sound';

interface ProfileStatsModalProps {
  stats: PlayerStatsState;
  profile: UserProfile | null;
  onClose: () => void;
}

const HAND_META: Array<{
  hand: HandType;
  emoji: string;
  label: string;
  dotClass: string;
  hex: string;
}> = [
  { hand: 'rock', emoji: '✊', label: '바위', dotClass: 'bg-[#FF4D4D]', hex: '#FF4D4D' },
  { hand: 'scissors', emoji: '✌️', label: '가위', dotClass: 'bg-[#FFD60A]', hex: '#FFD60A' },
  { hand: 'paper', emoji: '🖐️', label: '보', dotClass: 'bg-[#2563EB]', hex: '#2563EB' },
];

export const ProfileStatsModal: React.FC<ProfileStatsModalProps> = ({
  stats,
  profile,
  onClose,
}) => {
  const displayWins = Math.max(stats.matchesWon, profile?.wins ?? 0);
  const displayLosses = Math.max(stats.matchesLost, profile?.losses ?? 0);
  const displayDraws = stats.matchesDraw;
  const displayMatches = Math.max(stats.matchesPlayed, displayWins + displayLosses + displayDraws);
  const winRate =
    displayWins + displayLosses > 0
      ? Math.round((displayWins / (displayWins + displayLosses)) * 100)
      : 0;

  const totalHands = stats.handUsed.rock + stats.handUsed.scissors + stats.handUsed.paper;
  const rockPct = totalHands > 0 ? (stats.handUsed.rock / totalHands) * 100 : 0;
  const scissorsPct = totalHands > 0 ? (stats.handUsed.scissors / totalHands) * 100 : 0;
  const rockEnd = rockPct;
  const scissorsEnd = rockPct + scissorsPct;

  const pieBackground =
    totalHands > 0
      ? `conic-gradient(#FF4D4D 0% ${rockEnd}%, #FFD60A ${rockEnd}% ${scissorsEnd}%, #2563EB ${scissorsEnd}% 100%)`
      : '#E5E0D5';

  const topAugments = useMemo(() => {
    return Object.entries(stats.augmentStats)
      .filter(([id, entry]) => Boolean(AUGMENT_MAP[id]) && entry.picks > 0)
      .sort((a, b) => b[1].picks - a[1].picks || b[1].wins - a[1].wins)
      .slice(0, 3)
      .map(([id, entry]) => ({
        def: AUGMENT_MAP[id],
        picks: entry.picks,
        wins: entry.wins,
        rate: entry.picks > 0 ? Math.round((entry.wins / entry.picks) * 100) : 0,
      }));
  }, [stats.augmentStats]);

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 p-3 sm:p-5"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="brutal-card flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-black bg-[#FFD60A] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 stroke-[2.8]" />
            <h2 className="font-display text-2xl text-black">내 전적</h2>
            <span className="rounded-md border-2 border-black bg-[#FFFDF7] px-2 py-0.5 text-[11px] font-black text-black">
              랭크전 기준
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="brutal-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFFDF7] sm:h-9 sm:w-9"
            aria-label="닫기"
          >
            <X className="h-4 w-4 stroke-[3] sm:h-5 sm:w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          {/* Ranked Profile Banner */}
          {profile && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-black bg-[#FFF3B0] px-4 py-3 shadow-[2px_2px_0px_#111]">
              <div>
                <div className="text-[11px] font-black uppercase tracking-wide text-neutral-700">
                  RANKED PROFILE
                </div>
                <div className="font-display text-xl text-black">{profile.nickname}</div>
              </div>
              <div className="flex items-center gap-2">
                {(() => {
                  const tier = getTierByRating(profile.rating);
                  return (
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg border-2 border-black px-2.5 py-1 text-xs font-black ${tier.badgeClass}`}
                    >
                      <span>{tier.icon}</span>
                      <span>{tier.name}</span>
                    </span>
                  );
                })()}
                <span className="rounded-lg border-2 border-black bg-[#FFFDF7] px-2.5 py-1 font-num text-xs font-black">
                  ⭐ {profile.rating}
                </span>
              </div>
            </div>
          )}

          {/* Core KPI Grid */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-3 text-center shadow-[2px_2px_0px_#111]">
              <div className="text-[11px] font-black text-neutral-500">총 전적</div>
              <div className="font-num mt-0.5 text-lg font-black text-black">
                {displayMatches}전
              </div>
              <div className="font-num text-[11px] font-bold text-neutral-600">
                {displayWins}승 {displayLosses}패 {displayDraws}무
              </div>
            </div>

            <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-3 text-center shadow-[2px_2px_0px_#111]">
              <div className="text-[11px] font-black text-neutral-500">승률</div>
              <div className="font-num mt-0.5 text-lg font-black text-[#2563EB]">
                {winRate}%
              </div>
              <div className="text-[11px] font-bold text-neutral-600">무승부 제외</div>
            </div>

            <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-3 text-center shadow-[2px_2px_0px_#111]">
              <div className="flex items-center justify-center gap-1 text-[11px] font-black text-neutral-500">
                <Flame className="h-3.5 w-3.5 text-[#FF4D4D]" />
                <span>최고 연승</span>
              </div>
              <div className="font-num mt-0.5 text-lg font-black text-[#FF4D4D]">
                {stats.bestStreak}연승
              </div>
              <div className="font-num text-[11px] font-bold text-neutral-600">
                현재 {stats.currentStreak}연승
              </div>
            </div>

            <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-3 text-center shadow-[2px_2px_0px_#111]">
              <div className="flex items-center justify-center gap-1 text-[11px] font-black text-neutral-500">
                <Swords className="h-3.5 w-3.5 text-black" />
                <span>누적 라운드</span>
              </div>
              <div className="font-num mt-0.5 text-lg font-black text-black">
                {stats.roundsPlayed}R
              </div>
              <div className="font-num text-[11px] font-bold text-neutral-600">
                승리 {stats.roundsWon}R
              </div>
            </div>
          </div>

          {/* Hand Usage Pie Chart & Win Rate */}
          <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4 shadow-[2px_2px_0px_#111]">
            <h3 className="font-display mb-3 text-base text-black">✋ 손 사용 비율 · 승률</h3>
            <div className="flex flex-col items-center gap-4 sm:flex-row">
              {/* Pie Chart */}
              <div className="relative shrink-0">
                <div
                  className="h-28 w-28 rounded-full border-[3px] border-black shadow-[3px_3px_0px_#111]"
                  style={{ background: pieBackground }}
                  aria-label="바위 가위 보 사용 비율 원 그래프"
                />
                {totalHands === 0 && (
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[11px] font-black text-neutral-600">
                    기록 없음
                  </div>
                )}
              </div>

              {/* Legend */}
              <div className="w-full flex-1 space-y-2">
                {HAND_META.map(({ hand, emoji, label, dotClass }) => {
                  const used = stats.handUsed[hand];
                  const won = stats.handWon[hand];
                  const usagePct = totalHands > 0 ? Math.round((used / totalHands) * 100) : 0;
                  const handWinPct = used > 0 ? Math.round((won / used) * 100) : 0;

                  return (
                    <div
                      key={hand}
                      className="flex items-center justify-between rounded-lg border border-black/25 bg-[#F4F1EA] px-3 py-1.5 text-xs font-black"
                    >
                      <span className="flex items-center gap-2">
                        <span
                          className={`inline-block h-3 w-3 shrink-0 rounded-sm border border-black ${dotClass}`}
                        />
                        <span>
                          {emoji} {label}{' '}
                          <span className="font-num text-neutral-600">
                            {used}회 ({usagePct}%)
                          </span>
                        </span>
                      </span>
                      <span className="font-num text-neutral-800">
                        승리 {won}회 ({handWinPct}%)
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Top 3 Favorite Augments */}
          <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4 shadow-[2px_2px_0px_#111]">
            <h3 className="font-display mb-2.5 text-base text-black">🃏 최애 증강 TOP 3</h3>
            {topAugments.length === 0 ? (
              <p className="text-xs font-bold text-neutral-500">
                아직 기록된 증강 선택 통계가 없습니다. 대전을 1판 이상 플레이해 보세요!
              </p>
            ) : (
              <div className="space-y-2">
                {topAugments.map((item, idx) => (
                  <div
                    key={item.def.id}
                    className="flex items-center justify-between rounded-lg border-2 border-black bg-[#F4F1EA] px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="font-num flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 border-black bg-[#FFD60A] text-xs font-black">
                        {idx + 1}
                      </span>
                      <span className="text-lg">{item.def.icon}</span>
                      <span className="truncate text-xs font-black text-black sm:text-sm">
                        {item.def.name}
                      </span>
                    </div>
                    <div className="font-num shrink-0 text-right text-xs font-black text-neutral-700">
                      {item.picks}회 · 승률 {item.rate}%
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Special Combat Highlights */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-3 py-2.5 text-center shadow-[2px_2px_0px_#111]">
              <div className="text-[11px] font-black text-neutral-500">누적 피해량</div>
              <div className="font-num text-sm font-black text-black">
                {stats.totalDamageDealt.toLocaleString()}
              </div>
            </div>
            <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-3 py-2.5 text-center shadow-[2px_2px_0px_#111]">
              <div className="text-[11px] font-black text-neutral-500">퍼펙트 승리</div>
              <div className="font-num text-sm font-black text-black">
                {stats.flawlessWins}회
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
