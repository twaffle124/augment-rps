import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookOpen,
  EyeOff,
  Megaphone,
  RotateCcw,
  ShieldAlert,
  Swords,
  Timer,
  Trophy,
} from 'lucide-react';
import { ALL_HANDS, HAND_META } from '../data/augments';
import { BG_MAP } from '../data/backgrounds';
import { DEFAULT_EMOTE_IDS, EMOTE_MAP } from '../data/emotes';
import { getTierByRating } from '../data/tiers';
import { MAX_ROUNDS, ROUND_TIMER_SECONDS, getRandomPlayableHand } from '../engine/gameLogic';
import {
  BgId,
  FlashEventBanner,
  GameMode,
  GameSettings,
  HandType,
  MatchRewardResult,
  MatchState,
  PlayerSlot,
} from '../types/game';
import { sound } from '../utils/sound';
import { HandIcon } from './HandIcon';
import { CoinIcon } from './CoinIcon';
import { EmotePicker } from './EmotePicker';
import { HealthBar } from './HealthBar';
import { AugmentModal } from './AugmentModal';
import { AugmentBadge } from './AugmentBadge';
import { ComicPopupLayer } from './ComicPopupLayer';

interface BattleArenaProps {
  mode: GameMode;
  mySlot: PlayerSlot;
  roomCode: string | null;
  state: MatchState;
  settings: GameSettings;
  equippedBg?: BgId;
  opponentReadyNotice: boolean;
  disconnectedNotice: boolean;
  matchReward: MatchRewardResult | null;
  rewardLoading: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onOpenCodex: () => void;
  onExit: () => void;
  onForfeitExit: () => void;
  onRetryReconnect?: () => void;
  onPickAugment: (slot: PlayerSlot, augmentId: string, isTimeout?: boolean) => void;
  onRerollAugment: (slot: PlayerSlot) => void;
  onSendBluff: (slot: PlayerSlot, hand: HandType) => void;
  onSelectHand: (slot: PlayerSlot, hand: HandType) => void;
  onLocalConfirmHandoff: () => void;
  onNextRound: () => void;
  onRematch: () => void;
  onNewRandomMatch: () => void;
  myRematchReady: boolean;
  opponentRematchReady: boolean;
  equippedEmotes?: string[];
  onSendEmote?: (slot: PlayerSlot, emoteId: string) => void;
  activeEmoteEvent?: { slot: PlayerSlot; emoteId: string; key: number } | null;
}

