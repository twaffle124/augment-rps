import React, { useMemo, useState } from 'react';
import { BarChart3, Trophy, X, Check, LogIn, Flame, Swords } from 'lucide-react';
import {
  ACHIEVEMENTS,
  AchievementDef,
  AchievementId,
  PlayerStatsState,
  getAchievementProgress,
} from '../data/statsAndAchievements';
import { AUGMENT_MAP } from '../data/augments';
import { HandType, UserProfile } from '../types/game';
import { CoinIcon } from './CoinIcon';
import { sound } from '../utils/sound';

interface ProfileStatsModalProps {
  initialTab?: 'stats' | 'achievements';
  stats: PlayerStatsState;
  profile: UserProfile | null;
  isLoggedIn: boolean;
  onClose: () => void;
  onClaimAchievement: (id: AchievementId) => Promise<{ error?: string }>;
  onOpenAuth: () => void;
}

const HAND_META: Array<{ hand: HandType; emoji: string; label: string; color: string }> = [
  { hand: 'rock', emoji: '✊', label: '바위', color: 'bg-[#FF4D4D]' },
  { hand: 'scissors', emoji: '✌️', label: '가위', color: 'bg-[#FFD60A]' },
  { hand: 'paper', emoji: '🖐️', label: '보', color: 'bg-[#2563EB]' },
];

