import React, { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_EMOTE_IDS, EMOTE_MAP } from './data/emotes';
import {
  DRAFT_TIMER_SECONDS,
  ROUND_TIMER_SECONDS,
  advanceAfterReveal,
  applyDraftTimeout,
  createInitialMatchState,
  finalizeAugmentDraft,
  getRandomPlayableHand,
  rerollDraftForPlayer,
  resolveRound,
} from './engine/gameLogic';
import {
  createAiOpponent,
  pickAiAugment,
  pickAiBluff,
  pickAiHand,
  randomAiDelayMs,
} from './data/aiBots';
import { PeerSession } from './network/peerService';
import {
  claimMatchmakingQueue,
  findOpponentInQueue,
  generateMatchmakingPeerId,
  leaveMatchmakingQueue,
  leaveMatchmakingQueueKeepalive,
  refreshMatchmakingQueue,
} from './network/matchmakingService';
import {
  BgId,
  GameMode,
  GameSettings,
  HandType,
  MatchRewardResult,
  MatchState,
  NetMessage,
  PlayerSlot,
  SkinId,
} from './types/game';
import { useAuth } from './hooks/useAuth';
import { BACKGROUNDS, BG_MAP } from './data/backgrounds';
import {
  DailyMissionId,
  DailyMissionProgressState,
  applyServerMissionProgress,
  countClaimableMissions,
  loadDailyMissionState,
  markMissionClaimedLocal,
  mergeServerClaimedMissions,
  recordMatchEndMissionProgress,
  recordRoundMissionProgress,
} from './data/dailyMissions';
import {
  AchievementId,
  PlayerStatsState,
  applyServerStats,
  countClaimableAchievements,
  loadPlayerStats,
  markAchievementClaimedLocal,
  mergeServerClaimedAchievements,
  recordCoinsSpentStats,
  recordMatchEndStats,
  recordRoundStats,
} from './data/statsAndAchievements';
import { sound } from './utils/sound';
import { bgm } from './utils/bgm';
import { HomeScreen } from './components/HomeScreen';
import { BattleArena } from './components/BattleArena';
import { AugmentCodexModal } from './components/AugmentCodexModal';
import { AuthModal } from './components/AuthModal';
import { NicknameModal } from './components/NicknameModal';
import { SkinShopModal } from './components/SkinShopModal';
import { DailyMissionModal } from './components/DailyMissionModal';
import { ProfileStatsModal } from './components/ProfileStatsModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { ChristmasEventModal } from './components/ChristmasEventModal';
import { countClaimableXmasRewards } from './data/christmasEvent';

const ACTIVE_RANKED_MATCH_KEY = 'augrps_active_ranked_match_v1';

interface ActiveRankedMatchSnapshot {
  roomToken: string;
  userId: string;
  savedAt: number;
}

function saveActiveRankedMatch(snapshot: ActiveRankedMatchSnapshot): void {
  try {
    localStorage.setItem(ACTIVE_RANKED_MATCH_KEY, JSON.stringify(snapshot));
  } catch {
    // ignore storage errors
  }
}

