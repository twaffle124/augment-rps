import React, { useCallback, useEffect, useRef, useState } from 'react';
import { HelpCircle, RefreshCw, Trophy, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { TIERS, getTierByRating } from '../data/tiers';
import { CoinIcon } from './CoinIcon';
import { sound } from '../utils/sound';

export interface LeaderboardEntry {
  rank: number;
  nickname: string;
  rating: number;
  is_me: boolean;
}

interface LeaderboardPayload {
  entries: LeaderboardEntry[];
  total_ranked: number;
  my_entry: LeaderboardEntry | null;
}

interface LeaderboardModalProps {
  isLoggedIn: boolean;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  isLoggedIn,
  onClose,
}) => {
  const [data, setData] = useState<LeaderboardPayload | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [showTierInfo, setShowTierInfo] = useState<boolean>(false);
  const myRowRef = useRef<HTMLLIElement>(null);

  const fetchLeaderboard = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setError('서버 연결이 설정되어 있지 않습니다.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc('get_leaderboard', {
        p_limit: 50,
      });
      if (rpcError) {
        setError('랭킹을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.');
        setLoading(false);
        return;
      }
      const raw = (rpcData ?? {}) as Partial<LeaderboardPayload>;
      const entries = Array.isArray(raw.entries)
        ? raw.entries.map((item) => ({
            rank: Number(item.rank ?? 0),
            nickname: String(item.nickname ?? ''),
            rating: Number(item.rating ?? 0),
            is_me: Boolean(item.is_me),
          }))
        : [];
      const myRaw = raw.my_entry;
      const myEntry: LeaderboardEntry | null =
        myRaw && typeof myRaw === 'object'
          ? {
              rank: Number(myRaw.rank ?? 0),
              nickname: String(myRaw.nickname ?? ''),
              rating: Number(myRaw.rating ?? 0),
              is_me: true,
            }
          : null;

      setData({
        entries,
        total_ranked: Number(raw.total_ranked ?? entries.length),
        my_entry: myEntry,
      });
    } catch {
      setError('랭킹을 불러오는 중 오류가 발생했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchLeaderboard();
  }, [fetchLeaderboard]);

  const renderRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <span className="inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-black bg-[#FFD60A] text-base leading-none shadow-[2px_2px_0px_#111]">
          🥇
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-black bg-[#E5E7EB] text-base leading-none shadow-[2px_2px_0px_#111]">
          🥈
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-black bg-[#FDBA74] text-base leading-none shadow-[2px_2px_0px_#111]">
          🥉
        </span>
      );
    }
    return (
      <span className="inline-flex h-7 w-9 shrink-0 items-center justify-center rounded-lg border-2 border-black bg-[#F4F1EA] font-num text-xs font-black text-black">
        {rank}
      </span>
    );
  };

  const myTopPercent =
    data && data.my_entry && data.total_ranked > 0
      ? Math.max(1, Math.ceil((data.my_entry.rank / data.total_ranked) * 100))
      : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="brutal-card flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b-[3px] border-black bg-[#FFD60A] px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
            <Trophy className="h-5 w-5 shrink-0 stroke-[2.8] text-black" />
            <h2 className="font-display text-xl text-black sm:text-2xl">랭킹</h2>
            <span className="shrink-0 rounded-md border-2 border-black bg-[#FFFDF7] px-1.5 py-0.5 font-num text-[11px] font-black text-black">
              TOP 50
            </span>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setShowTierInfo((prev) => !prev);
              }}
              aria-pressed={showTierInfo}
              className={`brutal-btn inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-black ${
                showTierInfo ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
              }`}
            >
              <HelpCircle className="h-3.5 w-3.5 stroke-[2.6]" />
              <span>티어 기준</span>
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                void fetchLeaderboard();
              }}
              disabled={loading}
              title="새로고침"
              aria-label="랭킹 새로고침"
              className="brutal-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFDF7] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 stroke-[2.8] ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              aria-label="닫기"
              className="brutal-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFDF7]"
            >
              <X className="h-5 w-5 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-4">
          {showTierInfo ? (
            <div className="space-y-3">
              <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-3.5">
                <h3 className="font-display text-base text-black">티어 구간 & 점수 변동</h3>
                <p className="mt-1 text-xs font-bold text-neutral-700">
                  랭크전 승리 시 <strong className="text-black">⭐ +27~33</strong>, 무승부 시{' '}
                  <strong className="text-black">⭐ 0</strong>이며 패배 감점은 경기 전 내 티어에 따라 적용됩니다.
                </p>

                <div className="mt-3 space-y-1.5">
                  {TIERS.map((tier, idx) => {
                    const nextTier = TIERS[idx + 1];
                    const rangeNum = nextTier
                      ? `${tier.minRating.toLocaleString()} ~ ${(nextTier.minRating - 1).toLocaleString()}⭐`
                      : `${tier.minRating.toLocaleString()}⭐`;
                    return (
                      <div
                        key={tier.id}
                        className="flex items-center justify-between gap-2 rounded-lg border-2 border-black bg-[#F4F1EA] px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md border-2 border-black px-2 py-0.5 text-xs font-black ${tier.badgeClass}`}
                          >
                            <span>{tier.icon}</span>
                            <span>{tier.name}</span>
                          </span>
                          <span className="text-xs text-black">
                            <span className="font-num font-black">{rangeNum}</span>
                            {!nextTier && <span className="ml-1 font-normal">이상</span>}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-2 text-[11px] text-neutral-700">
                          <span>
                            <span className="font-normal">승</span>{' '}
                            <span className="font-num font-black text-black">
                              {tier.winCoins}
                              <CoinIcon className="ml-0.5 inline-block h-3 w-3 align-middle -translate-y-[1px]" />
                            </span>
                          </span>
                          <span>
                            <span className="font-normal">패배</span>{' '}
                            <span className="font-num font-black">⭐ {tier.lossRangeLabel}</span>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border-2 border-black bg-[#FFF3B0] px-3.5 py-2.5 text-xs font-bold leading-relaxed text-neutral-800">
                • <strong>강등 보호:</strong> 한 번 도달한 티어 아래로는 점수가 내려가지 않습니다.
                <br />• 랭크전 1판 이상 플레이 시 TOP 50 순위 집계에 포함됩니다.
                <br />• 동점일 경우 <strong>승수 → 최소 패배 → 가입순</strong>으로 순위가 결정됩니다.
              </div>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShowTierInfo(false);
                }}
                className="brutal-btn w-full rounded-xl bg-[#FFD60A] py-2.5 text-xs font-black text-black sm:text-sm"
              >
                랭킹 목록으로 돌아가기
              </button>
            </div>
          ) : loading ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-[3px] border-black border-t-transparent" />
              <p className="mt-3 text-xs font-black text-neutral-600">랭킹 불러오는 중...</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-6 text-center">
              <p className="text-xs font-black text-[#DC2626] sm:text-sm">{error}</p>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  void fetchLeaderboard();
                }}
                className="brutal-btn mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#FFD60A] px-4 py-2 text-xs font-black text-black"
              >
                <RefreshCw className="h-3.5 w-3.5 stroke-[2.8]" />
                다시 시도
              </button>
            </div>
          ) : !data || data.entries.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-black bg-[#FFFDF7] p-8 text-center">
              <p className="text-sm font-black text-black">아직 등록된 랭커가 없습니다.</p>
              <p className="mt-1 text-xs font-bold text-neutral-600">
                랭크전을 플레이하고 첫 번째 1위에 올라보세요!
              </p>
            </div>
          ) : (
            <ol className="space-y-2">
              {data.entries.map((entry) => {
                const tier = getTierByRating(entry.rating);
                const rowBg = entry.is_me
                  ? 'bg-[#FFF3B0] border-[2.5px] border-black shadow-[2px_2px_0px_#111]'
                  : entry.rank === 1
                    ? 'bg-[#FFFBEB] border-2 border-black'
                    : 'bg-[#FFFDF7] border-2 border-black';

                return (
                  <li
                    key={`${entry.rank}-${entry.nickname}`}
                    ref={entry.is_me ? myRowRef : undefined}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 ${rowBg}`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      {renderRankBadge(entry.rank)}
                      <span className="truncate text-sm font-black text-black">
                        {entry.nickname}
                      </span>
                      {entry.is_me && (
                        <span className="shrink-0 rounded border border-black bg-[#111111] px-1.5 py-0.5 text-[10px] font-black text-[#FFD60A]">
                          나
                        </span>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border-2 border-black px-2 py-0.5 text-[11px] font-black ${tier.badgeClass}`}
                      >
                        <span>{tier.icon}</span>
                        <span>{tier.name}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg border-2 border-black bg-[#FFF3B0] px-2 py-0.5 font-num text-xs font-black text-black">
                        <span>⭐</span>
                        <span>{entry.rating.toLocaleString()}</span>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Sticky Footer: My Rank */}
        <div className="shrink-0 border-t-[3px] border-black bg-[#FFFDF7] px-4 py-3 sm:px-5">
          {isLoggedIn ? (
            data?.my_entry ? (
              <button
                type="button"
                onClick={() => {
                  if (data.my_entry && data.my_entry.rank <= 50) {
                    sound.playClick();
                    setShowTierInfo(false);
                    window.requestAnimationFrame(() => {
                      myRowRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    });
                  }
                }}
                disabled={data.my_entry.rank > 50}
                title={data.my_entry.rank <= 50 ? '눌러서 내 순위 위치로 이동' : undefined}
                className={`flex w-full items-center justify-between gap-2 rounded-xl text-left transition-colors ${
                  data.my_entry.rank <= 50 ? 'cursor-pointer hover:bg-[#FFF3B0]/50' : 'cursor-default'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="rounded-md border-2 border-black bg-[#111111] px-2 py-0.5 text-[11px] font-black text-[#FFD60A]">
                    내 순위
                  </span>
                  <span className="font-num text-sm font-black text-black">
                    #{data.my_entry.rank.toLocaleString()}
                  </span>
                  <span className="truncate text-xs font-black text-neutral-700">
                    {data.my_entry.nickname}
                  </span>
                  {myTopPercent !== null && (
                    <span className="shrink-0 rounded border border-black bg-[#F4F1EA] px-1.5 py-0.5 font-num text-[10px] font-black text-neutral-700">
                      상위 {myTopPercent}%
                    </span>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {(() => {
                    const myTier = getTierByRating(data.my_entry.rating);
                    return (
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg border-2 border-black px-2 py-0.5 text-[11px] font-black ${myTier.badgeClass}`}
                      >
                        <span>{myTier.icon}</span>
                        <span>{myTier.name}</span>
                      </span>
                    );
                  })()}
                  <span className="inline-flex items-center gap-1 rounded-lg border-2 border-black bg-[#FFD60A] px-2 py-0.5 font-num text-xs font-black text-black">
                    <span>⭐</span>
                    <span>{data.my_entry.rating.toLocaleString()}</span>
                  </span>
                </div>
              </button>
            ) : (
              <p className="text-center text-xs font-bold text-neutral-600">
                랭크전 1판 이상 플레이하면 내 순위가 표시됩니다.
              </p>
            )
          ) : (
            <p className="text-center text-xs font-bold text-neutral-600">
              로그인하고 랭크전에 참여해 TOP 50에 도전해 보세요!
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
