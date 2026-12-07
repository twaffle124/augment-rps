import { HandType, UserProfile } from '../types/game';

export type AchievementId =
  | 'first_win'
  | 'wins_5'
  | 'wins_20'
  | 'streak_3'
  | 'streak_5'
  | 'rounds_50'
  | 'rock_master'
  | 'scissors_master'
  | 'paper_master'
  | 'phoenix_comeback'
  | 'flawless_win'
  | 'collector_3';

export interface AchievementDef {
  id: AchievementId;
  icon: string;
  title: string;
  description: string;
  target: number;
  reward: number;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_win',
    icon: '🏅',
    title: '첫 승리의 맛',
    description: '대전에서 첫 승리 달성',
    target: 1,
    reward: 30,
  },
  {
    id: 'wins_5',
    icon: '⚔️',
    title: '연습은 끝났다',
    description: '누적 5승 달성',
    target: 5,
    reward: 50,
  },
  {
    id: 'wins_20',
    icon: '👑',
    title: '가위바위보 고수',
    description: '누적 20승 달성',
    target: 20,
    reward: 100,
  },
  {
    id: 'streak_3',
    icon: '🔥',
    title: '3연승 질주',
    description: '3연승 달성',
    target: 3,
    reward: 40,
  },
  {
    id: 'streak_5',
    icon: '⚡',
    title: '무적의 손',
    description: '5연승 달성',
    target: 5,
    reward: 80,
  },
  {
    id: 'rounds_50',
    icon: '🛡️',
    title: '백전노장',
    description: '누적 50라운드 플레이',
    target: 50,
    reward: 50,
  },
  {
    id: 'rock_master',
    icon: '✊',
    title: '바위 장인',
    description: '바위로 라운드 20회 승리',
    target: 20,
    reward: 40,
  },
  {
    id: 'scissors_master',
    icon: '✌️',
    title: '가위 장인',
    description: '가위로 라운드 20회 승리',
    target: 20,
    reward: 40,
  },
  {
    id: 'paper_master',
    icon: '🖐️',
    title: '보 장인',
    description: '보로 라운드 20회 승리',
    target: 20,
    reward: 40,
  },
  {
    id: 'phoenix_comeback',
    icon: '🔥',
    title: '불사조의 귀환',
    description: '피닉스 부활 발동 후 경기 승리',
    target: 1,
    reward: 60,
  },
  {
    id: 'flawless_win',
    icon: '💎',
    title: '퍼펙트 게임',
    description: '체력 80 이상 남기고 경기 승리',
    target: 1,
    reward: 60,
  },
  {
    id: 'collector_3',
    icon: '🎨',
    title: '첫 쇼핑 성공',
    description: '상점에서 스킨 또는 배경 1개 이상 구매',
    target: 3,
    reward: 50,
  },
];

export interface AugmentStatEntry {
  picks: number;
  wins: number;
}

export interface PlayerStatsState {
  matchesPlayed: number;
  matchesWon: number;
  matchesLost: number;
  matchesDraw: number;
  currentStreak: number;
  bestStreak: number;
  roundsPlayed: number;
  roundsWon: number;
  roundsLost: number;
  roundsDraw: number;
  handUsed: Record<HandType, number>;
  handWon: Record<HandType, number>;
  augmentStats: Record<string, AugmentStatEntry>;
  totalDamageDealt: number;
  totalHeal: number;
  critCount: number;
  phoenixRevives: number;
  phoenixComebackWins: number;
  flawlessWins: number;
  claimedAchievements: AchievementId[];
}

const STATS_STORAGE_KEY = 'aug_rps_stats_v1';
const PENDING_STATS_KEY = 'aug_rps_pending_stats_v1';

export type PendingStatsDelta = Omit<PlayerStatsState, 'claimedAchievements'>;

export function hasPendingStatsDelta(delta: PendingStatsDelta): boolean {
  return (
    delta.matchesPlayed > 0 ||
    delta.roundsPlayed > 0 ||
    delta.totalDamageDealt > 0 ||
    delta.totalHeal > 0 ||
    delta.critCount > 0 ||
    delta.phoenixRevives > 0 ||
    Object.keys(delta.augmentStats).length > 0
  );
}

