import { XmasEventState } from '../types/game';
import { getKstDateString } from './dailyMissions';

export const XMAS_EVENT_END_DATE = '2026-12-25';
export const XMAS_DAILY_COINS = 30;
export const XMAS_REQUIRED_WINS = 3;

export interface XmasDayReward {
  day: number;
  kind: 'emote' | 'coins' | 'bg';
  icon: string;
  title: string;
  subtitle: string;
  emoteId?: string;
  coins?: number;
  bgId?: string;
}

export const XMAS_DAY_REWARDS: XmasDayReward[] = [
  {
    day: 1,
    kind: 'emote',
    icon: '❄️',
    title: '눈송이 이모지',
    subtitle: '한정 이모지 ❄️',
    emoteId: 'xmas_snowflake',
  },
  {
    day: 2,
    kind: 'emote',
    icon: '🎅',
    title: '산타 이모지',
    subtitle: '한정 이모지 🎅',
    emoteId: 'xmas_santa',
  },
  {
    day: 3,
    kind: 'coins',
    icon: '🪙',
    title: '500',
    subtitle: '보너스 코인',
    coins: 500,
  },
  {
    day: 4,
    kind: 'emote',
    icon: '🎄',
    title: '트리 이모지',
    subtitle: '한정 이모지 🎄',
    emoteId: 'xmas_tree',
  },
  {
    day: 5,
    kind: 'emote',
    icon: '⛄',
    title: '눈사람 이모지',
    subtitle: '한정 이모지 ⛄',
    emoteId: 'xmas_snowman',
  },
  {
    day: 6,
    kind: 'coins',
    icon: '🪙',
    title: '600',
    subtitle: '보너스 코인',
    coins: 600,
  },
  {
    day: 7,
    kind: 'bg',
    icon: '🎄',
    title: '크리스마스 이브',
    subtitle: '한정판 배경',
    bgId: 'christmas_eve',
  },
];

export function isChristmasEventActive(kstDate: string = getKstDateString()): boolean {
  return kstDate <= XMAS_EVENT_END_DATE;
}

export function normalizeXmasEventState(raw: unknown): XmasEventState {
  const today = getKstDateString();
  if (!raw || typeof raw !== 'object') {
    return {
      daily_dates: [],
      win_reward_days: 0,
      win_reward_dates: [],
      today_date: today,
      today_wins: 0,
    };
  }
  const obj = raw as Record<string, unknown>;
  const dailyDates = Array.isArray(obj.daily_dates)
    ? obj.daily_dates.map((d) => String(d))
    : [];
  const winRewardDates = Array.isArray(obj.win_reward_dates)
    ? obj.win_reward_dates.map((d) => String(d))
    : [];
  const todayDate = typeof obj.today_date === 'string' ? obj.today_date : today;
  const todayWins =
    todayDate === today ? Math.max(0, Number(obj.today_wins ?? 0)) : 0;

  return {
    daily_dates: Array.from(new Set(dailyDates)),
    win_reward_days: Math.max(0, Math.min(7, Number(obj.win_reward_days ?? 0))),
    win_reward_dates: Array.from(new Set(winRewardDates)),
    today_date: today,
    today_wins: todayWins,
  };
}

export function countClaimableXmasRewards(
  rawState?: XmasEventState | null,
  isLoggedIn = false,
): number {
  if (!isLoggedIn || !isChristmasEventActive()) return 0;
  const state = normalizeXmasEventState(rawState);
  const today = getKstDateString();
  let count = 0;
  if (!state.daily_dates.includes(today)) count += 1;
  if (
    state.win_reward_days < 7 &&
    state.today_wins >= XMAS_REQUIRED_WINS &&
    !state.win_reward_dates.includes(today)
  ) {
    count += 1;
  }
  return count;
}