function loadActiveRankedMatch(): ActiveRankedMatchSnapshot | null {
  try {
    const raw = localStorage.getItem(ACTIVE_RANKED_MATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ActiveRankedMatchSnapshot>;
    if (typeof parsed.roomToken === 'string' && typeof parsed.userId === 'string') {
      return {
        roomToken: parsed.roomToken,
        userId: parsed.userId,
        savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

function clearActiveRankedMatch(): void {
  try {
    localStorage.removeItem(ACTIVE_RANKED_MATCH_KEY);
  } catch {
    // ignore storage errors
  }
}

function sanitizeStateForGuest(state: MatchState): MatchState {
  if (state.phase === 'choosing') {
    return {
      ...state,
      p1Choice: null,
    };
  }
  if (state.phase === 'augment_draft') {
    return {
      ...state,
      p1DraftPicked: null,
    };
  }
  return state;
}

const SETTINGS_STORAGE_KEY = 'aug_rps_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  shakeEnabled: true,
  hapticEnabled: true,
  bgmEnabled: true,
  volume: 80,
  defaultNickname: '도전자',
};

function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function withMatchWinScore(
  state: MatchState,
  prevScore: { p1: number; p2: number } = { p1: 0, p2: 0 },
): MatchState {
  if (state.phase !== 'game_over' || !state.matchWinner || state.matchWinner === 'draw') {
    return { ...state, sessionScore: state.sessionScore ?? prevScore };
  }
  const base = state.sessionScore ?? prevScore;
  return {
    ...state,
    sessionScore: {
      p1: base.p1 + (state.matchWinner === 'p1' ? 1 : 0),
      p2: base.p2 + (state.matchWinner === 'p2' ? 1 : 0),
    },
  };
}

export function App() {
  const auth = useAuth();

  const [screen, setScreen] = useState<'home' | 'battle'>('home');
  const [mode, setMode] = useState<GameMode>('local');
  const [mySlot, setMySlot] = useState<PlayerSlot>('p1');
  const [matchState, setMatchState] = useState<MatchState | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [codexOpen, setCodexOpen] = useState<boolean>(false);
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authReason, setAuthReason] = useState<string | null>(null);
  const [shopOpen, setShopOpen] = useState<boolean>(false);
  const [missionsOpen, setMissionsOpen] = useState<boolean>(false);
  const [statsOpen, setStatsOpen] = useState<boolean>(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState<boolean>(false);
  const [xmasEventOpen, setXmasEventOpen] = useState<boolean>(false);
  const [activeEmoteEvent, setActiveEmoteEvent] = useState<{
    slot: PlayerSlot;
    emoteId: string;
    key: number;
  } | null>(null);
  const [missionState, setMissionState] = useState<DailyMissionProgressState>(() =>
    loadDailyMissionState(),
  );
  const [playerStats, setPlayerStats] = useState<PlayerStatsState>(() => loadPlayerStats());
  const recordedRoundsRef = useRef<Set<string>>(new Set());
  const recordedMatchMissionsRef = useRef<Set<string>>(new Set());
  const [settings, setSettings] = useState<GameSettings>(loadSettings);

  // Reward settlement state
  const [matchReward, setMatchReward] = useState<MatchRewardResult | null>(null);
  const [rewardLoading, setRewardLoading] = useState<boolean>(false);

  // Random 10s matchmaking state
  const [randomSearching, setRandomSearching] = useState<boolean>(false);
  const [randomElapsed, setRandomElapsed] = useState<number>(0);

  // Online P2P state
  const [onlineStatus, setOnlineStatus] = useState<'idle' | 'creating' | 'waiting' | 'joining'>('idle');
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [opponentReadyNotice, setOpponentReadyNotice] = useState<boolean>(false);
  const [disconnectedNotice, setDisconnectedNotice] = useState<boolean>(false);
  const [rematchReady, setRematchReady] = useState<{ p1: boolean; p2: boolean }>({
    p1: false,
    p2: false,
  });
  const [randomMatchNotice, setRandomMatchNotice] = useState<string | null>(null);
  const [newPasswordInput, setNewPasswordInput] = useState<string>('');
  const [passwordUpdateBusy, setPasswordUpdateBusy] = useState<boolean>(false);
  const [passwordUpdateError, setPasswordUpdateError] = useState<string | null>(null);

  const peerRef = useRef<PeerSession | null>(null);
  const stateRef = useRef<MatchState | null>(null);
  const modeRef = useRef<GameMode>('local');
  const hostNameRef = useRef<string>('호스트');
  const guestNameRef = useRef<string>('게스트');
  const mySkinRef = useRef<SkinId>('default');
  const myBgRef = useRef<BgId>('default_cream');
  const myRatingRef = useRef<number | undefined>(undefined);
  const mySlotRef = useRef<PlayerSlot>('p1');
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const hostWatchdogRef = useRef<number | null>(null);
  const aiTimersRef = useRef<number[]>([]);
  const mmIntervalsRef = useRef<{ poll: number | null; tick: number | null; fallback: number | null }>({
    poll: null,
    tick: null,
    fallback: null,
  });
  const mmActiveRef = useRef<boolean>(false);
  const mmClaimingRef = useRef<boolean>(false);
  const activeQueuePeerIdRef = useRef<string | null>(null);
  const lastPongRef = useRef<number>(Date.now());
  const claimedTokensRef = useRef<Set<string>>(new Set());
  const rematchReadyRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });

  useEffect(() => {
    mySkinRef.current = auth.profile?.equipped_skin ?? 'default';
    myBgRef.current = auth.profile?.equipped_bg ?? 'default_cream';
    myRatingRef.current = auth.profile?.rating;
  }, [auth.profile?.equipped_skin, auth.profile?.equipped_bg, auth.profile?.rating]);

  // Sync BGM playback & track (main/holiday vs battle)
  useEffect(() => {
    bgm.setEnabled(settings.bgmEnabled);
  }, [settings.bgmEnabled]);

  useEffect(() => {
    bgm.setTrack(screen === 'battle' ? 'battle' : 'main');
  }, [screen]);

  // Apply equipped background theme to body on home screen; keep outer battle background clean white
  const equippedBg = auth.profile?.equipped_bg ?? 'default_cream';
  const isDarkBg = Boolean(BG_MAP[equippedBg]?.isDark);
  useEffect(() => {
    const allBgClasses = BACKGROUNDS.map((b) => b.cssClass);
    document.body.classList.remove(...allBgClasses, 'bg-white');
    if (screen === 'battle' && matchState) {
      document.body.classList.add('bg-white');
    } else {
      const activeClass = BG_MAP[equippedBg]?.cssClass ?? 'bg-theme-default_cream';
      document.body.classList.add(activeClass);
    }
    return () => {
      document.body.classList.remove(...allBgClasses, 'bg-white');
    };
  }, [equippedBg, screen, matchState]);

  useEffect(() => {
    sound.setVolume(settings.volume);
  }, [settings.volume]);

  useEffect(() => {
    sound.setHapticEnabled(settings.hapticEnabled);
  }, [settings.hapticEnabled]);

  const handleUpdateSettings = useCallback((partial: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...partial };
      try {
        localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  const updateMode = useCallback((nextMode: GameMode) => {
    modeRef.current = nextMode;
    setMode(nextMode);
  }, []);

  const updateMatchState = useCallback((next: MatchState | null) => {
    stateRef.current = next;
    setMatchState(next);
  }, []);

  const updateRematchReady = useCallback((next: { p1: boolean; p2: boolean }) => {
    rematchReadyRef.current = next;
    setRematchReady(next);
  }, []);

  const clearAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearTimeout(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
  }, []);

  const clearWatchdog = useCallback(() => {
    if (hostWatchdogRef.current !== null) {
      window.clearTimeout(hostWatchdogRef.current);
      hostWatchdogRef.current = null;
    }
  }, []);

  const clearAiTimers = useCallback(() => {
    aiTimersRef.current.forEach((id) => window.clearTimeout(id));
    aiTimersRef.current = [];
  }, []);

  const clearMatchmakingTimers = useCallback(() => {
    mmActiveRef.current = false;
    if (mmIntervalsRef.current.poll !== null) window.clearInterval(mmIntervalsRef.current.poll);
    if (mmIntervalsRef.current.tick !== null) window.clearInterval(mmIntervalsRef.current.tick);
    if (mmIntervalsRef.current.fallback !== null) window.clearTimeout(mmIntervalsRef.current.fallback);
    mmIntervalsRef.current = { poll: null, tick: null, fallback: null };
    setRandomSearching(false);
    setRandomElapsed(0);
  }, []);

  const releaseMyQueueLock = useCallback(() => {
    const pid = activeQueuePeerIdRef.current;
    if (!pid) return;
    activeQueuePeerIdRef.current = null;
    if (auth.user?.id) {
      void leaveMatchmakingQueue(auth.user.id, pid);
    }
  }, [auth.user?.id]);

  const cleanupPeer = useCallback(() => {
    clearAutoAdvance();
    clearWatchdog();
    clearAiTimers();
    clearMatchmakingTimers();
    releaseMyQueueLock();
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }
    setOnlineStatus('idle');
    setRoomCode(null);
    setOpponentReadyNotice(false);
    setDisconnectedNotice(false);
    setMatchReward(null);
    setRewardLoading(false);
    updateRematchReady({ p1: false, p2: false });
  }, [
    releaseMyQueueLock,
    clearAutoAdvance,
    clearWatchdog,
    clearAiTimers,
    clearMatchmakingTimers,
    updateRematchReady,
  ]);

  useEffect(() => {
    return () => {
      cleanupPeer();
    };
  }, [cleanupPeer]);

  // Remove from matchmaking queue immediately if tab/window closes while searching (using keepalive fetch)
  useEffect(() => {
    if (!randomSearching || !auth.user?.id) return;
    const uid = auth.user.id;
    const token = auth.accessToken ?? undefined;
    const handleUnload = () => {
      const pid = activeQueuePeerIdRef.current;
      if (!pid) return;
      activeQueuePeerIdRef.current = null;
      leaveMatchmakingQueueKeepalive(uid, pid, token);
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, [randomSearching, auth.user?.id, auth.accessToken]);

  // Sync server-claimed daily missions, achievements, and cross-device progress when logged in
  useEffect(() => {
    if (!auth.user || !auth.profile) return;
    setPlayerStats(applyServerStats(auth.profile.stats));
    setMissionState(applyServerMissionProgress(auth.profile.daily_mission_progress));

    // Flush any leftover deltas from a previous force-quit, then apply fresh server state
    void auth.syncPlayerProgress().then((synced) => {
      if (synced?.stats) setPlayerStats(applyServerStats(synced.stats));
      if (synced?.daily_mission_progress) {
        setMissionState(applyServerMissionProgress(synced.daily_mission_progress));
      }
    });
  }, [auth.user?.id, auth.profile?.id, auth.syncPlayerProgress]);

  useEffect(() => {
    if (!auth.user) return;
    void auth.fetchClaimedMissionsToday().then((claimedIds) => {
      if (claimedIds.length > 0) {
        setMissionState(mergeServerClaimedMissions(claimedIds));
      }
    });
    void auth.fetchClaimedAchievements().then((claimedIds) => {
      if (claimedIds.length > 0) {
        setPlayerStats(mergeServerClaimedAchievements(claimedIds));
      }
    });
  }, [auth.user, auth.fetchClaimedMissionsToday, auth.fetchClaimedAchievements]);

  // Flush pending stats/missions on tab close or mobile app background/unload
  useEffect(() => {
    if (!auth.user) return;
    const handleUnload = () => {
      auth.syncPlayerProgressKeepalive();
    };
    window.addEventListener('beforeunload', handleUnload);
    window.addEventListener('pagehide', handleUnload);
    return () => {
      window.removeEventListener('beforeunload', handleUnload);
      window.removeEventListener('pagehide', handleUnload);
    };
  }, [auth.user, auth.syncPlayerProgressKeepalive]);

  // Track active ranked match in localStorage so mid-match refresh/tab-close cannot dodge rating loss
  useEffect(() => {
    const isRanked = mode === 'random' || mode === 'ai_random';
    if (
      isRanked &&
      screen === 'battle' &&
      matchState &&
      matchState.phase !== 'game_over' &&
      auth.user?.id &&
      matchState.roomToken
    ) {
      saveActiveRankedMatch({
        roomToken: matchState.roomToken,
        userId: auth.user.id,
        savedAt: Date.now(),
      });
    } else if (matchState?.phase === 'game_over') {
      clearActiveRankedMatch();
    }
  }, [mode, screen, matchState?.phase, matchState?.roomToken, auth.user?.id]);

  // On desktop refresh/tab-close during an active ranked match, send FORFEIT and keepalive rating penalty
  // (Intentionally uses beforeunload only, NOT pagehide/visibilitychange, so mobile app switching is never penalized)
  useEffect(() => {
    const isRanked = mode === 'random' || mode === 'ai_random';
    if (
      !isRanked ||
      screen !== 'battle' ||
      !matchState ||
      matchState.phase === 'game_over' ||
      !auth.user ||
      !matchState.roomToken
    ) {
      return;
    }
    const token = matchState.roomToken;
    const handleRankedBeforeUnload = () => {
      if (modeRef.current === 'random') {
        peerRef.current?.send({ type: 'FORFEIT', slot: mySlotRef.current });
      }
      if (!claimedTokensRef.current.has(token)) {
        auth.claimMatchRewardKeepalive(token, false, true, 'random', false);
      }
    };
    window.addEventListener('beforeunload', handleRankedBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleRankedBeforeUnload);
    };
  }, [
    mode,
    screen,
    matchState?.phase,
    matchState?.roomToken,
    auth.user,
    auth.claimMatchRewardKeepalive,
  ]);

  // On boot (home screen), settle any abandoned ranked match left over from a refresh/close
  useEffect(() => {
    if (screen !== 'home' || !auth.user || !auth.profile) return;
    const saved = loadActiveRankedMatch();
    if (!saved) return;
    if (saved.userId !== auth.user.id) {
      clearActiveRankedMatch();
      return;
    }
    clearActiveRankedMatch();
    if (claimedTokensRef.current.has(saved.roomToken)) return;
    claimedTokensRef.current.add(saved.roomToken);
    setRandomMatchNotice('이전 랭크전 진행 중 새로고침/이탈이 감지되어 기권 패배 처리되었습니다.');
    void auth.claimMatchReward(saved.roomToken, false, true, 'random', false).then((res) => {
      if (!res || res.already_claimed) {
        void auth.refreshProfile();
      }
    });
  }, [screen, auth.user, auth.profile, auth.claimMatchReward, auth.refreshProfile]);

  // Track daily mission & player stats on each resolved round (Ranked mode only)
  useEffect(() => {
    if (mode !== 'random' && mode !== 'ai_random') return;
    if (!matchState || matchState.phase !== 'revealing' || !matchState.lastResolution) return;
    const res = matchState.lastResolution;
    const roundKey = `${matchState.roomToken}:${res.round}:${matchState.mjpState?.step ?? 0}:${res.p1Hand}:${res.p2Hand}`;
    if (recordedRoundsRef.current.has(roundKey)) return;
    recordedRoundsRef.current.add(roundKey);

    const activeSlot: PlayerSlot = mySlot;
    const myHand = activeSlot === 'p1' ? res.p1Hand : res.p2Hand;
    const wonRound = res.winner === activeSlot;
    const isDraw = res.winner === 'draw';
    const damageDealt = activeSlot === 'p1' ? res.p2DamageTaken : res.p1DamageTaken;
    const heal = activeSlot === 'p1' ? res.p1Heal : res.p2Heal;
    const lucky = activeSlot === 'p1' ? res.p1Lucky : res.p2Lucky;
    const phoenixRevived = activeSlot === 'p1' ? res.p1Phoenix : res.p2Phoenix;

    setMissionState(recordRoundMissionProgress(wonRound, myHand));
    setPlayerStats(
      recordRoundStats({
        myHand,
        wonRound,
        isDraw,
        damageDealt,
        heal,
        lucky,
        phoenixRevived,
      }),
    );
  }, [matchState, mode, mySlot]);

  // Track daily mission & player stats on match completion (Ranked mode only; excluding forfeit losses for missions)
  useEffect(() => {
    if (mode !== 'random' && mode !== 'ai_random') return;
    if (!matchState || matchState.phase !== 'game_over') return;
    const token = matchState.roomToken;
    if (!token || recordedMatchMissionsRef.current.has(token)) return;
    recordedMatchMissionsRef.current.add(token);

    const activeSlot: PlayerSlot = mySlot;
    const myPlayer = activeSlot === 'p1' ? matchState.p1 : matchState.p2;
    const wonMatch = matchState.matchWinner === activeSlot;
    const isDraw = matchState.matchWinner === 'draw';
    const wasForfeitLoss = matchState.forfeitLoser === activeSlot;

    setMissionState(recordMatchEndMissionProgress(wonMatch, wasForfeitLoss));
    setPlayerStats(
      recordMatchEndStats({
        wonMatch,
        isDraw,
        wasForfeitLoss,
        myAugments: myPlayer.augments,
        myFinalHp: myPlayer.hp,
        phoenixUsed: myPlayer.phoenixUsed,
      }),
    );

    if (auth.user) {
      void auth.syncPlayerProgress().then((synced) => {
        if (synced?.stats) setPlayerStats(applyServerStats(synced.stats));
        if (synced?.daily_mission_progress) {
          setMissionState(applyServerMissionProgress(synced.daily_mission_progress));
        }
      });
    }
  }, [matchState, mode, mySlot, auth.user, auth.syncPlayerProgress]);

  const handleClaimDailyMission = useCallback(
    async (missionId: DailyMissionId, reward: number): Promise<{ error?: string }> => {
      await auth.syncPlayerProgress();
      const res = await auth.claimDailyMission(missionState.date, missionId, reward);
      if (!res.error) {
        setMissionState(markMissionClaimedLocal(missionId));
      }
      return res;
    },
    [auth, missionState.date],
  );

  const handleClaimAchievement = useCallback(
    async (achievementId: AchievementId): Promise<{ error?: string }> => {
      await auth.syncPlayerProgress();
      const res = await auth.claimAchievement(achievementId);
      if (!res.error) {
        setPlayerStats(markAchievementClaimedLocal(achievementId));
      }
      return res;
    },
    [auth],
  );

  const claimableMissionCount = countClaimableMissions(missionState, Boolean(auth.user));
  const claimableAchievementCount = countClaimableAchievements(
    playerStats,
    auth.profile,
    Boolean(auth.user),
  );
  const claimableXmasCount = countClaimableXmasRewards(
    auth.profile?.xmas_event_state,
    Boolean(auth.user),
  );

  // Open AuthModal automatically if OAuth redirect returned an error; close AuthModal once signed in
  useEffect(() => {
    if (auth.oauthError && !auth.user) {
      setAuthModalOpen(true);
    }
  }, [auth.oauthError, auth.user]);

  useEffect(() => {
    if (auth.user && authModalOpen) {
      setAuthModalOpen(false);
      setAuthReason(null);
    }
  }, [auth.user, authModalOpen]);

  const { claimMatchReward } = auth;

  // Automatic reward settlement RPC when a match enters game_over
  useEffect(() => {
    if (!matchState || matchState.phase !== 'game_over') return;
    if (mode === 'local') return;
    if (!auth.user || !auth.profile) return;

    const token = matchState.roomToken;
    if (!token || claimedTokensRef.current.has(token)) return;
    claimedTokensRef.current.add(token);

    const isWin = matchState.matchWinner === mySlot;
    const isDraw = matchState.matchWinner === 'draw';
    const isAfkLoss = matchState.forfeitLoser === mySlot;
    const rpcMode: 'random' | 'friend' =
      mode === 'random' || mode === 'ai_random' ? 'random' : 'friend';

    // On draw in friend match no coins; on random draw grant participation coins with 0 rating delta
    if (isDraw && rpcMode === 'friend') return;

    setRewardLoading(true);
    claimMatchReward(token, isWin, isAfkLoss, rpcMode, isDraw)
      .then((res) => {
        if (res) {
          setMatchReward(res);
        } else {
          claimedTokensRef.current.delete(token);
        }
      })
      .finally(() => {
        setRewardLoading(false);
      });
  }, [matchState, mode, mySlot, auth.user, auth.profile, claimMatchReward]);

  const isP2PMode = mode === 'online' || mode === 'random';

  const hostAdvanceAfterReveal = useCallback(() => {
    clearAutoAdvance();
    const cur = stateRef.current;
    if (!cur || cur.phase !== 'revealing') return;
    const curMode = modeRef.current;
    const rawNext = advanceAfterReveal(cur, curMode);
    const next = withMatchWinScore(rawNext, cur.sessionScore);
    setOpponentReadyNotice(false);
    updateMatchState(next);
    if (curMode === 'online' || curMode === 'random') {
      peerRef.current?.send({
        type: 'SYNC_STATE',
        state: sanitizeStateForGuest(next),
      });
    }
  }, [clearAutoAdvance, updateMatchState]);

  const hostTryResolveRound = useCallback(
    (cur: MatchState) => {
      if (!cur.p1Choice || !cur.p2Choice) return;
      const resolution = resolveRound(
        cur.p1,
        cur.p2,
        cur.p1Choice,
        cur.p2Choice,
        cur.round,
        cur.consecutiveDraws,
        cur.mjpState,
        cur.p1Bluff,
        cur.p2Bluff,
        Math.random,
        cur.fairPlayRoundsLeft ?? 0,
      );
      const revealedState: MatchState = {
        ...cur,
        p1: resolution.nextP1,
        p2: resolution.nextP2,
        consecutiveDraws: resolution.nextConsecutiveDraws,
        mjpState: resolution.nextMjpState,
        lastResolution: resolution,
        stageBgOwner:
          resolution.winner !== 'draw' ? resolution.winner : (cur.stageBgOwner ?? null),
        phase: 'revealing',
      };
      setOpponentReadyNotice(false);
      updateMatchState(revealedState);
      if (modeRef.current === 'online' || modeRef.current === 'random') {
        peerRef.current?.send({
          type: 'ROUND_RESOLVED',
          resolution,
          nextState: revealedState,
        });
      }

      clearAutoAdvance();
      autoAdvanceTimerRef.current = window.setTimeout(() => {
        hostAdvanceAfterReveal();
      }, 4000);
    },
    [clearAutoAdvance, hostAdvanceAfterReveal, updateMatchState],
  );

  const hostTryFinalizeDraft = useCallback(
    (cur: MatchState) => {
      if (!cur.p1DraftPicked || !cur.p2DraftPicked) return;
      const next = finalizeAugmentDraft(
        cur,
        cur.p1DraftPicked,
        cur.p2DraftPicked,
        Math.random,
        modeRef.current,
      );
      setOpponentReadyNotice(false);
      updateMatchState(next);
      if (modeRef.current === 'online' || modeRef.current === 'random') {
        peerRef.current?.send({
          type: 'SYNC_STATE',
          state: sanitizeStateForGuest(next),
        });
      }
    },
    [updateMatchState],
  );

  // ================= SMART AI BOT LOOP (mode === 'ai_random') =================
  useEffect(() => {
    clearAiTimers();
    if (mode !== 'ai_random' || screen !== 'battle' || !matchState) return;

    if (matchState.phase === 'augment_draft' && matchState.p2DraftPicked === null) {
      const delay = randomAiDelayMs();
      const t = window.setTimeout(() => {
        const cur = stateRef.current;
        if (!cur || cur.phase !== 'augment_draft' || cur.p2DraftPicked !== null) return;
        const aiPick = pickAiAugment(cur.p2DraftChoices);
        const updated: MatchState = { ...cur, p2DraftPicked: aiPick };
        updateMatchState(updated);
        if (updated.p1DraftPicked && updated.p2DraftPicked) {
          hostTryFinalizeDraft(updated);
        } else {
          setOpponentReadyNotice(true);
        }
      }, delay);
      aiTimersRef.current.push(t);
    } else if (matchState.phase === 'choosing' && matchState.p2Choice === null) {
      const delay = randomAiDelayMs();
      const plannedHand = pickAiHand(
        matchState.p2,
        matchState.p1,
        matchState.p1Bluff,
        matchState.mjpState,
      );

      // If AI owns Mind Games, send a bluff midway with 55% chance
      if (matchState.p2.augments.includes('mind_games') && !matchState.p2Bluff && Math.random() < 0.55) {
        const bluffDelay = Math.max(600, Math.min(delay - 500, 1400));
        const bt = window.setTimeout(() => {
          const cur = stateRef.current;
          if (!cur || cur.phase !== 'choosing' || cur.p2Choice !== null) return;
          const bluff = pickAiBluff(plannedHand);
          sound.playTick(true);
          updateMatchState({ ...cur, p2Bluff: bluff });
        }, bluffDelay);
        aiTimersRef.current.push(bt);
      }

      const ct = window.setTimeout(() => {
        const cur = stateRef.current;
        if (!cur || cur.phase !== 'choosing' || cur.p2Choice !== null) return;
        // Re-evaluate if human sent a bluff while AI was thinking!
        const finalHand = cur.p1Bluff
          ? pickAiHand(cur.p2, cur.p1, cur.p1Bluff, cur.mjpState)
          : plannedHand;
        const updated: MatchState = { ...cur, p2Choice: finalHand };
        updateMatchState(updated);
        if (updated.p1Choice && updated.p2Choice) {
          hostTryResolveRound(updated);
        } else {
          setOpponentReadyNotice(true);
        }
      }, delay);
      aiTimersRef.current.push(ct);
    }

    return () => {
      clearAiTimers();
    };
  }, [
    mode,
    screen,
    matchState?.phase,
    matchState?.round,
    matchState?.mjpState?.step,
    matchState?.p2DraftPicked,
    matchState?.p2Choice,
    clearAiTimers,
    updateMatchState,
    hostTryFinalizeDraft,
    hostTryResolveRound,
  ]);

  // Online P2P sync recovery + PING/PONG health check & auto-rejoin on mobile app resume / network recovery
  useEffect(() => {
    if (!isP2PMode || screen !== 'battle' || !matchState) return;

    const verifyAndRecoverPeer = () => {
      const peer = peerRef.current;
      if (!peer) return;
      peer.ensureAlive();
      if (mySlotRef.current !== 'p2') {
        if (!peer.isConnected()) {
          peer.retryReconnect();
        }
        return;
      }

      if (!peer.isConnected()) {
        peer.retryReconnect();
        return;
      }

      const pingSentAt = Date.now();
      peer.send({ type: 'PING' });
      peer.send({ type: 'REQUEST_SYNC' });

      window.setTimeout(() => {
        if (lastPongRef.current < pingSentAt && peerRef.current === peer) {
          peer.retryReconnect();
        }
      }, 1500);
    };

    const handleResume = () => {
      if (document.visibilityState === 'visible' || document.hasFocus()) {
        verifyAndRecoverPeer();
      }
    };

    const handleOnline = () => {
      verifyAndRecoverPeer();
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);
    window.addEventListener('pageshow', handleResume);
    window.addEventListener('online', handleOnline);

    let pollTimer: number | null = null;
    if (
      mySlot === 'p2' &&
      ((matchState.phase === 'augment_draft' && matchState.p2DraftPicked !== null) ||
        (matchState.phase === 'choosing' && matchState.p2Choice !== null) ||
        matchState.phase === 'revealing')
    ) {
      pollTimer = window.setInterval(() => {
        if (!peerRef.current?.isConnected()) {
          peerRef.current?.retryReconnect();
        } else {
          peerRef.current?.send({ type: 'REQUEST_SYNC' });
        }
      }, 2500);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('pageshow', handleResume);
      window.removeEventListener('online', handleOnline);
      if (pollTimer !== null) window.clearInterval(pollTimer);
    };
  }, [
    isP2PMode,
    screen,
    mySlot,
    matchState?.phase,
    matchState?.round,
    matchState?.p2DraftPicked,
    matchState?.p2Choice,
  ]);

  // Online Host master watchdog (Wall-clock based for draft, choosing, AND revealing)
  useEffect(() => {
    clearWatchdog();
    if (!isP2PMode || mySlot !== 'p1' || screen !== 'battle' || !matchState) return;

    const phase = matchState.phase;
    if (phase !== 'augment_draft' && phase !== 'choosing' && phase !== 'revealing') return;

    const introGraceSec = phase === 'augment_draft' && matchState.round === 1 ? 5 : 0;
    const graceSec =
      phase === 'augment_draft'
        ? DRAFT_TIMER_SECONDS + 3 + introGraceSec
        : phase === 'choosing'
          ? ROUND_TIMER_SECONDS + 3
          : 4;
    const deadline = Date.now() + graceSec * 1000;

    const checkWatchdog = () => {
      if (Date.now() < deadline) return;
      clearWatchdog();
      const cur = stateRef.current;
      if (!cur || cur.phase !== phase) return;

      if (phase === 'revealing') {
        hostAdvanceAfterReveal();
      } else if (phase === 'augment_draft') {
        let base = cur;
        let p1Pick = base.p1DraftPicked;
        let p2Pick = base.p2DraftPicked;

        if (!p1Pick) {
          base = applyDraftTimeout(base, 'p1');
          if (base.phase === 'game_over') {
            base = withMatchWinScore(base, cur.sessionScore);
            setOpponentReadyNotice(false);
            updateMatchState(base);
            peerRef.current?.send({ type: 'SYNC_STATE', state: sanitizeStateForGuest(base) });
            return;
          }
          p1Pick = base.p1DraftChoices[Math.floor(Math.random() * base.p1DraftChoices.length)];
        }
        if (!p2Pick) {
          base = applyDraftTimeout(base, 'p2');
          if (base.phase === 'game_over') {
            base = withMatchWinScore(base, cur.sessionScore);
            setOpponentReadyNotice(false);
            updateMatchState(base);
            peerRef.current?.send({ type: 'SYNC_STATE', state: sanitizeStateForGuest(base) });
            return;
          }
          p2Pick = base.p2DraftChoices[Math.floor(Math.random() * base.p2DraftChoices.length)];
        }

        if (p1Pick && p2Pick) {
          const next = finalizeAugmentDraft(base, p1Pick, p2Pick);
          setOpponentReadyNotice(false);
          updateMatchState(next);
          peerRef.current?.send({ type: 'SYNC_STATE', state: sanitizeStateForGuest(next) });
        }
      } else if (phase === 'choosing') {
        const p1Choice = cur.p1Choice ?? getRandomPlayableHand();
        const p2Choice = cur.p2Choice ?? getRandomPlayableHand();
        const updated: MatchState = { ...cur, p1Choice, p2Choice };
        hostTryResolveRound(updated);
      }
    };

    const intervalId = window.setInterval(checkWatchdog, 1000);
    hostWatchdogRef.current = intervalId;

    const handleResume = () => {
      if (document.visibilityState === 'visible' || document.hasFocus()) {
        checkWatchdog();
      }
    };
    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
      clearWatchdog();
    };
  }, [
    isP2PMode,
    mySlot,
    screen,
    matchState?.phase,
    matchState?.round,
    matchState?.mjpState?.step,
    clearWatchdog,
    updateMatchState,
    hostAdvanceAfterReveal,
    hostTryResolveRound,
  ]);

  const handleNetMessage = useCallback(
    (msg: NetMessage) => {
      const slot = mySlotRef.current;
      const curMode = modeRef.current;

      if (slot === 'p1') {
        // HOST handles Guest messages
        switch (msg.type) {
          case 'REJOIN': {
            setDisconnectedNotice(false);
            const cur = stateRef.current;
            if (cur) {
              if (cur.phase === 'revealing' && cur.lastResolution) {
                peerRef.current?.send({
                  type: 'ROUND_RESOLVED',
                  resolution: cur.lastResolution,
                  nextState: cur,
                });
              } else {
                peerRef.current?.send({
                  type: 'SYNC_STATE',
                  state: sanitizeStateForGuest(cur),
                });
              }
              return;
            }
            // Fall through if no active match yet
            const initial: MatchState = {
              ...createInitialMatchState(
                hostNameRef.current,
                msg.name || '게스트',
                curMode,
                Math.random,
                {
                  p1Skin: mySkinRef.current,
                  p2Skin: msg.skinId ?? 'default',
                  p1Bg: myBgRef.current,
                  p2Bg: msg.bgId ?? 'default_cream',
                  p1Rating: myRatingRef.current,
                  p2Rating: msg.rating,
                },
              ),
              sessionScore: { p1: 0, p2: 0 },
            };
            clearMatchmakingTimers();
            releaseMyQueueLock();
            setOpponentReadyNotice(false);
            setMatchReward(null);
            updateRematchReady({ p1: false, p2: false });
            updateMatchState(initial);
            setScreen('battle');
            peerRef.current?.send({
              type: 'START_MATCH',
              state: sanitizeStateForGuest(initial),
            });
            break;
          }
          case 'HELLO': {
            const initial: MatchState = {
              ...createInitialMatchState(
                hostNameRef.current,
                msg.name || '게스트',
                curMode,
                Math.random,
                {
                  p1Skin: mySkinRef.current,
                  p2Skin: msg.skinId ?? 'default',
                  p1Bg: myBgRef.current,
                  p2Bg: msg.bgId ?? 'default_cream',
                  p1Rating: myRatingRef.current,
                  p2Rating: msg.rating,
                },
              ),
              sessionScore: { p1: 0, p2: 0 },
            };
            clearMatchmakingTimers();
            releaseMyQueueLock();
            setOpponentReadyNotice(false);
            setDisconnectedNotice(false);
            setMatchReward(null);
            updateRematchReady({ p1: false, p2: false });
            updateMatchState(initial);
            setScreen('battle');
            peerRef.current?.send({
              type: 'START_MATCH',
              state: sanitizeStateForGuest(initial),
            });
            break;
          }
          case 'REQUEST_SYNC': {
            const cur = stateRef.current;
            if (!cur) return;
            if (cur.phase === 'revealing' && cur.lastResolution) {
              peerRef.current?.send({
                type: 'ROUND_RESOLVED',
                resolution: cur.lastResolution,
                nextState: cur,
              });
            } else {
              peerRef.current?.send({
                type: 'SYNC_STATE',
                state: sanitizeStateForGuest(cur),
              });
            }
            break;
          }
          case 'GUEST_REROLL_AUGMENT': {
            const cur = stateRef.current;
            if (!cur || cur.phase !== 'augment_draft') return;
            const rerolled = rerollDraftForPlayer(cur, 'p2', curMode);
            updateMatchState(rerolled);
            peerRef.current?.send({
              type: 'SYNC_STATE',
              state: sanitizeStateForGuest(rerolled),
            });
            break;
          }
          case 'GUEST_PICK_AUGMENT': {
            const cur = stateRef.current;
            if (!cur || cur.phase !== 'augment_draft' || cur.p2DraftPicked !== null) return;
            // Validate Guest actually picked one of their offered draft choices (prevents augment injection)
            if (typeof msg.augmentId !== 'string' || !cur.p2DraftChoices.includes(msg.augmentId)) {
              return;
            }
            let base = cur;
            if (msg.isTimeout) {
              base = applyDraftTimeout(base, 'p2');
              if (base.phase === 'game_over') {
                base = withMatchWinScore(base, cur.sessionScore);
                setOpponentReadyNotice(false);
                updateMatchState(base);
                peerRef.current?.send({
                  type: 'SYNC_STATE',
                  state: sanitizeStateForGuest(base),
                });
                return;
              }
            }
            const updated: MatchState = { ...base, p2DraftPicked: msg.augmentId };
            updateMatchState(updated);
            if (updated.p1DraftPicked && updated.p2DraftPicked) {
              hostTryFinalizeDraft(updated);
            } else {
              setOpponentReadyNotice(true);
            }
            break;
          }
          case 'SEND_BLUFF': {
            const cur = stateRef.current;
            if (!cur || cur.phase !== 'choosing' || cur.p2Bluff !== null) return;
            if (msg.hand !== 'rock' && msg.hand !== 'scissors' && msg.hand !== 'paper') return;
            sound.playTick(true);
            // Host only accepts bluff updates for Guest ('p2') to prevent slot spoofing
            const updated: MatchState = { ...cur, p2Bluff: msg.hand };
            updateMatchState(updated);
            break;
          }
          case 'SEND_EMOTE': {
            if (!msg.emoteId || !(msg.emoteId in EMOTE_MAP)) return;
            setActiveEmoteEvent({
              slot: 'p2',
              emoteId: msg.emoteId,
              key: Date.now() + Math.random(),
            });
            break;
          }
          case 'GUEST_COMMIT_HAND': {
            const cur = stateRef.current;
            if (!cur || cur.phase !== 'choosing' || cur.p2Choice !== null) return;
            if (msg.hand !== 'rock' && msg.hand !== 'scissors' && msg.hand !== 'paper') return;
            const updated: MatchState = { ...cur, p2Choice: msg.hand };
            updateMatchState(updated);
            if (updated.p1Choice && updated.p2Choice) {
              hostTryResolveRound(updated);
            } else {
              setOpponentReadyNotice(true);
            }
            break;
          }
          case 'FORFEIT': {
            const cur = stateRef.current;
            if (!cur || cur.phase === 'game_over') return;
            // Host only allows Guest to forfeit their own slot ('p2') — prevents spoofed Host forfeit!
            const forfeited: MatchState = withMatchWinScore(
              {
                ...cur,
                phase: 'game_over',
                matchWinner: 'p1',
                forfeitLoser: 'p2',
                forfeitReason: 'surrender',
              },
              cur.sessionScore,
            );
            setOpponentReadyNotice(false);
            updateMatchState(forfeited);
            peerRef.current?.send({
              type: 'SYNC_STATE',
              state: sanitizeStateForGuest(forfeited),
            });
            break;
          }
          case 'REMATCH_READY': {
            const cur = stateRef.current;
            if (!cur) return;
            // Host only marks Guest ('p2') ready from incoming peer message
            const nextReady = {
              ...rematchReadyRef.current,
              p2: true,
            };
            updateRematchReady(nextReady);
            if (nextReady.p1 && nextReady.p2) {
              const fresh: MatchState = {
                ...createInitialMatchState(cur.p1.name, cur.p2.name, curMode, Math.random, {
                  p1Skin: cur.p1.skinId,
                  p2Skin: cur.p2.skinId,
                  p1Bg: cur.p1.bgId ?? 'default_cream',
                  p2Bg: cur.p2.bgId ?? 'default_cream',
                  p1Rating: cur.p1.rating,
                  p2Rating: cur.p2.rating,
                }),
                sessionScore: cur.sessionScore ?? { p1: 0, p2: 0 },
              };
              setOpponentReadyNotice(false);
              setMatchReward(null);
              updateRematchReady({ p1: false, p2: false });
              updateMatchState(fresh);
              peerRef.current?.send({
                type: 'REMATCH_START',
                state: sanitizeStateForGuest(fresh),
              });
            }
            break;
          }
          default:
            break;
        }
      } else {
        // GUEST handles Host messages
        if (msg.type === 'PONG') {
          lastPongRef.current = Date.now();
          return;
        }
        switch (msg.type) {
          case 'START_MATCH':
          case 'REMATCH_START': {
            clearMatchmakingTimers();
            releaseMyQueueLock();
            setOpponentReadyNotice(false);
            setDisconnectedNotice(false);
            setMatchReward(null);
            updateRematchReady({ p1: false, p2: false });
            updateMatchState(msg.state);
            setScreen('battle');
            break;
          }
          case 'REMATCH_READY': {
            // Guest only accepts Host ('p1') ready signal from incoming peer message
            updateRematchReady({
              ...rematchReadyRef.current,
              p1: true,
            });
            break;
          }
          case 'SYNC_STATE': {
            setOpponentReadyNotice(false);
            updateMatchState(msg.state);
            break;
          }
          case 'SEND_BLUFF': {
            const cur = stateRef.current;
            if (!cur || cur.phase !== 'choosing' || cur.p1Bluff !== null) return;
            if (msg.hand !== 'rock' && msg.hand !== 'scissors' && msg.hand !== 'paper') return;
            sound.playTick(true);
            // Guest only accepts bluff updates for Host ('p1') to prevent slot spoofing
            const updated: MatchState = { ...cur, p1Bluff: msg.hand };
            updateMatchState(updated);
            break;
          }
          case 'SEND_EMOTE': {
            if (!msg.emoteId || !(msg.emoteId in EMOTE_MAP)) return;
            // Guest only accepts emotes from Host ('p1')
            setActiveEmoteEvent({
              slot: 'p1',
              emoteId: msg.emoteId,
              key: Date.now() + Math.random(),
            });
            break;
          }
          case 'OPPONENT_READY': {
            setOpponentReadyNotice(true);
            break;
          }
          case 'FORFEIT': {
            const cur = stateRef.current;
            if (!cur || cur.phase === 'game_over') return;
            // Guest only allows Host ('p1') to forfeit its own slot — prevents spoofed Guest forfeit!
            const forfeited: MatchState = withMatchWinScore(
              {
                ...cur,
                phase: 'game_over',
                matchWinner: 'p2',
                forfeitLoser: 'p1',
                forfeitReason: 'surrender',
              },
              cur.sessionScore,
            );
            setOpponentReadyNotice(false);
            updateMatchState(forfeited);
            break;
          }
          case 'ROUND_RESOLVED': {
            setOpponentReadyNotice(false);
            updateMatchState(msg.nextState);
            break;
          }
          default:
            break;
        }
      }
    },
    [
      auth.user?.id,
      clearMatchmakingTimers,
      hostTryFinalizeDraft,
      hostTryResolveRound,
      updateMatchState,
      updateRematchReady,
    ],
  );

  // ================= MODE LAUNCHERS =================

  const handleOpenAuth = (reason?: string) => {
    setAuthReason(reason ?? null);
    setAuthModalOpen(true);
  };

  const handleOpenShop = () => {
    setShopOpen(true);
  };

  const launchAiFallbackMatch = useCallback(() => {
    const profile = auth.profile;
    if (!profile) return;

    clearMatchmakingTimers();
    releaseMyQueueLock();
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }

    const ai = createAiOpponent(profile.rating);
    updateMode('ai_random');
    setMySlot('p1');
    mySlotRef.current = 'p1';
    setOpponentReadyNotice(false);
    setDisconnectedNotice(false);
    setMatchReward(null);

    const initial: MatchState = {
      ...createInitialMatchState(profile.nickname, ai.name, 'ai_random', Math.random, {
        p1Skin: profile.equipped_skin,
        p2Skin: ai.skinId,
        p1Bg: profile.equipped_bg,
        p2Bg: ai.bgId,
        p1Rating: profile.rating,
        p2Rating: ai.rating,
      }),
      sessionScore: { p1: 0, p2: 0 },
    };

    sound.playAugmentPick('rare');
    updateMatchState(initial);
    setScreen('battle');
  }, [auth.profile, auth.user?.id, clearMatchmakingTimers, updateMatchState, updateMode]);

  const handleStartRandomMatch = useCallback(async () => {
    if (mmActiveRef.current || mmClaimingRef.current) return;
    if (!auth.user) {
      handleOpenAuth('온라인 랜덤 매치는 로그인 후 이용할 수 있습니다.');
      return;
    }
    if (!auth.profile) {
      void auth.refreshProfile();
      auth.openNicknameSetup();
      return;
    }

    setRandomMatchNotice(null);
    cleanupPeer();
    const myUserId = auth.user.id;
    const myProfile = auth.profile;
    const myPeerId = generateMatchmakingPeerId(myUserId);

    mmClaimingRef.current = true;
    const claimResult = await claimMatchmakingQueue(myUserId, myPeerId, myProfile.rating);
    mmClaimingRef.current = false;

    if (claimResult === 'already_in_queue') {
      sound.playDraw();
      setScreen('home');
      setRandomMatchNotice(
        '이미 다른 기기 또는 탭에서 같은 계정으로 랭크전 매칭을 진행 중입니다. 진행 중인 매칭이 끝난 뒤 다시 시도해 주세요.',
      );
      return;
    }
    if (claimResult === 'error') {
      sound.playDraw();
      setScreen('home');
      setRandomMatchNotice('매칭 대기열 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.');
      return;
    }

    activeQueuePeerIdRef.current = myPeerId;

    updateMode('random');
    setMySlot('p1');
    mySlotRef.current = 'p1';
    hostNameRef.current = myProfile.nickname;
    guestNameRef.current = myProfile.nickname;
    mySkinRef.current = myProfile.equipped_skin;
    myBgRef.current = myProfile.equipped_bg;
    myRatingRef.current = myProfile.rating;

    mmActiveRef.current = true;
    setRandomSearching(true);
    setRandomElapsed(0);
    setScreen('home');

    const startTime = Date.now();
    let connectInitiated = false;
    let currentTargetPeerId: string | null = null;
    let pendingConnectTimer: number | null = null;
    const failedPeerIds = new Set<string>();

    const clearPendingAttempt = (markFailed: boolean) => {
      if (pendingConnectTimer !== null) {
        window.clearTimeout(pendingConnectTimer);
        pendingConnectTimer = null;
      }
      if (markFailed && currentTargetPeerId) {
        failedPeerIds.add(currentTargetPeerId);
      }
      currentTargetPeerId = null;
      connectInitiated = false;
    };

    const session = new PeerSession({
      onConnected: () => {
        if (pendingConnectTimer !== null) {
          window.clearTimeout(pendingConnectTimer);
          pendingConnectTimer = null;
        }
        if (!mmActiveRef.current && stateRef.current) return;
        if (mySlotRef.current === 'p2') {
          lastPongRef.current = Date.now();
          session.send({
            type: 'HELLO',
            name: myProfile.nickname,
            skinId: myProfile.equipped_skin,
            bgId: myProfile.equipped_bg,
            rating: myProfile.rating,
          });
        }
      },
      onReconnected: () => {
        setDisconnectedNotice(false);
        if (mySlotRef.current === 'p2') {
          lastPongRef.current = Date.now();
          session.send({
            type: 'REJOIN',
            name: myProfile.nickname,
            skinId: myProfile.equipped_skin,
            bgId: myProfile.equipped_bg,
            rating: myProfile.rating,
          });
        } else {
          const cur = stateRef.current;
          if (cur) {
            session.send({ type: 'SYNC_STATE', state: sanitizeStateForGuest(cur) });
          }
        }
      },
      onMessage: handleNetMessage,
      onDisconnected: () => {
        if (stateRef.current) setDisconnectedNotice(true);
      },
      onError: () => {
        // If outgoing connection to a stale ghost peer failed, mark it failed and resume searching
        if (mmActiveRef.current && connectInitiated && !stateRef.current) {
          clearPendingAttempt(true);
          session.cancelPendingConnect();
          setMySlot('p1');
          mySlotRef.current = 'p1';
        }
      },
    });
    peerRef.current = session;

    session.openMatchmakingPeer(
      myPeerId,
      async (openedId) => {
        if (!mmActiveRef.current) return;
        await refreshMatchmakingQueue(myUserId, openedId, myProfile.rating);

        const tryFindMatch = async () => {
          if (!mmActiveRef.current || connectInitiated) return;
          const opponent = await findOpponentInQueue(myUserId, myProfile.rating, failedPeerIds);
          if (!opponent || !mmActiveRef.current || connectInitiated) return;

          // Deterministic tie-breaker prevents simultaneous dual connect race:
          // Higher user_id initiates connect as Guest; lower user_id waits as Host.
          if (myUserId > opponent.user_id) {
            connectInitiated = true;
            currentTargetPeerId = opponent.peer_id;
            setMySlot('p2');
            mySlotRef.current = 'p2';
            session.connectToPeerId(opponent.peer_id);

            // If ghost peer doesn't open within 2.5s, abort and try next live candidate
            pendingConnectTimer = window.setTimeout(() => {
              if (!mmActiveRef.current || stateRef.current || peerRef.current !== session) return;
              clearPendingAttempt(true);
              session.cancelPendingConnect();
              setMySlot('p1');
              mySlotRef.current = 'p1';
              void tryFindMatch();
            }, 2500);
          } else {
            // Host waits for guest's incoming connection (still refreshes queue timestamp)
            await refreshMatchmakingQueue(myUserId, openedId, myProfile.rating);
          }
        };

        void tryFindMatch();
        mmIntervalsRef.current.poll = window.setInterval(() => {
          void tryFindMatch();
        }, 800);
      },
      () => {
        // Incoming peer connection arrived -> we are Host!
        clearPendingAttempt(false);
        setMySlot('p1');
        mySlotRef.current = 'p1';
      },
    );

    // Smooth 100ms UI progress ticker
    mmIntervalsRef.current.tick = window.setInterval(() => {
      if (!mmActiveRef.current) return;
      const elapsed = Math.min(7, (Date.now() - startTime) / 1000);
      setRandomElapsed(elapsed);
    }, 100);

    // 7-second timeout -> smart AI bot match (with 1.5s grace if P2P handshake already started)
    mmIntervalsRef.current.fallback = window.setTimeout(() => {
      if (!mmActiveRef.current) return;
      if (connectInitiated && !stateRef.current) {
        mmIntervalsRef.current.fallback = window.setTimeout(() => {
          if (!mmActiveRef.current || stateRef.current) return;
          launchAiFallbackMatch();
        }, 1500);
        return;
      }
      launchAiFallbackMatch();
    }, 7_000);
  }, [auth, cleanupPeer, handleNetMessage, launchAiFallbackMatch, updateMode]);

  const handleCancelRandomMatch = useCallback(() => {
    cleanupPeer();
  }, [cleanupPeer]);

  const handleStartLocal = (p1Name: string, p2Name: string) => {
    cleanupPeer();
    updateMode('local');
    setMySlot('p1');
    mySlotRef.current = 'p1';
    const initial: MatchState = {
      ...createInitialMatchState(p1Name, p2Name, 'local', Math.random, {
        p1Skin: auth.profile?.equipped_skin ?? 'default',
        p2Skin: 'default',
        p1Bg: auth.profile?.equipped_bg ?? 'default_cream',
        p2Bg: 'default_cream',
      }),
      sessionScore: { p1: 0, p2: 0 },
    };
    updateMatchState(initial);
    setScreen('battle');
  };

  const handleCreateOnlineRoom = (myName: string) => {
    cleanupPeer();
    setOnlineError(null);
    setOnlineStatus('creating');
    updateMode('online');
    setMySlot('p1');
    mySlotRef.current = 'p1';
    hostNameRef.current = myName;

    const session = new PeerSession({
      onRoomCreated: (code) => {
        setRoomCode(code);
        setOnlineStatus('waiting');
      },
      onConnected: () => {},
      onReconnected: () => {
        setDisconnectedNotice(false);
        const cur = stateRef.current;
        if (cur) {
          if (cur.phase === 'revealing' && cur.lastResolution) {
            session.send({
              type: 'ROUND_RESOLVED',
              resolution: cur.lastResolution,
              nextState: cur,
            });
          } else {
            session.send({
              type: 'SYNC_STATE',
              state: sanitizeStateForGuest(cur),
            });
          }
        }
      },
      onMessage: handleNetMessage,
      onDisconnected: () => {
        setDisconnectedNotice(true);
      },
      onError: (errMsg) => {
        setOnlineError(errMsg);
        setOnlineStatus('idle');
      },
    });
    peerRef.current = session;
    session.createRoom();
  };

  const handleJoinOnlineRoom = (code: string, myName: string) => {
    cleanupPeer();
    setOnlineError(null);
    setOnlineStatus('joining');
    setRoomCode(code);
    updateMode('online');
    setMySlot('p2');
    mySlotRef.current = 'p2';
    guestNameRef.current = myName;

    const session = new PeerSession({
      onConnected: () => {
        lastPongRef.current = Date.now();
        session.send({
          type: 'HELLO',
          name: myName,
          skinId: mySkinRef.current,
          bgId: myBgRef.current,
          rating: myRatingRef.current,
        });
      },
      onReconnected: () => {
        lastPongRef.current = Date.now();
        setDisconnectedNotice(false);
        session.send({
          type: 'REJOIN',
          name: guestNameRef.current,
          skinId: mySkinRef.current,
          bgId: myBgRef.current,
          rating: myRatingRef.current,
        });
      },
      onMessage: handleNetMessage,
      onDisconnected: () => {
        setDisconnectedNotice(true);
      },
      onError: (errMsg) => {
        setOnlineError(errMsg);
        setOnlineStatus('idle');
      },
    });
    peerRef.current = session;
    session.joinRoom(code);
  };

  const handleCancelOnline = () => {
    cleanupPeer();
    setOnlineError(null);
  };

  const handleExitBattle = () => {
    clearActiveRankedMatch();
    cleanupPeer();
    updateMatchState(null);
    setScreen('home');
  };

  const handleForfeitExit = () => {
    clearActiveRankedMatch();
    const cur = stateRef.current;
    const curMode = modeRef.current;
    const slot = mySlotRef.current;

    if (cur && cur.phase !== 'game_over') {
      if (curMode === 'online' || curMode === 'random') {
        peerRef.current?.send({ type: 'FORFEIT', slot });
      }
      if (
        (curMode === 'random' || curMode === 'ai_random') &&
        auth.user &&
        auth.profile &&
        cur.roomToken &&
        !claimedTokensRef.current.has(cur.roomToken)
      ) {
        claimedTokensRef.current.add(cur.roomToken);
        void claimMatchReward(cur.roomToken, false, true, 'random', false);
      }
    }

    // Small delay on P2P so FORFEIT message flushes before destroying DataConnection
    if (curMode === 'online' || curMode === 'random') {
      window.setTimeout(() => {
        cleanupPeer();
      }, 150);
    } else {
      cleanupPeer();
    }
    updateMatchState(null);
    setScreen('home');
  };

  // ================= IN-BATTLE ACTIONS =================

  const handleRerollAugment = useCallback(
    (slot: PlayerSlot) => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'augment_draft') return;
      const curMode = modeRef.current;

      if (curMode === 'local' || curMode === 'ai_random') {
        updateMatchState(rerollDraftForPlayer(cur, slot, curMode));
        return;
      }

      if (mySlotRef.current === 'p1') {
        const rerolled = rerollDraftForPlayer(cur, 'p1', curMode);
        updateMatchState(rerolled);
        peerRef.current?.send({
          type: 'SYNC_STATE',
          state: sanitizeStateForGuest(rerolled),
        });
      } else {
        peerRef.current?.send({ type: 'GUEST_REROLL_AUGMENT' });
      }
    },
    [updateMatchState],
  );

  const handlePickAugment = useCallback(
    (slot: PlayerSlot, augmentId: string, isTimeout = false) => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'augment_draft') return;
      const curMode = modeRef.current;

      if (curMode === 'local') {
        let base = cur;
        if (isTimeout) {
          base = applyDraftTimeout(base, slot);
          if (base.phase === 'game_over') {
            updateMatchState(withMatchWinScore(base, cur.sessionScore));
            return;
          }
        }
        if (slot === 'p1') {
          updateMatchState({
            ...base,
            p1DraftPicked: augmentId,
            phase: 'local_handoff_draft',
            localTurn: 'p2',
          });
        } else {
          const p1Pick = base.p1DraftPicked;
          if (!p1Pick) return;
          const next = finalizeAugmentDraft(base, p1Pick, augmentId, Math.random, 'local');
          updateMatchState(next);
        }
        return;
      }

      if (curMode === 'ai_random') {
        if (cur.p1DraftPicked !== null) return;
        let base = cur;
        if (isTimeout) {
          base = applyDraftTimeout(base, 'p1');
          if (base.phase === 'game_over') {
            updateMatchState(withMatchWinScore(base, cur.sessionScore));
            return;
          }
        }
        const updated: MatchState = { ...base, p1DraftPicked: augmentId };
        updateMatchState(updated);
        if (updated.p1DraftPicked && updated.p2DraftPicked) {
          hostTryFinalizeDraft(updated);
        }
        return;
      }

      // Online / Random P2P
      if (mySlotRef.current === 'p1') {
        if (cur.p1DraftPicked !== null) return;
        let base = cur;
        if (isTimeout) {
          base = applyDraftTimeout(base, 'p1');
          if (base.phase === 'game_over') {
            base = withMatchWinScore(base, cur.sessionScore);
            setOpponentReadyNotice(false);
            updateMatchState(base);
            peerRef.current?.send({
              type: 'SYNC_STATE',
              state: sanitizeStateForGuest(base),
            });
            return;
          }
        }
        const updated: MatchState = { ...base, p1DraftPicked: augmentId };
        updateMatchState(updated);
        if (updated.p1DraftPicked && updated.p2DraftPicked) {
          hostTryFinalizeDraft(updated);
        } else {
          peerRef.current?.send({ type: 'OPPONENT_READY', phase: 'draft' });
        }
      } else {
        if (cur.p2DraftPicked !== null) return;
        let base = cur;
        if (isTimeout) {
          base = applyDraftTimeout(base, 'p2');
        }
        updateMatchState({ ...base, p2DraftPicked: augmentId });
        peerRef.current?.send({ type: 'GUEST_PICK_AUGMENT', augmentId, isTimeout });
      }
    },
    [hostTryFinalizeDraft, updateMatchState],
  );

  const handleSendBluff = useCallback(
    (slot: PlayerSlot, hand: HandType) => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'choosing') return;
      if ((slot === 'p1' ? cur.p1Bluff : cur.p2Bluff) !== null) return;

      const updated: MatchState =
        slot === 'p1' ? { ...cur, p1Bluff: hand } : { ...cur, p2Bluff: hand };
      updateMatchState(updated);

      if (modeRef.current === 'online' || modeRef.current === 'random') {
        peerRef.current?.send({ type: 'SEND_BLUFF', slot, hand });
      }
    },
    [updateMatchState],
  );

  const handleSendEmote = useCallback((slot: PlayerSlot, emoteId: string) => {
    if (!(emoteId in EMOTE_MAP)) return;
    setActiveEmoteEvent({ slot, emoteId, key: Date.now() + Math.random() });
    if (modeRef.current === 'online' || modeRef.current === 'random') {
      peerRef.current?.send({ type: 'SEND_EMOTE', slot, emoteId });
    }
  }, []);

  // Occasional AI emote reaction during AI ranked matches
  useEffect(() => {
    if (mode !== 'ai_random' || screen !== 'battle' || !matchState) return;
    if (matchState.phase !== 'revealing' || !matchState.lastResolution) return;
    if (Math.random() > 0.38) return;
    const resWinner = matchState.lastResolution.winner;
    const pool =
      resWinner === 'p2'
        ? ['cool', 'laugh', 'thumbs_up', 'fire']
        : resWinner === 'p1'
          ? ['shock', 'angry', 'cry', 'cold']
          : ['thinking', 'eyes'];
    const picked = pool[Math.floor(Math.random() * pool.length)];
    const timer = window.setTimeout(() => {
      setActiveEmoteEvent({ slot: 'p2', emoteId: picked, key: Date.now() + Math.random() });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [mode, screen, matchState?.phase, matchState?.round]);

  const handleSelectHand = useCallback(
    (slot: PlayerSlot, hand: HandType) => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'choosing') return;
      const curMode = modeRef.current;

      if (curMode === 'local') {
        if (slot === 'p1') {
          updateMatchState({
            ...cur,
            p1Choice: hand,
            phase: 'local_handoff_choose',
            localTurn: 'p2',
          });
        } else {
          const p1Hand = cur.p1Choice;
          if (!p1Hand) return;
          const resolution = resolveRound(
            cur.p1,
            cur.p2,
            p1Hand,
            hand,
            cur.round,
            cur.consecutiveDraws,
            cur.mjpState,
            cur.p1Bluff,
            cur.p2Bluff,
          );
          updateMatchState({
            ...cur,
            p2Choice: hand,
            p1: resolution.nextP1,
            p2: resolution.nextP2,
            consecutiveDraws: resolution.nextConsecutiveDraws,
            mjpState: resolution.nextMjpState,
            lastResolution: resolution,
            stageBgOwner:
              resolution.winner !== 'draw' ? resolution.winner : (cur.stageBgOwner ?? null),
            phase: 'revealing',
          });
        }
        return;
      }

      if (curMode === 'ai_random') {
        if (cur.p1Choice !== null) return;
        const updated: MatchState = { ...cur, p1Choice: hand };
        updateMatchState(updated);
        if (updated.p1Choice && updated.p2Choice) {
          hostTryResolveRound(updated);
        }
        return;
      }

      if (mySlotRef.current === 'p1') {
        const updated: MatchState = { ...cur, p1Choice: hand };
        updateMatchState(updated);
        if (updated.p1Choice && updated.p2Choice) {
          hostTryResolveRound(updated);
        } else {
          peerRef.current?.send({ type: 'OPPONENT_READY', phase: 'choose' });
        }
      } else {
        updateMatchState({ ...cur, p2Choice: hand });
        peerRef.current?.send({ type: 'GUEST_COMMIT_HAND', hand });
      }
    },
    [hostTryResolveRound, updateMatchState],
  );

  const handleLocalConfirmHandoff = useCallback(() => {
    const cur = stateRef.current;
    if (!cur) return;
    if (cur.phase === 'local_handoff_draft') {
      updateMatchState({ ...cur, phase: 'augment_draft', localTurn: 'p2' });
    } else if (cur.phase === 'local_handoff_choose') {
      updateMatchState({ ...cur, phase: 'choosing', localTurn: 'p2' });
    }
  }, [updateMatchState]);

  const handleNextRound = useCallback(() => {
    const cur = stateRef.current;
    if (!cur || cur.phase !== 'revealing') return;
    if (modeRef.current === 'local') {
      const next = withMatchWinScore(advanceAfterReveal(cur, 'local'), cur.sessionScore);
      updateMatchState(next);
    } else if (mySlotRef.current === 'p1') {
      hostAdvanceAfterReveal();
    }
  }, [hostAdvanceAfterReveal, updateMatchState]);

  const handleRematch = useCallback(() => {
    const cur = stateRef.current;
    if (!cur) return;
    const curMode = modeRef.current;

    if (curMode === 'local') {
      setMatchReward(null);
      updateMatchState({
        ...createInitialMatchState(cur.p1.name, cur.p2.name, 'local', Math.random, {
          p1Skin: cur.p1.skinId,
          p2Skin: cur.p2.skinId,
          p1Bg: cur.p1.bgId ?? 'default_cream',
          p2Bg: cur.p2.bgId ?? 'default_cream',
        }),
        sessionScore: cur.sessionScore ?? { p1: 0, p2: 0 },
      });
      return;
    }

    const slot = mySlotRef.current;
    const nextReady = {
      ...rematchReadyRef.current,
      [slot]: true,
    };
    updateRematchReady(nextReady);
    peerRef.current?.send({ type: 'REMATCH_READY', slot });

    if (slot === 'p1' && nextReady.p1 && nextReady.p2) {
      const fresh: MatchState = {
        ...createInitialMatchState(cur.p1.name, cur.p2.name, curMode, Math.random, {
          p1Skin: cur.p1.skinId,
          p2Skin: cur.p2.skinId,
          p1Bg: cur.p1.bgId ?? 'default_cream',
          p2Bg: cur.p2.bgId ?? 'default_cream',
          p1Rating: cur.p1.rating,
          p2Rating: cur.p2.rating,
        }),
        sessionScore: cur.sessionScore ?? { p1: 0, p2: 0 },
      };
      setOpponentReadyNotice(false);
      setMatchReward(null);
      updateRematchReady({ p1: false, p2: false });
      updateMatchState(fresh);
      peerRef.current?.send({
        type: 'REMATCH_START',
        state: sanitizeStateForGuest(fresh),
      });
    }
  }, [updateMatchState, updateRematchReady]);

  const handleSignOut = useCallback(async () => {
    setShopOpen(false);
    cleanupPeer();
    await auth.signOut();
  }, [auth, cleanupPeer]);

  const handleDeleteAccount = useCallback(async () => {
    setShopOpen(false);
    cleanupPeer();
    return auth.deleteAccount();
  }, [auth, cleanupPeer]);

  const handleToggleMute = () => {
    const nextMuted = sound.toggleMute();
    setMuted(nextMuted);
  };

  return (
    <>
      {screen === 'home' || !matchState ? (
        <HomeScreen
          muted={muted}
          settings={settings}
          profile={auth.profile}
          authLoading={auth.loading}
          isLoggedIn={Boolean(auth.user)}
          isDarkBg={isDarkBg}
          profileError={auth.profileError}
          onOpenNickname={auth.openNicknameSetup}
          onRetryProfile={() => void auth.refreshProfile()}
          equippedSkin={auth.profile?.equipped_skin ?? 'default'}
          randomMatchSearching={randomSearching}
          randomMatchElapsed={randomElapsed}
          onUpdateSettings={handleUpdateSettings}
          onToggleMute={handleToggleMute}
          onOpenCodex={() => setCodexOpen(true)}
          onOpenLeaderboard={() => setLeaderboardOpen(true)}
          onOpenAuth={handleOpenAuth}
          onSignOut={() => void handleSignOut()}
          onRedeemCoupon={auth.redeemCoupon}
          onDeleteAccount={handleDeleteAccount}
          onOpenShop={handleOpenShop}
          onOpenMissions={() => setMissionsOpen(true)}
          claimableMissionCount={claimableMissionCount + claimableAchievementCount}
          onOpenXmasEvent={() => setXmasEventOpen(true)}
          claimableXmasCount={claimableXmasCount}
          onOpenStats={() => setStatsOpen(true)}
          onStartRandomMatch={handleStartRandomMatch}
          onCancelRandomMatch={handleCancelRandomMatch}
          onStartLocal={handleStartLocal}
          onCreateOnlineRoom={handleCreateOnlineRoom}
          onJoinOnlineRoom={handleJoinOnlineRoom}
          onCancelOnline={handleCancelOnline}
          onlineStatus={onlineStatus}
          roomCode={roomCode}
          onlineError={onlineError}
        />
      ) : (
        <BattleArena
          mode={mode}
          mySlot={mySlot}
          roomCode={roomCode}
          state={matchState}
          settings={settings}
          equippedBg={equippedBg}
          opponentReadyNotice={opponentReadyNotice}
          disconnectedNotice={disconnectedNotice}
          matchReward={matchReward}
          rewardLoading={rewardLoading}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenCodex={() => setCodexOpen(true)}
          onExit={handleExitBattle}
          onForfeitExit={handleForfeitExit}
          onRetryReconnect={() => peerRef.current?.retryReconnect()}
          onPickAugment={handlePickAugment}
          onRerollAugment={handleRerollAugment}
          onSendBluff={handleSendBluff}
          onSelectHand={handleSelectHand}
          onLocalConfirmHandoff={handleLocalConfirmHandoff}
          onNextRound={handleNextRound}
          onRematch={handleRematch}
          onNewRandomMatch={handleStartRandomMatch}
          myRematchReady={rematchReady[mySlot]}
          opponentRematchReady={rematchReady[mySlot === 'p1' ? 'p2' : 'p1']}
          equippedEmotes={auth.profile?.equipped_emotes ?? DEFAULT_EMOTE_IDS}
          onSendEmote={handleSendEmote}
          activeEmoteEvent={activeEmoteEvent}
        />
      )}

      {codexOpen && (
        <AugmentCodexModal
          onClose={() => setCodexOpen(false)}
          myAugments={
            screen === 'battle' && matchState
              ? (mySlot === 'p1' ? matchState.p1.augments : matchState.p2.augments)
              : []
          }
          opponentAugments={
            screen === 'battle' && matchState
              ? (mySlot === 'p1' ? matchState.p2.augments : matchState.p1.augments)
              : []
          }
        />
      )}

      {authModalOpen && (
        <AuthModal
          reasonMessage={authReason}
          initialError={auth.oauthError}
          isSupabaseConfigured={auth.isSupabaseConfigured}
          onClose={() => {
            setAuthModalOpen(false);
            setAuthReason(null);
            auth.clearOAuthError();
          }}
          onGoogleLogin={auth.signInWithGoogle}
          onEmailLogin={auth.signInWithEmail}
          onEmailSignUp={auth.signUpWithEmail}
          onResetPassword={auth.resetPassword}
        />
      )}

      {auth.passwordRecoveryOpen && (
        <div className="fixed inset-0 z-[85] flex items-center justify-center bg-black/65 p-4">
          <div className="brutal-card w-full max-w-sm rounded-2xl bg-[#F4F1EA] p-5">
            <h2 className="font-display text-2xl text-black">새 비밀번호 설정</h2>
            <p className="mt-1 text-xs font-bold text-neutral-600">
              사용할 새 비밀번호(6자 이상)를 입력해 주세요.
            </p>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (passwordUpdateBusy) return;
                setPasswordUpdateError(null);
                setPasswordUpdateBusy(true);
                const res = await auth.updatePassword(newPasswordInput);
                setPasswordUpdateBusy(false);
                if (res.error) {
                  setPasswordUpdateError(res.error);
                } else {
                  sound.playVictory();
                  setNewPasswordInput('');
                }
              }}
              className="mt-4 space-y-3"
            >
              <input
                type="password"
                required
                minLength={6}
                value={newPasswordInput}
                onChange={(e) => setNewPasswordInput(e.target.value)}
                placeholder="새 비밀번호 (6자 이상)"
                className="w-full rounded-xl border-2 border-black bg-[#FFFDF7] px-3 py-2.5 text-sm font-bold outline-none focus:bg-white"
              />
              {passwordUpdateError && (
                <p className="text-xs font-black text-[#DC2626]">{passwordUpdateError}</p>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setNewPasswordInput('');
                    setPasswordUpdateError(null);
                    auth.closePasswordRecovery();
                  }}
                  className="brutal-btn rounded-xl bg-[#FFFDF7] py-2.5 text-sm font-black text-black"
                >
                  취소
                </button>
                <button
                  type="submit"
                  disabled={passwordUpdateBusy}
                  className="brutal-btn rounded-xl bg-[#FFD60A] py-2.5 text-sm font-black text-black disabled:opacity-50"
                >
                  {passwordUpdateBusy ? '저장 중...' : '변경 완료'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {auth.user && auth.needsNickname && (
        <NicknameModal onSubmit={auth.createProfile} onSignOut={() => void handleSignOut()} />
      )}

      {shopOpen && (
        <SkinShopModal
          profile={auth.profile}
          onClose={() => setShopOpen(false)}
          onOpenAuth={() => handleOpenAuth()}
          onBuySkin={async (skinId, price) => {
            const res = await auth.buySkin(skinId, price);
            if (!res.error) {
              setPlayerStats(recordCoinsSpentStats(price));
              void auth.syncPlayerProgress();
            }
            return res;
          }}
          onEquipSkin={auth.equipSkin}
          onBuyBg={async (bgId, price) => {
            const res = await auth.buyBg(bgId, price);
            if (!res.error) {
              setPlayerStats(recordCoinsSpentStats(price));
              void auth.syncPlayerProgress();
            }
            return res;
          }}
          onEquipBg={auth.equipBg}
          onBuyEmote={async (emoteId, price) => {
            const res = await auth.buyEmote(emoteId, price);
            if (!res.error) {
              setPlayerStats(recordCoinsSpentStats(price));
              void auth.syncPlayerProgress();
            }
            return res;
          }}
          onEquipEmotes={auth.equipEmotes}
        />
      )}

      {missionsOpen && (
        <DailyMissionModal
          missionState={missionState}
          stats={playerStats}
          profile={auth.profile}
          isLoggedIn={Boolean(auth.user)}
          onClose={() => setMissionsOpen(false)}
          onClaim={handleClaimDailyMission}
          onClaimAchievement={handleClaimAchievement}
          onOpenAuth={() => handleOpenAuth('미션·업적 보상을 수령하려면 로그인해 주세요.')}
        />
      )}

      {statsOpen && (
        <ProfileStatsModal
          stats={playerStats}
          profile={auth.profile}
          onClose={() => setStatsOpen(false)}
        />
      )}

      {leaderboardOpen && (
        <LeaderboardModal
          isLoggedIn={Boolean(auth.user)}
          onClose={() => setLeaderboardOpen(false)}
        />
      )}

      {xmasEventOpen && (
        <ChristmasEventModal
          profile={auth.profile}
          isLoggedIn={Boolean(auth.user)}
          onClose={() => setXmasEventOpen(false)}
          onRequireAuth={handleOpenAuth}
          onClaimDaily={auth.claimXmasDaily}
          onClaimWinReward={auth.claimXmasWinReward}
        />
      )}

      {randomMatchNotice && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
          onClick={() => {
            sound.playClick();
            setRandomMatchNotice(null);
          }}
        >
          <div
            className="brutal-card w-full max-w-sm rounded-2xl bg-[#F4F1EA] p-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 inline-flex rounded-xl border-[3px] border-black bg-[#FFD60A] px-3 py-1 text-xs font-black text-black shadow-[2px_2px_0px_#111]">
              매칭 제한 안내
            </div>
            <p className="text-sm font-black leading-relaxed text-black">{randomMatchNotice}</p>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                setRandomMatchNotice(null);
              }}
              className="brutal-btn mt-4 w-full rounded-xl bg-[#111111] py-2.5 text-sm font-black text-[#FFD60A]"
            >
              확인
            </button>
          </div>
        </div>
      )}
    </>
  );
}

export default App;
