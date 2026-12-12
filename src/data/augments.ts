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
  // ================= 일반 / COMMON (9종) =================
  {
    id: 'stronger_rock',
    name: '더 강한 바위',
    enName: 'STRONGER ROCK',
    tier: 'common',
    icon: '✊',
    shortTag: '바위 +10',
    description: '바위(✊)의 피해량이 10 증가합니다.',
  },
  {
    id: 'stronger_scissors',
    name: '더 강한 가위',
    enName: 'STRONGER SCISSORS',
    tier: 'common',
    icon: '✌️',
    shortTag: '가위 +10',
    description: '가위(✌️)의 피해량이 10 증가합니다.',
  },
  {
    id: 'stronger_paper',
    name: '더 강한 보자기',
    enName: 'STRONGER PAPER',
    tier: 'common',
    icon: '🖐️',
    shortTag: '보 +10',
    description: '보(🖐️)의 피해량이 10 증가합니다.',
  },
  {
    id: 'sturdy_shield',
    name: '단단한 방패',
    enName: 'STURDY SHIELD',
    tier: 'common',
    icon: '🛡️',
    shortTag: '피해량 -6',
    description: '패배 시 받는 피해량이 6 감소합니다.',
  },
  {
    id: 'first_aid',
    name: '응급 처치',
    enName: 'FIRST AID',
    tier: 'common',
    icon: '🩹',
    shortTag: '체력 +10 / 승 +5',
    description: '즉시 체력 10 회복, 라운드 승리 시마다 체력을 5 회복합니다.',
  },
  {
    id: 'mind_games',
    name: '심리전',
    enName: 'MIND GAMES',
    tier: 'common',
    icon: '🎭',
    shortTag: '블러핑 / 적중 +8',
    description: '상대에게 낼 손을 예고할 수 있으며, 예고한 손으로 승리 시 피해량이 8 증가합니다.',
  },
  {
    id: 'power_scouter',
    name: '전투력 측정기',
    enName: 'POWER SCOUTER',
    tier: 'common',
    icon: '📊',
    shortTag: '손 비율 / 카운터 +7',
    description: '상대의 손 선택 비율(%)을 표시하며, 상대가 가장 많이 낸 손을 카운터쳐서 승리 시 피해량이 7 증가합니다.',
  },
  {
    id: 'adrenaline',
    name: '아드레날린',
    enName: 'ADRENALINE',
    tier: 'common',
    icon: '💉',
    shortTag: '3R 동안 +10',
    description: '다음 3라운드 동안 승리 시 피해량이 10 증가합니다.',
  },
  {
    id: 'flexible_mind',
    name: '유연한 사고',
    enName: 'FLEXIBLE MIND',
    tier: 'common',
    icon: '🧠',
    shortTag: '다른 패 승리 +6',
    description: '이전 라운드와 다른 패를 내서 승리 시 피해량이 6 증가합니다.',
  },

  // ================= 희귀 / RARE (8종) =================
  {
    id: 'lucky_punch',
    name: '럭키 펀치',
    enName: 'LUCKY PUNCH',
    tier: 'rare',
    icon: '🍀',
    shortTag: '30% 추가 +20',
    description: '라운드 승리 시 30% 확률로 피해량이 20 증가합니다.',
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
    shortTag: '연승당 +9',
    description: '연승당 피해량이 9 증가합니다. (2연승 +9, 3연승 +18, ...)',
  },
  {
    id: 'now_for_real',
    name: '지금부터가 진짜',
    enName: 'NOW FOR REAL',
    tier: 'rare',
    icon: '🔥',
    shortTag: '체력≤30 +15',
    description: '내 체력이 30 이하일 때 승리 피해량이 15 증가합니다.',
  },
  {
    id: 'telepathy',
    name: '텔레파시',
    enName: 'TELEPATHY',
    tier: 'rare',
    icon: '⚡',
    shortTag: '무승부 피해 9',
    description: '무승부 시 상대에게 피해 9를 입힙니다.',
  },
  {
    id: 'copycat',
    name: '따라쟁이',
    enName: 'COPYCAT',
    tier: 'rare',
    icon: '🪞',
    shortTag: '상대 이전 패 +10',
    description: '이전 라운드에 상대가 낸 손과 같은 손으로 승리 시 피해량이 10 증가합니다.',
  },
  {
    id: 'executioner',
    name: '처형자',
    enName: 'EXECUTIONER',
    tier: 'rare',
    icon: '🪓',
    shortTag: '상대 체력≤40 +9',
    description: '상대 체력이 40 이하일 때 승리 시 피해량이 9 증가합니다.',
  },
  {
    id: 'underdog',
    name: '언더독',
    enName: 'UNDERDOG',
    tier: 'rare',
    icon: '🐶',
    shortTag: '체력 열세 +8',
    description: '내 체력이 상대보다 낮을 때 승리 시 피해량이 8 증가합니다.',
  },
  {
    id: 'fair_play',
    name: '정정당당',
    enName: 'FAIR PLAY',
    tier: 'rare',
    icon: '⚖️',
    shortTag: '2R 증강 비활성화',
    description: '다음 2라운드 동안 나와 상대 모두 증강의 효과가 발동되지 않습니다.',
  },
  {
    id: 'reroll_again',
    name: '또 돌려야지',
    enName: 'REROLL AGAIN',
    tier: 'rare',
    icon: '🎲',
    shortTag: '리롤 +2 / 리롤당 +5♥',
    description: '리롤 횟수를 2회 획득하며, 리롤을 사용할 때마다 체력을 5 회복합니다.',
  },

  // ================= 영웅 / EPIC (7종) =================
  {
    id: 'thorns_armor',
    name: '가시 갑옷',
    enName: 'THORNS ARMOR',
    tier: 'epic',
    icon: '🌵',
    shortTag: '피해량 30% 반사',
    description: '패배 시 받은 피해량의 30%를 상대에게 반사합니다.',
  },
  {
    id: 'play_it_again',
    name: '또 내야지',
    enName: 'PLAY IT AGAIN',
    tier: 'epic',
    icon: '🔁',
    shortTag: '같은 손 연승 +15',
    description: '이전 라운드에 낸 손으로 연승 시 피해량이 15 증가합니다.',
  },
  {
    id: 'bored_quit',
    name: '재미없어. 안 할래.',
    enName: 'BORED QUIT',
    tier: 'epic',
    icon: '😑',
    shortTag: '3연속 무승부 승리',
    description: '3연속 무승부 시 즉시 매치에서 승리합니다. (양쪽 모두 보유 시 남은 체력이 높은 쪽 승리, 같다면 무승부)',
  },
  {
    id: 'catch_breath',
    name: '숨 고르기',
    enName: 'CATCH BREATH',
    tier: 'epic',
    icon: '💨',
    shortTag: '무승부 체력 +13',
    description: '무승부 시 체력을 13 회복합니다.',
  },
  {
    id: 'angry_berserker',
    name: '화난 광전사',
    enName: 'ANGRY BERSERKER',
    tier: 'epic',
    icon: '💢',
    shortTag: '잃은 체력 10마다 +3',
    description: '잃은 체력 10마다 승리 시 피해량이 3 증가합니다. (최대 +27)',
  },
  {
    id: 'revenge',
    name: '복수극',
    enName: 'REVENGE',
    tier: 'epic',
    icon: '🗡️',
    shortTag: '패배 후 승 +11',
    description: '이전 라운드에서 패배한 다음 라운드에 승리 시 피해량이 11 증가합니다.',
  },
  {
    id: 'butterfly_effect',
    name: '나비효과',
    enName: 'BUTTERFLY EFFECT',
    tier: 'epic',
    icon: '🦋',
    shortTag: '승리당 영구 +5',
    description: '라운드 승리 시마다 승리 피해량이 영구적으로 5씩 누적 증가합니다.',
  },
  {
    id: 'blood_pact',
    name: '피의 계약',
    enName: 'BLOOD PACT',
    tier: 'epic',
    icon: '🩸',
    shortTag: '체력 -20 / +1장 선택',
    description: '획득 즉시 체력을 20 소모하는 대신, 즉시 증강을 1장 더 선택합니다.',
  },

  // ================= 전설 / LEGENDARY (5종) =================
  {
    id: 'last_spark',
    name: '마지막 불꽃',
    enName: 'LAST SPARK',
    tier: 'legendary',
    icon: '🦅',
    shortTag: '부활 / 피해 10',
    description: '체력이 0 이하가 되면 체력 20으로 부활 후 상대에게 반격 피해 10을 입힙니다. (1회)',
  },
  {
    id: 'insane_shield',
    name: '미친 단단한 방패',
    enName: 'INSANE SHIELD',
    tier: 'legendary',
    icon: '💎',
    shortTag: '3R마다 피해 상한 10',
    description: '3라운드마다 활성화되며, 패배 시 받는 피해량을 최대 10으로 제한합니다.',
  },
  {
    id: 'muk_jji_ppa',
    name: '묵찌빠',
    enName: 'MUK-JJI-PPA',
    tier: 'legendary',
    icon: '⚔️',
    shortTag: '3R마다 묵찌빠 규칙',
    description: '3라운드마다 활성화되며, 패배 시 게임 규칙이 묵찌빠로 변경됩니다.',
  },
  {
    id: 'thief',
    name: '증강 도둑',
    enName: 'AUGMENT THIEF',
    tier: 'legendary',
    icon: '🦝',
    shortTag: '증강 1개 강탈',
    description: '상대가 보유한 증강 중 무작위 1개를 강탈합니다.',
  },
  {
    id: 'crazy_lucky_punch',
    name: '미친 럭키 펀치',
    enName: 'CRAZY LUCKY PUNCH',
    tier: 'legendary',
    icon: '🎰',
    shortTag: '기본 피해 10~40',
    description: '라운드 승리 시 기본 피해량 20 대신 10 ~ 40 사이의 무작위 피해량이 적용됩니다.',
  },
  {
    id: 'solid_basics',
    name: '기본기 충실',
    enName: 'SOLID BASICS',
    tier: 'legendary',
    icon: '🧱',
    shortTag: '일반 증강 1.5배',
    description: '내가 보유한 모든 일반 등급 증강의 수치 효과가 1.5배로 증가합니다.',
  },
  {
    id: 'alchemy',
    name: '연금술',
    enName: 'ALCHEMY',
    tier: 'legendary',
    icon: '⚗️',
    shortTag: '일반→영웅 변환',
    description: '획득 시 보유한 일반 등급 증강 1개를 무작위로 제거하고, 무작위 영웅 등급 증강 1개를 즉시 얻습니다.',
  },
];

export const AUGMENT_MAP: Record<string, AugmentDef> = Object.fromEntries(
  AUGMENTS.map((a) => [a.id, a]),
);
