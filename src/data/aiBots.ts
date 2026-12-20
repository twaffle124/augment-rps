import { ALL_HANDS, HAND_META } from './augments';
import { BACKGROUNDS } from './backgrounds';
import { BgId, HandType, MjpState, PlayerState, SkinId } from '../types/game';

export const AI_BOT_NICKNAMES: string[] = [
  '민초단장',
  '가위장인',
  '주먹왕랄프',
  '보자기마스터',
  '치킨먹고싶다',
  '운빨망겜러',
  '고양이발바닥',
  '새벽감성',
  '카페인충전',
  '아이스아메',
  '떡볶이킬러',
  '심리전고수',
  '묵찌빠장인',
  '한판만더',
  '운명의주사위',
  '도파민중독',
  '크림라떼',
  '야식대장',
  '지나가던고수',
  '손가락마술사',
  '레트로게이머',
  '얼음공주',
  '화산폭발',
  '황금손가락',
  '연승브레이커',
  '무승부요정',
  '타이머빌런',
  '카드수집가',
  '보드게임덕후',
  '소금빵러버',
  '강아지산책',
  '초코우유',
  '별빛기사',
  '바람돌이',
  '천재전략가',
  '럭키가이',
];

const PURCHASABLE_BG_IDS: BgId[] = BACKGROUNDS.filter((b) => b.price > 0).map((b) => b.id);

export interface AiOpponentProfile {
  name: string;
  rating: number;
  skinId: SkinId;
  bgId: BgId;
}

export function createAiOpponent(myRating = 0): AiOpponentProfile {
  const name = AI_BOT_NICKNAMES[Math.floor(Math.random() * AI_BOT_NICKNAMES.length)];
  const delta = Math.floor(Math.random() * 101) - 50; // -50 ~ +50
  const rating = Math.max(0, myRating + delta);
  const skinId: SkinId = 'default';
  const bgId: BgId =
    Math.random() < 0.35
      ? PURCHASABLE_BG_IDS[Math.floor(Math.random() * PURCHASABLE_BG_IDS.length)]
      : 'default_cream';

  return { name, rating, skinId, bgId };
}

/** Natural thinking delay between 1.5s and 4.0s */
export function randomAiDelayMs(): number {
  return Math.floor(1500 + Math.random() * 2500);
}

const AUGMENT_PRIORITY: Record<string, number> = {
  last_spark: 95,
  muk_jji_ppa: 92,
  insane_shield: 90,
  thief: 88,
  thorns_armor: 82,
  angry_berserker: 80,
  catch_breath: 76,
  play_it_again: 74,
  now_for_real: 72,
  vampire: 70,
  lucky_punch: 68,
  fever_time: 66,
  telepathy: 64,
  power_scouter: 62,
  first_aid: 60,
  sturdy_shield: 58,
  stronger_rock: 56,
  stronger_scissors: 56,
  stronger_paper: 56,
  mind_games: 54,
  bored_quit: 50,
  crazy_lucky_punch: 86,
  butterfly_effect: 82,
  revenge: 78,
  copycat: 68,
  underdog: 66,
  executioner: 64,
  adrenaline: 60,
  flexible_mind: 58,
  fair_play: 62,
  reroll_again: 70,
  blood_pact: 75,
  solid_basics: 84,
  alchemy: 85,
  keep_lead: 58,
  hot_potato: 78,
};

export function pickAiAugment(choices: string[]): string {
  if (choices.length === 0) return 'first_aid';
  // Weighted choice preferring higher-tier augments with slight human unpredictability
  const scored = choices.map((id) => ({
    id,
    score: (AUGMENT_PRIORITY[id] ?? 50) + Math.random() * 24,
  }));
  scored.sort((a, b) => b.score - a.score);
  return scored[0].id;
}

function getCounterHand(hand: HandType): HandType {
  // Returns the hand that beats `hand`
  if (hand === 'rock') return 'paper';
  if (hand === 'scissors') return 'rock';
  return 'scissors';
}

