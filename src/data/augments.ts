import { AugmentDef, AugmentTier, HandType } from '../types/game';

export const TIER_META: Record<
  AugmentTier,
  {
    label: string;
    enLabel: string;
    cardClass: string;
    badgeBg: string;
    badgeText: string;
  }
> = {
  silver: {
    label: '실버',
    enLabel: 'SILVER',
    cardClass: 'tier-silver-bg',
    badgeBg: 'bg-[#E2E8F0]',
    badgeText: 'text-black',
  },
  gold: {
    label: '골드',
    enLabel: 'GOLD',
    cardClass: 'tier-gold-bg',
    badgeBg: 'bg-[#FFD60A]',
    badgeText: 'text-black',
  },
  prism: {
    label: '프리즘',
    enLabel: 'PRISM',
    cardClass: 'tier-prism-bg',
    badgeBg: 'bg-white',
    badgeText: 'text-black',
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
  // ================= SILVER (6) =================
  {
    id: 'iron_fist',
    name: '강철 주먹',
    enName: 'IRON FIST',
    tier: 'silver',
    icon: '🥊',
    shortTag: '바위 +15',
    description: '바위(✊)로 승리할 때 추가 데미지 +15를 입힙니다.',
  },
  {
    id: 'razor_scissors',
    name: '면도날 가위',
    enName: 'RAZOR SCISSORS',
    tier: 'silver',
    icon: '✂️',
    shortTag: '가위 +15',
    description: '가위(✌️)로 승리할 때 추가 데미지 +15를 입힙니다.',
  },
  {
    id: 'titan_palm',
    name: '철벽 보자기',
    enName: 'TITAN PALM',
    tier: 'silver',
    icon: '🖐️',
    shortTag: '보 +15',
    description: '보(🖐️)로 승리할 때 추가 데미지 +15를 입힙니다.',
  },
  {
    id: 'piercing_draw',
    name: '압박 전술',
    enName: 'PIERCING DRAW',
    tier: 'silver',
    icon: '⚡',
    shortTag: '무승부 10관통',
    description: '비겼을 때 상대에게 10의 관통 피해를 입힙니다.',
  },
  {
    id: 'first_aid',
    name: '응급 처치',
    enName: 'FIRST AID',
    tier: 'silver',
    icon: '🩹',
    shortTag: '즉시+15 / 승+5',
    description: '장착 즉시 HP +15 회복. 이후 라운드 승리 시마다 HP +5를 회복합니다.',
  },
  {
    id: 'sturdy_guard',
    name: '단단한 방패',
    enName: 'STURDY GUARD',
    tier: 'silver',
    icon: '🛡️',
    shortTag: '피해 -6',
    description: '패배 시 받는 데미지를 항상 6 감소시킵니다 (최소 4).',
  },

  // ================= GOLD (6) =================
  {
    id: 'thorns_armor',
    name: '가시 갑옷',
    enName: 'THORNS ARMOR',
    tier: 'gold',
    icon: '🌵',
    shortTag: '피해 50% 반사',
    description: '패배하여 피해를 입을 때 받은 데미지의 50%를 상대에게 반사합니다.',
  },
  {
    id: 'seal_chain',
    name: '봉인의 사슬',
    enName: 'SEAL CHAIN',
    tier: 'gold',
    icon: '⛓️',
    shortTag: '직전 손 봉인',
    description: '라운드 승리 시 다음 라운드에 상대가 직전에 낸 손을 봉인합니다.',
  },
  {
    id: 'gamblers_dice',
    name: '도박사의 주사위',
    enName: "GAMBLER'S DICE",
    tier: 'gold',
    icon: '🎲',
    shortTag: '50% 치명타 1.75x',
    description: '승리 공격 시 50% 확률로 크리티컬이 발동해 데미지가 1.75배가 됩니다.',
  },
  {
    id: 'last_stand',
    name: '배수의 진',
    enName: 'LAST STAND',
    tier: 'gold',
    icon: '🔥',
    shortTag: 'HP≤30 피해 2배',
    description: '내 HP가 30 이하일 때 승리 데미지가 2배로 폭증합니다.',
  },
  {
    id: 'momentum_streak',
    name: '연승 가속',
    enName: 'MOMENTUM',
    tier: 'gold',
    icon: '🚀',
    shortTag: '연승당 +10',
    description: '연속 승리 중일 때 연승 1회당 추가 데미지 +10 (패배 시 초기화).',
  },
  {
    id: 'vampiric_bite',
    name: '흡혈의 이빨',
    enName: 'VAMPIRIC BITE',
    tier: 'gold',
    icon: '🦇',
    shortTag: '피해 35% 흡혈',
    description: '상대에게 입힌 공격 데미지의 35%만큼 내 HP를 회복합니다.',
  },

  // ================= PRISM (6) =================
  {
    id: 'gravity_reversal',
    name: '차원 역전',
    enName: 'GRAVITY REVERSAL',
    tier: 'prism',
    icon: '🌀',
    shortTag: '2R 상성 역전',
    description: '장착 즉시 2라운드 동안 가위바위보 상성이 완전히 뒤집힙니다! (바위>보>가위>바위)',
  },
  {
    id: 'aegis_barrier',
    name: '황금 방어막',
    enName: 'AEGIS BARRIER',
    tier: 'prism',
    icon: '✨',
    shortTag: '3R마다 1회 무효',
    description: '장착 즉시 & 3라운드마다 패배 데미지를 완전 무효화하는 황금 실드를 얻습니다.',
  },
  {
    id: 'mirror_break',
    name: '거울 파쇄',
    enName: 'MIRROR BREAK',
    tier: 'prism',
    icon: '🪞',
    shortTag: '무승부 15폭발+버프',
    description: '무승부 시 양쪽 모두 15 피해를 입고, 내 다음 승리 공격 데미지가 +15 증가합니다.',
  },
  {
    id: 'cursed_lock',
    name: '저주받은 손',
    enName: 'CURSED LOCK',
    tier: 'prism',
    icon: '🔒',
    shortTag: '매R 랜덤 손 봉인',
    description: '매 라운드 시작 시 상대의 랜덤 손 1개를 강제로 봉인합니다.',
  },
  {
    id: 'phoenix_ember',
    name: '최후의 불꽃',
    enName: 'PHOENIX EMBER',
    tier: 'prism',
    icon: '🦅',
    shortTag: '1회 부활+15반격',
    description: 'HP가 0 이하가 될 때 1회 한정 HP 20으로 부활하고 상대에게 15 화염 반격을 가합니다.',
  },
  {
    id: 'berserker_rage',
    name: '광전사의 분노',
    enName: 'BERSERKER RAGE',
    tier: 'prism',
    icon: '💢',
    shortTag: '잃은HP10당 +4',
    description: '내 잃은 HP 10마다 승리 데미지가 +4씩 증가합니다 (최대 +36).',
  },
];

export const AUGMENT_MAP: Record<string, AugmentDef> = Object.fromEntries(
  AUGMENTS.map((a) => [a.id, a]),
);
