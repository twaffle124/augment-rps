import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Copy,
  Check,
  Wifi,
  Users,
  Volume2,
  VolumeX,
  ArrowLeft,
  Sparkles,
  Swords,
  Share2,
  HelpCircle,
  Settings,
  X,
} from 'lucide-react';
import { GameSettings } from '../types/game';
import { HandIcon } from './HandIcon';
import { AUGMENTS } from '../data/augments';
import { sound } from '../utils/sound';

interface HomeScreenProps {
  muted: boolean;
  settings: GameSettings;
  onUpdateSettings: (next: Partial<GameSettings>) => void;
  onToggleMute: () => void;
  onOpenCodex: () => void;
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
  onUpdateSettings,
  onToggleMute,
  onOpenCodex,
  onStartLocal,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onCancelOnline,
  onlineStatus,
  roomCode,
  onlineError,
}) => {
  const [subView, setSubView] = useState<'main' | 'online' | 'local'>('main');
  const [myName, setMyName] = useState(settings.defaultNickname || '도전자');
  const [p1Name, setP1Name] = useState('플레이어 1');
  const [p2Name, setP2Name] = useState('플레이어 2');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Auto-open online join screen if ?room=XXXX is in the invite URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const inviteRoom = params.get('room')?.replace(/\D/g, '').slice(0, 4);
    if (inviteRoom && inviteRoom.length === 4) {
      setJoinCode(inviteRoom);
      setSubView('online');
    }
  }, []);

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
        // User cancelled or share unsupported, fall back to clipboard copy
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

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col justify-between px-4 py-4 sm:px-6 sm:py-6">
      {/* Top Utility Bar */}
      <header className="flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-2 rounded-lg border-2 border-black bg-[#FFD60A] px-3 py-1.5 shadow-[3px_3px_0px_#111]">
          <Swords className="h-4 w-4 stroke-[3]" />
          <span className="font-num text-xs font-black tracking-wider">
            Augment RSP 1.0
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenCodex();
            }}
            className="brutal-btn flex items-center gap-1.5 rounded-lg bg-[#FFFDF7] px-3 py-1.5 text-xs font-black sm:text-sm"
          >
            <BookOpen className="h-4 w-4 stroke-[2.5]" />
            <span>증강 도감 ({AUGMENTS.length})</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="brutal-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFDF7]"
            title={muted ? '효과음 켜기' : '효과음 끄기'}
            aria-label={muted ? '효과음 켜기' : '효과음 끄기'}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 stroke-[2.5] text-[#FF4D4D]" />
            ) : (
              <Volume2 className="h-4 w-4 stroke-[2.5]" />
            )}
          </button>
        </div>
      </header>

      {/* Center Hero & Mode Area */}
      <main className="my-4 flex flex-col items-center">
        {/* Title Stamp Banner */}
        <div className="mb-6 flex flex-col items-center text-center">
          {/* Decorative RPS Tokens */}
          <div className="mb-4 flex items-center justify-center gap-3">
            <div className="-rotate-6 rounded-2xl border-[3px] border-black bg-[#FF4D4D] p-2 shadow-[4px_4px_0px_#111]">
              <HandIcon hand="rock" size={44} />
            </div>
            <div className="rotate-3 -translate-y-2 rounded-2xl border-[3px] border-black bg-[#FFD60A] p-2 shadow-[4px_4px_0px_#111]">
              <HandIcon hand="scissors" size={48} />
            </div>
            <div className="rotate-6 rounded-2xl border-[3px] border-black bg-[#2563EB] p-2 shadow-[4px_4px_0px_#111]">
              <HandIcon hand="paper" size={44} />
            </div>
          </div>

          <div className="inline-block -rotate-1 rounded-xl border-[3px] border-black bg-[#FFD60A] px-3 py-0.5 shadow-[3px_3px_0px_#111]">
            <span className="font-num text-xs font-black tracking-widest uppercase">
              AUGMENTED ROCK · PAPER · SCISSORS
            </span>
          </div>

          <h1 className="font-display mt-3 text-5xl leading-none tracking-tight text-black sm:text-7xl">
            증강 가위바위보
          </h1>
        </div>

        {/* MAIN VIEW: 2 Primary Mode Cards */}
        {subView === 'main' && (
          <div className="grid w-full max-w-3xl grid-cols-1 gap-5 md:grid-cols-2">
            {/* Online P2P Mode */}
            <button
              type="button"
              onClick={() => {
                sound.playCardFlip();
                setSubView('online');
              }}
              className="brutal-card-interactive group flex flex-col justify-between rounded-2xl bg-[#2563EB] p-6 text-left text-white"
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-black bg-[#FFD60A] px-2.5 py-1 text-xs font-black text-black shadow-[2px_2px_0px_#111]">
                    <Wifi className="h-3.5 w-3.5 stroke-[3]" />
                    WebRTC P2P
                  </span>
                  <span className="rounded-lg border-2 border-black bg-white px-2 py-0.5 font-num text-xs font-black text-black">
                    4자리 코드
                  </span>
                </div>

                <h2 className="font-display text-3xl leading-tight sm:text-4xl">
                  친구와 온라인 대전
                </h2>
                <p className="mt-2 text-sm font-bold text-blue-100 leading-relaxed">
                  별도 서버 없이 4자리 방 코드를 생성하고 공유하세요! 둘 다 패를 고른 뒤 동시에 공개됩니다.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between rounded-xl border-[3px] border-black bg-[#FFFDF7] px-4 py-2.5 text-black shadow-[3px_3px_0px_#111] transition-colors group-hover:bg-[#FFD60A]">
                <span className="font-display text-lg">방 만들기 / 코드 입장</span>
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
              className="brutal-card-interactive group flex flex-col justify-between rounded-2xl bg-[#FF4D4D] p-6 text-left text-white"
            >
              <div>
                <div className="mb-4 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border-2 border-black bg-[#FFD60A] px-2.5 py-1 text-xs font-black text-black shadow-[2px_2px_0px_#111]">
                    <Users className="h-3.5 w-3.5 stroke-[3]" />
                    OFFLINE 2P
                  </span>
                  <span className="rounded-lg border-2 border-black bg-white px-2 py-0.5 font-num text-xs font-black text-black">
                    즉시 시작
                  </span>
                </div>

                <h2 className="font-display text-3xl leading-tight sm:text-4xl">
                  한 기기 2인 대전
                </h2>
                <p className="mt-2 text-sm font-bold text-red-100 leading-relaxed">
                  오프라인 & 테스트용 로컬 대전! P1과 P2가 가림막 화면으로 번갈아 패를 선택해 대결합니다.
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between rounded-xl border-[3px] border-black bg-[#FFFDF7] px-4 py-2.5 text-black shadow-[3px_3px_0px_#111] transition-colors group-hover:bg-[#FFD60A]">
                <span className="font-display text-lg">로컬 2인전 시작</span>
                <span className="font-num text-xl font-black">→</span>
              </div>
            </button>
          </div>
        )}

        {/* ONLINE P2P LOBBY VIEW */}
        {subView === 'online' && (
          <div className="brutal-card w-full max-w-2xl rounded-2xl bg-[#FFFDF7] p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between border-b-[3px] border-black pb-3">
              <button
                type="button"
                onClick={handleBackToMain}
                className="brutal-btn flex items-center gap-1 rounded-lg bg-[#F4F1EA] px-3 py-1.5 text-xs font-black"
              >
                <ArrowLeft className="h-4 w-4 stroke-[3]" />
                뒤로
              </button>
              <div className="flex items-center gap-2">
                <Wifi className="h-5 w-5 stroke-[3] text-[#2563EB]" />
                <h2 className="font-display text-2xl">친구와 온라인 대전</h2>
              </div>
              <div className="w-14" />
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
                onChange={(e) => setMyName(e.target.value)}
                placeholder="닉네임을 입력하세요"
                className="w-full rounded-xl border-[3px] border-black bg-[#F4F1EA] px-4 py-2.5 text-base font-black text-black shadow-[3px_3px_0px_#111] outline-none focus:bg-white"
              />
            </div>

            {/* Error Alert */}
            {onlineError && (
              <div className="mb-5 rounded-xl border-[3px] border-black bg-[#FF4D4D] px-4 py-3 text-sm font-black text-white shadow-[3px_3px_0px_#111]">
                ⚠️ {onlineError}
              </div>
            )}

            {/* Waiting as Host */}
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
                {/* Create Room Box */}
                <div className="flex flex-col justify-between rounded-xl border-[3px] border-black bg-[#F4F1EA] p-4 shadow-[4px_4px_0px_#111]">
                  <div>
                    <span className="rounded border-2 border-black bg-[#2563EB] px-2 py-0.5 text-[11px] font-black text-white">
                      HOST
                    </span>
                    <h3 className="font-display mt-2 text-2xl">새 방 만들기</h3>
                    <p className="mt-1 text-xs font-bold text-neutral-700">
                      4자리 방 코드를 발급받고 친구를 초대합니다.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={onlineStatus !== 'idle'}
                    onClick={() => {
                      sound.playTokenPlace();
                      onCreateOnlineRoom(myName.trim() || '호스트');
                    }}
                    className="brutal-btn mt-5 w-full rounded-xl bg-[#2563EB] py-3 font-display text-lg text-white"
                  >
                    {onlineStatus === 'creating' ? '방 생성 중...' : '4자리 방 생성하기'}
                  </button>
                </div>

                {/* Join Room Box */}
                <div className="flex flex-col justify-between rounded-xl border-[3px] border-black bg-[#F4F1EA] p-4 shadow-[4px_4px_0px_#111]">
                  <div>
                    <span className="rounded border-2 border-black bg-[#FF4D4D] px-2 py-0.5 text-[11px] font-black text-white">
                      GUEST
                    </span>
                    <h3 className="font-display mt-2 text-2xl">방 코드로 입장</h3>
                    <p className="mt-1 text-xs font-bold text-neutral-700">
                      친구에게 받은 4자리 숫자를 입력하세요.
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
                    className={`brutal-btn mt-4 w-full rounded-xl py-3 font-display text-lg text-black ${
                      joinCode.length === 4 ? 'bg-[#FFD60A]' : 'bg-[#E5E0D5]'
                    }`}
                  >
                    {onlineStatus === 'joining' ? '연결 중...' : '방 입장하기!'}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* LOCAL 2P SETUP VIEW */}
        {subView === 'local' && (
          <div className="brutal-card w-full max-w-xl rounded-2xl bg-[#FFFDF7] p-5 sm:p-7">
            <div className="mb-5 flex items-center justify-between border-b-[3px] border-black pb-3">
              <button
                type="button"
                onClick={handleBackToMain}
                className="brutal-btn flex items-center gap-1 rounded-lg bg-[#F4F1EA] px-3 py-1.5 text-xs font-black"
              >
                <ArrowLeft className="h-4 w-4 stroke-[3]" />
                뒤로
              </button>
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 stroke-[3] text-[#FF4D4D]" />
                <h2 className="font-display text-2xl">한 기기 2인 대전</h2>
              </div>
              <div className="w-14" />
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

      {/* Bottom Game Guide & Settings Buttons */}
      <footer className="mt-4 flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setGuideOpen(true);
          }}
          className="brutal-btn inline-flex items-center gap-2 rounded-xl bg-[#FFFDF7] px-5 py-2.5 text-sm font-black text-black"
        >
          <HelpCircle className="h-4 w-4 stroke-[2.8]" />
          <span>게임 설명</span>
        </button>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            setSettingsOpen(true);
          }}
          className="brutal-btn inline-flex items-center gap-2 rounded-xl bg-[#FFD60A] px-5 py-2.5 text-sm font-black text-black"
        >
          <Settings className="h-4 w-4 stroke-[2.8]" />
          <span>설정</span>
        </button>
      </footer>

      {/* Settings Modal */}
      {settingsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => {
            sound.playClick();
            setSettingsOpen(false);
          }}
        >
          <div
            className="brutal-card w-full max-w-md rounded-2xl bg-[#F4F1EA] p-5 sm:p-6"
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
                }}
                className="brutal-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFDF7]"
                aria-label="닫기"
              >
                <X className="h-5 w-5 stroke-[3]" />
              </button>
            </div>

            <div className="space-y-3">
              {/* Sound Toggle */}
              <div className="flex items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <div>
                  <div className="text-sm font-black text-black">효과음 (SFX)</div>
                  <div className="text-xs font-bold text-neutral-600">타격음, 카드 뒤집기, 타이머 소리</div>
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

              {/* Screen Shake Toggle */}
              <div className="flex items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <div>
                  <div className="text-sm font-black text-black">화면 흔들림 연출</div>
                  <div className="text-xs font-bold text-neutral-600">강타 및 특수 증강 발동 시 타격감</div>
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

              {/* Auto Rematch Toggle */}
              <div className="flex items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <div>
                  <div className="text-sm font-black text-black">6초 자동 재시작</div>
                  <div className="text-xs font-bold text-neutral-600">매치 종료 후 6초 뒤 자동 리매치</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    onUpdateSettings({ autoRematchEnabled: !settings.autoRematchEnabled });
                  }}
                  className={`brutal-btn rounded-lg px-3.5 py-1.5 text-xs font-black ${
                    settings.autoRematchEnabled ? 'bg-[#22C55E] text-white' : 'bg-neutral-300 text-black'
                  }`}
                >
                  {settings.autoRematchEnabled ? '켜짐' : '꺼짐'}
                </button>
              </div>

              {/* Default Nickname */}
              <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
                <label className="mb-1.5 block text-xs font-black text-black">
                  온라인 대전 기본 닉네임
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={settings.defaultNickname}
                  onChange={(e) => {
                    const val = e.target.value;
                    onUpdateSettings({ defaultNickname: val });
                    setMyName(val);
                  }}
                  placeholder="도전자"
                  className="w-full rounded-lg border-2 border-black bg-[#F4F1EA] px-3 py-1.5 text-sm font-black outline-none focus:bg-white"
                />
              </div>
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
            className="brutal-card w-full max-w-lg rounded-2xl bg-[#F4F1EA] p-5 sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b-[3px] border-black pb-3">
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

            <div className="space-y-3 text-sm font-bold leading-relaxed text-neutral-800">
              <p className="rounded-xl border-2 border-black bg-[#FFD60A] p-3 text-black">
                매 2라운드마다 랜덤 증강 카드를 장착해 규칙을 뒤집어라! 친구와 WebRTC 실시간 대전 또는 한 기기 2인 대전을 즐겨보세요.
              </p>
              <ul className="space-y-2 rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <li>• <strong>기본 체력:</strong> 양쪽 모두 100으로 시작합니다.</li>
                <li>• <strong>기본 전투:</strong> 승리 시 피해량 20, 무승부 시 피해량 0입니다.</li>
                <li>• <strong>제한 시간:</strong> 라운드당 10초 안에 패를 선택해야 합니다.</li>
                <li>• <strong>증강 드래프트:</strong> 게임 시작 시(1R)와 이후 매 2라운드(3R, 5R…)마다 3장 중 1장을 선택해 장착합니다. (매치당 리롤 1회 가능)</li>
                <li>• <strong>4단계 등급:</strong> 일반 · 희귀 · 영웅 · 전설 등급이 있으며 라운드가 진행될수록 높은 등급이 잘 등장합니다.</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
