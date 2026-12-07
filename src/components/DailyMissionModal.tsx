import React, { useEffect, useState } from 'react';
import { X, Target, Check, LogIn } from 'lucide-react';
import {
  DailyMissionId,
  DailyMissionProgressState,
  getDailyMissionsForDate,
} from '../data/dailyMissions';
import { sound } from '../utils/sound';
import { CoinIcon } from './CoinIcon';

interface DailyMissionModalProps {
  missionState: DailyMissionProgressState;
  isLoggedIn: boolean;
  onClose: () => void;
  onClaim: (missionId: DailyMissionId, reward: number) => Promise<{ error?: string }>;
  onOpenAuth: () => void;
}

export const DailyMissionModal: React.FC<DailyMissionModalProps> = ({
  missionState,
  isLoggedIn,
  onClose,
  onClaim,
  onOpenAuth,
}) => {
  const [claimingId, setClaimingId] = useState<DailyMissionId | null>(null);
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

  const handleClaim = async (missionId: DailyMissionId, reward: number, title: string) => {
    if (!isLoggedIn || claimingId) return;
    setFeedback(null);
    setClaimingId(missionId);
    const res = await onClaim(missionId, reward);
    setClaimingId(null);
    if (res.error) {
      sound.playDefeat();
      setFeedback({ type: 'err', text: res.error });
    } else {
      sound.playVictory();
      setFeedback({ type: 'ok', text: `[${title}] 보상 +${reward} 코인을 수령했습니다!` });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 p-4"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="brutal-card flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-[3px] border-black bg-[#FFD60A] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Target className="h-5 w-5 stroke-[2.8]" />
            <div>
              <h2 className="font-display text-2xl leading-none text-black">일일 미션</h2>
              <p className="mt-0.5 font-num text-[11px] font-black text-black/75">
                {missionState.date} · 매일 자정(00:00) 초기화
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="brutal-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFDF7]"
            aria-label="닫기"
          >
            <X className="h-5 w-5 stroke-[3]" />
          </button>
        </div>

        {/* Missions List */}
        <div className="space-y-3 overflow-y-auto p-4 sm:p-5">
          {feedback && (
            <div
              className={`rounded-xl border-2 border-black px-3.5 py-2 text-center text-xs font-black ${
                feedback.type === 'ok' ? 'bg-[#22C55E] text-white' : 'bg-[#FF4D4D] text-white'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {missions.map((m) => {
            const rawProgress = missionState.progress[m.id] ?? 0;
            const cappedProgress = Math.min(m.target, rawProgress);
            const pct = Math.min(100, Math.round((cappedProgress / m.target) * 100));
            const isCompleted = rawProgress >= m.target;
            const isClaimed = isLoggedIn && missionState.claimed.includes(m.id);
            const canClaim = isLoggedIn && isCompleted && !isClaimed && claimingId === null;

            return (
              <div
                key={m.id}
                className={`rounded-2xl border-[3px] border-black bg-[#FFFDF7] p-3.5 shadow-[4px_4px_0px_#111] ${
                  isClaimed ? 'opacity-75' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border-2 border-black bg-[#F4F1EA] text-2xl">
                      {m.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="font-display text-lg leading-tight text-black">{m.title}</h3>
                        <span className="inline-flex items-center gap-1 rounded border border-black bg-[#FFD60A] px-1.5 py-0.5 font-num text-[11px] font-black text-black">
                          <CoinIcon className="h-3 w-3 shrink-0" />+{m.reward}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs font-bold text-neutral-700">{m.description}</p>
                    </div>
                  </div>

                  {/* Action Button */}
                  {isClaimed ? (
                    <button
                      type="button"
                      disabled
                      className="brutal-btn flex shrink-0 items-center gap-1 rounded-xl bg-[#22C55E] px-3 py-2 text-xs font-black text-white"
                    >
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                      완료
                    </button>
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
                      onClick={() => handleClaim(m.id, m.reward, m.title)}
                      className={`brutal-btn shrink-0 rounded-xl px-3 py-2 text-xs font-black ${
                        isCompleted
                          ? 'bg-[#FFD60A] text-black'
                          : 'bg-[#E5E0D5] text-neutral-500'
                      }`}
                    >
                      {claimingId === m.id
                        ? '수령 중...'
                        : isCompleted
                          ? '보상 받기'
                          : '진행 중'}
                    </button>
                  )}
                </div>

                {/* Progress Bar */}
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

          {/* Logged-out Login Prompt Banner at Bottom */}
          {!isLoggedIn && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-black bg-[#FFF3B0] px-3.5 py-2.5 text-xs font-black text-black shadow-[2px_2px_0px_#111]">
              <span>미션 보상을 수령하려면 로그인해 주세요!</span>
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
