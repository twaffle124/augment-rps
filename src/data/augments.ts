import { AugmentDef, AugmentTier, HandType } from '../types/game';

export const TIER_META: Record<
  AugmentTier,
  {
    label: string;
    enLabel: string;
    cardClass: string;
    badgeBg: string;
    badgeText: string;
    borderColor: string;
  }
> = {
  common: {
    label: '일반',
    enLabel: 'COMMON',
    cardClass: 'tier-common-bg',
    badgeBg: 'bg-[#E2E8F0]',
    badgeText: 'text-black',
    borderColor: '#CBD5E1',
  },
  rare: {
    label: '희귀',
    enLabel: 'RARE',
    cardClass: 'tier-rare-bg',
    badgeBg: 'bg-[#FF6B00]',
    badgeText: 'text-white',
    borderColor: '#FF6B00',
  },
  epic: {
    label: '영웅',
    enLabel: 'EPIC',
    cardClass: 'tier-epic-bg',
    badgeBg: 'bg-[#9333EA]',
    badgeText: 'text-white',
    borderColor: '#9333EA',
  },
  legendary: {
    label: '전설',
    enLabel: 'LEGENDARY',
    cardClass: 'tier-legendary-bg',
    badgeBg: 'bg-black',
    badgeText: 'text-[#FFD60A]',
    borderColor: '#FFD60A',
  },
};

export const HAND_META: Record<
  HandType,
  {
    label: string;
    enLabel: string;
    emoji: string;
    color: string;
    hoverBg: string;
    beats: HandType;
  }
> = {
  rock: {
    label: '바위',
    enLabel: 'ROCK',
    emoji: '✊',
    color: '#FF4D4D',
    hoverBg: 'bg-[#FF4D4D]',
    beats: 'scissors',
  },
  scissors: {
    label: '가위',
    enLabel: 'SCISSORS',
    emoji: '✌️',
    color: '#FFD60A',
    hoverBg: 'bg-[#FFD60A]',
    beats: 'paper',
  },
  paper: {
    label: '보',
    enLabel: 'PAPER',
    emoji: '🖐️',
    color: '#2563EB',
    hoverBg: 'bg-[#2563EB]',
    beats: 'rock',
  },
};

export const ALL_HANDS: HandType[] = ['rock', 'scissors', 'paper'];