export const ProfileStatsModal: React.FC<ProfileStatsModalProps> = ({
  initialTab = 'stats',
  stats,
  profile,
  isLoggedIn,
  onClose,
  onClaimAchievement,
  onOpenAuth,
}) => {
  const [tab, setTab] = useState<'stats' | 'achievements'>(initialTab);
  const [claimingId, setClaimingId] = useState<AchievementId | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Merge server wins/losses as floor so returning ranked players see accurate totals
  const displayWins = Math.max(stats.matchesWon, profile?.wins ?? 0);
  const displayLosses = Math.max(stats.matchesLost, profile?.losses ?? 0);
  const displayDraws = stats.matchesDraw;
  const displayMatches = Math.max(stats.matchesPlayed, displayWins + displayLosses + displayDraws);
  const winRate =
    displayWins + displayLosses > 0
      ? Math.round((displayWins / (displayWins + displayLosses)) * 100)
      : 0;

  const rankedTotal = (profile?.wins ?? 0) + (profile?.losses ?? 0);
  const rankedWinRate =
    rankedTotal > 0 ? Math.round(((profile?.wins ?? 0) / rankedTotal) * 100) : 0;

  const totalHands = stats.handUsed.rock + stats.handUsed.scissors + stats.handUsed.paper;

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

  const sortedAchievements = useMemo(() => {
    const rankOf = (def: AchievementDef) => {
      const claimed = stats.claimedAchievements.includes(def.id);
      const progress = getAchievementProgress(def, stats, profile);
      const completed = progress >= def.target;
      if (completed && !claimed) return 0; // Claimable first
      if (!claimed) return 1; // In progress
      return 2; // Claimed last
    };
    return [...ACHIEVEMENTS].sort((a, b) => rankOf(a) - rankOf(b));
  }, [stats, profile]);

  const unlockedCount = useMemo(
    () =>
      ACHIEVEMENTS.filter(
        (def) =>
          stats.claimedAchievements.includes(def.id) ||
          getAchievementProgress(def, stats, profile) >= def.target,
      ).length,
    [stats, profile],
  );

  const claimableCount = useMemo(
    () =>
      ACHIEVEMENTS.filter(
        (def) =>
          !stats.claimedAchievements.includes(def.id) &&
          getAchievementProgress(def, stats, profile) >= def.target,
      ).length,
    [stats, profile],
  );

  const handleClaim = async (def: AchievementDef) => {
    if (!isLoggedIn || claimingId) return;
    setFeedback(null);
    setClaimingId(def.id);
    const res = await onClaimAchievement(def.id);
    setClaimingId(null);
    if (res.error) {
      sound.playDefeat();
      setFeedback({ type: 'err', text: res.error });
    } else {
      sound.playAugmentPick('rare');
      setFeedback({
        type: 'ok',
        text: `[${def.title}] 업적 달성 보상 +${def.reward} 코인 수령 완료!`,
      });
    }
  };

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
        <div className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-black bg-[#FFD60A] px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setTab('stats');
                setFeedback(null);
              }}
              className={`brutal-btn flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-black sm:px-3.5 sm:text-sm ${
                tab === 'stats' ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5 stroke-[2.8]" />
              <span>내 전적</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setTab('achievements');
                setFeedback(null);
              }}
              className={`brutal-btn relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-black sm:px-3.5 sm:text-sm ${
                tab === 'achievements' ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 stroke-[2.8]" />
              <span>업적 ({unlockedCount}/{ACHIEVEMENTS.length})</span>
              {claimableCount > 0 && isLoggedIn && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full border border-black bg-[#FF4D4D] px-1 font-num text-[10px] font-black text-white">
                  {claimableCount}
                </span>
              )}
            </button>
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
          {tab === 'stats' ? (
            <>
              {/* Ranked Profile Banner (when logged in) */}
              {profile && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-black bg-[#FFF3B0] px-4 py-3 shadow-[2px_2px_0px_#111]">
                  <div>
                    <div className="text-[11px] font-black uppercase tracking-wide text-neutral-700">
                      RANKED PROFILE
                    </div>
                    <div className="font-display text-xl text-black">{profile.nickname}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-lg border-2 border-black bg-[#FFFDF7] px-2.5 py-1 font-num text-xs font-black">
                      ⭐ {profile.rating}
                    </span>
                    <span className="rounded-lg border-2 border-black bg-[#FFFDF7] px-2.5 py-1 font-num text-xs font-black">
                      랭크 {profile.wins}승 {profile.losses}패 ({rankedWinRate}%)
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
                    {displayWins}승 {displayLosses}패{displayDraws > 0 ? ` ${displayDraws}무` : ''}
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

              {/* Hand Usage & Win Rate */}
              <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4 shadow-[2px_2px_0px_#111]">
                <h3 className="font-display mb-2.5 text-base text-black">✋ 손패 사용 비율 · 승률</h3>
                <div className="space-y-2.5">
                  {HAND_META.map(({ hand, emoji, label, color }) => {
                    const used = stats.handUsed[hand];
                    const won = stats.handWon[hand];
                    const usagePct = totalHands > 0 ? Math.round((used / totalHands) * 100) : 0;
                    const handWinPct = used > 0 ? Math.round((won / used) * 100) : 0;

                    return (
                      <div key={hand}>
                        <div className="mb-1 flex items-center justify-between text-xs font-black">
                          <span>
                            {emoji} {label}{' '}
                            <span className="font-num text-neutral-500">({used}회 · {usagePct}%)</span>
                          </span>
                          <span className="font-num text-neutral-700">
                            승리 {won}회 ({handWinPct}%)
                          </span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full border-2 border-black bg-[#E5E0D5]">
                          <div
                            className={`h-full transition-all duration-300 ${color}`}
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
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
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-3 py-2.5 text-center">
                  <div className="text-[11px] font-black text-neutral-500">누적 피해량</div>
                  <div className="font-num text-sm font-black text-black">
                    {stats.totalDamageDealt.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-3 py-2.5 text-center">
                  <div className="text-[11px] font-black text-neutral-500">크리티컬</div>
                  <div className="font-num text-sm font-black text-black">{stats.critCount}회</div>
                </div>
                <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-3 py-2.5 text-center">
                  <div className="text-[11px] font-black text-neutral-500">피닉스 부활</div>
                  <div className="font-num text-sm font-black text-black">
                    {stats.phoenixRevives}회
                  </div>
                </div>
                <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-3 py-2.5 text-center">
                  <div className="text-[11px] font-black text-neutral-500">퍼펙트 승리</div>
                  <div className="font-num text-sm font-black text-black">
                    {stats.flawlessWins}회
                  </div>
                </div>
              </div>
            </>
          ) : (
            <>
              {feedback && (
                <div
                  className={`rounded-xl border-2 border-black px-3.5 py-2 text-xs font-black ${
                    feedback.type === 'ok'
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF2F2] text-[#B91C1C]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <div className="space-y-2.5">
                {sortedAchievements.map((def) => {
                  const rawProgress = getAchievementProgress(def, stats, profile);
                  const displayProgress = Math.min(rawProgress, def.target);
                  const pct = Math.min(100, Math.round((displayProgress / def.target) * 100));
                  const completed = rawProgress >= def.target;
                  const claimed = stats.claimedAchievements.includes(def.id);
                  const canClaim = completed && !claimed && isLoggedIn;

                  return (
                    <div
                      key={def.id}
                      className={`rounded-xl border-2 border-black p-3.5 shadow-[2px_2px_0px_#111] ${
                        claimed
                          ? 'bg-[#F0FDF4]'
                          : completed
                            ? 'bg-[#FFFBEB]'
                            : 'bg-[#FFFDF7]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span className="text-base">{def.icon}</span>
                            <span className="truncate text-sm font-black text-black">
                              {def.title}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-bold text-neutral-600">
                            {def.description}
                          </p>
                        </div>

                        <div className="shrink-0">
                          {claimed ? (
                            <span className="inline-flex items-center gap-1 rounded-lg border-2 border-black bg-[#22C55E] px-2.5 py-1.5 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
                              <Check className="h-3.5 w-3.5 stroke-[3]" />
                              완료
                            </span>
                          ) : canClaim ? (
                            <button
                              type="button"
                              disabled={claimingId !== null}
                              onClick={() => void handleClaim(def)}
                              className="brutal-btn inline-flex items-center gap-1 rounded-lg bg-[#FFD60A] px-2.5 py-1.5 text-xs font-black text-black"
                            >
                              <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                              <span>{claimingId === def.id ? '수령 중...' : `+${def.reward} 수령`}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled
                              className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border-2 border-black/40 bg-[#E5E0D5]/70 px-2.5 py-1.5 font-num text-xs font-black text-neutral-500"
                            >
                              <CoinIcon className="h-3.5 w-3.5 shrink-0 opacity-60" />
                              <span>+{def.reward}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-black bg-[#E5E0D5]">
                          <div
                            className={`h-full transition-all duration-300 ${
                              claimed || completed ? 'bg-[#22C55E]' : 'bg-[#2563EB]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="font-num w-12 text-right text-[11px] font-black text-neutral-700">
                          {displayProgress}/{def.target}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {!isLoggedIn && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-black bg-[#FFF3B0] px-4 py-3">
                  <p className="text-xs font-black text-black">
                    업적 보상을 수령하려면 로그인해 주세요!
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onClose();
                      onOpenAuth();
                    }}
                    className="brutal-btn inline-flex items-center gap-1.5 rounded-lg bg-black px-3 py-1.5 text-xs font-black text-[#FFD60A]"
                  >
                    <LogIn className="h-3.5 w-3.5 stroke-[2.5]" />
                    <span>로그인하기</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
