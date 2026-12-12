import React, { useState } from 'react';
import { Check, Gift, Sparkles, X } from 'lucide-react';
import { UserProfile } from '../types/game';
import {
  XMAS_DAILY_COINS,
  XMAS_DAY_REWARDS,
  XMAS_REQUIRED_WINS,
  normalizeXmasEventState,
} from '../data/christmasEvent';
import { getKstDateString } from '../data/dailyMissions';
import { CoinIcon } from './CoinIcon';
import { sound } from '../utils/sound';

interface ChristmasEventModalProps {
  profile: UserProfile | null;
  isLoggedIn: boolean;
  onClose: () => void;
  onRequireAuth: (reason: string) => void;
  onClaimDaily: () => Promise<{ error?: string }>;
  onClaimWinReward: () => Promise<{ error?: string; claimedDay?: number }>;
}

export const ChristmasEventModal: React.FC<ChristmasEventModalProps> = ({
  profile,
  isLoggedIn,
  onClose,
  onRequireAuth,
  onClaimDaily,
  onClaimWinReward,
}) => {
  const [busy, setBusy] = useState<'daily' | 'win' | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const today = getKstDateString();
  const state = normalizeXmasEventState(profile?.xmas_event_state);
  const dailyClaimed = isLoggedIn && state.daily_dates.includes(today);
  const winClaimedToday = isLoggedIn && state.win_reward_dates.includes(today);
  const allCompleted = state.win_reward_days >= 7;
  const canClaimWin =
    isLoggedIn &&
    !allCompleted &&
    !winClaimedToday &&
    state.today_wins >= XMAS_REQUIRED_WINS;
  const nextDay = Math.min(7, state.win_reward_days + 1);
  const winPct = Math.min(100, Math.round((state.today_wins / XMAS_REQUIRED_WINS) * 100));

  const handleDailyClick = async () => {
    if (!isLoggedIn) {
      sound.playClick();
      onClose();
      onRequireAuth('크리스마스 출석 보상을 받으려면 로그인해 주세요.');
      return;
    }
    if (busy || dailyClaimed) return;
    setBusy('daily');
    setFeedback(null);
    const res = await onClaimDaily();
    setBusy(null);
    if (res.error) {
      sound.playDefeat();
      setFeedback({ type: 'err', text: res.error });
    } else {
      sound.playVictory();
      setFeedback({ type: 'ok', text: `오늘 출석 체크 완료! ${XMAS_DAILY_COINS}코인 지급!` });
    }
  };

  const handleWinClaimClick = async () => {
    if (!isLoggedIn) {
      sound.playClick();
      onClose();
      onRequireAuth('크리스마스 3승 보상을 받으려면 로그인해 주세요.');
      return;
    }
    if (busy || !canClaimWin) return;
    setBusy('win');
    setFeedback(null);
    const res = await onClaimWinReward();
    setBusy(null);
    if (res.error) {
      sound.playDefeat();
      setFeedback({ type: 'err', text: res.error });
    } else {
      sound.playVictory();
      const dayNum = res.claimedDay ?? nextDay;
      setFeedback({ type: 'ok', text: `${dayNum}일차 크리스마스 보상을 획득했습니다!` });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-6">
      <div className="brutal-card relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-[#FFFDF7]">
        {/* Festive Holiday Header */}
        <div className="flex items-center justify-between gap-2 border-b-[3px] border-black bg-gradient-to-r from-[#14532D] via-[#166534] to-[#991B1B] px-4 py-3 text-white sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-black bg-[#FFD60A] text-xl shadow-[2px_2px_0px_#111]">
              🎄
            </span>
            <div className="min-w-0">
              <h2 className="font-display truncate text-xl leading-tight sm:text-2xl">
                크리스마스 출석체크
              </h2>
              <p className="text-[11px] font-bold text-white/85">
                12월 25일까지 매일 출석 & 3승 한정 보상!
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label="닫기"
            className="brutal-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFFDF7] text-black"
          >
            <X className="h-4 w-4 stroke-[3]" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          {feedback && (
            <div
              className={`rounded-xl border-2 border-black px-3.5 py-2 text-xs font-black shadow-[2px_2px_0px_#111] sm:text-sm ${
                feedback.type === 'ok'
                  ? 'bg-[#DCFCE7] text-[#14532D]'
                  : 'bg-[#FEE2E2] text-[#991B1B]'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {/* Section 1: Daily 30 Coins Attendance */}
          <div className="rounded-2xl border-[3px] border-black bg-[#FFF3B0] p-3.5 shadow-[4px_4px_0px_#111]">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-black text-black sm:text-base">
                  <Gift className="h-4 w-4 stroke-[2.8] text-[#DC2626]" />
                  <span>매일 출석 선물</span>
                  <span className="inline-flex items-center gap-0.5 rounded-md border border-black bg-[#FFD60A] px-2 py-0.5 font-num text-xs font-black">
                    {XMAS_DAILY_COINS}
                    <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-neutral-700">
                  이벤트 기간 동안 매일 접속하면 {XMAS_DAILY_COINS}코인을 드려요! (누적 {state.daily_dates.length}일 출석)
                </p>
              </div>

              <button
                type="button"
                disabled={busy !== null || dailyClaimed}
                onClick={() => void handleDailyClick()}
                className={`brutal-btn shrink-0 rounded-xl px-4 py-2 text-xs font-black sm:text-sm ${
                  dailyClaimed
                    ? 'bg-[#E5E7EB] text-neutral-600'
                    : 'bg-[#DC2626] text-white'
                }`}
              >
                {busy === 'daily'
                  ? '지급 중...'
                  : dailyClaimed
                    ? '오늘 출석 완료 ✓'
                    : '출석 보상 받기'}
              </button>
            </div>
          </div>

          {/* Section 2: Daily 3-Win Streak Rewards (Day 1 ~ Day 7) */}
          <div className="rounded-2xl border-[3px] border-black bg-[#F4F1EA] p-3.5 shadow-[4px_4px_0px_#111]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-black text-black sm:text-base">
                  <Sparkles className="h-4 w-4 stroke-[2.8] text-[#16A34A]" />
                  <span>오늘 랭크전 3승 보상</span>
                  <span className="rounded-md border border-black bg-white px-2 py-0.5 font-num text-xs font-black text-black">
                    {state.win_reward_days}/7일차
                  </span>
                </div>
                <p className="mt-0.5 text-xs font-bold text-neutral-700">
                  하루 1번, 랭크전 3승을 달성할 때마다 1일차~7일차 순서대로 보상을 받습니다!
                </p>
              </div>

              <button
                type="button"
                disabled={busy !== null || (!canClaimWin && isLoggedIn)}
                onClick={() => void handleWinClaimClick()}
                className={`brutal-btn shrink-0 rounded-xl px-4 py-2 text-xs font-black sm:text-sm ${
                  allCompleted
                    ? 'bg-[#22C55E] text-white'
                    : canClaimWin
                      ? 'animate-pulse bg-[#FFD60A] text-black'
                      : 'bg-[#E5E0D5] text-neutral-600'
                }`}
              >
                {busy === 'win'
                  ? '수령 중...'
                  : allCompleted
                    ? '7일차 모두 완료 🎉'
                    : winClaimedToday
                      ? '오늘 보상 수령 완료 ✓'
                      : canClaimWin
                        ? `${nextDay}일차 보상 받기!`
                        : `오늘 ${state.today_wins}/${XMAS_REQUIRED_WINS}승`}
              </button>
            </div>

            {/* Today's 3-win progress bar */}
            {!allCompleted && (
              <div className="mb-3">
                <div className="mb-1 flex items-center justify-between text-[11px] font-black text-neutral-700">
                  <span>오늘 랭크전 승리 진행도</span>
                  <span className="font-num">
                    {Math.min(state.today_wins, XMAS_REQUIRED_WINS)} / {XMAS_REQUIRED_WINS}승
                  </span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full border-2 border-black bg-white">
                  <div
                    className="h-full bg-[#16A34A] transition-all duration-300"
                    style={{ width: `${winPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* 7-Day Reward Grid */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {XMAS_DAY_REWARDS.map((item) => {
                const claimed = state.win_reward_days >= item.day;
                const isNext = !allCompleted && item.day === nextDay;
                const isDay7 = item.day === 7;

                return (
                  <div
                    key={item.day}
                    className={`relative flex flex-col justify-between rounded-xl border-[2.5px] border-black p-2.5 shadow-[3px_3px_0px_#111] ${
                      isDay7 ? 'col-span-2 sm:col-span-3' : ''
                    } ${
                      claimed
                        ? 'bg-[#DCFCE7]'
                        : isNext
                          ? 'bg-[#FFF3B0] ring-2 ring-[#DC2626]'
                          : 'bg-[#FFFDF7]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span
                        className={`rounded border border-black px-1.5 py-0.5 font-num text-[10px] font-black ${
                          claimed
                            ? 'bg-[#16A34A] text-white'
                            : isNext
                              ? 'bg-[#DC2626] text-white'
                              : 'bg-black text-[#FFD60A]'
                        }`}
                      >
                        {item.day}일차
                      </span>
                      {claimed && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-black text-[#15803D]">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                          완료
                        </span>
                      )}
                    </div>

                    {isDay7 ? (
                      <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <div className="bg-theme-christmas_eve h-12 w-20 shrink-0 rounded-lg border-2 border-black shadow-[2px_2px_0px_#111]" />
                          <div>
                            <div className="font-display text-base text-black">
                              🎄 {item.title}
                            </div>
                            <div className="text-[11px] font-bold text-neutral-700">
                              2026 크리스마스 한정판 전설 배경
                            </div>
                          </div>
                        </div>
                        <span className="self-start rounded-md border border-black bg-[#DC2626] px-2 py-0.5 text-[10px] font-black text-white sm:self-center">
                          7일차 최종 보상
                        </span>
                      </div>
                    ) : (
                      <div className="mt-2 flex items-center gap-2">
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-2 border-black bg-white text-2xl shadow-[2px_2px_0px_#111]">
                          {item.kind === 'coins' ? (
                            <CoinIcon className="h-6 w-6 shrink-0" />
                          ) : (
                            item.icon
                          )}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 font-display text-base leading-tight text-black">
                            <span>{item.title}</span>
                            {item.kind === 'coins' && (
                              <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                            )}
                          </div>
                          <div className="text-[11px] font-bold text-neutral-600">
                            {item.subtitle}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