export const BattleArena: React.FC<BattleArenaProps> = ({
  mode,
  mySlot,
  roomCode,
  state,
  settings,
  equippedBg = 'default_cream',
  opponentReadyNotice,
  disconnectedNotice,
  matchReward,
  rewardLoading,
  onOpenCodex,
  onExit,
  onForfeitExit,
  onRetryReconnect,
  onPickAugment,
  onRerollAugment,
  onSendBluff,
  onSelectHand,
  onLocalConfirmHandoff,
  onNextRound,
  onRematch,
  onNewRandomMatch,
  myRematchReady,
  opponentRematchReady,
  equippedEmotes = DEFAULT_EMOTE_IDS,
  onSendEmote,
  activeEmoteEvent,
}) => {
  const isRemoteLike = mode !== 'local';
  const isRandomMatch = mode === 'random' || mode === 'ai_random';
  const [confirmForfeit, setConfirmForfeit] = useState(false);
  const leftSlot: PlayerSlot = isRemoteLike ? mySlot : 'p1';
  const rightSlot: PlayerSlot = leftSlot === 'p1' ? 'p2' : 'p1';
  const leftPlayer = leftSlot === 'p1' ? state.p1 : state.p2;
  const rightPlayer = rightSlot === 'p1' ? state.p1 : state.p2;

  const stageBgOwner = state.stageBgOwner ?? null;
  const winnerBgId: BgId | null = stageBgOwner
    ? stageBgOwner === 'p1'
      ? (state.p1.bgId ?? 'default_cream')
      : (state.p2.bgId ?? 'default_cream')
    : null;
  const leftBgId: BgId = leftPlayer.bgId ?? equippedBg;
  const rightBgId: BgId = rightPlayer.bgId ?? 'default_cream';
  const stageBgId: BgId = winnerBgId ?? leftPlayer.bgId ?? equippedBg;
  const bgDef = BG_MAP[stageBgId];
  const isDarkBg = Boolean(bgDef?.isDark);
  const stageBgClass = bgDef?.cssClass ?? 'bg-theme-default_cream';

  const activeChooserSlot: PlayerSlot = isRemoteLike ? mySlot : state.localTurn;
  const activeChooser = activeChooserSlot === 'p1' ? state.p1 : state.p2;
  const activeOpponent = activeChooserSlot === 'p1' ? state.p2 : state.p1;
  const activeChooserChoice = activeChooserSlot === 'p1' ? state.p1Choice : state.p2Choice;

  const mySentBluff = activeChooserSlot === 'p1' ? state.p1Bluff : state.p2Bluff;
  const incomingBluff = activeChooserSlot === 'p1' ? state.p2Bluff : state.p1Bluff;

  const [timeLeft, setTimeLeft] = useState<number>(ROUND_TIMER_SECONDS);
  const chooseDeadlineRef = useRef<number>(Date.now() + ROUND_TIMER_SECONDS * 1000);
  const prevChooseWholeRef = useRef<number>(ROUND_TIMER_SECONDS);
  const autoPickedRef = useRef<string>('');
  const [shakeClass, setShakeClass] = useState<string>('');
  const [activeFlash, setActiveFlash] = useState<FlashEventBanner | null>(null);
  const lastSoundKeyRef = useRef<string>('');
  const lastDraftNoticeRef = useRef<string | null>(null);
  const [showMatchIntro, setShowMatchIntro] = useState<boolean>(false);
  const seenIntroTokenRef = useRef<string>('');
  const seenPromoTokenRef = useRef<string>('');
  const [emoteOpen, setEmoteOpen] = useState<boolean>(false);
  const [emoteMuted, setEmoteMuted] = useState<boolean>(false);
  const [augmentsExpanded, setAugmentsExpanded] = useState<boolean>(false);
  const [emoteCooldownUntil, setEmoteCooldownUntil] = useState<number>(0);
  const [emoteNow, setEmoteNow] = useState<number>(() => Date.now());
  const [bubbleBySlot, setBubbleBySlot] = useState<{
    p1: { emoteId: string; key: number } | null;
    p2: { emoteId: string; key: number } | null;
  }>({ p1: null, p2: null });

  useEffect(() => {
    if (!activeEmoteEvent) return;
    if (emoteMuted && activeEmoteEvent.slot !== leftSlot) return;
    const { slot, emoteId, key } = activeEmoteEvent;
    setBubbleBySlot((prev) => ({ ...prev, [slot]: { emoteId, key } }));
    const timer = window.setTimeout(() => {
      setBubbleBySlot((prev) => (prev[slot]?.key === key ? { ...prev, [slot]: null } : prev));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [activeEmoteEvent, emoteMuted, leftSlot]);

  useEffect(() => {
    if (emoteCooldownUntil <= Date.now()) return;
    const id = window.setInterval(() => {
      setEmoteNow(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [emoteCooldownUntil]);

  const emoteCooldownSec = Math.max(0, Math.ceil((emoteCooldownUntil - emoteNow) / 1000));

  const handleTriggerEmote = (emoteId: string) => {
    if (!onSendEmote || Date.now() < emoteCooldownUntil) return;
    onSendEmote(leftSlot, emoteId);
    setEmoteCooldownUntil(Date.now() + 3000);
    setEmoteNow(Date.now());
  };

  const renderEmotePicker = (popoverAlign: 'left' | 'right' | 'center' = 'left') => {
    if (!isRemoteLike || !onSendEmote) return null;
    return (
      <EmotePicker
        equippedEmotes={equippedEmotes}
        open={emoteOpen}
        onToggleOpen={() => {
          setEmoteNow(Date.now());
          setEmoteOpen((prev) => !prev);
        }}
        onClose={() => setEmoteOpen(false)}
        cooldownSec={emoteCooldownSec}
        muted={emoteMuted}
        onToggleMute={() => setEmoteMuted((prev) => !prev)}
        onSelectEmote={handleTriggerEmote}
        popoverAlign={popoverAlign}
      />
    );
  };

  // Online/Ranked VS matchup intro (excluded in local 2P mode)
  useEffect(() => {
    if (!isRemoteLike) {
      setShowMatchIntro(false);
      return;
    }
    const introKey = `${mode}:${state.roomToken || 'remote'}`;
    if (seenIntroTokenRef.current === introKey) return;
    if (state.round > 1 || state.phase === 'game_over') {
      seenIntroTokenRef.current = introKey;
      return;
    }
    seenIntroTokenRef.current = introKey;
    setShowMatchIntro(true);
    sound.playDramaticEvent();
    const timer = window.setTimeout(() => {
      setShowMatchIntro(false);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [isRemoteLike, mode, state.roomToken, state.round, state.phase]);

  const promotedInfo = (() => {
    if (!isRandomMatch || !matchReward || matchReward.rating_delta <= 0) return null;
    const prevRating = Math.max(0, matchReward.new_rating - matchReward.rating_delta);
    const prevTier = getTierByRating(prevRating);
    const newTier = getTierByRating(matchReward.new_rating);
    if (newTier.minRating > prevTier.minRating) {
      return { prevTier, newTier };
    }
    return null;
  })();

  useEffect(() => {
    if (!promotedInfo) return;
    const promoKey = `${state.roomToken || 'match'}:${promotedInfo.newTier.id}`;
    if (seenPromoTokenRef.current === promoKey) return;
    seenPromoTokenRef.current = promoKey;
    sound.playAugmentPick('legendary');
  }, [promotedInfo, state.roomToken]);

  const mjpStep = state.mjpState?.step ?? 0;
  const timerKey = `${state.round}-${mjpStep}-${state.phase}-${state.localTurn}`;

  useEffect(() => {
    if (state.phase !== 'choosing') {
      setTimeLeft(ROUND_TIMER_SECONDS);
      return;
    }
    chooseDeadlineRef.current = Date.now() + ROUND_TIMER_SECONDS * 1000;
    prevChooseWholeRef.current = ROUND_TIMER_SECONDS;
    setTimeLeft(ROUND_TIMER_SECONDS);
    autoPickedRef.current = '';
  }, [timerKey, state.phase]);

  useEffect(() => {
    if (state.phase !== 'choosing') return;
    if (activeChooserChoice !== null) return;

    const syncChooseTimer = () => {
      const next = Math.max(0, +((chooseDeadlineRef.current - Date.now()) / 1000).toFixed(1));
      const nextWhole = Math.ceil(next);
      if (nextWhole < prevChooseWholeRef.current && nextWhole > 0 && nextWhole <= 5) {
        sound.playTick(nextWhole <= 3);
      }
      prevChooseWholeRef.current = nextWhole;
      setTimeLeft(next);
    };

    const interval = window.setInterval(syncChooseTimer, 100);
    const handleResume = () => {
      if (document.visibilityState === 'visible' || document.hasFocus()) {
        syncChooseTimer();
      }
    };
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, [state.phase, activeChooserChoice, timerKey]);

  useEffect(() => {
    if (state.phase !== 'choosing') return;
    if (activeChooserChoice !== null) return;
    if (timeLeft > 0) return;

    const lockKey = `${state.round}-${mjpStep}-${activeChooserSlot}`;
    if (autoPickedRef.current === lockKey) return;
    autoPickedRef.current = lockKey;

    const autoHand = getRandomPlayableHand();
    sound.playTokenPlace();
    onSelectHand(activeChooserSlot, autoHand);
  }, [
    timeLeft,
    state.phase,
    state.round,
    mjpStep,
    activeChooserSlot,
    activeChooserChoice,
    onSelectHand,
  ]);

  // Trigger dramatic flash banner & sound when Thief steals an augment after draft
  useEffect(() => {
    if (state.phase === 'choosing' && state.draftNotice && state.draftNotice !== lastDraftNoticeRef.current) {
      lastDraftNoticeRef.current = state.draftNotice;
      sound.playDramaticEvent();
      if (settings.shakeEnabled) {
        setShakeClass('animate-shake-heavy');
      }
      const notice = state.draftNotice;
      const isThief = notice.includes('🦝');
      const isAlchemy = notice.includes('⚗️');
      const isBloodPact = notice.includes('🩸');
      const isFairPlay = notice.includes('⚖️');
      const flashMeta = isThief
        ? { icon: '🦝', title: '증강 도둑!!', theme: 'rainbow' as const }
        : isAlchemy
          ? { icon: '⚗️', title: '연금술 발동!!', theme: 'purple' as const }
          : isBloodPact
            ? { icon: '🩸', title: '피의 계약!!', theme: 'red' as const }
            : isFairPlay
              ? { icon: '⚖️', title: '정정당당!!', theme: 'gold' as const }
              : { icon: '✨', title: '특수 증강 발동!!', theme: 'gold' as const };
      setActiveFlash({
        icon: flashMeta.icon,
        title: flashMeta.title,
        subtitle: notice.replace(/^(🦝|⚗️|🩸|⚖️)\s*/, ''),
        theme: flashMeta.theme,
      });
      const t1 = window.setTimeout(() => setShakeClass(''), 650);
      const t2 = window.setTimeout(() => setActiveFlash(null), 1600);
      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
      };
    }
    if (!state.draftNotice) {
      lastDraftNoticeRef.current = null;
    }
  }, [state.phase, state.draftNotice]);

  // PC keyboard shortcuts: 1 (바위), 2 (가위), 3 (보) during choosing phase
  useEffect(() => {
    if (state.phase !== 'choosing' || activeChooserChoice !== null || disconnectedNotice) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      let hand: HandType | null = null;
      if (e.key === '1') hand = 'rock';
      else if (e.key === '2') hand = 'scissors';
      else if (e.key === '3') hand = 'paper';

      if (hand) {
        e.preventDefault();
        sound.playTokenPlace();
        onSelectHand(activeChooserSlot, hand);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [state.phase, activeChooserChoice, activeChooserSlot, disconnectedNotice, onSelectHand]);

  // PC keyboard shortcuts: Enter / Space to advance local handoff, reveal, or rematch on game_over
  useEffect(() => {
    const isLocalHandoff =
      state.phase === 'local_handoff_draft' || state.phase === 'local_handoff_choose';
    const isLocalReveal = mode === 'local' && state.phase === 'revealing';
    const canRematchKey =
      state.phase === 'game_over' &&
      !disconnectedNotice &&
      !(mode === 'online' && myRematchReady);
    if (!isLocalHandoff && !isLocalReveal && !canRematchKey) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      e.preventDefault();
      if (isLocalHandoff) {
        sound.playCardFlip();
        onLocalConfirmHandoff();
      } else if (isLocalReveal) {
        sound.playClick();
        onNextRound();
      } else if (canRematchKey) {
        sound.playAugmentPick('epic');
        if (isRandomMatch) onNewRandomMatch();
        else onRematch();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    mode,
    isRandomMatch,
    state.phase,
    disconnectedNotice,
    myRematchReady,
    onLocalConfirmHandoff,
    onNextRound,
    onRematch,
    onNewRandomMatch,
  ]);

  useEffect(() => {
    if (state.phase !== 'revealing' || !state.lastResolution) return;
    const res = state.lastResolution;
    const soundKey = `${res.round}-${res.nextMjpState?.step ?? 0}-${res.mjpTriggered}-${res.mjpContinued}-${res.mjpFinished}`;
    if (lastSoundKeyRef.current === soundKey) return;
    lastSoundKeyRef.current = soundKey;

    sound.playCardFlip();

    const hitTimer = window.setTimeout(() => {
      if (settings.shakeEnabled) {
        if (res.shake === 'heavy') {
          setShakeClass('animate-shake-heavy');
        } else if (res.shake === 'light') {
          setShakeClass('animate-shake-light');
        }
      }

      if (res.flashEvent) {
        setActiveFlash(res.flashEvent);
        sound.playDramaticEvent();
      } else if (res.mjpTriggered || res.mjpContinued) {
        sound.playShield();
      } else if (res.p1ShieldCapped || res.p2ShieldCapped) {
        sound.playShield();
        sound.playHit(false);
      } else if (res.p1Lucky || res.p2Lucky) {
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
    const clearFlash = window.setTimeout(() => setActiveFlash(null), 1750);

    return () => {
      window.clearTimeout(hitTimer);
      window.clearTimeout(clearShake);
      window.clearTimeout(clearFlash);
    };
  }, [state.phase, state.lastResolution]);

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

  useEffect(() => {
    if (state.round === 1 && state.phase === 'augment_draft') {
      lastSoundKeyRef.current = '';
    }
  }, [state.round, state.phase]);

  // Keep mobile screen awake during active battle using Wake Lock API
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    let cancelled = false;

    const requestWakeLock = async () => {
      try {
        const nav = navigator as Navigator & {
          wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        if (!nav.wakeLock || cancelled) return;
        sentinel = await nav.wakeLock.request('screen');
      } catch {
        // ignore if unsupported or battery saver blocks it
      }
    };

    requestWakeLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        requestWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      sentinel?.release().catch(() => {});
    };
  }, []);

  const getHandCardBonusBadge = (player: typeof activeChooser, hand: HandType): string | null => {
    if ((state.fairPlayRoundsLeft ?? 0) > 0) return null;
    const commonMult = player.augments.includes('solid_basics') ? 1.5 : 1;
    const scaleCommon = (n: number) => Math.round(n * commonMult);
    let totalBonus = 0;
    if (hand === 'rock' && player.augments.includes('stronger_rock')) totalBonus += scaleCommon(10);
    if (hand === 'scissors' && player.augments.includes('stronger_scissors')) totalBonus += scaleCommon(10);
    if (hand === 'paper' && player.augments.includes('stronger_paper')) totalBonus += scaleCommon(10);
    if (player.augments.includes('mind_games') && mySentBluff === hand) totalBonus += scaleCommon(8);
    if (player.augments.includes('power_scouter')) {
      const maxCount = Math.max(oppHist.rock, oppHist.scissors, oppHist.paper);
      if (maxCount > 0) {
        const mostUsed = ALL_HANDS.filter((h) => oppHist[h] === maxCount);
        if (mostUsed.includes(HAND_META[hand].beats)) {
          totalBonus += scaleCommon(7);
        }
      }
    }
    if (player.augments.includes('play_it_again') && player.lastWonHand === hand) {
      totalBonus += 15;
    }
    if (player.augments.includes('flexible_mind') && player.lastHand !== null && player.lastHand !== hand) {
      totalBonus += scaleCommon(6);
    }
    const oppForHand = player.slot === 'p1' ? state.p2 : state.p1;
    if (player.augments.includes('copycat') && oppForHand.lastHand === hand) {
      totalBonus += 10;
    }
    return totalBonus > 0 ? `+${totalBonus}` : null;
  };

  const showDraftModal = state.phase === 'augment_draft' && !disconnectedNotice && !showMatchIntro;
  const draftSlot: PlayerSlot = isRemoteLike ? mySlot : state.localTurn;
  const draftChoices = draftSlot === 'p1' ? state.p1DraftChoices : state.p2DraftChoices;
  const draftPicked = draftSlot === 'p1' ? state.p1DraftPicked : state.p2DraftPicked;
  const draftPlayer = draftSlot === 'p1' ? state.p1 : state.p2;

  const isMjpActive = Boolean(state.mjpState?.active);
  const mjpAttackerName =
    state.mjpState?.attacker === 'p1' ? state.p1.name : state.p2.name;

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
    isRemoteLike
      ? (leftSlot === 'p1' ? state.p1Choice : state.p2Choice) !== null
      : state.p1Choice !== null;
  const rightLocked =
    isRemoteLike
      ? opponentReadyNotice || (rightSlot === 'p1' ? state.p1Choice : state.p2Choice) !== null
      : state.p2Choice !== null;

  const timerPct = Math.max(0, Math.min(100, (timeLeft / ROUND_TIMER_SECONDS) * 100));
  const timerUrgent = timeLeft <= 3;

  // Power Scouter stats for activeChooser viewing activeOpponent
  const hasScouter = activeChooser.augments.includes('power_scouter');
  const oppHist = activeOpponent.handHistory;
  const oppTotalHands = oppHist.rock + oppHist.scissors + oppHist.paper;
  const pct = (count: number) =>
    oppTotalHands > 0 ? Math.round((count / oppTotalHands) * 100) : 0;

  const hasMindGames = activeChooser.augments.includes('mind_games');
  const boredDrawsMax = Math.max(
    state.p1.augments.includes('bored_quit') ? (state.p1.boredDraws ?? 0) : 0,
    state.p2.augments.includes('bored_quit') ? (state.p2.boredDraws ?? 0) : 0,
  );

  return (
    <div
      className={`mx-auto flex min-h-[100dvh] w-full max-w-5xl flex-col px-2.5 py-2 sm:px-6 sm:py-5 ${shakeClass}`}
    >
      {/* Top Bar (keep Augment Codex pinned top-right on mobile even when badges wrap) */}
      <header className="mb-2 flex items-start justify-between gap-2 sm:mb-3">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              if (!isRemoteLike || state.phase === 'game_over') {
                onExit();
              } else {
                setConfirmForfeit(true);
              }
            }}
            className="brutal-btn flex items-center gap-1 rounded-lg bg-[#FFFDF7] px-3 py-1.5 text-xs font-black text-black"
          >
            <ArrowLeft className="h-4 w-4 stroke-[3]" />
            나가기
          </button>

          <div className="rounded-lg border-[3px] border-black bg-[#FFD60A] px-3 py-1 font-num text-sm font-black shadow-[3px_3px_0px_#111]">
            ROUND {state.round}
          </div>

          {isRandomMatch && (
            <div className="rounded-lg border-2 border-black bg-black px-2.5 py-1 text-xs font-black text-[#FFD60A] shadow-[2px_2px_0px_#111]">
              🌐 랭크전
            </div>
          )}
          {mode === 'online' && roomCode && (
            <div className="rounded-lg border-2 border-black bg-[#2563EB] px-2.5 py-1 font-num text-xs font-black text-white shadow-[2px_2px_0px_#111]">
              ROOM #{roomCode}
            </div>
          )}
          {mode === 'local' && (
            <div className="rounded-lg border-2 border-black bg-[#FF4D4D] px-2.5 py-1 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
              오프라인
            </div>
          )}

          {boredDrawsMax > 0 && (
            <div className="rounded-lg border-2 border-black bg-[#9333EA] px-2.5 py-1 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
              😑 연속 무승부 {boredDrawsMax}/3
            </div>
          )}

          {state.round >= MAX_ROUNDS - 2 && state.phase !== 'game_over' && (
            <div className="animate-pulse rounded-lg border-2 border-black bg-[#FF4D4D] px-2.5 py-1 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
              {state.round >= MAX_ROUNDS
                ? '⏳ 마지막 30R! 미결판 시 무승부'
                : `⏳ 무승부까지 ${MAX_ROUNDS - state.round + 1}턴 남음 (30R 종료)`}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onOpenCodex();
            }}
            className="brutal-btn flex shrink-0 items-center gap-1 rounded-lg bg-[#FFFDF7] px-2.5 py-1.5 text-xs font-black whitespace-nowrap"
          >
            <BookOpen className="h-4 w-4 stroke-[2.5]" />
            <span className="hidden sm:inline">증강</span>
          </button>
        </div>
      </header>

      {/* Disconnect / Auto-Reconnect Banner (shown during active match; on game_over it's integrated below) */}
      {disconnectedNotice && state.phase !== 'game_over' && (
        <div className="relative z-[60] mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border-[3px] border-black bg-[#FF9F1C] px-3.5 py-2.5 text-black shadow-[4px_4px_0px_#111]">
          <div className="flex items-center gap-2 text-xs font-black sm:text-sm">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>연결이 잠시 끊어졌습니다. 자동 재연결 시도 중...</span>
          </div>
          <div className="flex items-center gap-2">
            {onRetryReconnect && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onRetryReconnect();
                }}
                className="brutal-btn flex items-center gap-1 rounded-lg bg-[#FFD60A] px-2.5 py-1 text-xs font-black text-black"
              >
                <RotateCcw className="h-3.5 w-3.5 stroke-[2.5]" />
                재연결
              </button>
            )}
            <button
              type="button"
              onClick={onExit}
              className="brutal-btn rounded-lg bg-[#FFFDF7] px-2.5 py-1 text-xs font-black text-black"
            >
              홈으로
            </button>
          </div>
        </div>
      )}

      {/* Thief Draft Notice Banner */}
      {state.draftNotice && state.phase === 'choosing' && (
        <div className="mb-3 rounded-xl border-[3px] border-black bg-[#FFD60A] px-4 py-2 text-center text-xs font-black text-black shadow-[4px_4px_0px_#111] sm:text-sm">
          {state.draftNotice}
        </div>
      )}

      {/* Fair Play Active Banner */}
      {(state.fairPlayRoundsLeft ?? 0) > 0 && state.phase !== 'game_over' && (
        <div className="mb-2.5 rounded-xl border-[3px] border-black bg-[#E0F2FE] px-3.5 py-1.5 text-center text-xs font-black text-black shadow-[3px_3px_0px_#111] sm:text-sm">
          ⚖️ 정정당당 적용 중! 모든 증강 효과 비활성화 ({state.fairPlayRoundsLeft}라운드 남음)
        </div>
      )}

      {/* Muk-Jji-Ppa Overtime Alert Banner */}
      {isMjpActive && (
        <div className="tier-legendary-bg mb-3 rounded-xl border-[3px] border-black p-1 shadow-[4px_4px_0px_#111]">
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-lg border-2 border-black bg-[#FFFDF7] px-3 py-2 text-center">
            <Swords className="h-4 w-4 stroke-[3] text-[#9333EA]" />
            <span className="font-display text-base text-[#9333EA] sm:text-lg">
              ⚔️ 묵찌빠 연장전 (STEP {state.mjpState?.step})!
            </span>
            <span className="rounded border-2 border-black bg-[#FFD60A] px-2 py-0.5 text-xs font-black text-black">
              현재 공격권: {mjpAttackerName} (같은 패면 승리!)
            </span>
          </div>
        </div>
      )}

      {/* Active Round Shield / MJP Ready Indicator Banner */}
      {state.phase === 'choosing' &&
        !isMjpActive &&
        (leftPlayer.shieldReady || rightPlayer.shieldReady || leftPlayer.mjpReady || rightPlayer.mjpReady) && (
          <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
            {leftPlayer.shieldReady && (
              <span className="rounded-lg border-2 border-black bg-[#FFD60A] px-3 py-1 text-xs font-black text-black shadow-[2px_2px_0px_#111]">
                💎 {leftPlayer.name}: 이번 라운드 [미친 단단한 방패] 적용! (피해량 최대 10)
              </span>
            )}
            {rightPlayer.shieldReady && (
              <span className="rounded-lg border-2 border-black bg-[#FFD60A] px-3 py-1 text-xs font-black text-black shadow-[2px_2px_0px_#111]">
                💎 {rightPlayer.name}: 이번 라운드 [미친 단단한 방패] 적용! (피해량 최대 10)
              </span>
            )}
            {leftPlayer.mjpReady && (
              <span className="rounded-lg border-2 border-black bg-[#C084FC] px-3 py-1 text-xs font-black text-black shadow-[2px_2px_0px_#111]">
                ⚔️ {leftPlayer.name}: 이번 라운드 [묵찌빠] 활성화! (패배 시 연장전 돌입)
              </span>
            )}
            {rightPlayer.mjpReady && (
              <span className="rounded-lg border-2 border-black bg-[#C084FC] px-3 py-1 text-xs font-black text-black shadow-[2px_2px_0px_#111]">
                ⚔️ {rightPlayer.name}: 이번 라운드 [묵찌빠] 활성화! (패배 시 연장전 돌입)
              </span>
            )}
          </div>
        )}

      {/* Dual Player HUDs (2-column compact on mobile too for one-screen play) */}
      <section className="mb-2 grid grid-cols-2 gap-2 sm:mb-4 sm:gap-3">
        <HealthBar
          player={leftPlayer}
          label={isRemoteLike ? 'YOU' : 'P1'}
          accentColor="blue"
          align="left"
          bgId={leftBgId}
          hideTier
          augmentsExpanded={augmentsExpanded}
          onToggleAugmentsExpanded={() => setAugmentsExpanded((prev) => !prev)}
          isActiveTurn={
            mode === 'local' &&
            state.phase === 'choosing' &&
            state.localTurn === 'p1'
          }
          highlightedAugments={
            state.phase === 'revealing' && res ? res.triggeredAugments[leftSlot] : []
          }
        />
        <HealthBar
          player={rightPlayer}
          label={isRemoteLike ? 'OPPONENT' : 'P2'}
          accentColor="red"
          align="right"
          bgId={rightBgId}
          hideTier={isRemoteLike}
          augmentsExpanded={augmentsExpanded}
          onToggleAugmentsExpanded={() => setAugmentsExpanded((prev) => !prev)}
          isActiveTurn={
            mode === 'local' &&
            state.phase === 'choosing' &&
            state.localTurn === 'p2'
          }
          highlightedAugments={
            state.phase === 'revealing' && res ? res.triggeredAugments[rightSlot] : []
          }
        />
      </section>

      {/* Dramatic Cut-In Flash Event Banner Overlay */}
      {activeFlash && (
        <div className="pointer-events-none fixed inset-x-0 top-1/3 z-50 flex justify-center px-4">
          <div
            className={`animate-flash-banner max-w-xl rounded-2xl border-[4px] border-black p-1.5 shadow-[8px_8px_0px_#111] ${
              activeFlash.theme === 'rainbow'
                ? 'tier-legendary-bg'
                : activeFlash.theme === 'red'
                  ? 'bg-[#FF4D4D]'
                  : activeFlash.theme === 'purple'
                    ? 'bg-[#9333EA]'
                    : 'bg-[#FFD60A]'
            }`}
          >
            <div className="flex items-center gap-3 rounded-xl border-[3px] border-black bg-[#FFFDF7] px-5 py-3">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden whitespace-nowrap rounded-xl border-2 border-black bg-[#FFD60A] text-3xl shadow-[3px_3px_0px_#111]">
                {activeFlash.icon}
              </span>
              <div className="text-left">
                <div className="font-display text-xl leading-tight text-black sm:text-2xl">
                  {activeFlash.title}
                </div>
                <div className="mt-0.5 text-xs font-black text-neutral-700 sm:text-sm">
                  {activeFlash.subtitle}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Tabletop Duel Stage */}
      <main
        className={`brutal-card relative flex flex-1 flex-col justify-between rounded-2xl p-3 transition-colors duration-500 sm:p-6 ${stageBgClass}`}
      >
        {/* Comic Floating Damage Popups */}
        {state.phase === 'revealing' && res && (
          <ComicPopupLayer popups={res.popups} leftSlot={leftSlot} />
        )}

        {/* LOCAL PASS-AND-PLAY PRIVACY HANDOFF SCREEN */}
        {(state.phase === 'local_handoff_draft' || state.phase === 'local_handoff_choose') && (() => {
          const nextTurnPlayer = state.localTurn === 'p1' ? state.p1 : state.p2;
          const prevTurnPlayer = state.localTurn === 'p1' ? state.p2 : state.p1;
          const nextTurnLabel = state.localTurn === 'p1' ? 'P1' : 'P2';
          return (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-2xl border-[3px] border-black bg-[#FFD60A] shadow-[5px_5px_0px_#111]">
                <EyeOff className="h-10 w-10 stroke-[2.8]" />
              </div>
              <span className="rounded-lg border-2 border-black bg-[#2563EB] px-3 py-1 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
                {prevTurnPlayer.name} 선택 완료!
              </span>
              <h2 className={`font-display mt-4 text-3xl sm:text-4xl ${isDarkBg ? 'text-white' : 'text-black'}`}>
                기기를 <span className="text-[#FF4D4D]">{nextTurnPlayer.name}</span>에게 넘겨주세요!
              </h2>
              <p className={`mt-2 text-sm font-bold ${isDarkBg ? 'text-neutral-300' : 'text-neutral-600'}`}>
                {state.phase === 'local_handoff_draft'
                  ? `이제 ${nextTurnLabel}가 증강 카드를 선택할 차례입니다.`
                  : `이제 ${nextTurnLabel}가 이번 라운드의 패를 선택할 차례입니다.`}
              </p>
              <button
                type="button"
                onClick={() => {
                  sound.playCardFlip();
                  onLocalConfirmHandoff();
                }}
                className="brutal-btn mt-6 rounded-xl bg-[#FF4D4D] px-8 py-3.5 font-display text-2xl text-white"
              >
                {nextTurnPlayer.name} 준비 완료! 화면 열기 →
              </button>
            </div>
          );
        })()}

        {/* CHOOSING & REVEALING STAGE */}
        {(state.phase === 'choosing' || state.phase === 'revealing' || state.phase === 'augment_draft') && (
          <>
            {/* Top Stage Status / 10s Timer */}
            <div className="mb-3">
              {state.phase === 'choosing' ? (
                <div className="mx-auto max-w-lg">
                  <div className="mb-1.5 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Timer
                        className={`h-4 w-4 stroke-[3] ${
                          timerUrgent
                            ? 'animate-bounce text-[#FF4D4D]'
                            : isDarkBg
                              ? 'text-white'
                              : 'text-black'
                        }`}
                      />
                      <span className={`text-xs font-black sm:text-sm ${isDarkBg ? 'text-white' : 'text-black'}`}>
                        {mode === 'local'
                          ? `${activeChooser.name} 선택 시간`
                          : activeChooserChoice
                            ? '선택 완료! 상대방 대기 중...'
                            : '10초 안에 패를 선택하세요!'}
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
                    className={`animate-deal-in inline-block rounded-xl border-[3px] border-black px-5 py-1.5 font-display text-2xl shadow-[4px_4px_0px_#111] sm:text-3xl ${
                      res.mjpTriggered || res.mjpContinued
                        ? 'bg-[#9333EA] text-white'
                        : res.winner === 'draw'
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

            {/* Incoming Mind Games Bluff Alert */}
            {state.phase === 'choosing' && incomingBluff && (
              <div className="animate-stamp mb-3 flex items-center justify-center gap-2 rounded-xl border-[3px] border-black bg-[#FF6B00] px-4 py-2 text-center text-white shadow-[3px_3px_0px_#111]">
                <Megaphone className="h-4 w-4 shrink-0 stroke-[3]" />
                <span className="text-xs font-black sm:text-sm">
                  상대가 [{HAND_META[incomingBluff].emoji} {HAND_META[incomingBluff].label}]를 예고했습니다!
                </span>
              </div>
            )}

            {/* Power Scouter Bar (if activeChooser owns power_scouter) */}
            {state.phase === 'choosing' && hasScouter && (
              <div className="mb-3 flex flex-wrap items-center justify-center gap-2 rounded-xl border-2 border-black bg-[#F4F1EA] px-3 py-2 shadow-[3px_3px_0px_#111]">
                <div className="flex items-center gap-1 text-xs font-black text-black">
                  <BarChart3 className="h-4 w-4 stroke-[2.8] text-[#2563EB]" />
                  <span>상대방:</span>
                </div>
                {oppTotalHands === 0 ? (
                  <span className="text-xs font-bold text-neutral-500">아직 기록 없음</span>
                ) : (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-black">
                    <span className="rounded border border-black bg-[#FF4D4D] px-2 py-0.5 text-white">
                      ✊ 바위 {pct(oppHist.rock)}%
                    </span>
                    <span className="rounded border border-black bg-[#FFD60A] px-2 py-0.5 text-black">
                      ✌️ 가위 {pct(oppHist.scissors)}%
                    </span>
                    <span className="rounded border border-black bg-[#2563EB] px-2 py-0.5 text-white">
                      🖐️ 보 {pct(oppHist.paper)}%
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Center Duel Card Slots */}
            <div className="my-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:my-2 sm:gap-6">
              {/* Left Card Slot */}
              <div className="relative flex flex-col items-center">
                {bubbleBySlot[leftSlot] && EMOTE_MAP[bubbleBySlot[leftSlot]!.emoteId] && (
                  <div
                    key={bubbleBySlot[leftSlot]!.key}
                    className="animate-emote-pop pointer-events-none absolute -top-4 left-1/2 z-30 -translate-x-1/2 rounded-2xl border-[3px] border-black bg-[#FFFDF7] px-3 py-1.5 shadow-[3px_3px_0px_#111]"
                  >
                    <span className="text-2xl leading-none sm:text-3xl">
                      {EMOTE_MAP[bubbleBySlot[leftSlot]!.emoteId].emoji}
                    </span>
                  </div>
                )}
                {state.phase === 'revealing' && leftRevealedHand ? (
                  <div
                    className={`animate-card-flip brutal-card flex h-24 w-24 flex-col items-center justify-center rounded-2xl p-1.5 sm:h-48 sm:w-40 sm:p-3 ${
                      res?.winner === leftSlot
                        ? 'bg-[#FFD60A] ring-4 ring-[#2563EB]'
                        : 'bg-[#F4F1EA]'
                    }`}
                  >
                    <HandIcon
                      hand={leftRevealedHand}
                      skinId={leftPlayer.skinId}
                      isWinner={res?.winner === leftSlot}
                      size={52}
                      className="sm:h-20 sm:w-20"
                    />
                    <span className="font-display mt-0.5 text-base text-black sm:mt-2 sm:text-xl">
                      {HAND_META[leftRevealedHand].label}
                    </span>
                  </div>
                ) : (
                  <div
                    className={`flex h-24 w-24 flex-col items-center justify-center rounded-2xl border-[3px] border-black p-1.5 text-center shadow-[4px_4px_0px_#111] sm:h-48 sm:w-40 sm:p-3 ${
                      leftLocked
                        ? 'bg-[#2563EB] text-white'
                        : 'border-dashed bg-[#F4F1EA] text-neutral-500'
                    }`}
                  >
                    {leftLocked ? (
                      <>
                        <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-black bg-[#FFD60A] text-base text-black shadow-[2px_2px_0px_#111] sm:mb-2 sm:h-12 sm:w-12 sm:text-2xl">
                          ✅
                        </div>
                        <span className="font-display text-sm sm:text-lg">선택 완료!</span>
                      </>
                    ) : (
                      <>
                        <span className="font-num text-xl font-black opacity-40 sm:text-3xl">?</span>
                        <span className="mt-0.5 max-w-full truncate text-[11px] font-black sm:mt-1 sm:text-xs">{leftPlayer.name}</span>
                        <span className="text-[10px] font-bold sm:text-[11px]">선택 대기 중</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Center VS Medallion */}
              <div className="flex flex-col items-center gap-1.5 sm:gap-2">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-full border-[3px] border-black font-display text-lg shadow-[4px_4px_0px_#111] sm:h-16 sm:w-16 sm:text-3xl ${
                    isMjpActive ? 'bg-[#9333EA] text-white' : 'bg-[#FFD60A] text-black'
                  }`}
                >
                  VS
                </div>
                {isMjpActive && state.mjpState?.attacker && (
                  <span
                    aria-label={
                      state.mjpState.attacker === leftSlot ? '왼쪽 공격권' : '오른쪽 공격권'
                    }
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-[2.5px] border-black bg-[#FFD60A] font-display text-base text-black shadow-[2px_2px_0px_#111] sm:h-10 sm:w-10 sm:text-xl"
                  >
                    {state.mjpState.attacker === leftSlot ? '◀' : '▶'}
                  </span>
                )}
              </div>

              {/* Right Card Slot */}
              <div className="relative flex flex-col items-center">
                {bubbleBySlot[rightSlot] && EMOTE_MAP[bubbleBySlot[rightSlot]!.emoteId] && (
                  <div
                    key={bubbleBySlot[rightSlot]!.key}
                    className="animate-emote-pop pointer-events-none absolute -top-4 left-1/2 z-30 -translate-x-1/2 rounded-2xl border-[3px] border-black bg-[#FFFDF7] px-3 py-1.5 shadow-[3px_3px_0px_#111]"
                  >
                    <span className="text-2xl leading-none sm:text-3xl">
                      {EMOTE_MAP[bubbleBySlot[rightSlot]!.emoteId].emoji}
                    </span>
                  </div>
                )}
                {state.phase === 'revealing' && rightRevealedHand ? (
                  <div
                    className={`animate-card-flip brutal-card flex h-24 w-24 flex-col items-center justify-center rounded-2xl p-1.5 sm:h-48 sm:w-40 sm:p-3 ${
                      res?.winner === rightSlot
                        ? 'bg-[#FFD60A] ring-4 ring-[#FF4D4D]'
                        : 'bg-[#F4F1EA]'
                    }`}
                  >
                    <HandIcon
                      hand={rightRevealedHand}
                      skinId={rightPlayer.skinId}
                      isWinner={res?.winner === rightSlot}
                      size={52}
                      className="sm:h-20 sm:w-20"
                    />
                    <span className="font-display mt-0.5 text-base text-black sm:mt-2 sm:text-xl">
                      {HAND_META[rightRevealedHand].label}
                    </span>
                  </div>
                ) : (
                  <div
                    className={`flex h-24 w-24 flex-col items-center justify-center rounded-2xl border-[3px] border-black p-1.5 text-center shadow-[4px_4px_0px_#111] sm:h-48 sm:w-40 sm:p-3 ${
                      rightLocked
                        ? 'bg-[#FF4D4D] text-white'
                        : 'border-dashed bg-[#F4F1EA] text-neutral-500'
                    }`}
                  >
                    {rightLocked ? (
                      <>
                        <div className="mb-1 flex h-8 w-8 items-center justify-center rounded-xl border-2 border-black bg-[#FFD60A] text-base text-black shadow-[2px_2px_0px_#111] sm:mb-2 sm:h-12 sm:w-12 sm:text-2xl">
                          ❓
                        </div>
                        <span className="font-display text-sm sm:text-lg">선택 완료!</span>
                      </>
                    ) : (
                      <>
                        <span className="font-num text-xl font-black opacity-40 sm:text-3xl">?</span>
                        <span className="mt-0.5 max-w-full truncate text-[11px] font-black sm:mt-1 sm:text-xs">{rightPlayer.name}</span>
                        <span className="text-[10px] font-bold sm:text-[11px]">고민 중...</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Bottom Controls */}
            <div className="mt-2.5 border-t-[3px] border-black pt-2.5 sm:mt-4 sm:pt-4">
              {state.phase === 'choosing' && (
                <div>
                  {/* Mind Games Bluffing Buttons (Full-width 3-column grid; locked once selected) */}
                  {hasMindGames && activeChooserChoice === null && (
                    <div className="mb-3 grid w-full grid-cols-3 gap-2 rounded-xl border-2 border-black bg-[#FFF3B0] p-2 shadow-[2px_2px_0px_#111]">
                      {ALL_HANDS.map((h) => {
                        const bluffLocked = mySentBluff !== null;
                        const isChosenBluff = mySentBluff === h;
                        return (
                          <button
                            key={h}
                            type="button"
                            disabled={bluffLocked}
                            onClick={() => {
                              if (bluffLocked) return;
                              sound.playClick();
                              onSendBluff(activeChooserSlot, h);
                            }}
                            className={`brutal-btn flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-black sm:text-sm ${
                              isChosenBluff
                                ? 'bg-[#FF6B00] text-white !opacity-100'
                                : bluffLocked
                                  ? 'bg-[#FFFDF7] text-neutral-400 !opacity-50'
                                  : 'bg-[#FFFDF7] text-black'
                            }`}
                          >
                            <span>{HAND_META[h].emoji}</span>
                            <span>{HAND_META[h].label} 예고</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 sm:mb-2.5">
                    {mode === 'local' ? (
                      <span
                        className={`rounded-md border-2 border-black px-2.5 py-0.5 text-xs font-black text-white shadow-[2px_2px_0px_#111] ${
                          activeChooserSlot === 'p1' ? 'bg-[#2563EB]' : 'bg-[#FF4D4D]'
                        }`}
                      >
                        {`${activeChooser.name}의 패 선택`}
                      </span>
                    ) : (
                      renderEmotePicker()
                    )}
                    {state.round === 1 && (
                      <span className="text-[11px] font-bold text-neutral-600 sm:text-xs">
                        기본 승리 피해량 20 · 무승부 0
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
                    {ALL_HANDS.map((hand) => {
                      const meta = HAND_META[hand];
                      const isSelected = activeChooserChoice === hand;
                      const isDisabled = activeChooserChoice !== null;
                      const bonusBadge = getHandCardBonusBadge(activeChooser, hand);

                      return (
                        <button
                          key={hand}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            sound.playTokenPlace();
                            onSelectHand(activeChooserSlot, hand);
                          }}
                          className={`brutal-card-interactive relative flex flex-col items-center justify-center rounded-2xl px-2 py-3 sm:py-5 ${
                            isSelected
                              ? 'bg-[#FFD60A] ring-4 ring-black'
                              : 'bg-[#F4F1EA] hover:bg-[#FFF3B0]'
                          }`}
                        >
                          {bonusBadge && (
                            <span className="absolute -top-2.5 right-2 rotate-3 rounded-md border-2 border-black bg-[#FF4D4D] px-2 py-0.5 font-num text-[10px] font-black text-white shadow-[2px_2px_0px_#111] sm:text-xs">
                              {bonusBadge}
                            </span>
                          )}

                          <HandIcon hand={hand} skinId={activeChooser.skinId} size={64} />
                          <span className="font-display mt-2 text-xl text-black sm:text-2xl">
                            {meta.label}
                          </span>
                          <span className="font-num text-[10px] font-black tracking-wider text-neutral-500">
                            {meta.enLabel}
                          </span>

                          {isSelected && (
                            <div className="absolute -bottom-2.5 rounded-md border-2 border-black bg-black px-2.5 py-0.5 text-[11px] font-black text-[#FFD60A]">
                              선택됨!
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
                          className={`inline-flex items-center gap-1.5 rounded-lg border-2 border-black px-2.5 py-1 text-xs font-black shadow-[2px_2px_0px_#111] ${chipColor}`}
                        >
                          {item.icon && (
                            <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center overflow-hidden whitespace-nowrap text-sm leading-none">
                              {item.icon}
                            </span>
                          )}
                          <span>{item.label}</span>
                          <span className="rounded bg-black/15 px-1.5 py-0.5 font-num">{item.value}</span>
                        </span>
                      );
                    })}
                  </div>

                  {mode === 'local' ? (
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
                        : res.nextMjpState?.active
                          ? '묵찌빠 연장전 계속! →'
                          : `다음 라운드 (ROUND ${state.round + 1}) →`}
                    </button>
                  ) : (
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      {renderEmotePicker('left')}
                      <div className="rounded-xl border-2 border-black bg-[#F4F1EA] px-5 py-2 text-xs font-black text-neutral-700">
                        {res.matchWinner
                          ? '잠시 후 최종 결과 화면으로 이동합니다...'
                          : res.nextMjpState?.active
                            ? '잠시 후 묵찌빠 연장전이 이어집니다...'
                            : '잠시 후 다음 라운드로 넘어갑니다...'}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* GAME OVER STAGE */}
        {state.phase === 'game_over' && (
          <div className="flex flex-1 flex-col items-center justify-center py-2 text-center sm:py-6">
            <div className="animate-deal-in mb-2.5 flex h-16 w-16 items-center justify-center rounded-2xl border-[3px] border-black bg-[#FFD60A] shadow-[4px_4px_0px_#111] sm:mb-4 sm:h-24 sm:w-24 sm:border-[4px] sm:shadow-[6px_6px_0px_#111]">
              <Trophy className="h-8 w-8 stroke-[2.8] text-black sm:h-12 sm:w-12" />
            </div>

            <span className="rounded-lg border-2 border-black bg-black px-3 py-0.5 font-num text-[11px] font-black tracking-widest text-[#FFD60A] sm:py-1 sm:text-xs">
              MATCH FINISHED · {state.round} ROUNDS
            </span>

            <h2
              className={`font-display mt-2 text-3xl sm:mt-3 sm:text-6xl ${
                isDarkBg ? 'text-[#FFFDF7] drop-shadow-[0_3px_0_#000]' : 'text-black'
              }`}
            >
              {state.matchWinner === 'draw'
                ? '무승부! 동귀어진!'
                : isRemoteLike
                  ? state.matchWinner === mySlot
                    ? '승리!!'
                    : '패배...'
                  : state.matchWinner === 'p1'
                    ? `${state.p1.name} 승리!!`
                    : `${state.p2.name} 승리!!`}
            </h2>

            {state.forfeitLoser && (
              <p
                className={`mt-1.5 text-xs font-bold sm:mt-2 sm:text-sm ${
                  isDarkBg ? 'text-neutral-300' : 'text-neutral-700'
                }`}
              >
                {state.forfeitReason === 'surrender'
                  ? `${state.forfeitLoser === 'p1' ? state.p1.name : state.p2.name}님이 기권했습니다.`
                  : `${state.forfeitLoser === 'p1' ? state.p1.name : state.p2.name}님이 증강 선택 시간 초과 2회 누적으로 이탈 패배 처리되었습니다.`}
              </p>
            )}

            {state.sessionScore && mode !== 'random' && mode !== 'ai_random' && (
              <div className="mt-3 inline-flex items-center gap-2.5 rounded-2xl border-[3px] border-black bg-[#F4F1EA] px-4 py-1.5 shadow-[3px_3px_0px_#111] sm:mt-5 sm:gap-3 sm:px-5 sm:py-2.5 sm:shadow-[4px_4px_0px_#111]">
                <span className="text-xs font-black text-[#2563EB] sm:text-sm">{leftPlayer.name}</span>
                <span className="font-num rounded-lg border-2 border-black bg-[#FFFDF7] px-2.5 py-0.5 text-base font-black sm:px-3 sm:text-xl">
                  <span className="text-[#2563EB]">{state.sessionScore[leftSlot]}</span>
                  <span className="mx-1.5 text-neutral-400">:</span>
                  <span className="text-[#FF4D4D]">{state.sessionScore[rightSlot]}</span>
                </span>
                <span className="text-xs font-black text-[#FF4D4D] sm:text-sm">{rightPlayer.name}</span>
              </div>
            )}

            {/* Tier Promotion Celebration Banner */}
            {promotedInfo && (
              <div className="animate-promo-pop mt-3 w-full max-w-md rounded-2xl border-[3px] border-black bg-gradient-to-r from-[#FFD60A] via-[#FEF08A] to-[#FFD60A] px-4 py-3 text-center shadow-[4px_4px_0px_#111]">
                <div className="text-[11px] font-black uppercase tracking-widest text-black">
                  🎉 TIER UP! 승급 축하합니다 🎉
                </div>
                <div className="mt-1 flex items-center justify-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border-2 border-black px-2 py-0.5 text-xs font-black ${promotedInfo.prevTier.badgeClass}`}
                  >
                    <span>{promotedInfo.prevTier.icon}</span>
                    <span>{promotedInfo.prevTier.name}</span>
                  </span>
                  <span className="font-display text-lg text-black">→</span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-lg border-2 border-black px-2.5 py-0.5 text-sm font-black shadow-[2px_2px_0px_#111] ${promotedInfo.newTier.badgeClass}`}
                  >
                    <span>{promotedInfo.newTier.icon}</span>
                    <span>{promotedInfo.newTier.name}</span>
                  </span>
                </div>
                <p className="mt-1.5 text-[11px] font-black text-neutral-800">
                  랭크전 승리 보상{' '}
                  <strong>
                    {promotedInfo.newTier.winCoins}
                    <CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" />
                  </strong>
                </p>
              </div>
            )}

            {/* Match Reward Settlement Card (Coins & Rating) */}
            {isRemoteLike && (rewardLoading || matchReward) && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 rounded-xl border-2 border-black bg-[#FFF3B0] px-4 py-2 text-xs font-black text-black shadow-[3px_3px_0px_#111] sm:text-sm">
                {rewardLoading ? (
                  <span className="inline-flex items-center gap-1">
                    <CoinIcon className="h-4 w-4 shrink-0" /> 보상 정산 중...
                  </span>
                ) : matchReward ? (
                  <>
                    <span className="inline-flex items-center gap-1 rounded border border-black bg-[#FFD60A] px-2 py-0.5 font-num">
                      <span>{matchReward.granted_coins}</span>
                      <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                    </span>
                    {(isRandomMatch || matchReward.rating_delta !== 0) && (() => {
                      const newTier = getTierByRating(matchReward.new_rating);
                      const deltaText =
                        matchReward.rating_delta > 0
                          ? `+${matchReward.rating_delta}`
                          : `${matchReward.rating_delta}`;
                      return (
                        <>
                          <span
                            className={`rounded border border-black px-2 py-0.5 font-num text-white ${
                              matchReward.rating_delta > 0
                                ? 'bg-[#2563EB]'
                                : matchReward.rating_delta < 0
                                  ? 'bg-neutral-700'
                                  : 'bg-neutral-600'
                            }`}
                          >
                            ⭐ {deltaText} ({matchReward.new_rating})
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded border border-black px-2 py-0.5 text-xs font-black ${newTier.badgeClass}`}
                          >
                            <span>{newTier.icon}</span>
                            <span>{newTier.name}</span>
                          </span>
                        </>
                      );
                    })()}
                    {state.forfeitLoser === mySlot && matchReward.granted_coins === 0 && (
                      <span className="text-[11px] text-[#B91C1C]">(이탈 패배 보상 없음)</span>
                    )}
                  </>
                ) : null}
              </div>
            )}

            {/* Final Equipped Augments Summary */}
            <div className="mt-3 grid w-full max-w-2xl grid-cols-1 gap-2 sm:mt-4 sm:grid-cols-2 sm:gap-2.5">
              {[
                { player: leftPlayer, color: 'text-[#2563EB]', align: 'left' as const },
                { player: rightPlayer, color: 'text-[#FF4D4D]', align: 'right' as const },
              ].map(({ player, color, align }) => (
                <div
                  key={player.slot}
                  className="rounded-xl border-2 border-black bg-[#F4F1EA] p-2.5 text-left shadow-[3px_3px_0px_#111] sm:p-3"
                >
                  <div className={`mb-1.5 text-[11px] font-black sm:mb-2 sm:text-xs ${color}`}>
                    {player.name} 최종 증강
                  </div>
                  {player.augments.length === 0 ? (
                    <span className="text-xs font-bold text-neutral-400">없음</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {player.augments.map((augId) => (
                        <AugmentBadge
                          key={augId}
                          augmentId={augId}
                          align={align}
                          stolenCount={player.stolenCounts?.[augId] ?? 0}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {mode === 'online' && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:mt-4">
                {disconnectedNotice ? (
                  <span className="rounded-xl border-2 border-black bg-[#FF4D4D] px-3 py-1.5 text-xs font-black text-white shadow-[3px_3px_0px_#111] sm:px-4 sm:py-2 sm:text-sm">
                    ⚠️ 상대방이 게임을 나갔습니다.
                  </span>
                ) : opponentRematchReady ? (
                  <span className="rounded-xl border-2 border-black bg-[#22C55E] px-3 py-1.5 text-xs font-black text-white shadow-[3px_3px_0px_#111] sm:px-4 sm:py-2 sm:text-sm">
                    ✅ 상대방 준비 완료! (다시 대결하기를 누르면 시작됩니다)
                  </span>
                ) : (
                  <span className="rounded-xl border-2 border-black bg-[#F4F1EA] px-3 py-1.5 text-xs font-black text-neutral-700 sm:px-4 sm:py-2">
                    양쪽 모두 [다시 대결하기!]를 누르면 새 게임이 시작됩니다.
                  </span>
                )}
              </div>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:mt-6 sm:gap-3">
              {isRandomMatch ? (
                <button
                  type="button"
                  onClick={() => {
                    sound.playAugmentPick('epic');
                    onNewRandomMatch();
                  }}
                  className="brutal-btn flex items-center gap-2 rounded-xl bg-[#FFD60A] px-5 py-2.5 font-display text-lg text-black sm:px-7 sm:py-3.5 sm:text-2xl"
                >
                  <RotateCcw className="h-4 w-4 stroke-[3] sm:h-5 sm:w-5" />
                  🌐 새 랭크전
                </button>
              ) : (
                <button
                  type="button"
                  disabled={mode === 'online' && (myRematchReady || disconnectedNotice)}
                  onClick={() => {
                    sound.playAugmentPick('epic');
                    onRematch();
                  }}
                  className={`brutal-btn flex items-center gap-2 rounded-xl px-5 py-2.5 font-display text-lg sm:px-7 sm:py-3.5 sm:text-2xl ${
                    mode === 'online' && myRematchReady
                      ? 'bg-[#22C55E] text-white'
                      : 'bg-[#FFD60A] text-black'
                  }`}
                >
                  <RotateCcw className="h-4 w-4 stroke-[3] sm:h-5 sm:w-5" />
                  {mode === 'online' && myRematchReady
                    ? 'Ready! 상대방 대기 중...'
                    : '다시 대결하기!'}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onExit();
                }}
                className="brutal-btn rounded-xl bg-[#FFFDF7] px-5 py-2.5 font-display text-base text-black sm:px-6 sm:py-3.5 sm:text-xl"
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
          mode={mode}
          round={state.round}
          me={draftPlayer}
          opponent={draftSlot === 'p1' ? state.p2 : state.p1}
          pickerName={draftPlayer.name}
          pickerAccent={draftSlot === 'p1' ? 'blue' : 'red'}
          choices={draftChoices}
          pickedId={draftPicked}
          rerollsLeft={draftPlayer.rerollsLeft}
          draftTimeoutCount={draftPlayer.draftTimeoutCount ?? 0}
          waitingForOpponent={isRemoteLike && draftPicked !== null}
          onSelect={(augId, isTimeout) => onPickAugment(draftSlot, augId, isTimeout)}
          onReroll={() => onRerollAugment(draftSlot)}
          equippedEmotes={equippedEmotes}
          emoteOpen={emoteOpen}
          onToggleEmoteOpen={() => {
            setEmoteNow(Date.now());
            setEmoteOpen((prev) => !prev);
          }}
          onCloseEmote={() => setEmoteOpen(false)}
          emoteCooldownSec={emoteCooldownSec}
          emoteMuted={emoteMuted}
          onToggleEmoteMute={() => setEmoteMuted((prev) => !prev)}
          onSendEmote={onSendEmote ? handleTriggerEmote : undefined}
          myEmoteBubble={bubbleBySlot[leftSlot]}
          oppEmoteBubble={bubbleBySlot[rightSlot]}
        />
      )}

      {/* Forfeit / Surrender Confirmation Modal (Online / Ranked) */}
      {confirmForfeit && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/65 p-4"
          onClick={() => {
            sound.playClick();
            setConfirmForfeit(false);
          }}
        >
          <div
            className="brutal-card w-full max-w-sm rounded-2xl bg-[#F4F1EA] p-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="inline-block rounded-lg border-2 border-black bg-[#FF4D4D] px-2.5 py-0.5 text-xs font-black text-white">
              기권 안내
            </span>
            <h3 className="font-display mt-2.5 text-2xl text-black">정말 나가시겠습니까?</h3>
            <p className="mt-2 rounded-xl border-2 border-black bg-[#FFFDF7] p-3 text-xs font-bold leading-relaxed text-neutral-800 sm:text-sm">
              지금 나가면 <strong className="text-[#FF4D4D]">기권 패배</strong> 처리됩니다!
              {isRandomMatch && (
                <>
                  <br />
                  (⭐ <strong>{getTierByRating(leftPlayer.rating ?? 0).lossRangeLabel}</strong> · <strong>0</strong><CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" />)
                </>
              )}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setConfirmForfeit(false);
                }}
                className="brutal-btn rounded-xl bg-[#FFFDF7] py-2.5 font-display text-lg text-black"
              >
                계속 대결
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playDefeat();
                  setConfirmForfeit(false);
                  onForfeitExit();
                }}
                className="brutal-btn rounded-xl bg-[#FF4D4D] py-2.5 font-display text-lg text-white"
              >
                기권하고 나가기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Brawl Stars / Clash Royale Style VS Matchup Intro (Online / Ranked only) */}
      {isRemoteLike && showMatchIntro && (
        <div
          className="fixed inset-0 z-[75] flex flex-col items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div className="mb-4 rounded-full border-2 border-black bg-[#FFD60A] px-4 py-1 text-xs font-black tracking-wide text-black shadow-[3px_3px_0px_#000] sm:mb-6 sm:text-sm">
            {isRandomMatch ? '🏆 랭크전 매칭 완료!' : '⚔️ 비공개 대전 시작!'}
          </div>

          <div className="flex w-full max-w-2xl flex-col-reverse items-center justify-center gap-4 sm:flex-row sm:gap-5">
            {/* My Player Card */}
            {(() => {
              const myTier =
                leftPlayer.rating !== undefined ? getTierByRating(leftPlayer.rating) : null;
              const myBgDef = BG_MAP[leftBgId];
              const myBgClass = myBgDef?.cssClass ?? 'bg-theme-default_cream';
              const myDark = Boolean(myBgDef?.isDark);
              return (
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
              );
            })()}

            {/* Center VS Slam Badge */}
            <div className="animate-vs-slam flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-[4px] border-black bg-[#FFD60A] font-display text-3xl text-black shadow-[4px_4px_0px_#000] sm:h-20 sm:w-20 sm:text-4xl">
              VS
            </div>

            {/* Opponent Player Card */}
            {(() => {
              const oppTier =
                rightPlayer.rating !== undefined ? getTierByRating(rightPlayer.rating) : null;
              const oppBgDef = BG_MAP[rightBgId];
              const oppBgClass = oppBgDef?.cssClass ?? 'bg-theme-default_cream';
              const oppDark = Boolean(oppBgDef?.isDark);
              return (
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
              );
            })()}
          </div>

          <p className="mt-5 text-[11px] font-bold text-white/70">
            잠시 후 대전이 시작됩니다...
          </p>
        </div>
      )}
    </div>
  );
};
