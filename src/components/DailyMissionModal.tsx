import React, { useEffect, useMemo, useState } from 'react';
import { X, Target, Check, LogIn, Trophy } from 'lucide-react';
import {
  DailyMissionId,
  DailyMissionProgressState,
  countClaimableMissions,
  getDailyMissionsForDate,
} from '../data/dailyMissions';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_FAMILIES,
  AchievementDef,
  AchievementId,
  PlayerStatsState,
  countClaimableAchievements,
  getAchievementProgress,
  getActiveTierForFamily,
} from '../data/statsAndAchievements';
import { UserProfile } from '../types/game';
import { sound } from '../utils/sound';
import { CoinIcon, CoinText } from './CoinIcon';

interface DailyMissionModalProps {
  missionState: DailyMissionProgressState;
  stats: PlayerStatsState;
  profile: UserProfile | null;
  isLoggedIn: boolean;
  onClose: () => void;
  onClaim: (missionId: DailyMissionId, reward: number) => Promise<{ error?: string }>;
  onClaimAchievement: (achievementId: AchievementId) => Promise<{ error?: string }>;
  onOpenAuth: () => void;
}

export const DailyMissionModal: React.FC<DailyMissionModalProps> = ({
  missionState,
  stats,
  profile,
  isLoggedIn,
  onClose,
  onClaim,
  onClaimAchievement,
  onOpenAuth,
}) => {
  const claimableMissions = countClaimableMissions(missionState, isLoggedIn);
  const claimableAchievements = countClaimableAchievements(stats, profile, isLoggedIn);

  const [tab, setTab] = useState<'daily' | 'achievements'>(() =>
    claimableMissions === 0 && claimableAchievements > 0 ? 'achievements' : 'daily',
  );
  const [claimingMissionId, setClaimingMissionId] = useState<DailyMissionId | null>(null);
  const [claimingAchId, setClaimingAchId] = useState<AchievementId | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sound.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const missions = getDailyMissionsForDate(missionState.date);

  const sortedFamilyCards = useMemo(() => {
    const cards = ACHIEVEMENT_FAMILIES.map((family) => {
      const { def, allClaimed } = getActiveTierForFamily(family, stats, isLoggedIn);
      const rawProgress = getAchievementProgress(def, stats, profile);
      const completed = rawProgress >= def.target;
      const rank = completed && !allClaimed ? 0 : !allClaimed ? 1 : 2;
      return { family, def, allClaimed, rawProgress, completed, rank };
    });
    return cards.sort((a, b) => a.rank - b.rank);
  }, [stats, profile, isLoggedIn]);

  const claimedTotalCount = useMemo(
    () =>
      isLoggedIn
        ? ACHIEVEMENTS.filter((def) => stats.claimedAchievements.includes(def.id)).length
        : 0,
    [stats.claimedAchievements, isLoggedIn],
  );

  const handleClaimMission = async (missionId: DailyMissionId, reward: number, title: string) => {
    if (!isLoggedIn || claimingMissionId) return;
    setFeedback(null);
    setClaimingMissionId(missionId);
    const res = await onClaim(missionId, reward);
    setClaimingMissionId(null);
    if (res.error) {
      sound.playDefeat();
      setFeedback({ type: 'err', text: res.error });
    } else {
      sound.playVictory();
      setFeedback({ type: 'ok', text: `[${title}] 보상 ${reward}🪙 수령 완료!` });
    }
  };

  const handleClaimAchievement = async (def: AchievementDef) => {
    if (!isLoggedIn || claimingAchId) return;
    setFeedback(null);
    setClaimingAchId(def.id);
    const res = await onClaimAchievement(def.id);
    setClaimingAchId(null);
    if (res.error) {
      sound.playDefeat();
      setFeedback({ type: 'err', text: res.error });
    } else {
      sound.playAugmentPick('rare');
      setFeedback({
        type: 'ok',
        text: `[${def.title}] 업적 달성 보상 ${def.reward}🪙 수령 완료!`,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 p-3 sm:p-4"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="brutal-card flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header with Tabs */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-black bg-[#FFD60A] px-3.5 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setTab('daily');
                setFeedback(null);
              }}
              className={`brutal-btn relative flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-black sm:px-3.5 sm:text-sm ${
                tab === 'daily' ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
              }`}
            >
              <Target className="h-3.5 w-3.5 stroke-[2.8]" />
              <span>일일 미션</span>
              {claimableMissions > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full border border-black bg-[#FF4D4D] px-1 font-num text-[10px] font-black text-white">
                  {claimableMissions}
                </span>
              )}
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
              <span>업적 ({claimedTotalCount}/{ACHIEVEMENTS.length})</span>
              {claimableAchievements > 0 && (
                <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full border border-black bg-[#FF4D4D] px-1 font-num text-[10px] font-black text-white">
                  {claimableAchievements}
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
        <div className="space-y-3 overflow-y-auto p-4 sm:p-5">
          {tab === 'daily' && (
            <p className="font-num text-center text-[11px] font-black text-neutral-600">
              {missionState.date} · 매일 자정(00:00 KST) 초기화
            </p>
          )}

          {feedback && (
            <div
              className={`rounded-xl border-2 border-black px-3.5 py-2 text-center text-xs font-black ${
                feedback.type === 'ok' ? 'bg-[#22C55E] text-white' : 'bg-[#FF4D4D] text-white'
              }`}
            >
              <CoinText text={feedback.text} />
            </div>
          )}

          {tab === 'daily' ? (
            <>
              {missions.map((m) => {
                const rawProgress = missionState.progress[m.id] ?? 0;
                const cappedProgress = Math.min(m.target, rawProgress);
                const pct = Math.min(100, Math.round((cappedProgress / m.target) * 100));
                const isCompleted = rawProgress >= m.target;
                const isClaimed = isLoggedIn && missionState.claimed.includes(m.id);
                const canClaim = isLoggedIn && isCompleted && !isClaimed && claimingMissionId === null;

                return (
                  <div
                    key={m.id}
                    className="rounded-2xl border-[3px] border-black bg-[#FFFDF7] p-3.5 shadow-[4px_4px_0px_#111]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-black bg-[#F4F1EA] text-2xl">
                          {m.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h3 className="font-display text-lg leading-tight text-black">{m.title}</h3>
                            <span className="inline-flex items-center gap-0.5 rounded border border-black bg-[#FFD60A] px-1.5 py-0.5 font-num text-[11px] font-black text-black">
                              <span>{m.reward}</span>
                              <CoinIcon className="h-3 w-3 shrink-0" />
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs font-bold text-neutral-700">{m.description}</p>
                        </div>
                      </div>

                      {isClaimed ? (
                        <div className="flex shrink-0 items-center gap-1 rounded-xl border-[3px] border-black bg-[#22C55E] px-3 py-2 text-xs font-black text-white shadow-[3px_3px_0px_#111] select-none">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                          완료
                        </div>
                      ) : !isLoggedIn ? (
                        <button
                          type="button"
                          disabled
                          className="brutal-btn shrink-0 rounded-xl bg-[#E5E0D5] px-3 py-2 text-xs font-black text-neutral-500 opacity-50"
                        >
                          보상 받기
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={!canClaim}
                          onClick={() => handleClaimMission(m.id, m.reward, m.title)}
                          className={`brutal-btn shrink-0 rounded-xl px-3 py-2 text-xs font-black ${
                            isCompleted
                              ? 'bg-[#FFD60A] text-black'
                              : 'bg-[#E5E0D5] text-neutral-500'
                          }`}
                        >
                          {claimingMissionId === m.id
                            ? '수령 중...'
                            : isCompleted
                              ? '보상 받기'
                              : '진행 중'}
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="h-3 flex-1 overflow-hidden rounded-full border-2 border-black bg-[#E5E0D5]">
                        <div
                          className={`h-full transition-all duration-300 ${
                            isCompleted ? 'bg-[#22C55E]' : 'bg-[#2563EB]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-num w-12 text-right text-xs font-black text-black">
                        {cappedProgress}/{m.target}
                      </span>
                    </div>
                  </div>
                );
              })}
            </>
          ) : (
            <div className="space-y-2.5">
              {sortedFamilyCards.map(({ def, allClaimed, rawProgress, completed }) => {
                const displayProgress = Math.min(rawProgress, def.target);
                const pct = Math.min(100, Math.round((displayProgress / def.target) * 100));
                const canClaim = completed && !allClaimed && isLoggedIn && claimingAchId === null;

                return (
                  <div
                    key={def.category}
                    className={`rounded-xl border-2 border-black p-3.5 shadow-[2px_2px_0px_#111] ${
                      allClaimed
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
                          <CoinText text={def.description} />
                        </p>
                      </div>

                      <div className="shrink-0">
                        {allClaimed ? (
                          <span className="inline-flex items-center gap-1 rounded-lg border-2 border-black bg-[#22C55E] px-2.5 py-1.5 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                            달성 완료
                          </span>
                        ) : canClaim ? (
                          <button
                            type="button"
                            disabled={claimingAchId !== null}
                            onClick={() => void handleClaimAchievement(def)}
                            className="brutal-btn inline-flex items-center gap-1 rounded-lg bg-[#FFD60A] px-2.5 py-1.5 text-xs font-black text-black"
                          >
                            {claimingAchId === def.id ? (
                              <span>수령 중...</span>
                            ) : (
                              <>
                                <span>{def.reward}</span>
                                <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                                <span>수령</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="inline-flex cursor-not-allowed items-center gap-1 rounded-lg border-2 border-black/40 bg-[#E5E0D5]/70 px-2.5 py-1.5 font-num text-xs font-black text-neutral-500"
                          >
                            <span>{def.reward}</span>
                            <CoinIcon className="h-3.5 w-3.5 shrink-0 opacity-60" />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center gap-2">
                      <div className="h-2.5 flex-1 overflow-hidden rounded-full border-2 border-black bg-[#E5E0D5]">
                        <div
                          className={`h-full transition-all duration-300 ${
                            allClaimed || completed ? 'bg-[#22C55E]' : 'bg-[#2563EB]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="font-num w-20 text-right text-[11px] font-black text-neutral-700">
                        {displayProgress.toLocaleString()}/{def.target.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <p className="pt-1 text-center text-[11px] font-bold text-neutral-500">
            {tab === 'daily'
              ? '※ 일일 미션은 랭크전 플레이를 기준으로 집계됩니다.'
              : '※ 대전 관련 업적은 랭크전 플레이를 기준으로 집계됩니다.'}
          </p>

          {!isLoggedIn && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-black bg-[#FFF3B0] px-3.5 py-2.5 text-xs font-black text-black shadow-[2px_2px_0px_#111]">
              <span>
                {tab === 'daily'
                  ? '미션 보상을 수령하려면 로그인해 주세요!'
                  : '업적 보상을 수령하려면 로그인해 주세요!'}
              </span>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onClose();
                  onOpenAuth();
                }}
                className="brutal-btn inline-flex items-center gap-1 rounded-lg bg-black px-3 py-1.5 text-xs font-black text-[#FFD60A]"
              >
                <LogIn className="h-3.5 w-3.5 stroke-[2.8]" />
                로그인
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
