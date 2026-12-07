import { AugmentTier, BgId } from '../types/game';

export interface BgDef {
  id: BgId;
  name: string;
  enName: string;
  tier: AugmentTier;
  price: number;
  description: string;
  cssClass: string;
  isDark?: boolean;
}

export const BACKGROUNDS: BgDef[] = [
  {
    id: 'default_cream',
    name: '클래식 크림',
    enName: 'CLASSIC CREAM',
    tier: 'common',
    price: 0,
    description: '기본으로 제공되는 따뜻한 크림색 도트 보드게임 배경입니다.',
    cssClass: 'bg-theme-default_cream',
  },
  {
    id: 'blueprint_grid',
    name: '모눈 공책',
    enName: 'BLUEPRINT GRID',
    tier: 'common',
    price: 300,
    description: '산뜻한 하늘색 모눈종이 격자 패턴의 깔끔한 스튜디오 배경입니다.',
    cssClass: 'bg-theme-blueprint_grid',
  },
  {
    id: 'retro_stripe',
    name: '레트로 스트라이프',
    enName: 'RETRO STRIPE',
    tier: 'common',
    price: 300,
    description: '부드러운 라벤더 톤의 레트로 사선 스트라이프 배경입니다.',
    cssClass: 'bg-theme-retro_stripe',
  },
  {
    id: 'sakura_peach',
    name: '체리 블라썸',
    enName: 'CHERRY BLOSSOM',
    tier: 'rare',
    price: 600,
    description: '포근한 연핑크 그라데이션 위에 은은한 꽃잎 도트가 퍼지는 배경입니다.',
    cssClass: 'bg-theme-sakura_peach',
  },
  {
    id: 'golden_luxury',
    name: '로얄 골드',
    enName: 'ROYAL GOLD',
    tier: 'epic',
    price: 1000,
    description: '화사한 샴페인 골드 그라데이션과 대각선 광택이 돋보이는 배경입니다.',
    cssClass: 'bg-theme-golden_luxury',
  },
  {
    id: 'midnight_neon',
    name: '미드나잇 사이버',
    enName: 'MIDNIGHT CYBER',
    tier: 'legendary',
    price: 1200,
    description: '깊은 밤하늘 네이비 위에 시안·퍼플 네온 그리드가 빛나는 다크 테마 배경입니다.',
    cssClass: 'bg-theme-midnight_neon',
    isDark: true,
  },
];

export const BG_MAP: Record<BgId, BgDef> = Object.fromEntries(
  BACKGROUNDS.map((b) => [b.id, b]),
) as Record<BgId, BgDef>;

export function normalizeBgId(raw?: string | null): BgId {
  if (raw && raw in BG_MAP) return raw as BgId;
  return 'default_cream';
}
