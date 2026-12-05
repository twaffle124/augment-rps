import React, { useCallback, useEffect, useRef, useState } from 'react';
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
import { PeerSession } from './network/peerService';
import {
  GameMode,
  GameSettings,
  HandType,
  MatchState,
  NetMessage,
  PlayerSlot,
} from './types/game';
import { sound } from './utils/sound';
import { HomeScreen } from './components/HomeScreen';
import { BattleArena } from './components/BattleArena';
import { AugmentCodexModal } from './components/AugmentCodexModal';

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
  const [screen, setScreen] = useState<'home' | 'battle'>('home');
  const [mode, setMode] = useState<GameMode>('local');
  const [mySlot, setMySlot] = useState<PlayerSlot>('p1');
  const [matchState, setMatchState] = useState<MatchState | null>(null);
  const [muted, setMuted] = useState<boolean>(false);
  const [codexOpen, setCodexOpen] = useState<boolean>(false);
  const [settings, setSettings] = useState<GameSettings>(loadSettings);

  useEffect(() => {
    sound.setVolume(settings.volume);
  }, [settings.volume]);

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

  const peerRef = useRef<PeerSession | null>(null);
  const stateRef = useRef<MatchState | null>(null);
  const hostNameRef = useRef<string>('호스트');
  const guestNameRef = useRef<string>('게스트');
  const mySlotRef = useRef<PlayerSlot>('p1');
  const autoAdvanceTimerRef = useRef<number | null>(null);
  const hostWatchdogRef = useRef<number | null>(null);
  const lastPongRef = useRef<number>(Date.now());
  const rematchReadyRef = useRef<{ p1: boolean; p2: boolean }>({ p1: false, p2: false });

  const updateRematchReady = useCallback((next: { p1: boolean; p2: boolean }) => {
    rematchReadyRef.current = next;
    setRematchReady(next);
  }, []);

  const updateMatchState = useCallback((next: MatchState | null) => {
    stateRef.current = next;
    setMatchState(next);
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

  const cleanupPeer = useCallback(() => {
    clearAutoAdvance();
    clearWatchdog();
    if (peerRef.current) {
      peerRef.current.destroy();
      peerRef.current = null;
    }
    setOnlineStatus('idle');
    setRoomCode(null);
    setOpponentReadyNotice(false);
    setDisconnectedNotice(false);
    updateRematchReady({ p1: false, p2: false });
  }, [clearAutoAdvance, clearWatchdog, updateRematchReady]);

  useEffect(() => {
    return () => {
      cleanupPeer();
    };
  }, [cleanupPeer]);

  const hostAdvanceAfterReveal = useCallback(() => {
    clearAutoAdvance();
    const cur = stateRef.current;
    if (!cur || cur.phase !== 'revealing') return;
    const rawNext = advanceAfterReveal(cur, 'online');
    const next = withMatchWinScore(rawNext, cur.sessionScore);
    setOpponentReadyNotice(false);
    updateMatchState(next);
    peerRef.current?.send({
      type: 'SYNC_STATE',
      state: sanitizeStateForGuest(next),
    });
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
      );
      const revealedState: MatchState = {
        ...cur,
        p1: resolution.nextP1,
        p2: resolution.nextP2,
        consecutiveDraws: resolution.nextConsecutiveDraws,
        mjpState: resolution.nextMjpState,
        lastResolution: resolution,
        phase: 'revealing',
      };
      setOpponentReadyNotice(false);
      updateMatchState(revealedState);
      peerRef.current?.send({
        type: 'ROUND_RESOLVED',
        resolution,
        nextState: revealedState,
      });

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
      const next = finalizeAugmentDraft(cur, cur.p1DraftPicked, cur.p2DraftPicked);
      setOpponentReadyNotice(false);
      updateMatchState(next);
      peerRef.current?.send({
        type: 'SYNC_STATE',
        state: sanitizeStateForGuest(next),
      });
    },
    [updateMatchState],
  );

  // Online Guest sync recovery + PING/PONG health check & auto-rejoin on app resume
  useEffect(() => {
    if (mode !== 'online' || screen !== 'battle' || !matchState) return;

    const verifyAndRecoverGuest = () => {
      const peer = peerRef.current;
      if (!peer) return;
      peer.ensureAlive();
      if (mySlotRef.current !== 'p2') return;

      if (!peer.isConnected()) {
        peer.reconnectGuest();
        return;
      }

      const pingSentAt = Date.now();
      peer.send({ type: 'PING' });
      peer.send({ type: 'REQUEST_SYNC' });

      // If no PONG arrives within 1.5s, DataConnection is half-open -> force reconnect!
      window.setTimeout(() => {
        if (lastPongRef.current < pingSentAt && peerRef.current === peer) {
          peer.reconnectGuest();
        }
      }, 1500);
    };

    const handleResume = () => {
      if (document.visibilityState === 'visible' || document.hasFocus()) {
        verifyAndRecoverGuest();
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    // Heartbeat sync while waiting or revealing
    let pollTimer: number | null = null;
    if (
      mySlot === 'p2' &&
      ((matchState.phase === 'augment_draft' && matchState.p2DraftPicked !== null) ||
        (matchState.phase === 'choosing' && matchState.p2Choice !== null) ||
        matchState.phase === 'revealing')
    ) {
      pollTimer = window.setInterval(() => {
        if (!peerRef.current?.isConnected()) {
          peerRef.current?.reconnectGuest();
        } else {
          peerRef.current?.send({ type: 'REQUEST_SYNC' });
        }
      }, 2500);
    }

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
      if (pollTimer !== null) window.clearInterval(pollTimer);
    };
  }, [
    mode,
    screen,
    mySlot,
    matchState?.phase,
    matchState?.round,
    matchState?.p2DraftPicked,
    matchState?.p2Choice,
  ]);

  // Online Host master watchdog (Wall-clock based for draft, choosing, AND revealing!)
  useEffect(() => {
    clearWatchdog();
    if (mode !== 'online' || mySlot !== 'p1' || screen !== 'battle' || !matchState) return;

    const phase = matchState.phase;
    if (phase !== 'augment_draft' && phase !== 'choosing' && phase !== 'revealing') return;

    const graceSec =
      phase === 'augment_draft'
        ? DRAFT_TIMER_SECONDS + 3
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
    mode,
    mySlot,
    screen,
    matchState?.phase,
    matchState?.round,
    matchState?.mjpState?.step,
    clearWatchdog,
    updateMatchState,
    hostTryResolveRound,
  ]);

  const handleNetMessage = useCallback(
    (msg: NetMessage) => {
      const slot = mySlotRef.current;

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
              ...createInitialMatchState(hostNameRef.current, msg.name || '게스트', 'online'),
              sessionScore: { p1: 0, p2: 0 },
            };
            setOpponentReadyNotice(false);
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
              ...createInitialMatchState(hostNameRef.current, msg.name || '게스트', 'online'),
              sessionScore: { p1: 0, p2: 0 },
            };
            setOpponentReadyNotice(false);
            setDisconnectedNotice(false);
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
            const rerolled = rerollDraftForPlayer(cur, 'p2', 'online');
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
            if (!cur || cur.phase !== 'choosing') return;
            sound.playTick(true);
            const updated: MatchState =
              msg.slot === 'p1' ? { ...cur, p1Bluff: msg.hand } : { ...cur, p2Bluff: msg.hand };
            updateMatchState(updated);
            break;
          }
          case 'GUEST_COMMIT_HAND': {
            const cur = stateRef.current;
            if (!cur || cur.phase !== 'choosing') return;
            const updated: MatchState = { ...cur, p2Choice: msg.hand };
            updateMatchState(updated);
            if (updated.p1Choice && updated.p2Choice) {
              hostTryResolveRound(updated);
            } else {
              setOpponentReadyNotice(true);
            }
            break;
          }
          case 'REMATCH_READY': {
            const cur = stateRef.current;
            if (!cur) return;
            const nextReady = {
              ...rematchReadyRef.current,
              [msg.slot]: true,
            };
            updateRematchReady(nextReady);
            if (nextReady.p1 && nextReady.p2) {
              const fresh: MatchState = {
                ...createInitialMatchState(cur.p1.name, cur.p2.name, 'online'),
                sessionScore: cur.sessionScore ?? { p1: 0, p2: 0 },
              };
              setOpponentReadyNotice(false);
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
            setOpponentReadyNotice(false);
            setDisconnectedNotice(false);
            updateRematchReady({ p1: false, p2: false });
            updateMatchState(msg.state);
            setScreen('battle');
            break;
          }
          case 'REMATCH_READY': {
            updateRematchReady({
              ...rematchReadyRef.current,
              [msg.slot]: true,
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
            if (!cur || cur.phase !== 'choosing') return;
            sound.playTick(true);
            const updated: MatchState =
              msg.slot === 'p1' ? { ...cur, p1Bluff: msg.hand } : { ...cur, p2Bluff: msg.hand };
            updateMatchState(updated);
            break;
          }
          case 'OPPONENT_READY': {
            setOpponentReadyNotice(true);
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
    [hostTryFinalizeDraft, hostTryResolveRound, updateMatchState],
  );

  // ================= MODE LAUNCHERS =================

  const handleStartLocal = (p1Name: string, p2Name: string) => {
    cleanupPeer();
    setMode('local');
    setMySlot('p1');
    mySlotRef.current = 'p1';
    const initial: MatchState = {
      ...createInitialMatchState(p1Name, p2Name, 'local'),
      sessionScore: { p1: 0, p2: 0 },
    };
    updateMatchState(initial);
    setScreen('battle');
  };

  const handleCreateOnlineRoom = (myName: string) => {
    cleanupPeer();
    setOnlineError(null);
    setOnlineStatus('creating');
    setMode('online');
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
    setMode('online');
    setMySlot('p2');
    mySlotRef.current = 'p2';
    guestNameRef.current = myName;

    const session = new PeerSession({
      onConnected: () => {
        lastPongRef.current = Date.now();
        session.send({ type: 'HELLO', name: myName });
      },
      onReconnected: () => {
        lastPongRef.current = Date.now();
        setDisconnectedNotice(false);
        session.send({ type: 'REJOIN', name: guestNameRef.current });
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
    cleanupPeer();
    updateMatchState(null);
    setScreen('home');
  };

  // ================= IN-BATTLE ACTIONS =================

  const handleRerollAugment = useCallback(
    (slot: PlayerSlot) => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'augment_draft') return;

      if (mode === 'local') {
        updateMatchState(rerollDraftForPlayer(cur, slot, 'local'));
        return;
      }

      // Online Mode
      if (mySlotRef.current === 'p1') {
        const rerolled = rerollDraftForPlayer(cur, 'p1', 'online');
        updateMatchState(rerolled);
        peerRef.current?.send({
          type: 'SYNC_STATE',
          state: sanitizeStateForGuest(rerolled),
        });
      } else {
        peerRef.current?.send({ type: 'GUEST_REROLL_AUGMENT' });
      }
    },
    [mode, updateMatchState],
  );

  const handlePickAugment = useCallback(
    (slot: PlayerSlot, augmentId: string, isTimeout = false) => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'augment_draft') return;

      if (mode === 'local') {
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
          const next = finalizeAugmentDraft(base, p1Pick, augmentId);
          updateMatchState(next);
        }
        return;
      }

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
    [mode, hostTryFinalizeDraft, updateMatchState],
  );

  const handleSendBluff = useCallback(
    (slot: PlayerSlot, hand: HandType) => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'choosing') return;

      const updated: MatchState =
        slot === 'p1' ? { ...cur, p1Bluff: hand } : { ...cur, p2Bluff: hand };
      updateMatchState(updated);

      if (mode === 'online') {
        peerRef.current?.send({ type: 'SEND_BLUFF', slot, hand });
      }
    },
    [mode, updateMatchState],
  );

  const handleSelectHand = useCallback(
    (slot: PlayerSlot, hand: HandType) => {
      const cur = stateRef.current;
      if (!cur || cur.phase !== 'choosing') return;

      if (mode === 'local') {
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
            phase: 'revealing',
          });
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
    [mode, hostTryResolveRound, updateMatchState],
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
    if (mode === 'local') {
      const next = withMatchWinScore(advanceAfterReveal(cur, 'local'), cur.sessionScore);
      updateMatchState(next);
    } else if (mySlotRef.current === 'p1') {
      hostAdvanceAfterReveal();
    }
  }, [mode, hostAdvanceAfterReveal, updateMatchState]);

  const handleRematch = useCallback(() => {
    const cur = stateRef.current;
    if (!cur) return;
    if (mode === 'local') {
      updateMatchState({
        ...createInitialMatchState(cur.p1.name, cur.p2.name, 'local'),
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
        ...createInitialMatchState(cur.p1.name, cur.p2.name, 'online'),
        sessionScore: cur.sessionScore ?? { p1: 0, p2: 0 },
      };
      setOpponentReadyNotice(false);
      updateRematchReady({ p1: false, p2: false });
      updateMatchState(fresh);
      peerRef.current?.send({
        type: 'REMATCH_START',
        state: sanitizeStateForGuest(fresh),
      });
    }
  }, [mode, updateMatchState, updateRematchReady]);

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
          onUpdateSettings={handleUpdateSettings}
          onToggleMute={handleToggleMute}
          onOpenCodex={() => setCodexOpen(true)}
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
          opponentReadyNotice={opponentReadyNotice}
          disconnectedNotice={disconnectedNotice}
          muted={muted}
          onToggleMute={handleToggleMute}
          onOpenCodex={() => setCodexOpen(true)}
          onExit={handleExitBattle}
          onPickAugment={handlePickAugment}
          onRerollAugment={handleRerollAugment}
          onSendBluff={handleSendBluff}
          onSelectHand={handleSelectHand}
          onLocalConfirmHandoff={handleLocalConfirmHandoff}
          onNextRound={handleNextRound}
          onRematch={handleRematch}
          myRematchReady={rematchReady[mySlot]}
          opponentRematchReady={rematchReady[mySlot === 'p1' ? 'p2' : 'p1']}
        />
      )}

      {codexOpen && <AugmentCodexModal onClose={() => setCodexOpen(false)} />}
    </>
  );
}

export default App;
