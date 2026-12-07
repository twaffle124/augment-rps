import { HandType } from '../types/game';

export type DailyMissionId =
  | 'rock_round_wins'
  | 'scissors_round_wins'
  | 'paper_round_wins'
  | 'play_rounds'
  | 'match_wins'
  | 'play_matches';

export interface DailyMissionDef {
  id: DailyMissionId;
  icon: string;
  title: string;
  description: string;
  target: number;
  reward: number;
}

export interface DailyMissionProgressState {
  date: string;
  progress: Record<DailyMissionId, number>;
  claimed: DailyMissionId[];
}

const STORAGE_KEY = 'augrps_daily_missions_v1';
const PENDING_MISSION_KEY = 'augrps_pending_mission_delta_v1';

export interface PendingMissionDelta {
  date: string;
  progress: Partial<Record<DailyMissionId, number>>;
}

export const DAILY_MISSION_POOL: DailyMissionDef[] = [
  {
    id: 'rock_round_wins',
    icon: '✊',
    title: '바위 장인',
    description: '바위로 라운드 3회 승리하기',
    target: 3,
    reward: 30,
  },
  {
    id: 'scissors_round_wins',
    icon: '✌️',
    title: '가위 달인',
    description: '가위로 라운드 3회 승리하기',
    target: 3,
    reward: 30,
  },
  {
    id: 'paper_round_wins',
    icon: '🖐️',
    title: '보자기 고수',
    description: '보로 라운드 3회 승리하기',
    target: 3,
    reward: 30,
  },
  {
    id: 'play_rounds',
    icon: '🔥',
    title: '끈기의 승부사',
    description: '총 10라운드 플레이하기',
    target: 10,
    reward: 30,
  },
  {
    id: 'match_wins',
    icon: '🏆',
    title: '승리의 기쁨',
    description: '대전에서 2회 승리하기',
    target: 2,
    reward: 40,
  },
  {
    id: 'play_matches',
    icon: '⚔️',
    title: '오늘의 대결',
    description: '대전 3판 완료하기 (기권 제외)',
    target: 3,
    reward: 40,
  },
];