/**
 * Intelligent AI hand selection:
 * - Analyzes player's handHistory distribution (power scouter style) to counter frequent picks
 * - Reacts probabilistically to player's Mind Games bluff (sometimes falls for it, sometimes reverse-reads)
 * - Adapts to Muk-Jji-Ppa overtime (attacker tries to match, defender tries to dodge/flip)
 * - Accounts for AI's own hand-boost augments
 */
export function pickAiHand(
  ai: PlayerState,
  human: PlayerState,
  humanBluff: HandType | null,
  mjpState: MjpState | null,
): HandType {
  const weights: Record<HandType, number> = {
    rock: 1.0,
    scissors: 1.0,
    paper: 1.0,
  };

  // 1) Analyze human's hand history ratio
  const hist = human.handHistory;
  const total = hist.rock + hist.scissors + hist.paper;
  let predictedHumanHand: HandType | null = null;

  if (total > 0) {
    const maxCount = Math.max(hist.rock, hist.scissors, hist.paper);
    const mostFrequent = ALL_HANDS.filter((h) => hist[h] === maxCount);
    predictedHumanHand = mostFrequent[Math.floor(Math.random() * mostFrequent.length)];

    const scouterBoost = ai.augments.includes('power_scouter') ? 1.85 : 0.75;
    for (const h of ALL_HANDS) {
      const ratio = hist[h] / total;
      const counter = getCounterHand(h);
      weights[counter] += ratio * scouterBoost;
    }
  }

  // 2) React probabilistically to Mind Games bluff
  if (humanBluff) {
    const roll = Math.random();
    if (roll < 0.45) {
      // Believes the bluff -> plays counter to announced hand
      weights[getCounterHand(humanBluff)] += 1.6;
      predictedHumanHand = humanBluff;
    } else if (roll < 0.8) {
      // Suspects a fake -> counters what beats the bluff's counter
      const antiCounter = getCounterHand(getCounterHand(humanBluff));
      weights[antiCounter] += 1.25;
    }
    // else 20% ignores bluff
  }

  // 3) Muk-Jji-Ppa overtime awareness
  if (mjpState && mjpState.active) {
    const aiIsAttacker = mjpState.attacker === ai.slot;
    const expectedHuman = predictedHumanHand ?? ALL_HANDS[Math.floor(Math.random() * 3)];
    if (aiIsAttacker) {
      // Attacker wants to MATCH human's hand to clinch victory
      weights[expectedHuman] += 1.9;
    } else {
      // Defender wants to AVOID matching, and ideally beat human to steal initiative
      weights[expectedHuman] = Math.max(0.25, weights[expectedHuman] - 0.7);
      weights[getCounterHand(expectedHuman)] += 1.5;
    }
  } else {
    // 4) Synergy with AI's own offensive augments
    if (ai.augments.includes('stronger_rock')) weights.rock += 0.55;
    if (ai.augments.includes('stronger_scissors')) weights.scissors += 0.55;
    if (ai.augments.includes('stronger_paper')) weights.paper += 0.55;
    if (ai.augments.includes('play_it_again') && ai.lastWonHand) {
      weights[ai.lastWonHand] += 0.65;
    }
  }

  // Weighted random pick
  const sum = weights.rock + weights.scissors + weights.paper;
  let r = Math.random() * sum;
  for (const h of ALL_HANDS) {
    r -= weights[h];
    if (r <= 0) return h;
  }
  return HAND_META.rock.beats; // fallback
}

export function pickAiBluff(plannedHand: HandType): HandType {
  // 55% truth (for +8 mind_games bonus), 45% fake bluff!
  if (Math.random() < 0.55) return plannedHand;
  const others = ALL_HANDS.filter((h) => h !== plannedHand);
  return others[Math.floor(Math.random() * others.length)];
}
