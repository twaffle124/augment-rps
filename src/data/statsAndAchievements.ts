import { HandType, UserProfile } from '../types/game';
import { BACKGROUNDS } from './backgrounds';
import { SKINS } from './skins';

export type AchievementId =
  | 'wins_5'
  | 'wins_20'
  | 'wins_50'
  | 'wins_100'
  | 'wins_200'
  | 'wins_500'
  | 'wins_1000'
  | 'rounds_50'
  | 'rounds_100'
  | 'rounds_500'
  | 'rounds_1000'
  | 'rounds_2000'
  | 'rounds_5000'
  | 'rock_30'
  | 'rock_100'
  | 'rock_200'
  | 'rock_500'
  | 'scissors_30'
  | 'scissors_100'
  | 'scissors_200'
  | 'scissors_500'
  | 'paper_30'
  | 'paper_100'
  | 'paper_200'
  | 'paper_500'
  | 'streak_3'
  | 'streak_5'
  | 'streak_10'
  | 'spent_300'
  | 'spent_1000'
  | 'spent_2000'
  | 'spent_5000'
  | 'spent_10000';

export type AchievementCategory =
  | 'wins'
  | 'rounds'
  | 'rock'
  | 'scissors'
  | 'paper'
  | 'streak'
  | 'spent';

export interface AchievementDef {
  id: AchievementId;
  category: AchievementCategory;
  tierIndex: number;
  totalTiers: number;
  icon: string;
  title: string;
  description: string;
  target: number;
  reward: number;
}

export interface AchievementFamilyDef {
  category: AchievementCategory;
  icon: string;
  baseTitle: string;
  unit: string;
  tiers: AchievementDef[];
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

function buildFamily(
  category: AchievementCategory,
  icon: string,
  baseTitle: string,
  descTemplate: (target: number) => string,
  idPrefix: string,
  steps: Array<{ target: number; reward: number }>,
): AchievementFamilyDef {
  const totalTiers = steps.length;
  const tiers: AchievementDef[] = steps.map((s, idx) => ({
    id: `${idPrefix}_${s.target}` as AchievementId,
    category,
    tierIndex: idx + 1,
    totalTiers,
    icon,
    title: `${baseTitle} ${ROMAN[idx] ?? idx + 1}`,
    description: descTemplate(s.target),
    target: s.target,
    reward: s.reward,
  }));
  return {
    category,
    icon,
    baseTitle,
    unit: '',
    tiers,
  };
}

export const ACHIEVEMENT_FAMILIES: AchievementFamilyDef[] = [
  buildFamily(
    'wins',
    '👑',
    '고수의 손',
    (t) => `대전 누적 ${t.toLocaleString()}승 달성`,
    'wins',
    [
      { target: 5, reward: 40 },
      { target: 20, reward: 70 },
      { target: 50, reward: 100 },
      { target: 100, reward: 150 },
      { target: 200, reward: 220 },
      { target: 500, reward: 350 },
      { target: 1000, reward: 600 },
    ],
  ),
  buildFamily(
    'rounds',
    '🛡️',
    '백전노장',
    (t) => `누적 ${t.toLocaleString()}라운드 플레이`,
    'rounds',
    [
      { target: 50, reward: 40 },
      { target: 100, reward: 60 },
      { target: 500, reward: 120 },
      { target: 1000, reward: 200 },
      { target: 2000, reward: 320 },
      { target: 5000, reward: 500 },
    ],
  ),
  buildFamily(
    'streak',
    '⚡',
    '파죽지세',
    (t) => `${t}연승 달성`,
    'streak',
    [
      { target: 3, reward: 40 },
      { target: 5, reward: 80 },
      { target: 10, reward: 200 },
    ],
  ),
  buildFamily(
    'rock',
    '✊',
    '바위 장인',
    (t) => `바위로 라운드 ${t.toLocaleString()}회 승리`,
    'rock',
    [
      { target: 30, reward: 40 },
      { target: 100, reward: 90 },
      { target: 200, reward: 160 },
      { target: 500, reward: 300 },
    ],
  ),
  buildFamily(
    'scissors',
    '✌️',
    '가위 장인',
    (t) => `가위로 라운드 ${t.toLocaleString()}회 승리`,
    'scissors',
    [
      { target: 30, reward: 40 },
      { target: 100, reward: 90 },
      { target: 200, reward: 160 },
      { target: 500, reward: 300 },
    ],
  ),
  buildFamily(
    'paper',
    '🖐️',
    '보 장인',
    (t) => `보로 라운드 ${t.toLocaleString()}회 승리`,
    'paper',
    [
      { target: 30, reward: 40 },
      { target: 100, reward: 90 },
      { target: 200, reward: 160 },
      { target: 500, reward: 300 },
    ],
  ),
  buildFamily(
    'spent',
    '🛍️',
    '쇼핑의 달인',
    (t) => `상점에서 누적 ${t.toLocaleString()} 코인 사용`,
    'spent',
    [
      { target: 300, reward: 30 },
      { target: 1000, reward: 70 },
      { target: 2000, reward: 120 },
      { target: 5000, reward: 250 },
      { target: 10000, reward: 450 },
    ],
  ),
];

export const ACHIEVEMENTS: AchievementDef[] = ACHIEVEMENT_FAMILIES.flatMap((f) => f.tiers);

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
  coinsSpent: number;
  claimedAchievements: AchievementId[];
}