/** Returns current date string YYYY-MM-DD in Asia/Seoul (KST) */
export function getKstDateString(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

/** Deterministically picks 3 distinct daily missions for a given KST date */
export function getDailyMissionsForDate(dateStr: string): DailyMissionDef[] {
  let hash = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    hash ^= dateStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const pool = [...DAILY_MISSION_POOL];
  const picked: DailyMissionDef[] = [];
  let seed = hash >>> 0;
  for (let i = 0; i < 3 && pool.length > 0; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const idx = seed % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

function createEmptyState(date: string): DailyMissionProgressState {
  return {
    date,
    progress: {
      rock_round_wins: 0,
      scissors_round_wins: 0,
      paper_round_wins: 0,
      play_rounds: 0,
      match_wins: 0,
      play_matches: 0,
    },
    claimed: [],
  };
}

export function loadDailyMissionState(): DailyMissionProgressState {
  const today = getKstDateString();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState(today);
    const parsed = JSON.parse(raw) as Partial<DailyMissionProgressState>;
    if (parsed.date !== today) {
      const fresh = createEmptyState(today);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const base = createEmptyState(today);
    return {
      date: today,
      progress: { ...base.progress, ...(parsed.progress ?? {}) },
      claimed: Array.isArray(parsed.claimed) ? parsed.claimed : [],
    };
  } catch {
    return createEmptyState(today);
  }
}

export function saveDailyMissionState(state: DailyMissionProgressState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function loadPendingMissionDelta(): PendingMissionDelta {
  const today = getKstDateString();
  try {
    const raw = localStorage.getItem(PENDING_MISSION_KEY);
    if (!raw) return { date: today, progress: {} };
    const parsed = JSON.parse(raw) as Partial<PendingMissionDelta>;
    if (parsed.date !== today) {
      localStorage.removeItem(PENDING_MISSION_KEY);
      return { date: today, progress: {} };
    }
    return { date: today, progress: parsed.progress ?? {} };
  } catch {
    return { date: today, progress: {} };
  }
}

function savePendingMissionDelta(delta: PendingMissionDelta): void {
  try {
    const hasValues = Object.values(delta.progress).some((v) => Number(v ?? 0) > 0);
    if (!hasValues) {
      localStorage.removeItem(PENDING_MISSION_KEY);
    } else {
      localStorage.setItem(PENDING_MISSION_KEY, JSON.stringify(delta));
    }
  } catch {
    // ignore storage errors
  }
}

export function clearPendingMissionDelta(flushed?: PendingMissionDelta): void {
  if (!flushed) {
    try {
      localStorage.removeItem(PENDING_MISSION_KEY);
    } catch {
      // ignore
    }
    return;
  }
  const cur = loadPendingMissionDelta();
  if (cur.date !== flushed.date) return;
  const nextProgress: Partial<Record<DailyMissionId, number>> = {};
  (Object.keys(cur.progress) as DailyMissionId[]).forEach((k) => {
    const rem = Math.max(0, (cur.progress[k] ?? 0) - (flushed.progress[k] ?? 0));
    if (rem > 0) nextProgress[k] = rem;
  });
  savePendingMissionDelta({ date: cur.date, progress: nextProgress });
}

export function applyServerMissionProgress(
  serverPayload?: { date?: string; progress?: Record<string, number> } | null,
): DailyMissionProgressState {
  const today = getKstDateString();
  const cur = loadDailyMissionState();
  const pending = loadPendingMissionDelta();
  const serverProgress =
    serverPayload?.date === today && serverPayload.progress ? serverPayload.progress : {};

  const nextProgress = { ...cur.progress };
  (Object.keys(nextProgress) as DailyMissionId[]).forEach((k) => {
    const srvVal = Number(serverProgress[k] ?? 0);
    const pendVal = Number(pending.progress[k] ?? 0);
    nextProgress[k] = Math.max(cur.progress[k] ?? 0, srvVal + pendVal);
  });

  const next: DailyMissionProgressState = {
    ...cur,
    date: today,
    progress: nextProgress,
  };
  saveDailyMissionState(next);
  return next;
}

export function recordRoundMissionProgress(
  wonRound: boolean,
  myHand: HandType,
): DailyMissionProgressState {
  const state = loadDailyMissionState();
  const nextProgress = { ...state.progress };
  const pending = loadPendingMissionDelta();
  const nextPend = { ...pending.progress };

  nextProgress.play_rounds += 1;
  nextPend.play_rounds = (nextPend.play_rounds ?? 0) + 1;
  if (wonRound) {
    if (myHand === 'rock') {
      nextProgress.rock_round_wins += 1;
      nextPend.rock_round_wins = (nextPend.rock_round_wins ?? 0) + 1;
    } else if (myHand === 'scissors') {
      nextProgress.scissors_round_wins += 1;
      nextPend.scissors_round_wins = (nextPend.scissors_round_wins ?? 0) + 1;
    } else if (myHand === 'paper') {
      nextProgress.paper_round_wins += 1;
      nextPend.paper_round_wins = (nextPend.paper_round_wins ?? 0) + 1;
    }
  }
  const next: DailyMissionProgressState = { ...state, progress: nextProgress };
  saveDailyMissionState(next);
  savePendingMissionDelta({ date: state.date, progress: nextPend });
  return next;
}

export function recordMatchEndMissionProgress(
  wonMatch: boolean,
  wasForfeitLoss: boolean,
): DailyMissionProgressState {
  const state = loadDailyMissionState();
  if (wasForfeitLoss) return state;
  const nextProgress = { ...state.progress };
  const pending = loadPendingMissionDelta();
  const nextPend = { ...pending.progress };

  nextProgress.play_matches += 1;
  nextPend.play_matches = (nextPend.play_matches ?? 0) + 1;
  if (wonMatch) {
    nextProgress.match_wins += 1;
    nextPend.match_wins = (nextPend.match_wins ?? 0) + 1;
  }
  const next: DailyMissionProgressState = { ...state, progress: nextProgress };
  saveDailyMissionState(next);
  savePendingMissionDelta({ date: state.date, progress: nextPend });
  return next;
}

export function markMissionClaimedLocal(missionId: DailyMissionId): DailyMissionProgressState {
  const state = loadDailyMissionState();
  if (state.claimed.includes(missionId)) return state;
  const next: DailyMissionProgressState = {
    ...state,
    claimed: [...state.claimed, missionId],
  };
  saveDailyMissionState(next);
  return next;
}

export function mergeServerClaimedMissions(
  claimedFromServer: string[],
): DailyMissionProgressState {
  const state = loadDailyMissionState();
  const merged = Array.from(
    new Set([...state.claimed, ...(claimedFromServer as DailyMissionId[])]),
  );
  const next: DailyMissionProgressState = { ...state, claimed: merged };
  saveDailyMissionState(next);
  return next;
}

export function countClaimableMissions(
  state: DailyMissionProgressState,
  isLoggedIn: boolean,
): number {
  if (!isLoggedIn) return 0;
  const todaysMissions = getDailyMissionsForDate(state.date);
  return todaysMissions.filter(
    (m) => (state.progress[m.id] ?? 0) >= m.target && !state.claimed.includes(m.id),
  ).length;
}