export function loadPendingStatsDelta(): PendingStatsDelta {
  const empty = createEmptyPlayerStats();
  const base: PendingStatsDelta = {
    matchesPlayed: empty.matchesPlayed,
    matchesWon: empty.matchesWon,
    matchesLost: empty.matchesLost,
    matchesDraw: empty.matchesDraw,
    currentStreak: empty.currentStreak,
    bestStreak: empty.bestStreak,
    roundsPlayed: empty.roundsPlayed,
    roundsWon: empty.roundsWon,
    roundsLost: empty.roundsLost,
    roundsDraw: empty.roundsDraw,
    handUsed: empty.handUsed,
    handWon: empty.handWon,
    augmentStats: empty.augmentStats,
    totalDamageDealt: empty.totalDamageDealt,
    totalHeal: empty.totalHeal,
    critCount: empty.critCount,
    phoenixRevives: empty.phoenixRevives,
    phoenixComebackWins: empty.phoenixComebackWins,
    flawlessWins: empty.flawlessWins,
  };
  try {
    const raw = localStorage.getItem(PENDING_STATS_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PendingStatsDelta>;
    return {
      ...base,
      ...parsed,
      handUsed: {
        rock: Number(parsed.handUsed?.rock ?? 0),
        scissors: Number(parsed.handUsed?.scissors ?? 0),
        paper: Number(parsed.handUsed?.paper ?? 0),
      },
      handWon: {
        rock: Number(parsed.handWon?.rock ?? 0),
        scissors: Number(parsed.handWon?.scissors ?? 0),
        paper: Number(parsed.handWon?.paper ?? 0),
      },
      augmentStats:
        parsed.augmentStats && typeof parsed.augmentStats === 'object' ? parsed.augmentStats : {},
    };
  } catch {
    return base;
  }
}

function savePendingStatsDelta(delta: PendingStatsDelta): void {
  try {
    if (!hasPendingStatsDelta(delta)) {
      localStorage.removeItem(PENDING_STATS_KEY);
    } else {
      localStorage.setItem(PENDING_STATS_KEY, JSON.stringify(delta));
    }
  } catch {
    // ignore storage errors
  }
}

export function clearPendingStatsDelta(flushed?: PendingStatsDelta): void {
  if (!flushed) {
    try {
      localStorage.removeItem(PENDING_STATS_KEY);
    } catch {
      // ignore
    }
    return;
  }
  const cur = loadPendingStatsDelta();
  const nextAugs: Record<string, AugmentStatEntry> = {};
  for (const [k, v] of Object.entries(cur.augmentStats)) {
    const f = flushed.augmentStats[k];
    const picks = Math.max(0, v.picks - (f?.picks ?? 0));
    const wins = Math.max(0, v.wins - (f?.wins ?? 0));
    if (picks > 0 || wins > 0) nextAugs[k] = { picks, wins };
  }
  savePendingStatsDelta({
    matchesPlayed: Math.max(0, cur.matchesPlayed - flushed.matchesPlayed),
    matchesWon: Math.max(0, cur.matchesWon - flushed.matchesWon),
    matchesLost: Math.max(0, cur.matchesLost - flushed.matchesLost),
    matchesDraw: Math.max(0, cur.matchesDraw - flushed.matchesDraw),
    currentStreak: cur.matchesPlayed > flushed.matchesPlayed ? cur.currentStreak : 0,
    bestStreak: cur.matchesPlayed > flushed.matchesPlayed ? cur.bestStreak : 0,
    roundsPlayed: Math.max(0, cur.roundsPlayed - flushed.roundsPlayed),
    roundsWon: Math.max(0, cur.roundsWon - flushed.roundsWon),
    roundsLost: Math.max(0, cur.roundsLost - flushed.roundsLost),
    roundsDraw: Math.max(0, cur.roundsDraw - flushed.roundsDraw),
    handUsed: {
      rock: Math.max(0, cur.handUsed.rock - flushed.handUsed.rock),
      scissors: Math.max(0, cur.handUsed.scissors - flushed.handUsed.scissors),
      paper: Math.max(0, cur.handUsed.paper - flushed.handUsed.paper),
    },
    handWon: {
      rock: Math.max(0, cur.handWon.rock - flushed.handWon.rock),
      scissors: Math.max(0, cur.handWon.scissors - flushed.handWon.scissors),
      paper: Math.max(0, cur.handWon.paper - flushed.handWon.paper),
    },
    augmentStats: nextAugs,
    totalDamageDealt: Math.max(0, cur.totalDamageDealt - flushed.totalDamageDealt),
    totalHeal: Math.max(0, cur.totalHeal - flushed.totalHeal),
    critCount: Math.max(0, cur.critCount - flushed.critCount),
    phoenixRevives: Math.max(0, cur.phoenixRevives - flushed.phoenixRevives),
    phoenixComebackWins: Math.max(0, cur.phoenixComebackWins - flushed.phoenixComebackWins),
    flawlessWins: Math.max(0, cur.flawlessWins - flushed.flawlessWins),
  });
}

export function applyServerStats(serverRaw?: Record<string, unknown> | null): PlayerStatsState {
  const cur = loadPlayerStats();
  if (!serverRaw || typeof serverRaw !== 'object' || Object.keys(serverRaw).length === 0) {
    return cur;
  }
  const pend = loadPendingStatsDelta();
  const s = serverRaw as Partial<PlayerStatsState>;
  const srvAugs = s.augmentStats && typeof s.augmentStats === 'object' ? s.augmentStats : {};
  const mergedAugs: Record<string, AugmentStatEntry> = { ...srvAugs };
  for (const [k, v] of Object.entries(pend.augmentStats)) {
    const prev = mergedAugs[k] ?? { picks: 0, wins: 0 };
    mergedAugs[k] = { picks: prev.picks + v.picks, wins: prev.wins + v.wins };
  }

  const next: PlayerStatsState = {
    matchesPlayed: Number(s.matchesPlayed ?? 0) + pend.matchesPlayed,
    matchesWon: Number(s.matchesWon ?? 0) + pend.matchesWon,
    matchesLost: Number(s.matchesLost ?? 0) + pend.matchesLost,
    matchesDraw: Number(s.matchesDraw ?? 0) + pend.matchesDraw,
    currentStreak: pend.matchesPlayed > 0 ? pend.currentStreak : Number(s.currentStreak ?? 0),
    bestStreak: Math.max(Number(s.bestStreak ?? 0), pend.bestStreak),
    roundsPlayed: Number(s.roundsPlayed ?? 0) + pend.roundsPlayed,
    roundsWon: Number(s.roundsWon ?? 0) + pend.roundsWon,
    roundsLost: Number(s.roundsLost ?? 0) + pend.roundsLost,
    roundsDraw: Number(s.roundsDraw ?? 0) + pend.roundsDraw,
    handUsed: {
      rock: Number(s.handUsed?.rock ?? 0) + pend.handUsed.rock,
      scissors: Number(s.handUsed?.scissors ?? 0) + pend.handUsed.scissors,
      paper: Number(s.handUsed?.paper ?? 0) + pend.handUsed.paper,
    },
    handWon: {
      rock: Number(s.handWon?.rock ?? 0) + pend.handWon.rock,
      scissors: Number(s.handWon?.scissors ?? 0) + pend.handWon.scissors,
      paper: Number(s.handWon?.paper ?? 0) + pend.handWon.paper,
    },
    augmentStats: mergedAugs,
    totalDamageDealt: Number(s.totalDamageDealt ?? 0) + pend.totalDamageDealt,
    totalHeal: Number(s.totalHeal ?? 0) + pend.totalHeal,
    critCount: Number(s.critCount ?? 0) + pend.critCount,
    phoenixRevives: Number(s.phoenixRevives ?? 0) + pend.phoenixRevives,
    phoenixComebackWins: Number(s.phoenixComebackWins ?? 0) + pend.phoenixComebackWins,
    flawlessWins: Number(s.flawlessWins ?? 0) + pend.flawlessWins,
    claimedAchievements: cur.claimedAchievements,
  };
  savePlayerStats(next);
  return next;
}

export function createEmptyPlayerStats(): PlayerStatsState {
  return {
    matchesPlayed: 0,
    matchesWon: 0,
    matchesLost: 0,
    matchesDraw: 0,
    currentStreak: 0,
    bestStreak: 0,
    roundsPlayed: 0,
    roundsWon: 0,
    roundsLost: 0,
    roundsDraw: 0,
    handUsed: { rock: 0, scissors: 0, paper: 0 },
    handWon: { rock: 0, scissors: 0, paper: 0 },
    augmentStats: {},
    totalDamageDealt: 0,
    totalHeal: 0,
    critCount: 0,
    phoenixRevives: 0,
    phoenixComebackWins: 0,
    flawlessWins: 0,
    claimedAchievements: [],
  };
}

export function loadPlayerStats(): PlayerStatsState {
  const base = createEmptyPlayerStats();
  try {
    const raw = localStorage.getItem(STATS_STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PlayerStatsState>;
    return {
      ...base,
      ...parsed,
      handUsed: {
        rock: Number(parsed.handUsed?.rock ?? 0),
        scissors: Number(parsed.handUsed?.scissors ?? 0),
        paper: Number(parsed.handUsed?.paper ?? 0),
      },
      handWon: {
        rock: Number(parsed.handWon?.rock ?? 0),
        scissors: Number(parsed.handWon?.scissors ?? 0),
        paper: Number(parsed.handWon?.paper ?? 0),
      },
      augmentStats:
        parsed.augmentStats && typeof parsed.augmentStats === 'object' ? parsed.augmentStats : {},
      claimedAchievements: Array.isArray(parsed.claimedAchievements)
        ? (parsed.claimedAchievements as AchievementId[])
        : [],
    };
  } catch {
    return base;
  }
}

export function savePlayerStats(state: PlayerStatsState): void {
  try {
    localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function recordRoundStats(params: {
  myHand: HandType;
  wonRound: boolean;
  isDraw: boolean;
  damageDealt: number;
  heal: number;
  lucky: boolean;
  phoenixRevived: boolean;
}): PlayerStatsState {
  const cur = loadPlayerStats();
  const next: PlayerStatsState = {
    ...cur,
    roundsPlayed: cur.roundsPlayed + 1,
    roundsWon: cur.roundsWon + (params.wonRound ? 1 : 0),
    roundsLost: cur.roundsLost + (!params.wonRound && !params.isDraw ? 1 : 0),
    roundsDraw: cur.roundsDraw + (params.isDraw ? 1 : 0),
    handUsed: {
      ...cur.handUsed,
      [params.myHand]: (cur.handUsed[params.myHand] ?? 0) + 1,
    },
    handWon: {
      ...cur.handWon,
      [params.myHand]: (cur.handWon[params.myHand] ?? 0) + (params.wonRound ? 1 : 0),
    },
    totalDamageDealt: cur.totalDamageDealt + Math.max(0, params.damageDealt),
    totalHeal: cur.totalHeal + Math.max(0, params.heal),
    critCount: cur.critCount + (params.lucky ? 1 : 0),
    phoenixRevives: cur.phoenixRevives + (params.phoenixRevived ? 1 : 0),
  };
  savePlayerStats(next);

  const pend = loadPendingStatsDelta();
  savePendingStatsDelta({
    ...pend,
    roundsPlayed: pend.roundsPlayed + 1,
    roundsWon: pend.roundsWon + (params.wonRound ? 1 : 0),
    roundsLost: pend.roundsLost + (!params.wonRound && !params.isDraw ? 1 : 0),
    roundsDraw: pend.roundsDraw + (params.isDraw ? 1 : 0),
    handUsed: {
      ...pend.handUsed,
      [params.myHand]: (pend.handUsed[params.myHand] ?? 0) + 1,
    },
    handWon: {
      ...pend.handWon,
      [params.myHand]: (pend.handWon[params.myHand] ?? 0) + (params.wonRound ? 1 : 0),
    },
    totalDamageDealt: pend.totalDamageDealt + Math.max(0, params.damageDealt),
    totalHeal: pend.totalHeal + Math.max(0, params.heal),
    critCount: pend.critCount + (params.lucky ? 1 : 0),
    phoenixRevives: pend.phoenixRevives + (params.phoenixRevived ? 1 : 0),
  });

  return next;
}

export function recordMatchEndStats(params: {
  wonMatch: boolean;
  isDraw: boolean;
  wasForfeitLoss: boolean;
  myAugments: string[];
  myFinalHp: number;
  phoenixUsed: boolean;
}): PlayerStatsState {
  const cur = loadPlayerStats();

  const nextStreak = params.wonMatch
    ? cur.currentStreak + 1
    : params.isDraw
      ? cur.currentStreak
      : 0;
  const nextBestStreak = Math.max(cur.bestStreak, nextStreak);

  const nextAugmentStats: Record<string, AugmentStatEntry> = { ...cur.augmentStats };
  const uniqueAugs = Array.from(new Set(params.myAugments));
  for (const augId of uniqueAugs) {
    const prev = nextAugmentStats[augId] ?? { picks: 0, wins: 0 };
    nextAugmentStats[augId] = {
      picks: prev.picks + 1,
      wins: prev.wins + (params.wonMatch ? 1 : 0),
    };
  }

  const next: PlayerStatsState = {
    ...cur,
    matchesPlayed: cur.matchesPlayed + 1,
    matchesWon: cur.matchesWon + (params.wonMatch ? 1 : 0),
    matchesLost: cur.matchesLost + (!params.wonMatch && !params.isDraw ? 1 : 0),
    matchesDraw: cur.matchesDraw + (params.isDraw ? 1 : 0),
    currentStreak: nextStreak,
    bestStreak: nextBestStreak,
    augmentStats: nextAugmentStats,
    phoenixComebackWins:
      cur.phoenixComebackWins + (params.wonMatch && params.phoenixUsed ? 1 : 0),
    flawlessWins:
      cur.flawlessWins + (params.wonMatch && !params.wasForfeitLoss && params.myFinalHp >= 80 ? 1 : 0),
  };

  savePlayerStats(next);

  const pend = loadPendingStatsDelta();
  const pendAugs: Record<string, AugmentStatEntry> = { ...pend.augmentStats };
  for (const augId of uniqueAugs) {
    const prev = pendAugs[augId] ?? { picks: 0, wins: 0 };
    pendAugs[augId] = {
      picks: prev.picks + 1,
      wins: prev.wins + (params.wonMatch ? 1 : 0),
    };
  }
  savePendingStatsDelta({
    ...pend,
    matchesPlayed: pend.matchesPlayed + 1,
    matchesWon: pend.matchesWon + (params.wonMatch ? 1 : 0),
    matchesLost: pend.matchesLost + (!params.wonMatch && !params.isDraw ? 1 : 0),
    matchesDraw: pend.matchesDraw + (params.isDraw ? 1 : 0),
    currentStreak: nextStreak,
    bestStreak: Math.max(pend.bestStreak, nextBestStreak),
    augmentStats: pendAugs,
    phoenixComebackWins:
      pend.phoenixComebackWins + (params.wonMatch && params.phoenixUsed ? 1 : 0),
    flawlessWins:
      pend.flawlessWins + (params.wonMatch && !params.wasForfeitLoss && params.myFinalHp >= 80 ? 1 : 0),
  });

  return next;
}

export function mergeServerClaimedAchievements(claimedIds: string[]): PlayerStatsState {
  const cur = loadPlayerStats();
  const validSet = new Set<string>(ACHIEVEMENTS.map((a) => a.id));
  const merged = Array.from(
    new Set<AchievementId>([
      ...cur.claimedAchievements,
      ...claimedIds.filter((id): id is AchievementId => validSet.has(id)),
    ]),
  );
  const next: PlayerStatsState = { ...cur, claimedAchievements: merged };
  savePlayerStats(next);
  return next;
}

export function markAchievementClaimedLocal(achievementId: AchievementId): PlayerStatsState {
  const cur = loadPlayerStats();
  if (cur.claimedAchievements.includes(achievementId)) return cur;
  const next: PlayerStatsState = {
    ...cur,
    claimedAchievements: [...cur.claimedAchievements, achievementId],
  };
  savePlayerStats(next);
  return next;
}

export function getAchievementProgress(
  def: AchievementDef,
  stats: PlayerStatsState,
  profile: UserProfile | null,
): number {
  const totalWins = Math.max(stats.matchesWon, profile?.wins ?? 0);
  const ownedTotal = profile
    ? profile.owned_skins.length + profile.owned_bgs.length
    : 2;

  switch (def.id) {
    case 'first_win':
    case 'wins_5':
    case 'wins_20':
      return totalWins;
    case 'streak_3':
    case 'streak_5':
      return stats.bestStreak;
    case 'rounds_50':
      return stats.roundsPlayed;
    case 'rock_master':
      return stats.handWon.rock;
    case 'scissors_master':
      return stats.handWon.scissors;
    case 'paper_master':
      return stats.handWon.paper;
    case 'phoenix_comeback':
      return stats.phoenixComebackWins;
    case 'flawless_win':
      return stats.flawlessWins;
    case 'collector_3':
      return ownedTotal;
  }
}

export function countClaimableAchievements(
  stats: PlayerStatsState,
  profile: UserProfile | null,
  isLoggedIn: boolean,
): number {
  if (!isLoggedIn) return 0;
  return ACHIEVEMENTS.filter((def) => {
    if (stats.claimedAchievements.includes(def.id)) return false;
    return getAchievementProgress(def, stats, profile) >= def.target;
  }).length;
}