export const AUGMENTS: AugmentDef[] = [
  // ================= 일반 / COMMON (7종) =================
  {
    id: 'stronger_rock',
    name: '더 강한 바위',
    enName: 'STRONGER ROCK',
    tier: 'common',
    icon: '✊',
    shortTag: '바위 +10',
    description: '바위(✊)로 승리 시 추가 피해량 +10을 입힙니다.',
  },
  {
    id: 'stronger_scissors',
    name: '더 강한 가위',
    enName: 'STRONGER SCISSORS',
    tier: 'common',
    icon: '✌️',
    shortTag: '가위 +10',
    description: '가위(✌️)로 승리 시 추가 피해량 +10을 입힙니다.',
  },
  {
    id: 'stronger_paper',
    name: '더 강한 보자기',
    enName: 'STRONGER PAPER',
    tier: 'common',
    icon: '🖐️',
    shortTag: '보 +10',
    description: '보(🖐️)로 승리 시 추가 피해량 +10을 입힙니다.',
  },
  {
    id: 'sturdy_shield',
    name: '단단한 방패',
    enName: 'STURDY SHIELD',
    tier: 'common',
    icon: '🛡️',
    shortTag: '피해량 -6',
    description: '패배 시 받는 피해량을 6 감소시킵니다.',
  },
  {
    id: 'first_aid',
    name: '응급 처치',
    enName: 'FIRST AID',
    tier: 'common',
    icon: '🩹',
    shortTag: '즉시+10 / 승+5',
    description: '장착 즉시 체력 +10, 라운드 승리 시마다 체력 +5를 회복합니다.',
  },
  {
    id: 'mind_games',
    name: '심리전',
    enName: 'MIND GAMES',
    tier: 'common',
    icon: '🎭',
    shortTag: '예고 블러핑 / 적중 +8',
    description: '패 선택 전 상대 화면에 예고 패를 보낼 수 있으며, 예고한 패를 실제로 내서 승리 시 추가 피해량 +8을 입힙니다.',
  },
  {
    id: 'power_scouter',
    name: '전투력 측정기',
    enName: 'POWER SCOUTER',
    tier: 'common',
    icon: '📊',
    shortTag: '패 비율 / 카운터 +7',
    description: '상대가 낸 패 비율(%)을 표시하며, 상대가 가장 많이 낸 패(공동 1위 인정)를 카운터쳐서 승리 시 추가 피해량 +7을 입힙니다.',
  },

  // ================= 희귀 / RARE (5종) =================
  {
    id: 'lucky_punch',
    name: '럭키 펀치',
    enName: 'LUCKY PUNCH',
    tier: 'rare',
    icon: '🍀',
    shortTag: '30% 추가 +20',
    description: '라운드 승리 시 30% 확률로 추가 피해량 +20을 입힙니다.',
  },
  {
    id: 'vampire',
    name: '흡혈귀',
    enName: 'VAMPIRE',
    tier: 'rare',
    icon: '🦇',
    shortTag: '피해량 35% 회복',
    description: '상대에게 가한 피해량의 35%만큼 내 체력을 회복합니다.',
  },
  {
    id: 'fever_time',
    name: '피버타임',
    enName: 'FEVER TIME',
    tier: 'rare',
    icon: '🚀',
    shortTag: '연승당 +10',
    description: '연속 승리 중일 때 연승당 추가 피해량 +10을 입힙니다 (2연승 +10, 3연승 +20...).',
  },
  {
    id: 'now_for_real',
    name: '지금부터가 진짜',
    enName: 'NOW FOR REAL',
    tier: 'rare',
    icon: '🔥',
    shortTag: '체력≤30 1.75배',
    description: '내 체력이 30 이하일 때 승리 피해량이 1.75배로 증가합니다.',
  },
  {
    id: 'telepathy',
    name: '텔레파시',
    enName: 'TELEPATHY',
    tier: 'rare',
    icon: '⚡',
    shortTag: '무승부 10관통',
    description: '무승부 시 상대에게 10의 관통 피해량을 적용합니다.',
  },

  // ================= 영웅 / EPIC (5종) =================
  {
    id: 'thorns_armor',
    name: '가시 갑옷',
    enName: 'THORNS ARMOR',
    tier: 'epic',
    icon: '🌵',
    shortTag: '피해량 35% 반사',
    description: '패배 시 받은 피해량의 35%를 상대에게 반사합니다.',
  },
  {
    id: 'play_it_again',
    name: '또 내야지',
    enName: 'PLAY IT AGAIN',
    tier: 'epic',
    icon: '🔁',
    shortTag: '같은 패 연승 +15',
    description: '직전 라운드와 같은 패로 연속 승리 시 추가 피해량 +15를 입힙니다.',
  },
  {
    id: 'bored_quit',
    name: '재미없어. 안 할래.',
    enName: 'BORED QUIT',
    tier: 'epic',
    icon: '😑',
    shortTag: '3연속 무승부 승리',
    description: '연속 3번 무승부 달성 시 즉시 매치 승리! (양쪽 모두 보유 시 남은 체력이 높은 쪽 승리, 동률이면 무승부)',
  },
  {
    id: 'catch_breath',
    name: '숨 고르기',
    enName: 'CATCH BREATH',
    tier: 'epic',
    icon: '💨',
    shortTag: '무승부 체력 +10',
    description: '무승부 시 내 체력을 +10 회복합니다.',
  },
  {
    id: 'angry_berserker',
    name: '화난 광전사',
    enName: 'ANGRY BERSERKER',
    tier: 'epic',
    icon: '💢',
    shortTag: '잃은체력10당 +3',
    description: '잃은 체력 10마다 승리 시 추가 피해량 +3을 입힙니다 (최대 +27).',
  },

  // ================= 전설 / LEGENDARY (4종) =================
  {
    id: 'last_spark',
    name: '마지막 불꽃',
    enName: 'LAST SPARK',
    tier: 'legendary',
    icon: '🦅',
    shortTag: '1회 부활+반격 10',
    description: '체력이 0 이하가 될 때 1회 한정 체력 20으로 부활하고 상대에게 반격 피해량 10을 적용합니다.',
  },
  {
    id: 'insane_shield',
    name: '미친 단단한 방패',
    enName: 'INSANE SHIELD',
    tier: 'legendary',
    icon: '💎',
    shortTag: '3R마다 피해 상한 10',
    description: '장착 후 3라운드마다 1회 충전되며, 충전된 라운드에 패배 시 받는 피해량의 상한을 최대 10으로 제한합니다. (미발동 시 소모)',
  },
  {
    id: 'muk_jji_ppa',
    name: '묵찌빠',
    enName: 'MUK-JJI-PPA',
    tier: 'legendary',
    icon: '⚔️',
    shortTag: '3R마다 연장전 돌입',
    description: '장착 즉시 & 이후 3라운드마다 1회 활성화. 활성화된 라운드에 패배 시 즉시 피해를 입지 않고 묵찌빠 연장전에 돌입합니다. (미발동 시 소모)',
  },
  {
    id: 'thief',
    name: '카드 도둑',
    enName: 'CARD THIEF',
    tier: 'legendary',
    icon: '🦝',
    shortTag: '미보유 증강 1개 강탈',
    description: '장착 즉시 상대가 보유한 증강 중 내가 없는 무작위 1개를 강탈해 새로 장착합니다. (장착 즉시 효과 발동)',
  },
];

export const AUGMENT_MAP: Record<string, AugmentDef> = Object.fromEntries(
  AUGMENTS.map((a) => [a.id, a]),
);
