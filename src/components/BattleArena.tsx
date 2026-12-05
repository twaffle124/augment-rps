import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Lock,
  RotateCcw,
  RefreshCw,
  ShieldAlert,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  EyeOff,
} from 'lucide-react';
import { ALL_HANDS, HAND_META } from '../data/augments';
import { ROUND_TIMER_SECONDS, getRandomPlayableHand } from '../engine/gameLogic';
import {
  GameMode,
  HandType,
  MatchState,
  PlayerSlot,
} from '../types/game';
import { sound } from '../utils/sound';
import { HandIcon } from './HandIcon';
import { HealthBar } from './HealthBar';
import { AugmentModal } from './AugmentModal';
import { ComicPopupLayer } from './ComicPopupLayer';

interface BattleArenaProps {
  mode: GameMode;
  mySlot: PlayerSlot; // Online: 'p1' (Host) or 'p2' (Guest). Local: always 'p1' on left.
  roomCode: string | null;
  state: MatchState;
  opponentReadyNotice: boolean;
  disconnectedNotice: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenCodex: () => void;
  onExit: () => void;
  onPickAugment: (slot: PlayerSlot, augmentId: string) => void;
  onSelectHand: (slot: PlayerSlot, hand: HandType) => void;
  onLocalConfirmHandoff: () => void;
  onNextRound: () => void;
  onRematch: () => void;
  rematchRequested: boolean;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  mode,
  mySlot,
  roomCode,
  state,
  opponentReadyNotice,
  disconnectedNotice,
  muted,
  onToggleMute,
  onOpenCodex,
  onExit,
  onPickAugment,
  onSelectHand,
  onLocalConfirmHandoff,
  onNextRound,
  onRematch,
  rematchRequested,
}) => {
  // Determine Left & Right players (In online mode, YOU are always on the left!)
  const leftSlot: PlayerSlot = mode === 'online' ? mySlot : 'p1';
  const rightSlot: PlayerSlot = leftSlot === 'p1' ? 'p2' : 'p1';
  const leftPlayer = leftSlot === 'p1' ? state.p1 : state.p2;
  const rightPlayer = rightSlot === 'p1' ? state.p1 : state.p2;

  // Who is currently choosing in this browser tab?
  const activeChooserSlot: PlayerSlot = mode === 'online' ? mySlot : state.localTurn;
  const activeChooser = activeChooserSlot === 'p1' ? state.p1 : state.p2;
  const activeChooserChoice = activeChooserSlot === 'p1' ? state.p1Choice : state.p2Choice;

  // 10-second countdown timer for choosing phase
  const [timeLeft, setTimeLeft] = useState<number>(ROUND_TIMER_SECONDS);
  const autoPickedRef = useRef<string>('');

  // Screen shake trigger keyed by resolution round
  const [shakeClass, setShakeClass] = useState<string>('');
  const lastSoundRoundRef = useRef<number>(0);

  // Reset timer when entering choosing phase or switching local turn
  const timerKey = `${state.round}-${state.phase}-${state.localTurn}`;
  useEffect(() => {
    if (state.phase !== 'choosing') {
      setTimeLeft(ROUND_TIMER_SECONDS);
      return;
    }
    setTimeLeft(ROUND_TIMER_SECONDS);
    autoPickedRef.current = '';
  }, [timerKey, state.phase]);

  // Countdown tick effect
  useEffect(() => {
    if (state.phase !== 'choosing') return;
    if (activeChooserChoice !== null) return; // Already locked in!

    const interval = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = Math.max(0, +(prev - 0.1).toFixed(1));
        const prevWhole = Math.ceil(prev);
        const nextWhole = Math.ceil(next);
        if (nextWhole < prevWhole && nextWhole > 0 && nextWhole <= 5) {
          sound.playTick(nextWhole <= 3);
        }
        return next;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [state.phase, activeChooserChoice, timerKey]);

  // Auto-pick when timer hits 0
  useEffect(() => {
    if (state.phase !== 'choosing') return;
    if (activeChooserChoice !== null) return;
    if (timeLeft > 0) return;

    const lockKey = `${state.round}-${activeChooserSlot}`;
    if (autoPickedRef.current === lockKey) return;
    autoPickedRef.current = lockKey;

    const autoHand = getRandomPlayableHand(activeChooser.sealedHands);
    sound.playTokenPlace();
    onSelectHand(activeChooserSlot, autoHand);
  }, [
    timeLeft,
    state.phase,
    state.round,
    activeChooserSlot,
    activeChooserChoice,
    activeChooser.sealedHands,
    onSelectHand,
  ]);

  // Trigger audio + screen shake on round resolution reveal
  useEffect(() => {
    if (state.phase !== 'revealing' || !state.lastResolution) return;
    const res = state.lastResolution;
    if (lastSoundRoundRef.current === res.round) return;
    lastSoundRoundRef.current = res.round;

    sound.playCardFlip();

    const hitTimer = window.setTimeout(() => {
      if (res.shake === 'heavy') {
        setShakeClass('animate-shake-heavy');
      } else if (res.shake === 'light') {
        setShakeClass('animate-shake-light');
      }

      if (res.p1Blocked || res.p2Blocked) {
        sound.playShield();
      } else if (res.p1Crit || res.p2Crit) {
        sound.playCrit();
      } else if (res.winner === 'draw') {
        sound.playDraw();
        if (res.p1DamageTaken > 0 || res.p2DamageTaken > 0) {
          sound.playHit(false);
        }
      } else {
        sound.playHit(res.shake === 'heavy');
      }

      if (res.p1Heal > 0 || res.p2Heal > 0) {
        window.setTimeout(() => sound.playHeal(), 200);
      }
    }, 180);

    const clearShake = window.setTimeout(() => setShakeClass(''), 800);

    return () => {
      window.clearTimeout(hitTimer);
      window.clearTimeout(clearShake);
    };
  }, [state.phase, state.lastResolution]);

  // Victory / defeat sound on game over
  useEffect(() => {
    if (state.phase !== 'game_over') return;
    if (state.matchWinner === mySlot || (mode === 'local' && state.matchWinner !== 'draw')) {
      sound.playVictory();
    } else if (state.matchWinner === 'draw') {
      sound.playDraw();
    } else {
      sound.playDefeat();
    }
  }, [state.phase, state.matchWinner, mySlot, mode]);

  // Reset sound tracker on new match (round 1 draft)
  useEffect(() => {
    if (state.round === 1 && state.phase === 'augment_draft') {
      lastSoundRoundRef.current = 0;
    }
  }, [state.round, state.phase]);

  // Augment Bonus Badges to show directly on Hand Cards!
  const getHandCardBonusBadge = (playerAugments: string[], hand: HandType): string | null => {
    if (hand === 'rock' && playerAugments.includes('iron_fist')) return '+15 DMG';
    if (hand === 'scissors' && playerAugments.includes('razor_scissors')) return '+15 DMG';
    if (hand === 'paper' && playerAugments.includes('titan_palm')) return '+15 DMG';
    return null;
  };

  // Augment Draft Modal Props
  const showDraftModal = state.phase === 'augment_draft';
  const draftSlot: PlayerSlot = mode === 'online' ? mySlot : state.localTurn;
  const draftChoices = draftSlot === 'p1' ? state.p1DraftChoices : state.p2DraftChoices;
  const draftPicked = draftSlot === 'p1' ? state.p1DraftPicked : state.p2DraftPicked;
  const draftPlayer = draftSlot === 'p1' ? state.p1 : state.p2;

  const isReversed = state.reversalRounds > 0;
  const res = state.lastResolution;
  const leftRevealedHand =
    res && state.phase === 'revealing'
      ? leftSlot === 'p1'
        ? res.p1Hand
        : res.p2Hand
      : null;
  const rightRevealedHand =
    res && state.phase === 'revealing'
      ? rightSlot === 'p1'
        ? res.p1Hand
        : res.p2Hand
      : null;

  const leftLocked =
    mode === 'online'
      ? (leftSlot === 'p1' ? state.p1Choice : state.p2Choice) !== null
      : state.p1Choice !== null;
  const rightLocked =
    mode === 'online'
      ? opponentReadyNotice || (rightSlot === 'p1' ? state.p1Choice : state.p2Choice) !== null
      : state.p2Choice !== null;

  const timerPct = Math.max(0, Math.min(100, (timeLeft / ROUND_TIMER_SECONDS) * 100));
  const timerUrgent = timeLeft <= 3;

  return (
    <div
      className={`mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col px-3 py-3 sm:px-6 sm:py-5 ${shakeClass}`}
    >
      {/* Top Bar */}
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onExit();
            }}
            className="brutal-btn flex items-center gap-1 rounded-lg bg-[#FFFDF7] px-3 py-1.5 text-xs font-black"
          >
            <ArrowLeft className="h-4 w-4 stroke-[3]" />
            나가기
          </button>

          <div className="rounded-lg border-[3px] border-black bg-[#FFD60A] px-3 py-1 font-num text-sm font-black shadow-[3px_3px_0px_#111]">
            ROUND {state.round}
          </div>

          {mode === 'online' && roomCode && (
            <div className="rounded-lg border-2 border-black bg-[#2563EB] px-2.5 py-1 font-num text-xs font-black text-white shadow-[2px_2px_0px_#111]">
              ROOM #{roomCode}
            </div>
          )}
          {mode === 'local' && (
            <div className="rounded-lg border-2 border-black bg-[#FF4D4D] px-2.5 py-1 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
              로컬 2P
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenCodex();
            }}
            className="brutal-btn flex items-center gap-1 rounded-lg bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-black"
          >
            <BookOpen className="h-4 w-4 stroke-[2.5]" />
            <span className="hidden sm:inline">증강 도감</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="brutal-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFFDF7]"
            title={muted ? '효과음 켜기' : '효과음 끄기'}
          >
            {muted ? (
              <VolumeX className="h-4 w-4 stroke-[2.5] text-[#FF4D4D]" />
            ) : (
              <Volume2 className="h-4 w-4 stroke-[2.5]" />
            )}
          </button>
        </div>
      </header>

      {/* Disconnect Banner */}
      {disconnectedNotice && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-xl border-[3px] border-black bg-[#FF4D4D] px-4 py-3 text-white shadow-[4px_4px_0px_#111]">
          <div className="flex items-center gap-2 text-sm font-black">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>상대방과의 P2P 연결이 끊어졌습니다.</span>
          </div>
          <button
            type="button"
            onClick={onExit}
            className="brutal-btn rounded-lg bg-[#FFFDF7] px-3 py-1 text-xs font-black text-black"
          >
            홈으로
          </button>
        </div>
      )}

      {/* Gravity Reversal Alert Banner */}
      {isReversed && (
        <div className="stripe-reverse mb-3 rounded-xl border-[3px] border-black p-1 shadow-[4px_4px_0px_#111]">
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border-2 border-black bg-[#FFFDF7] px-3 py-1.5 text-center">
            <RefreshCw className="h-4 w-4 animate-spin stroke-[3] text-[#FF4D4D]" />
            <span className="font-display text-base text-[#FF4D4D] sm:text-lg">
              🌀 차원 역전 발동 중! ({state.reversalRounds}R 남음)
            </span>
            <span className="rounded border-2 border-black bg-[#FFD60A] px-2 py-0.5 text-xs font-black text-black">
              바위 &gt; 보 &gt; 가위 &gt; 바위
            </span>
          </div>
        </div>
      )}

      {/* Dual Player HUDs (HP + Status + Equipped Augments with Tooltips) */}
      <section className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <HealthBar
          player={leftPlayer}
          label={mode === 'online' ? 'YOU' : 'P1'}
          accentColor="blue"
          align="left"
          isActiveTurn={
            mode === 'local' &&
            state.phase === 'choosing' &&
            state.localTurn === 'p1'
          }
        />
        <HealthBar
          player={rightPlayer}
          label={mode === 'online' ? 'OPPONENT' : 'P2'}
          accentColor="red"
          align="right"
          isActiveTurn={
            mode === 'local' &&
            state.phase === 'choosing' &&
            state.localTurn === 'p2'
          }
        />
      </section>

      {/* Main Tabletop Duel Stage */}
      <main className="brutal-card relative flex flex-1 flex-col justify-between rounded-2xl bg-[#FFFDF7] p-4 sm:p-6">
        {/* Comic Floating Damage Popups */}
        {state.phase === 'revealing' && res && (
          <ComicPopupLayer popups={res.popups} leftSlot={leftSlot} />
        )}

        {/* LOCAL PASS-AND-PLAY PRIVACY HANDOFF SCREEN */}
        {(state.phase === 'local_handoff_draft' || state.phase === 'local_handoff_choose') && (
          <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
            <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border-[3px] border-black bg-[#FFD60A] shadow-[5px_5px_0px_#111]">
              <EyeOff className="h-10 w-10 stroke-[2.8]" />
            </div>
            <span className="rounded-lg border-2 border-black bg-[#2563EB] px-3 py-1 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
              {state.p1.name} 선택 완료! (비밀 유지 중)
            </span>
            <h2 className="font-display mt-4 text-3xl sm:text-4xl">
              기기를 <span className="text-[#FF4D4D]">{state.p2.name}</span>에게 넘겨주세요!
            </h2>
            <p className="mt-2 text-sm font-bold text-neutral-600">
              {state.phase === 'local_handoff_draft'
                ? '이제 P2가 증강 카드를 선택할 차례입니다.'
                : '이제 P2가 이번 라운드의 손을 선택할 차례입니다.'}
            </p>
            <button
              type="button"
              onClick={() => {
                sound.playCardFlip();
                onLocalConfirmHandoff();
              }}
              className="brutal-btn mt-6 rounded-xl bg-[#FF4D4D] px-8 py-3.5 font-display text-2xl text-white"
            >
              {state.p2.name} 준비 완료! 화면 열기 →
            </button>
          </div>
        )}

        {/* CHOOSING & REVEALING STAGE */}
        {(state.phase === 'choosing' || state.phase === 'revealing' || state.phase === 'augment_draft') && (
          <>
            {/* Top Stage Status / 10s Timer */}
            <div className="mb-4">
              {state.phase === 'choosing' ? (
                <div className="mx-auto max-w-lg">
                  <div className="mb-1.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Timer
                        className={`h-4 w-4 stroke-[3] ${
                          timerUrgent ? 'animate-bounce text-[#FF4D4D]' : 'text-black'
                        }`}
                      />
                      <span className="text-xs font-black sm:text-sm">
                        {mode === 'local'
                          ? `${activeChooser.name} 선택 시간`
                          : activeChooserChoice
                            ? '선택 완료! 상대방 대기 중...'
                            : '10초 안에 손을 선택하세요!'}
                      </span>
                    </div>
                    <span
                      className={`font-num rounded-md border-2 border-black px-2 py-0.5 text-sm font-black ${
                        timerUrgent ? 'bg-[#FF4D4D] text-white' : 'bg-[#FFD60A] text-black'
                      }`}
                    >
                      {Math.ceil(timeLeft)}s
                    </span>
                  </div>
                  <div className="h-4 w-full overflow-hidden rounded-full border-[2.5px] border-black bg-[#E5E0D5]">
                    <div
                      className={`h-full transition-all duration-100 ${
                        timerUrgent ? 'bg-[#FF4D4D]' : 'bg-[#FFD60A]'
                      }`}
                      style={{ width: `${timerPct}%` }}
                    />
                  </div>
                </div>
              ) : state.phase === 'revealing' && res ? (
                <div className="flex flex-col items-center text-center">
                  <div
                    className={`animate-stamp inline-block rounded-xl border-[3px] border-black px-5 py-1.5 font-display text-2xl shadow-[4px_4px_0px_#111] sm:text-3xl ${
                      res.winner === 'draw'
                        ? 'bg-[#FFD60A] text-black'
                        : res.winner === leftSlot
                          ? 'bg-[#2563EB] text-white'
                          : 'bg-[#FF4D4D] text-white'
                    }`}
                  >
                    {res.headline}
                  </div>
                </div>
              ) : null}
            </div>

            {/* Center Duel Card Slots (Left vs VS vs Right) */}
            <div className="my-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-6">
              {/* Left Card Slot */}
              <div className="flex flex-col items-center">
                {state.phase === 'revealing' && leftRevealedHand ? (
                  <div
                    className={`animate-card-flip brutal-card flex h-32 w-28 flex-col items-center justify-center rounded-2xl p-2 sm:h-48 sm:w-40 sm:p-3 ${
                      res?.winner === leftSlot
                        ? 'bg-[#FFD60A] ring-4 ring-[#2563EB]'
                        : 'bg-[#F4F1EA]'
                    }`}
                  >
                    <HandIcon hand={leftRevealedHand} size={68} className="sm:h-20 sm:w-20" />
                    <span className="font-display mt-1 text-lg text-black sm:mt-2 sm:text-xl">
                      {HAND_META[leftRevealedHand].label}
                    </span>
                  </div>
                ) : (
                  <div
                    className={`flex h-32 w-28 flex-col items-center justify-center rounded-2xl border-[3px] border-black p-2 text-center shadow-[4px_4px_0px_#111] sm:h-48 sm:w-40 sm:p-3 ${
                      leftLocked ? 'bg-[#2563EB] text-white' : 'border-dashed bg-[#F4F1EA] text-neutral-500'
                    }`}
                  >
                    {leftLocked ? (
                      <>
                        <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl border-2 border-black bg-[#FFD60A] text-xl text-black shadow-[2px_2px_0px_#111] sm:mb-2 sm:h-12 sm:w-12 sm:text-2xl">
                          ✓
                        </div>
                        <span className="font-display text-base sm:text-lg">선택 완료!</span>
                        <span className="mt-0.5 text-[10px] font-bold text-blue-100 sm:text-[11px]">
                          동시 공개 대기
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-num text-2xl font-black opacity-40 sm:text-3xl">?</span>
                        <span className="mt-1 max-w-full truncate text-xs font-black">{leftPlayer.name}</span>
                        <span className="text-[10px] font-bold sm:text-[11px]">선택 대기 중</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Center VS Medallion */}
              <div className="flex flex-col items-center gap-1.5 sm:gap-2">
                <div className="flex h-12 w-12 -rotate-6 items-center justify-center rounded-full border-[3px] border-black bg-[#FFD60A] font-display text-xl text-black shadow-[4px_4px_0px_#111] sm:h-16 sm:w-16 sm:text-3xl">
                  VS
                </div>
                <span className="rounded border-2 border-black bg-[#F4F1EA] px-1.5 py-0.5 text-[9px] font-black text-neutral-700 sm:px-2 sm:text-[10px]">
                  {isReversed ? '역전 상성!' : '가위>보>바위'}
                </span>
              </div>

              {/* Right Card Slot */}
              <div className="flex flex-col items-center">
                {state.phase === 'revealing' && rightRevealedHand ? (
                  <div
                    className={`animate-card-flip brutal-card flex h-32 w-28 flex-col items-center justify-center rounded-2xl p-2 sm:h-48 sm:w-40 sm:p-3 ${
                      res?.winner === rightSlot
                        ? 'bg-[#FFD60A] ring-4 ring-[#FF4D4D]'
                        : 'bg-[#F4F1EA]'
                    }`}
                  >
                    <HandIcon hand={rightRevealedHand} size={68} className="sm:h-20 sm:w-20" />
                    <span className="font-display mt-1 text-lg text-black sm:mt-2 sm:text-xl">
                      {HAND_META[rightRevealedHand].label}
                    </span>
                  </div>
                ) : (
                  <div
                    className={`flex h-32 w-28 flex-col items-center justify-center rounded-2xl border-[3px] border-black p-2 text-center shadow-[4px_4px_0px_#111] sm:h-48 sm:w-40 sm:p-3 ${
                      rightLocked ? 'bg-[#FF4D4D] text-white' : 'border-dashed bg-[#F4F1EA] text-neutral-500'
                    }`}
                  >
                    {rightLocked ? (
                      <>
                        <div className="mb-1 flex h-10 w-10 items-center justify-center rounded-xl border-2 border-black bg-[#FFD60A] text-xl text-black shadow-[2px_2px_0px_#111] sm:mb-2 sm:h-12 sm:w-12 sm:text-2xl">
                          🃏
                        </div>
                        <span className="font-display text-base sm:text-lg">선택 완료!</span>
                        <span className="mt-0.5 text-[10px] font-bold text-red-100 sm:text-[11px]">
                          비밀 카드 세트
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="font-num text-2xl font-black opacity-40 sm:text-3xl">?</span>
                        <span className="mt-1 max-w-full truncate text-xs font-black">{rightPlayer.name}</span>
                        <span className="text-[10px] font-bold sm:text-[11px]">고민 중...</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Controls: Hand Deck (Choosing) OR Combat Breakdown + Next Round (Revealing) */}
            <div className="mt-4 border-t-[3px] border-black pt-4">
              {state.phase === 'choosing' && (
                <div>
                  <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md border-2 border-black px-2.5 py-0.5 text-xs font-black text-white shadow-[2px_2px_0px_#111] ${
                          activeChooserSlot === 'p1' ? 'bg-[#2563EB]' : 'bg-[#FF4D4D]'
                        }`}
                      >
                        {activeChooser.name}의 패 선택
                      </span>
                      {activeChooser.sealedHands.length > 0 && (
                        <span className="rounded-md border-2 border-black bg-[#111111] px-2 py-0.5 text-xs font-black text-[#FFD60A]">
                          🔒 일부 손이 봉인되었습니다!
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-neutral-600">
                      기본 승리 피해 20 · 무승부 0
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-3 sm:gap-4">
                    {ALL_HANDS.map((hand) => {
                      const meta = HAND_META[hand];
                      const isSealed = activeChooser.sealedHands.includes(hand);
                      const isSelected = activeChooserChoice === hand;
                      const isDisabled = isSealed || activeChooserChoice !== null;
                      const bonusBadge = getHandCardBonusBadge(activeChooser.augments, hand);

                      return (
                        <button
                          key={hand}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            sound.playTokenPlace();
                            onSelectHand(activeChooserSlot, hand);
                          }}
                          className={`brutal-card-interactive relative flex flex-col items-center justify-center rounded-2xl px-2 py-4 sm:py-5 ${
                            isSealed
                              ? 'bg-neutral-300'
                              : isSelected
                                ? 'bg-[#FFD60A] ring-4 ring-black'
                                : 'bg-[#F4F1EA] hover:bg-[#FFF3B0]'
                          }`}
                        >
                          {/* Augment Bonus Sticker */}
                          {bonusBadge && !isSealed && (
                            <span className="absolute -top-2.5 right-2 rotate-3 rounded-md border-2 border-black bg-[#FF4D4D] px-2 py-0.5 font-num text-[10px] font-black text-white shadow-[2px_2px_0px_#111] sm:text-xs">
                              {bonusBadge}
                            </span>
                          )}

                          <HandIcon hand={hand} size={64} className={isSealed ? 'opacity-30 grayscale' : ''} />
                          <span className="font-display mt-2 text-xl text-black sm:text-2xl">
                            {meta.label}
                          </span>
                          <span className="font-num text-[10px] font-black tracking-wider text-neutral-500">
                            {meta.enLabel}
                          </span>

                          {/* Sealed Padlock Overlay */}
                          {isSealed && (
                            <div className="absolute inset-0 flex flex-col items-center justify-center rounded-2xl bg-black/55 text-white">
                              <Lock className="h-8 w-8 stroke-[3] text-[#FFD60A]" />
                              <span className="mt-1 rounded border-2 border-black bg-[#FF4D4D] px-2 py-0.5 text-xs font-black">
                                봉인됨!
                              </span>
                            </div>
                          )}

                          {isSelected && (
                            <div className="absolute -bottom-2.5 rounded-md border-2 border-black bg-black px-2.5 py-0.5 text-[11px] font-black text-[#FFD60A]">
                              LOCKED!
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {state.phase === 'revealing' && res && (
                <div className="flex flex-col items-center gap-3">
                  {/* Combat Breakdown Chips */}
                  <div className="flex flex-wrap items-center justify-center gap-1.5">
                    {res.breakdown.map((item, idx) => {
                      const chipColor =
                        item.accent === 'red'
                          ? 'bg-[#FF4D4D] text-white'
                          : item.accent === 'blue'
                            ? 'bg-[#2563EB] text-white'
                            : item.accent === 'green'
                              ? 'bg-[#22C55E] text-white'
                              : item.accent === 'purple'
                                ? 'bg-[#C4B5FD] text-black'
                                : 'bg-[#FFD60A] text-black';
                      return (
                        <span
                          key={idx}
                          className={`inline-flex items-center gap-1 rounded-lg border-2 border-black px-2.5 py-1 text-xs font-black shadow-[2px_2px_0px_#111] ${chipColor}`}
                        >
                          <span>{item.label}</span>
                          <span className="rounded bg-black/15 px-1 font-num">{item.value}</span>
                        </span>
                      );
                    })}
                  </div>

                  {/* Next Round Button (Local or Online Host) */}
                  {(mode === 'local' || mySlot === 'p1') ? (
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        onNextRound();
                      }}
                      className="brutal-btn mt-1 rounded-xl bg-black px-8 py-3 font-display text-xl text-[#FFD60A]"
                    >
                      {res.matchWinner
                        ? '최종 결과 보기 →'
                        : `다음 라운드 (ROUND ${state.round + 1}) →`}
                    </button>
                  ) : (
                    <div className="rounded-xl border-2 border-black bg-[#F4F1EA] px-5 py-2 text-xs font-black text-neutral-700">
                      잠시 후 다음 라운드로 넘어갑니다...
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* GAME OVER STAGE */}
        {state.phase === 'game_over' && (
          <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
            <div className="animate-stamp mb-4 flex h-24 w-24 items-center justify-center rounded-2xl border-[4px] border-black bg-[#FFD60A] shadow-[6px_6px_0px_#111]">
              <Trophy className="h-12 w-12 stroke-[2.8] text-black" />
            </div>

            <span className="rounded-lg border-2 border-black bg-black px-3 py-1 font-num text-xs font-black tracking-widest text-[#FFD60A]">
              MATCH FINISHED · {state.round} ROUNDS
            </span>

            <h2 className="font-display mt-3 text-4xl sm:text-6xl">
              {state.matchWinner === 'draw'
                ? '무승부! 동귀어진!'
                : state.matchWinner === 'p1'
                  ? `${state.p1.name} 승리!!`
                  : `${state.p2.name} 승리!!`}
            </h2>

            <p className="mt-2 text-sm font-bold text-neutral-700">
              {mode === 'online'
                ? state.matchWinner === mySlot
                  ? '축하합니다! 완벽한 증강 시너지로 승리했습니다!'
                  : state.matchWinner === 'draw'
                    ? '두 사람 모두 동시에 쓰러졌습니다! 한 판 더?'
                    : '아쉬운 패배! 다음 판에는 더 강한 증강으로 복수하세요!'
                : '치열한 명승부였습니다! 바로 리매치에 도전해 보세요!'}
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={mode === 'online' && rematchRequested && mySlot === 'p2'}
                onClick={() => {
                  sound.playAugmentPick('gold');
                  onRematch();
                }}
                className="brutal-btn flex items-center gap-2 rounded-xl bg-[#FFD60A] px-7 py-3.5 font-display text-2xl text-black"
              >
                <RotateCcw className="h-5 w-5 stroke-[3]" />
                {mode === 'online' && rematchRequested
                  ? '리매치 요청 전송됨...'
                  : '다시 대결하기!'}
              </button>

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onExit();
                }}
                className="brutal-btn rounded-xl bg-[#FFFDF7] px-6 py-3.5 font-display text-xl text-black"
              >
                메인 화면으로
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Augment Draft Modal Overlay */}
      {showDraftModal && (
        <AugmentModal
          round={state.round}
          pickerName={draftPlayer.name}
          pickerAccent={draftSlot === 'p1' ? 'blue' : 'red'}
          choices={draftChoices}
          pickedId={draftPicked}
          waitingForOpponent={mode === 'online' && draftPicked !== null}
          onSelect={(augId) => onPickAugment(draftSlot, augId)}
        />
      )}
    </div>
  );
};
