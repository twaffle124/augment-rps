import { AugmentTier, SkinId } from '../types/game';

export interface SkinDef {
  id: SkinId;
  name: string;
  enName: string;
  tier: AugmentTier;
  price: number;
  description: string;
  accentBg: string;
}

export const SKINS: SkinDef[] = [
  {
    id: 'default',
    name: '클래식 핸드',
    enName: 'CLASSIC HAND',
    tier: 'common',
    price: 0,
    description: '깔끔한 기본 시스템 이모지 손 스킨입니다.',
    accentBg: 'bg-[#F4F1EA]',
  },
  {
    id: 'neon_cyber',
    name: '네온 사이버',
    enName: 'NEON CYBER',
    tier: 'common',
    price: 300,
    description: '다크 메탈 베이스 위로 청록·마젠타 네온 발광 회로가 빛나는 사이버 핸드.',
    accentBg: 'bg-[#0F172A]',
  },
  {
    id: 'retro_pixel',
    name: '도트 픽셀',
    enName: 'RETRO PIXEL',
    tier: 'common',
    price: 300,
    description: '레트로 8비트 아케이드 감성의 각진 픽셀 아트 손 스킨.',
    accentBg: 'bg-[#DCFCE7]',
  },
  {
    id: 'crystal_ice',
    name: '크리스탈 빙결',
    enName: 'CRYSTAL ICE',
    tier: 'rare',
    price: 700,
    description: '반투명 얼음 결정 질감과 반짝이는 눈결정 파티클이 어우러진 빙결 핸드.',
    accentBg: 'bg-[#E0F2FE]',
  },
  {
    id: 'lava_magma',
    name: '용암 마그마',
    enName: 'LAVA MAGMA',
    tier: 'rare',
    price: 700,
    description: '검은 현무암 갑옷 사이로 뜨거운 붉은 용암 균열이 타오르는 마그마 핸드.',
    accentBg: 'bg-[#292524]',
  },
  {
    id: 'golden_gauntlet',
    name: '순금 건틀릿',
    enName: 'GOLDEN GAUNTLET',
    tier: 'legendary',
    price: 1500,
    description: '찬란한 황금 메탈릭 건틀릿! 라운드 승리 시 황금 스파크 이펙트가 터집니다.',
    accentBg: 'bg-[#FEF3C7]',
  },
];

export const SKIN_MAP: Record<SkinId, SkinDef> = Object.fromEntries(
  SKINS.map((s) => [s.id, s]),
) as Record<SkinId, SkinDef>;

export const PURCHASABLE_SKIN_IDS: SkinId[] = SKINS.filter((s) => s.price > 0).map((s) => s.id);

export function normalizeSkinId(id?: string | null): SkinId {
  if (id && id in SKIN_MAP) return id as SkinId;
  return 'default';
}
