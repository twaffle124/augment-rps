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
  isEvent?: boolean;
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
    id: 'checker_duel',
    name: '체커보드 대결판',
    enName: 'CHECKER DUEL',
    tier: 'common',
    price: 300,
    description: '아이보리와 민트 스톤이 교차하는 클래식 보드게임 체크판 배경입니다.',
    cssClass: 'bg-theme-checker_duel',
  },
  {
    id: 'comic_halftone',
    name: '코믹 하프톤',
    enName: 'COMIC HALFTONE',
    tier: 'common',
    price: 300,
    description: '따뜻한 선셋 오렌지 위에 팝아트 만화책 망점 도트가 퍼지는 배경입니다.',
    cssClass: 'bg-theme-comic_halftone',
  },
  {
    id: 'mint_breeze',
    name: '민트 브리즈',
    enName: 'MINT BREEZE',
    tier: 'common',
    price: 300,
    description: '청량한 민트 에메랄드 그라데이션 위로 산뜻한 도트가 어우러지는 배경입니다.',
    cssClass: 'bg-theme-mint_breeze',
  },
  {
    id: 'casino_felt',
    name: '카지노 펠트',
    enName: 'CASINO FELT',
    tier: 'rare',
    price: 600,
    description: '짙은 에메랄드 그린 펠트 테이블 위에 골드 라인이 빛나는 심리전 테마입니다.',
    cssClass: 'bg-theme-casino_felt',
    isDark: true,
  },
  {
    id: 'arctic_frost',
    name: '아틱 프로스트',
    enName: 'ARCTIC FROST',
    tier: 'rare',
    price: 600,
    description: '시원한 빙하 블루 그라데이션 위에 얼음 결정 서리가 반짝이는 배경입니다.',
    cssClass: 'bg-theme-arctic_frost',
  },
  {
    id: 'sunset_coral',
    name: '선셋 코랄',
    enName: 'SUNSET CORAL',
    tier: 'rare',
    price: 600,
    description: '따뜻한 노을빛 코랄과 피치 톤이 부드럽게 물든 감성적인 배경입니다.',
    cssClass: 'bg-theme-sunset_coral',
  },
  {
    id: 'botanical_sage',
    name: '세이지 가든',
    enName: 'SAGE GARDEN',
    tier: 'rare',
    price: 600,
    description: '차분한 올리브 세이지 톤과 은은한 정원 격자 패턴이 돋보이는 배경입니다.',
    cssClass: 'bg-theme-botanical_sage',
  },
  {
    id: 'indigo_wave',
    name: '인디고 웨이브',
    enName: 'INDIGO WAVE',
    tier: 'rare',
    price: 600,
    description: '깊은 인디고 바탕 위로 청량한 기하학 물결 아치가 겹쳐 흐르는 다크 배경입니다.',
    cssClass: 'bg-theme-indigo_wave',
    isDark: true,
  },
  {
    id: 'volcanic_ember',
    name: '볼케닉 엠버',
    enName: 'VOLCANIC EMBER',
    tier: 'epic',
    price: 1000,
    description: '짙은 현무암 차콜 위로 뜨거운 붉은 용암 불씨가 번지는 다크 테마입니다.',
    cssClass: 'bg-theme-volcanic_ember',
    isDark: true,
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
    id: 'matrix_code',
    name: '해커 터미널',
    enName: 'HACKER TERMINAL',
    tier: 'epic',
    price: 1000,
    description: '딥 블랙 위로 네온 그린 CRT 주사선과 디지털 격자가 흐르는 다크 배경입니다.',
    cssClass: 'bg-theme-matrix_code',
    isDark: true,
  },
  {
    id: 'obsidian_royal',
    name: '옵시디언 로얄',
    enName: 'OBSIDIAN ROYAL',
    tier: 'epic',
    price: 1000,
    description: '깊은 흑요석과 로얄 퍼플 벨벳 위로 다이아몬드 광택이 감도는 다크 배경입니다.',
    cssClass: 'bg-theme-obsidian_royal',
    isDark: true,
  },
  {
    id: 'midnight_neon',
    name: '느와르 골드',
    enName: 'NOIR GOLD',
    tier: 'legendary',
    price: 1500,
    description: '칠흑 같은 블랙 위로 황금빛 아르데코 기하학 선이 빛나는 럭셔리 다크 배경입니다.',
    cssClass: 'bg-theme-midnight_neon',
    isDark: true,
  },
  {
    id: 'cosmic_aurora',
    name: '코스믹 오로라',
    enName: 'COSMIC AURORA',
    tier: 'legendary',
    price: 1500,
    description: '밤우주 남보라 위로 에메랄드 오로라와 별빛 도트가 반짝이는 전설 배경입니다.',
    cssClass: 'bg-theme-cosmic_aurora',
    isDark: true,
  },
  {
    id: 'prism_holo',
    name: '프리즘 레인보우',
    enName: 'PRISM RAINBOW',
    tier: 'legendary',
    price: 1500,
    description: '선명한 빨주노초파남보 7색 무지개 사선 스트라이프가 돋보이는 전설 배경입니다.',
    cssClass: 'bg-theme-prism_holo',
  },
  {
    id: 'christmas_eve',
    name: '크리스마스 이브',
    enName: 'CHRISTMAS EVE',
    tier: 'legendary',
    price: 0,
    description: '깊은 전나무 밤하늘 위로 따뜻한 황금빛 전구와 반짝이는 눈꽃이 수놓아진 2026 크리스마스 한정판 배경입니다.',
    cssClass: 'bg-theme-christmas_eve',
    isDark: true,
    isEvent: true,
  },
];

export const BG_MAP: Record<BgId, BgDef> = Object.fromEntries(
  BACKGROUNDS.map((b) => [b.id, b]),
) as Record<BgId, BgDef>;

export function normalizeBgId(raw?: string | null): BgId {
  if (raw && raw in BG_MAP) return raw as BgId;
  return 'default_cream';
}
