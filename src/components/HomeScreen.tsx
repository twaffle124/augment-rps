import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Copy,
  Check,
  Lock,
  Users,
  ArrowLeft,
  Sparkles,
  Share2,
  HelpCircle,
  Settings,
  X,
  Globe,
  Palette,
  LogIn,
  LogOut,
  Trash2,
  FileText,
  Download,
  Ticket,
  Trophy,
} from 'lucide-react';
import { GameSettings, SkinId, UserProfile } from '../types/game';
import { HandIcon } from './HandIcon';
import { CoinIcon, CoinText } from './CoinIcon';
import { LegalModal } from './LegalModal';
import { AUGMENTS } from '../data/augments';
import { getTierByRating } from '../data/tiers';
import { isChristmasEventActive } from '../data/christmasEvent';
import { sound } from '../utils/sound';
import { bgm } from '../utils/bgm';
import { usePwaInstall } from '../hooks/usePwaInstall';

const SNOWFLAKES = Array.from({ length: 28 }, (_, i) => ({
  id: i,
  left: ((i * 37 + 11) % 96) + 2,
  size: 5 + (i % 5) * 1.4,
  duration: 8 + (i % 7) * 1.3,
  delay: -((i * 1.9) % 13),
  drift: (i % 2 === 0 ? 1 : -1) * (12 + (i % 4) * 6),
  opacity: 0.55 + (i % 4) * 0.1,
  isGlyph: i % 6 === 0,
}));