const STATS_STORAGE_KEY = 'aug_rps_stats_v1';
const PENDING_STATS_KEY = 'aug_rps_pending_stats_v1';

export type PendingStatsDelta = Omit<PlayerStatsState, 'claimedAchievements'>;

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
    coinsSpent: 0,
    claimedAchievements: [],
  };
}

export function hasPendingStatsDelta(delta: PendingStatsDelta): boolean {
  return (
    delta.matchesPlayed > 0 ||
    delta.roundsPlayed > 0 ||
    delta.totalDamageDealt > 0 ||
    delta.totalHeal > 0 ||
    delta.critCount > 0 ||
    delta.phoenixRevives > 0 ||
    delta.coinsSpent > 0 ||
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
    coinsSpent: empty.coinsSpent,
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
      coinsSpent: Number(parsed.coinsSpent ?? 0),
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
    coinsSpent: Math.max(0, cur.coinsSpent - flushed.coinsSpent),
  });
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
      coinsSpent: Number(parsed.coinsSpent ?? 0),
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
    coinsSpent: Number(s.coinsSpent ?? 0) + pend.coinsSpent,
    claimedAchievements: cur.claimedAchievements,
  };
  savePlayerStats(next);
  return next;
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

export function recordCoinsSpentStats(amount: number): PlayerStatsState {
  const spent = Math.max(0, Math.round(amount));
  const cur = loadPlayerStats();
  if (spent <= 0) return cur;

  const next: PlayerStatsState = {
    ...cur,
    coinsSpent: cur.coinsSpent + spent,
  };
  savePlayerStats(next);

  const pend = loadPendingStatsDelta();
  savePendingStatsDelta({
    ...pend,
    coinsSpent: pend.coinsSpent + spent,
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

function estimateOwnedValue(profile: UserProfile | null): number {
  if (!profile) return 0;
  const bgTotal = profile.owned_bgs.reduce((acc, id) => {
    const found = BACKGROUNDS.find((b) => b.id === id);
    return acc + (found?.price ?? 0);
  }, 0);
  const skinTotal = profile.owned_skins.reduce((acc, id) => {
    const found = SKINS.find((s) => s.id === id);
    return acc + (found?.price ?? 0);
  }, 0);
  return bgTotal + skinTotal;
}

export function getAchievementProgress(
  def: AchievementDef,
  stats: PlayerStatsState,
  profile: UserProfile | null,
): number {
  const totalWins = Math.max(stats.matchesWon, profile?.wins ?? 0);
  const totalSpent = Math.max(stats.coinsSpent, estimateOwnedValue(profile));

  switch (def.category) {
    case 'wins':
      return totalWins;
    case 'rounds':
      return stats.roundsPlayed;
    case 'streak':
      return stats.bestStreak;
    case 'rock':
      return stats.handWon.rock;
    case 'scissors':
      return stats.handWon.scissors;
    case 'paper':
      return stats.handWon.paper;
    case 'spent':
      return totalSpent;
  }
}

export function getActiveTierForFamily(
  family: AchievementFamilyDef,
  stats: PlayerStatsState,
  isLoggedIn: boolean,
): { def: AchievementDef; allClaimed: boolean } {
  if (!isLoggedIn) {
    return { def: family.tiers[0], allClaimed: false };
  }
  const nextUnclaimed = family.tiers.find((t) => !stats.claimedAchievements.includes(t.id));
  if (nextUnclaimed) {
    return { def: nextUnclaimed, allClaimed: false };
  }
  return { def: family.tiers[family.tiers.length - 1], allClaimed: true };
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
