export type TierId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'master';

export interface TierDef {
  id: TierId;
  name: string;
  minRating: number;
  icon: string;
  badgeClass: string;
  lossRangeLabel: string;
  winCoins: number;
}

export const TIERS: TierDef[] = [
  {
    id: 'bronze',
    name: '브론즈',
    minRating: 0,
    icon: '🥉',
    badgeClass: 'bg-[#FDE6D2] text-[#7C2D12]',
    lossRangeLabel: '0',
    winCoins: 30,
  },
  {
    id: 'silver',
    name: '실버',
    minRating: 300,
    icon: '🥈',
    badgeClass: 'bg-[#E5E7EB] text-[#1F2937]',
    lossRangeLabel: '-7~13',
    winCoins: 34,
  },
  {
    id: 'gold',
    name: '골드',
    minRating: 600,
    icon: '🥇',
    badgeClass: 'bg-[#FEF08A] text-[#713F12]',
    lossRangeLabel: '-17~23',
    winCoins: 38,
  },
  {
    id: 'platinum',
    name: '플래티넘',
    minRating: 900,
    icon: '💠',
    badgeClass: 'bg-[#CCFBF1] text-[#115E59]',
    lossRangeLabel: '-27~33',
    winCoins: 42,
  },
  {
    id: 'diamond',
    name: '다이아',
    minRating: 1200,
    icon: '💎',
    badgeClass: 'bg-[#E0F2FE] text-[#075985]',
    lossRangeLabel: '-27~33',
    winCoins: 46,
  },
  {
    id: 'master',
    name: '마스터',
    minRating: 1500,
    icon: '👑',
    badgeClass: 'bg-[#F3E8FF] text-[#6B21A8]',
    lossRangeLabel: '-27~33',
    winCoins: 50,
  },
];

export function getTierByRating(rating: number): TierDef {
  const safe = Math.max(0, Math.floor(rating || 0));
  for (let i = TIERS.length - 1; i >= 0; i -= 1) {
    if (safe >= TIERS[i].minRating) {
      return TIERS[i];
    }
  }
  return TIERS[0];
}