interface HomeScreenProps {
  muted: boolean;
  settings: GameSettings;
  profile: UserProfile | null;
  authLoading: boolean;
  isLoggedIn: boolean;
  isDarkBg?: boolean;
  profileError?: string | null;
  onOpenNickname?: () => void;
  onRetryProfile?: () => void;
  equippedSkin: SkinId;
  randomMatchSearching: boolean;
  randomMatchElapsed: number;
  onUpdateSettings: (next: Partial<GameSettings>) => void;
  onToggleMute: () => void;
  onOpenCodex: () => void;
  onOpenLeaderboard: () => void;
  onOpenAuth: (reason?: string) => void;
  onSignOut: () => void;
  onRedeemCoupon: (code: string) => Promise<{ error?: string; grantedCoins?: number }>;
  onDeleteAccount: () => Promise<{ error?: string }>;
  onOpenShop: () => void;
  onOpenMissions: () => void;
  claimableMissionCount?: number;
  onOpenXmasEvent?: () => void;
  claimableXmasCount?: number;
  onOpenStats: () => void;
  onStartRandomMatch: () => void;
  onCancelRandomMatch: () => void;
  onStartLocal: (p1Name: string, p2Name: string) => void;
  onCreateOnlineRoom: (myName: string) => void;
  onJoinOnlineRoom: (roomCode: string, myName: string) => void;
  onCancelOnline: () => void;
  onlineStatus: 'idle' | 'creating' | 'waiting' | 'joining';
  roomCode: string | null;
  onlineError: string | null;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  muted,
  settings,
  profile,
  authLoading,
  isLoggedIn,
  isDarkBg = false,
  profileError,
  onOpenNickname,
  onRetryProfile,
  equippedSkin,
  randomMatchSearching,
  randomMatchElapsed,
  onUpdateSettings,
  onToggleMute,
  onOpenCodex,
  onOpenLeaderboard,
  onOpenAuth,
  onSignOut,
  onRedeemCoupon,
  onDeleteAccount,
  onOpenShop,
  onOpenMissions,
  claimableMissionCount = 0,
  onOpenXmasEvent,
  claimableXmasCount = 0,
  onOpenStats,
  onStartRandomMatch,
  onCancelRandomMatch,
  onStartLocal,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onCancelOnline,
  onlineStatus,
  roomCode,
  onlineError,
}) => {
  const [subView, setSubView] = useState<'main' | 'online' | 'local'>('main');
  const [myName, setMyName] = useState(profile?.nickname || settings.defaultNickname || '도전자');
  const [p1Name, setP1Name] = useState(profile?.nickname || '플레이어 1');
  const [p2Name, setP2Name] = useState('플레이어 2');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'terms' | 'privacy' | null>(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const pwa = usePwaInstall();

  const handleSubmitCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (couponBusy) return;
    if (!isLoggedIn) {
      sound.playClick();
      setSettingsOpen(false);
      onOpenAuth('쿠폰을 등록하려면 로그인해 주세요.');
      return;
    }
    setCouponFeedback(null);
    setCouponBusy(true);
    const res = await onRedeemCoupon(couponCode);
    setCouponBusy(false);
    if (res.error) {
      sound.playDefeat();
      setCouponFeedback({ type: 'err', text: res.error });
    } else {
      sound.playVictory();
      setCouponCode('');
      setCouponFeedback({
        type: 'ok',
        text: `쿠폰 등록 완료! ${(res.grantedCoins ?? 0).toLocaleString()}🪙 지급되었습니다.`,
      });
    }
  };

  useEffect(() => {
    if (profile?.nickname) {
      setMyName(profile.nickname);
      setP1Name(profile.nickname);
    }
  }, [profile?.nickname]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get('room')?.replace(/\D/g, '').slice(0, 4);
    if (inviteRoom && inviteRoom.length === 4) {
      setJoinCode(inviteRoom);
      setSubView('online');
    }
  }, []);

  useEffect(() => {
    if (!guideOpen && !settingsOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sound.playClick();
        setGuideOpen(false);
        setSettingsOpen(false);
        setConfirmWithdraw(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [guideOpen, settingsOpen]);

  const handleCopyCode = () => {
    if (!roomCode) return;
    navigator.clipboard?.writeText(roomCode).catch(() => {});
    sound.playClick();
    setCopied('code');
    window.setTimeout(() => setCopied(null), 1800);
  };

  const handleShareInvite = async () => {
    if (!roomCode) return;
    sound.playClick();
    const inviteUrl = `${window.location.origin}/?room=${roomCode}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: '증강 가위바위보 대전 초대!',
          text: `방 코드 [${roomCode}]로 지금 바로 증강 가위바위보 한 판 붙자!`,
          url: inviteUrl,
        });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    navigator.clipboard?.writeText(inviteUrl).catch(() => {});
    setCopied('link');
    window.setTimeout(() => setCopied(null), 1800);
  };

  const handleBackToMain = () => {
    sound.playClick();
    onCancelOnline();
    setSubView('main');
  };

  const handleConfirmWithdraw = async () => {
    setWithdrawError(null);
    setWithdrawing(true);
    const res = await onDeleteAccount();
    setWithdrawing(false);
    if (res.error) {
      setWithdrawError(res.error);
    } else {
      sound.playClick();
      setConfirmWithdraw(false);
      setSettingsOpen(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col justify-between px-4 py-3 sm:px-6 sm:py-4">
      {/* Winter Holiday Snowfall Overlay */}
      {bgm.isHolidayActive() && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[25] overflow-hidden"
        >
          {SNOWFLAKES.map((flake) =>
            flake.isGlyph ? (
              <span
                key={flake.id}
                className="snowflake-drop select-none text-[#7DD3FC] drop-shadow-[0_1px_2px_rgba(0,0,0,0.22)]"
                style={
                  {
                    left: `${flake.left}%`,
                    fontSize: `${flake.size + 6}px`,
                    opacity: flake.opacity,
                    animationDuration: `${flake.duration}s`,
                    animationDelay: `${flake.delay}s`,
                    '--snow-drift': `${flake.drift}px`,
                  } as React.CSSProperties
                }
              >
                ❄
              </span>
            ) : (
              <span
                key={flake.id}
                className={`snowflake-drop rounded-full ${
                  isDarkBg
                    ? 'bg-white/90 shadow-[0_0_6px_rgba(255,255,255,0.65)]'
                    : 'border border-[#93C5FD]/60 bg-white/95 shadow-[0_1px_3px_rgba(37,99,235,0.18)]'
                }`}
                style={
                  {
                    left: `${flake.left}%`,
                    width: `${flake.size}px`,
                    height: `${flake.size}px`,
                    opacity: flake.opacity,
                    animationDuration: `${flake.duration}s`,
                    animationDelay: `${flake.delay}s`,
                    '--snow-drift': `${flake.drift}px`,
                  } as React.CSSProperties
                }
              />
            ),
          )}
        </div>
      )}

      {/* Top Utility Bar: Auth/Profile + Leaderboard + Codex */}
      <header className="flex items-center justify-end gap-1.5 sm:gap-2">
        {/* Profile / Login Area */}
        {authLoading ? (
          <span className="inline-flex h-9 items-center rounded-lg border-2 border-black bg-[#FFFDF7] px-3 text-xs font-black text-neutral-500">
            확인 중...
          </span>
        ) : isLoggedIn && profile ? (
          <>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onOpenStats();
              }}
              title="내 전적 보기"
              className="brutal-btn inline-flex h-9 min-w-0 shrink items-center gap-1 rounded-lg bg-[#FFFDF7] px-2 text-xs font-black sm:gap-2 sm:px-3"
            >
              <span className="min-w-0 truncate text-black sm:max-w-[110px]">
                {profile.nickname}
              </span>
              <span
                className={`inline-flex h-6 shrink-0 items-center gap-0.5 rounded border border-black px-1.5 font-num text-[11px] leading-none sm:gap-1 ${getTierByRating(profile.rating).badgeClass}`}
                title={getTierByRating(profile.rating).name}
              >
                <span>{getTierByRating(profile.rating).icon}</span>
                <span>⭐ {profile.rating}</span>
              </span>
              <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-black bg-[#FFD60A] px-1.5 font-num text-[11px] leading-none">
                <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                <span>{profile.coins.toLocaleString()}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onSignOut();
              }}
              title="로그아웃"
              className="brutal-btn flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[#FFFDF7] px-2 text-xs font-black text-neutral-700 sm:px-3"
            >
              <LogOut className="h-3.5 w-3.5 stroke-[2.8]" />
              <span className="hidden sm:inline">로그아웃</span>
            </button>
          </>
        ) : isLoggedIn ? (
          <>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                if (profileError) {
                  onRetryProfile?.();
                } else {
                  onOpenNickname?.();
                }
              }}
              title={profileError ?? '닉네임을 설정하고 프로필을 생성하세요.'}
              className={`brutal-btn flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-black sm:px-3 ${
                profileError ? 'bg-[#FF4D4D] text-white' : 'bg-[#FFD60A] text-black'
              }`}
            >
              <span>{profileError ? '프로필 재시도' : '닉네임 설정'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onSignOut();
              }}
              title="로그아웃"
              className="brutal-btn flex h-9 items-center gap-1 rounded-lg bg-[#FFFDF7] px-2.5 text-xs font-black text-neutral-700 sm:px-3"
            >
              <LogOut className="h-3.5 w-3.5 stroke-[2.8]" />
              <span className="hidden sm:inline">로그아웃</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenAuth();
            }}
            className="brutal-btn flex h-9 items-center gap-1.5 rounded-lg bg-[#111111] px-3 text-xs font-black text-[#FFD60A]"
          >
            <LogIn className="h-3.5 w-3.5 stroke-[2.5]" />
            <span>로그인</span>
          </button>
        )}

        {/* Leaderboard Button */}
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenLeaderboard();
          }}
          className="brutal-btn flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#FFFDF7] px-2 text-xs font-black sm:gap-1.5 sm:px-3"
        >
          <Trophy className="h-3.5 w-3.5 stroke-[2.6]" />
          <span>랭킹</span>
        </button>

        {/* Augment Codex Button */}
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenCodex();
          }}
          className="brutal-btn flex h-9 shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-[#FFFDF7] px-2 text-xs font-black sm:gap-1.5 sm:px-3"
        >
          <BookOpen className="h-3.5 w-3.5 stroke-[2.5]" />
          <span>증강</span>
        </button>
      </header>

      {/* Center Hero & Mode Area */}
      <main className="mt-6 mb-2 flex flex-col items-center sm:my-2">
        {/* Title Stamp Banner */}
        <div className="mb-4 flex flex-col items-center text-center">
          {/* Decorative RPS Tokens using Equipped Skin */}
          <div className="mb-2.5 flex items-center justify-center gap-3">
            <HandIcon hand="rock" skinId={equippedSkin} size={52} className="-rotate-6" />
            <HandIcon
              hand="scissors"
              skinId={equippedSkin}
              size={56}
              isWinner={equippedSkin === 'golden_gauntlet'}
              className="rotate-3 -translate-y-1.5"
            />
            <HandIcon hand="paper" skinId={equippedSkin} size={52} className="rotate-6" />
          </div>

          <div className="inline-block rounded-xl border-[3px] border-black bg-[#FFD60A] px-3 py-0.5 shadow-[3px_3px_0px_#111]">
            <span className="font-num text-xs font-black tracking-widest uppercase">
              AUGMENTED ROCK · PAPER · SCISSORS
            </span>
          </div>

          <h1
            className={`font-display mt-2 text-4xl leading-none tracking-tight sm:text-6xl ${
              isDarkBg ? 'text-[#FFFDF7] drop-shadow-[0_4px_0_#000]' : 'text-black'
            }`}
          >
            증강 가위바위보
          </h1>
        </div>

        {/* MAIN VIEW: Online Random Match + Friend Online + Local 2P */}
        {subView === 'main' && (
          <div className="flex w-full max-w-3xl flex-col gap-3.5">
            {/* Christmas Event Banner (~12/25) */}
            {onOpenXmasEvent && isChristmasEventActive() && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onOpenXmasEvent();
                }}
                className="brutal-card-interactive flex items-center justify-between gap-2 rounded-2xl bg-gradient-to-r from-[#14532D] via-[#166534] to-[#991B1B] px-4 py-2.5 text-left text-white"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-2 border-black bg-[#FFD60A] text-lg shadow-[2px_2px_0px_#111]">
                    🎄
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-black sm:text-sm">
                      <span className="truncate">크리스마스 이벤트</span>
                      <span className="shrink-0 rounded border border-black bg-[#FFD60A] px-1.5 py-0.5 font-num text-[10px] font-black text-black">
                        ~12/25
                      </span>
                    </div>
                    <div className="truncate text-[11px] font-bold text-white/85">
                      매일 출석 30
                      <CoinIcon className="mx-0.5 inline-block h-3 w-3 align-middle -translate-y-[1px]" />
                      & 랭크 3승 한정 이모지·배경!
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-lg border-2 border-black px-2.5 py-1 text-xs font-black shadow-[2px_2px_0px_#111] ${
                    claimableXmasCount > 0
                      ? 'animate-pulse bg-[#FFD60A] text-black'
                      : 'bg-[#FFFDF7] text-black'
                  }`}
                >
                  {claimableXmasCount > 0 ? `${claimableXmasCount}개 받기!` : '보상 보기 →'}
                </span>
              </button>
            )}

            {/* Hero Online Random Match Card */}
            <button
              type="button"
              onClick={() => {
                sound.playCardFlip();
                onStartRandomMatch();
              }}
              className="brutal-card-interactive group flex flex-col justify-between rounded-2xl bg-[#FF4D4D] p-5 text-left text-black sm:flex-row sm:items-center sm:p-6"
            >
              <div className="sm:pr-4">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-black bg-black px-2.5 py-1 text-xs font-black text-[#FFD60A] shadow-[2px_2px_0px_#111]">
                    <Globe className="h-3.5 w-3.5 stroke-[3]" />
                    RANKED MATCH
                  </span>
                </div>
                <h2 className="font-display text-3xl leading-tight sm:text-4xl">
                  🌐 랭크전
                </h2>
                <p className="mt-1.5 text-sm font-bold text-black/85">
                  실시간으로 무작위 상대와 1:1 대결을 펼칩니다!
                </p>
              </div>

              <div className="mt-4 flex shrink-0 items-center justify-between gap-3 rounded-xl border-[3px] border-black bg-[#FFFDF7] px-5 py-3 text-black shadow-[3px_3px_0px_#111] transition-colors group-hover:bg-black group-hover:text-[#FFD60A] sm:mt-0">
                <span className="font-display text-xl whitespace-nowrap">빠른 매칭 시작</span>
                <span className="font-num text-xl font-black">→</span>
              </div>
            </button>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Friend Online P2P Mode */}
              <button
                type="button"
                onClick={() => {
                  sound.playCardFlip();
                  setSubView('online');
                }}
                className="brutal-card-interactive group flex flex-col justify-between rounded-2xl bg-[#FFD60A] p-5 text-left text-black sm:p-6"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-black bg-black px-2.5 py-1 text-xs font-black text-[#FFD60A] shadow-[2px_2px_0px_#111]">
                      <Lock className="h-3.5 w-3.5 stroke-[3]" />
                      PRIVATE ROOM
                    </span>
                  </div>

                  <h2 className="font-display text-3xl leading-tight sm:text-4xl">
                    비공개 대전
                  </h2>
                  <p className="mt-2 text-sm font-bold text-neutral-800 leading-relaxed">
                    4자리 방 코드로 친구를 초대해 함께 한 판 붙어보세요!
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between rounded-xl border-[3px] border-black bg-[#FFFDF7] px-4 py-2.5 text-black shadow-[3px_3px_0px_#111] transition-colors group-hover:bg-black group-hover:text-[#FFD60A]">
                  <span className="font-display text-lg">방 만들기 / 방 입장</span>
                  <span className="font-num text-xl font-black">→</span>
                </div>
              </button>

              {/* Local 2P Mode */}
              <button
                type="button"
                onClick={() => {
                  sound.playCardFlip();
                  setSubView('local');
                }}
                className="brutal-card-interactive group flex flex-col justify-between rounded-2xl bg-[#2563EB] p-5 text-left text-black sm:p-6"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-black bg-black px-2.5 py-1 text-xs font-black text-[#FFD60A] shadow-[2px_2px_0px_#111]">
                      <Users className="h-3.5 w-3.5 stroke-[3]" />
                      OFFLINE 2P
                    </span>
                  </div>

                  <h2 className="font-display text-3xl leading-tight sm:text-4xl">
                    오프라인 대전
                  </h2>
                  <p className="mt-2 text-sm font-bold text-black/85 leading-relaxed">
                    한 기기에서 화면을 번갈아 보며 친구와 바로 대결합니다!
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between rounded-xl border-[3px] border-black bg-[#FFFDF7] px-4 py-2.5 text-black shadow-[3px_3px_0px_#111] transition-colors group-hover:bg-black group-hover:text-[#FFD60A]">
                  <span className="font-display text-lg">오프라인 대전 시작</span>
                  <span className="font-num text-xl font-black">→</span>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* FRIEND ONLINE P2P LOBBY VIEW */}
        {subView === 'online' && (
          <div className="brutal-card w-full max-w-2xl rounded-2xl bg-[#FFFDF7] p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-2 border-b-[3px] border-black pb-3">
              <button
                type="button"
                onClick={handleBackToMain}
                className="brutal-btn flex shrink-0 items-center gap-1 rounded-lg bg-[#F4F1EA] px-3 py-1.5 text-xs font-black"
              >
                <ArrowLeft className="h-4 w-4 stroke-[3]" />
                뒤로
              </button>
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                <Lock className="h-5 w-5 shrink-0 stroke-[3] text-[#2563EB]" />
                <h2 className="font-display truncate text-lg sm:text-2xl">비공개 대전</h2>
              </div>
              <div className="hidden sm:block sm:w-14" />
            </div>

            {/* Nickname */}
            <div className="mb-5">
              <label className="mb-1.5 block text-xs font-black uppercase tracking-wide text-neutral-600">
                내 닉네임
              </label>
              <input
                type="text"
                maxLength={12}
                value={myName}
                disabled={onlineStatus !== 'idle'}
                onChange={(e) => {
                  const val = e.target.value;
                  setMyName(val);
                  onUpdateSettings({ defaultNickname: val });
                }}
                placeholder="닉네임을 입력하세요"
                className="w-full rounded-xl border-[3px] border-black bg-[#F4F1EA] px-4 py-2.5 text-base font-black text-black shadow-[3px_3px_0px_#111] outline-none focus:bg-white"
              />
            </div>

            {onlineError && (
              <div className="mb-5 rounded-xl border-[3px] border-black bg-[#FF4D4D] px-4 py-3 text-sm font-black text-white shadow-[3px_3px_0px_#111]">
                ⚠️ {onlineError}
              </div>
            )}

            {onlineStatus === 'waiting' && roomCode ? (
              <div className="rounded-2xl border-[3px] border-black bg-[#FFD60A] p-6 text-center shadow-[4px_4px_0px_#111]">
                <span className="inline-block rounded-md border-2 border-black bg-white px-3 py-0.5 text-xs font-black">
                  방 생성 완료! 친구에게 코드를 알려주세요
                </span>

                <div className="my-5 flex items-center justify-center gap-2.5">
                  {roomCode.split('').map((digit, i) => (
                    <div
                      key={i}
                      className="font-num flex h-16 w-14 items-center justify-center rounded-xl border-[3px] border-black bg-[#FFFDF7] text-4xl font-black shadow-[4px_4px_0px_#111] sm:h-20 sm:w-16 sm:text-5xl"
                    >
                      {digit}
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleShareInvite}
                    className="brutal-btn flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 text-sm font-black text-white"
                  >
                    {copied === 'link' ? (
                      <>
                        <Check className="h-4 w-4 text-[#FFD60A]" />
                        초대 링크 복사됨!
                      </>
                    ) : (
                      <>
                        <Share2 className="h-4 w-4" />
                        초대 링크 공유
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="brutal-btn flex items-center gap-2 rounded-xl bg-black px-4 py-2.5 text-sm font-black text-white"
                  >
                    {copied === 'code' ? (
                      <>
                        <Check className="h-4 w-4 text-[#22C55E]" />
                        코드 복사됨!
                      </>
                    ) : (
                      <>
                        <Copy className="h-4 w-4" />
                        코드 복사
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      onCancelOnline();
                    }}
                    className="brutal-btn rounded-xl bg-[#FFFDF7] px-4 py-2.5 text-sm font-black text-black"
                  >
                    대기 취소
                  </button>
                </div>

                <div className="mt-4 flex items-center justify-center gap-2 text-sm font-black text-black">
                  <span className="inline-block h-3 w-3 animate-ping rounded-full bg-black" />
                  <span>친구의 연결을 기다리는 중...</span>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col justify-between rounded-xl border-[3px] border-black bg-[#F4F1EA] p-4 shadow-[4px_4px_0px_#111]">
                  <div>
                    <span className="rounded border-2 border-black bg-[#FF4D4D] px-2 py-0.5 text-[11px] font-black text-white">
                      HOST
                    </span>
                    <h3 className="font-display mt-2 text-2xl">새 방 만들기</h3>
                    <p className="mt-1 text-xs font-bold text-neutral-700">
                      방 코드를 발급받고 친구를 초대합니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={onlineStatus !== 'idle'}
                    onClick={() => {
                      sound.playTokenPlace();
                      onCreateOnlineRoom(myName.trim() || '호스트');
                    }}
                    className="brutal-btn mt-5 w-full rounded-xl bg-[#FF4D4D] py-3 font-display text-lg text-white"
                  >
                    {onlineStatus === 'creating' ? '방 생성 중...' : '방 코드 생성하기'}
                  </button>
                </div>

                <div className="flex flex-col justify-between rounded-xl border-[3px] border-black bg-[#F4F1EA] p-4 shadow-[4px_4px_0px_#111]">
                  <div>
                    <span className="rounded border-2 border-black bg-[#2563EB] px-2 py-0.5 text-[11px] font-black text-white">
                      GUEST
                    </span>
                    <h3 className="font-display mt-2 text-2xl">방 코드로 입장</h3>
                    <p className="mt-1 text-xs font-bold text-neutral-700">
                      친구에게 받은 방 코드를 입력하세요.
                    </p>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={joinCode}
                      disabled={onlineStatus !== 'idle'}
                      onChange={(e) => setJoinCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && joinCode.length === 4 && onlineStatus === 'idle') {
                          sound.playTokenPlace();
                          onJoinOnlineRoom(joinCode, myName.trim() || '게스트');
                        }
                      }}
                      placeholder="0000"
                      className="font-num mt-3 w-full rounded-xl border-[3px] border-black bg-white px-4 py-2 text-center text-3xl font-black tracking-[0.4em] shadow-[3px_3px_0px_#111] outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={onlineStatus !== 'idle' || joinCode.length !== 4}
                    onClick={() => {
                      sound.playTokenPlace();
                      onJoinOnlineRoom(joinCode, myName.trim() || '게스트');
                    }}
                    className={`brutal-btn mt-4 w-full rounded-xl py-3 font-display text-lg ${
                      joinCode.length === 4
                        ? 'bg-[#2563EB] text-white'
                        : 'bg-[#E5E0D5] text-black'
                    }`}
                  >
                    {onlineStatus === 'joining' ? '연결 중...' : '입장하기!'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* LOCAL 2P SETUP VIEW */}
        {subView === 'local' && (
          <div className="brutal-card w-full max-w-xl rounded-2xl bg-[#FFFDF7] p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between gap-2 border-b-[3px] border-black pb-3">
              <button
                type="button"
                onClick={handleBackToMain}
                className="brutal-btn flex shrink-0 items-center gap-1 rounded-lg bg-[#F4F1EA] px-3 py-1.5 text-xs font-black"
              >
                <ArrowLeft className="h-4 w-4 stroke-[3]" />
                뒤로
              </button>
              <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                <Users className="h-5 w-5 shrink-0 stroke-[3] text-[#2563EB]" />
                <h2 className="font-display truncate text-lg sm:text-2xl">오프라인 대전</h2>
              </div>
              <div className="hidden sm:block sm:w-14" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl border-[3px] border-black bg-[#EFF6FF] p-3.5 shadow-[3px_3px_0px_#111]">
                <span className="rounded border-2 border-black bg-[#2563EB] px-2 py-0.5 text-[11px] font-black text-white">
                  PLAYER 1
                </span>
                <input
                  type="text"
                  maxLength={12}
                  value={p1Name}
                  onChange={(e) => setP1Name(e.target.value)}
                  className="mt-2.5 w-full rounded-lg border-2 border-black bg-white px-3 py-2 text-sm font-black outline-none"
                />
              </div>
              <div className="rounded-xl border-[3px] border-black bg-[#FEF2F2] p-3.5 shadow-[3px_3px_0px_#111]">
                <span className="rounded border-2 border-black bg-[#FF4D4D] px-2 py-0.5 text-[11px] font-black text-white">
                  PLAYER 2
                </span>
                <input
                  type="text"
                  maxLength={12}
                  value={p2Name}
                  onChange={(e) => setP2Name(e.target.value)}
                  className="mt-2.5 w-full rounded-lg border-2 border-black bg-white px-3 py-2 text-sm font-black outline-none"
                />
              </div>
            </div>

            <div className="mt-4 rounded-xl border-2 border-dashed border-black bg-[#F4F1EA] p-3 text-xs font-bold text-neutral-700">
              💡 P1이 선택하면 화면 가림막이 나타나 P2에게 안전하게 기기를 넘길 수 있습니다!
            </div>

            <button
              type="button"
              onClick={() => {
                sound.playAugmentPick('epic');
                onStartLocal(p1Name.trim() || '플레이어 1', p2Name.trim() || '플레이어 2');
              }}
              className="brutal-btn mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFD60A] py-3.5 font-display text-2xl text-black"
            >
              <Sparkles className="h-6 w-6 stroke-[2.5]" />
              대전 시작하기!
            </button>
          </div>
        )}
      </main>

      {/* Bottom Game Guide, Skin Shop & Settings Buttons */}
      <footer className="mx-auto mt-3 grid w-full max-w-md grid-cols-2 gap-2 sm:flex sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center sm:gap-3">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenShop();
          }}
          className="brutal-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFFDF7] px-3.5 py-2.5 text-xs font-black text-black sm:gap-2 sm:px-5 sm:text-sm"
        >
          <Palette className="h-4 w-4 stroke-[2.8]" />
          <span>상점</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onOpenMissions();
          }}
          className="brutal-btn relative inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFFDF7] px-3.5 py-2.5 text-xs font-black text-black sm:gap-2 sm:px-5 sm:text-sm"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="h-4 w-4 shrink-0"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2.4" />
            <circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="2.2" />
            <circle cx="12" cy="12" r="1.5" fill="currentColor" />
            <path
              d="M12 12L21 3M21 3H17.2M21 3V6.8"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>미션 · 업적</span>
          {claimableMissionCount > 0 && (
            <span
              className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-black bg-[#FF4D4D] px-1 font-num text-[10px] font-black text-white shadow-[1px_1px_0px_#111]"
              aria-label={`수령 가능한 미션 및 업적 ${claimableMissionCount}개`}
            >
              {claimableMissionCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setGuideOpen(true);
          }}
          className="brutal-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFFDF7] px-3.5 py-2.5 text-xs font-black text-black sm:gap-2 sm:px-5 sm:text-sm"
        >
          <HelpCircle className="h-4 w-4 stroke-[2.8]" />
          <span>게임 설명</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setConfirmWithdraw(false);
            setWithdrawError(null);
            setCouponOpen(false);
            setCouponFeedback(null);
            setSettingsOpen(true);
          }}
          className="brutal-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FFFDF7] px-3.5 py-2.5 text-xs font-black text-black sm:gap-2 sm:px-5 sm:text-sm"
        >
          <Settings className="h-4 w-4 stroke-[2.8]" />
          <span>설정</span>
        </button>
      </footer>

      {/* 10s Random Matchmaking Searching Modal */}
      {randomMatchSearching && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4">
          <div className="brutal-card w-full max-w-md rounded-2xl bg-[#F4F1EA] p-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-black bg-[#FFD60A] shadow-[4px_4px_0px_#111]">
              <Globe className="h-9 w-9 animate-spin stroke-[2.5] text-black" />
            </div>

            <h2 className="font-display text-3xl text-black">상대를 찾는 중...</h2>
            <p className="mt-1.5 text-xs font-bold text-neutral-700 sm:text-sm">
              대결 상대를 실시간으로 찾고 있습니다.
            </p>

            {/* Smooth 7s Progress Bar */}
            <div className="mt-4 h-4 w-full overflow-hidden rounded-full border-[2.5px] border-black bg-[#E5E0D5]">
              <div
                className="h-full bg-[#2563EB] transition-all duration-100 ease-linear"
                style={{ width: `${Math.min(100, (randomMatchElapsed / 7) * 100)}%` }}
              />
            </div>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onCancelRandomMatch();
              }}
              className="brutal-btn mt-5 w-full rounded-xl bg-[#FFFDF7] py-3 font-display text-lg text-black"
            >
              매칭 취소
            </button>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => {
            sound.playClick();
            setSettingsOpen(false);
            setConfirmWithdraw(false);
          }}
        >
          <div
            className="brutal-card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-[#F4F1EA] p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b-[3px] border-black pb-3">
              <div className="flex items-center gap-2">
                <Settings className="h-5 w-5 stroke-[2.8]" />
                <h2 className="font-display text-2xl text-black">게임 설정</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setSettingsOpen(false);
                  setConfirmWithdraw(false);
                }}
                className="brutal-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFDF7]"
                aria-label="닫기"
              >
                <X className="h-5 w-5 stroke-[3]" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Sound Toggle & Volume Slider */}
              <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-black text-black">효과음 (SFX)</div>
                    <div className="text-xs font-bold text-neutral-600">
                      타격음, 카드 뒤집기, 타이머 소리
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={`brutal-btn rounded-lg px-3.5 py-1.5 text-xs font-black ${
                      !muted ? 'bg-[#22C55E] text-white' : 'bg-neutral-300 text-black'
                    }`}
                  >
                    {!muted ? '켜짐' : '꺼짐'}
                  </button>
                </div>

                <div className="mt-3 flex items-center gap-3 border-t border-dashed border-black/20 pt-2.5">
                  <span className="text-xs font-black text-neutral-700">볼륨</span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    disabled={muted}
                    value={settings.volume}
                    onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                    onPointerUp={() => sound.playClick()}
                    onKeyUp={() => sound.playClick()}
                    aria-label="효과음 볼륨"
                    className="h-2.5 flex-1 cursor-pointer appearance-none rounded-full border-2 border-black bg-[#E5E0D5] accent-[#FFD60A] disabled:opacity-45"
                  />
                  <span className="font-num w-10 text-right text-xs font-black text-black">
                    {muted ? '0%' : `${settings.volume}%`}
                  </span>
                </div>
              </div>

              {/* BGM Toggle */}
              <div className="flex items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-black text-black">
                    <span>배경음악 (BGM)</span>
                    {bgm.isHolidayActive() && (
                      <span className="rounded border border-black bg-[#E0F2FE] px-1.5 py-0.5 text-[10px] font-black text-black">
                        ❄️ 홀리데이 리믹스
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-bold text-neutral-600">
                    메인 화면 및 매치 중 배경음악 재생
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onUpdateSettings({ bgmEnabled: !settings.bgmEnabled });
                  }}
                  className={`brutal-btn rounded-lg px-3.5 py-1.5 text-xs font-black ${
                    settings.bgmEnabled ? 'bg-[#22C55E] text-white' : 'bg-neutral-300 text-black'
                  }`}
                >
                  {settings.bgmEnabled ? '켜짐' : '꺼짐'}
                </button>
              </div>

              {/* Screen Shake Toggle */}
              <div className="flex items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <div>
                  <div className="text-sm font-black text-black">화면 흔들림 연출</div>
                  <div className="text-xs font-bold text-neutral-600">
                    강타 및 특수 증강 발동 시 타격감
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onUpdateSettings({ shakeEnabled: !settings.shakeEnabled });
                  }}
                  className={`brutal-btn rounded-lg px-3.5 py-1.5 text-xs font-black ${
                    settings.shakeEnabled ? 'bg-[#22C55E] text-white' : 'bg-neutral-300 text-black'
                  }`}
                >
                  {settings.shakeEnabled ? '켜짐' : '꺼짐'}
                </button>
              </div>

              {/* Mobile Haptic Vibration Toggle */}
              <div className="flex items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <div>
                  <div className="text-sm font-black text-black">모바일 진동 (햅틱)</div>
                  <div className="text-xs font-bold text-neutral-600">
                    패 선택 및 타격 시 진동 피드백 (지원 기기)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const next = !settings.hapticEnabled;
                    onUpdateSettings({ hapticEnabled: next });
                    sound.setHapticEnabled(next);
                    sound.playClick();
                  }}
                  className={`brutal-btn rounded-lg px-3.5 py-1.5 text-xs font-black ${
                    settings.hapticEnabled ? 'bg-[#22C55E] text-white' : 'bg-neutral-300 text-black'
                  }`}
                >
                  {settings.hapticEnabled ? '켜짐' : '꺼짐'}
                </button>
              </div>

              {/* PWA App Install */}
              {!pwa.isStandalone && (pwa.canInstall || pwa.isIos) && (
                <div className="rounded-xl border-2 border-black bg-[#FFF3B0] px-4 py-3">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-black text-black">
                        <Download className="h-4 w-4 stroke-[2.6]" />
                        <span>앱으로 설치 (PWA)</span>
                      </div>
                      <div className="mt-0.5 text-xs font-bold text-neutral-700">
                        {pwa.canInstall
                          ? '홈 화면에 추가해 전체 화면 앱처럼 실행할 수 있어요.'
                          : 'Safari 하단 [공유] 버튼 → [홈 화면에 추가]를 눌러 설치하세요.'}
                      </div>
                    </div>
                    {pwa.canInstall && (
                      <button
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          void pwa.promptInstall();
                        }}
                        className="brutal-btn shrink-0 rounded-lg bg-black px-3.5 py-1.5 text-xs font-black text-[#FFD60A]"
                      >
                        설치
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Coupon Redemption */}
              <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-black text-black">
                      <Ticket className="h-4 w-4 stroke-[2.5]" />
                      <span>쿠폰 등록</span>
                    </div>
                    <div className="text-xs font-bold text-neutral-600">
                      이벤트·프로모션 쿠폰 코드를 입력하세요
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setCouponOpen((v) => !v);
                      setCouponFeedback(null);
                    }}
                    className="brutal-btn shrink-0 rounded-lg bg-[#FFD60A] px-3.5 py-1.5 text-xs font-black text-black"
                  >
                    {couponOpen ? '닫기' : '쿠폰 입력'}
                  </button>
                </div>

                {couponOpen && (
                  <form onSubmit={(e) => void handleSubmitCoupon(e)} className="mt-3 space-y-2 border-t border-dashed border-black/20 pt-3">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={40}
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                        placeholder="쿠폰 코드 입력"
                        className="min-w-0 flex-1 rounded-lg border-2 border-black bg-[#F4F1EA] px-3 py-1.5 font-num text-sm font-black uppercase outline-none focus:bg-white"
                      />
                      <button
                        type="submit"
                        disabled={couponBusy}
                        className="brutal-btn shrink-0 rounded-lg bg-black px-4 py-1.5 text-xs font-black text-[#FFD60A] disabled:opacity-50"
                      >
                        {couponBusy ? '확인 중...' : '등록'}
                      </button>
                    </div>
                    {couponFeedback && (
                      <p
                        className={`text-xs font-black ${
                          couponFeedback.type === 'ok' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                        }`}
                      >
                        <CoinText text={couponFeedback.text} />
                      </p>
                    )}
                  </form>
                )}
              </div>

              {/* Terms & Privacy Policy Replay Buttons */}
              <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <div className="mb-2 flex items-center gap-1.5 text-sm font-black text-black">
                  <FileText className="h-4 w-4 stroke-[2.5]" />
                  <span>약관 및 정책</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setLegalDoc('terms');
                    }}
                    className="brutal-btn rounded-lg bg-[#F4F1EA] py-2 text-xs font-black text-black"
                  >
                    서비스 이용약관
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setLegalDoc('privacy');
                    }}
                    className="brutal-btn rounded-lg bg-[#F4F1EA] py-2 text-xs font-black text-black"
                  >
                    개인정보처리방침
                  </button>
                </div>
              </div>

              {/* Account Withdrawal (회원 탈퇴) — Bottom of Settings Modal */}
              {isLoggedIn && (
                <div className="mt-4 border-t-2 border-dashed border-black/25 pt-4">
                  {!confirmWithdraw ? (
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setConfirmWithdraw(true);
                      }}
                      className="brutal-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FFFDF7] py-2.5 text-xs font-black text-[#FF4D4D]"
                    >
                      <Trash2 className="h-4 w-4 stroke-[2.5]" />
                      <span>회원 탈퇴</span>
                    </button>
                  ) : (
                    <div className="rounded-xl border-2 border-black bg-[#FEF2F2] p-3.5">
                      <p className="text-xs font-black leading-relaxed text-[#B91C1C]">
                        ⚠️ 정말 탈퇴하시겠습니까? 계정과 전적, 보유 코인, 구매한 스킨이 즉시 영구 삭제되며
                        복구할 수 없습니다.
                      </p>
                      {withdrawError && (
                        <p className="mt-2 text-xs font-black text-[#FF4D4D]">{withdrawError}</p>
                      )}
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          disabled={withdrawing}
                          onClick={handleConfirmWithdraw}
                          className="brutal-btn rounded-lg bg-[#FF4D4D] py-2 text-xs font-black text-white"
                        >
                          {withdrawing ? '탈퇴 처리 중...' : '네, 영구 탈퇴'}
                        </button>
                        <button
                          type="button"
                          disabled={withdrawing}
                          onClick={() => {
                            sound.playClick();
                            setConfirmWithdraw(false);
                          }}
                          className="brutal-btn rounded-lg bg-[#FFFDF7] py-2 text-xs font-black text-black"
                        >
                          취소
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Game Guide Modal */}
      {guideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => {
            sound.playClick();
            setGuideOpen(false);
          }}
        >
          <div
            className="brutal-card flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b-[3px] border-black bg-[#FFD60A] px-5 py-3.5">
              <h2 className="font-display text-2xl text-black">게임 설명</h2>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setGuideOpen(false);
                }}
                className="brutal-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFDF7]"
                aria-label="닫기"
              >
                <X className="h-5 w-5 stroke-[3]" />
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto p-5 text-xs font-bold leading-relaxed text-neutral-800 sm:text-sm">
              <p className="rounded-xl border-2 border-black bg-[#FFF3B0] p-3 text-black">
                매 2라운드마다 랜덤 증강 카드를 장착해 가위바위보의 규칙을 뒤집는 전략 심리 대전!
                랭크전, 비공개 대전, 오프라인 대전을 모두 즐길 수 있습니다.
              </p>

              <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-2 text-base text-black">⚔️ 기본 규칙 & 증강</h3>
                <ul className="space-y-1.5">
                  <li>
                    • <strong>체력 · 피해량:</strong> 양쪽 체력 100으로 시작하며, 기본 승리 피해량은 20입니다.
                  </li>
                  <li>
                    • <strong>제한 시간:</strong> 패 선택 10초, 증강 선택 30초입니다. (온라인에서 증강 시간 초과 2회 누적 또는 나가기 시 기권 패배 처리)
                  </li>
                  <li>
                    • <strong>증강 드래프트:</strong> 1R 시작과 매 2라운드(3R, 5R, ...)마다 3장 중 1장을 선택합니다. (총 {AUGMENTS.length}종 · 매치당 리롤 1회 · 상단 <strong>증강</strong>에서 전체 확인)
                  </li>
                  <li>
                    • <strong>최대 라운드:</strong> 30라운드까지 결판이 나지 않으면 무승부로 종료됩니다.
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-2 text-base text-black">🌐 대전 모드 안내</h3>
                <ul className="space-y-1.5">
                  <li>
                    • <strong>랭크전 (로그인):</strong> 실시간으로 무작위 상대와 1:1 대결을 펼칩니다!
                  </li>
                  <li>
                    • <strong>비공개 대전:</strong> 로그인 없이도 4자리 방 코드로 친구를 초대해 1:1 대결이 가능합니다.
                  </li>
                  <li>
                    • <strong>오프라인 대전:</strong> 한 기기에서 화면을 번갈아 보며 친구와 바로 대결합니다!
                  </li>
                </ul>
              </div>

              <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-2 flex items-center gap-1.5 text-base text-black">
                  <CoinIcon className="h-4 w-4 shrink-0" />
                  <span>보상 · 상점 · 전적</span>
                </h3>
                <ul className="space-y-1.5">
                  <li>
                    • <strong>랭크전:</strong> 승리 <strong>30~50<CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" /></strong>(티어별 차등) · <strong>⭐ +27~33</strong> / 패배·무승부 <strong>10<CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" /></strong> (패배 감점: 브론즈 0 · 실버 -7~13 · 골드 -17~23 · 플래티넘+ -27~33 · 티어 강등 없음, 이탈·기권 시 <strong>0</strong><CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" />)
                  </li>
                  <li>
                    • <strong>비공개 대전:</strong> 로그인 상태에서 승리 시 <strong>10<CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" /></strong> 지급 (하루 최대 5회)
                  </li>
                  <li>
                    • <strong>미션 · 업적:</strong> 하단 <strong>미션 · 업적</strong>에서 일일 미션(매일 자정 초기화)과 영구 업적을 달성해 추가 <CoinIcon className="inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" />을 받을 수 있습니다.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      )}
      {legalDoc && <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />}
    </div>
  );
};
