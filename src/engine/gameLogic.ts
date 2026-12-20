import { ALL_HANDS, AUGMENTS, AUGMENT_MAP, HAND_META } from '../data/augments';
import {
  AugmentTier,
  BgId,
  CombatPopup,
  DamageBreakdownItem,
  FlashEventBanner,
  GameMode,
  HandType,
  MatchState,
  MjpState,
  PlayerSlot,
  PlayerState,
  RoundResolution,
  SkinId,
} from '../types/game';

export const BASE_HP = 100;
export const BASE_DAMAGE = 20;
export const ROUND_TIMER_SECONDS = 10;
export const DRAFT_TIMER_SECONDS = 30;
export const MAX_ROUNDS = 30;

export function generateRoomToken(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `m-${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
}

export function createInitialPlayer(
  slot: PlayerSlot,
  name: string,
  skinId: SkinId = 'default',
  rating?: number,
  bgId: BgId = 'default_cream',
): PlayerState {
  return {
    slot,
    name,
    skinId,
    bgId,
    rating,
    hp: BASE_HP,
    maxHp: BASE_HP,
    augments: [],
    stolenCounts: {},
    rerollsLeft: 1,
    draftTimeoutCount: 0,
    boredDraws: 0,
    winStreak: 0,
    lastHand: null,
    lastWonHand: null,
    handHistory: { rock: 0, scissors: 0, paper: 0 },
    shieldReady: false,
    shieldCooldown: 0,
    mjpReady: false,
    mjpCooldown: 0,
    phoenixUsed: false,
    usedThief: false,
    usedBloodPact: false,
    usedAdrenaline: false,
    usedFairPlay: false,
    usedHotPotato: false,
    bombTurnsLeft: 0,
    adrenalineRoundsLeft: 0,
    lostLastRound: false,
    butterflyStacks: 0,
  };
}

export function shouldDraftAugmentBeforeRound(round: number): boolean {
  // Game start (round 1), and every 2 rounds thereafter (round 3, 5, 7, ...)
  return round === 1 || (round > 1 && (round - 1) % 2 === 0);
}

/**
 * 라운드별 등급 등장 확률:
 * - 1R: 일반 55%, 희귀 30%, 영웅 12%, 전설 3%
 * - 3R: 일반 35%, 희귀 35%, 영웅 20%, 전설 10%
 * - 5R: 일반 15%, 희귀 30%, 영웅 35%, 전설 20%
 * - 7R 이후: 일반 5%, 희귀 20%, 영웅 40%, 전설 35%
 */
function pickTierForRound(round: number, rng: () => number): AugmentTier {
  const r = rng();
  if (round <= 1) {
    if (r < 0.6) return 'common';
    if (r < 0.9) return 'rare';
    return 'epic';
  }
  if (round <= 3) {
    if (r < 0.35) return 'common';
    if (r < 0.7) return 'rare';
    if (r < 0.95) return 'epic';
    return 'legendary';
  }
  if (round <= 5) {
    if (r < 0.2) return 'common';
    if (r < 0.6) return 'rare';
    if (r < 0.9) return 'epic';
    return 'legendary';
  }
  // 7라운드 이후
  if (r < 0.15) return 'common';
  if (r < 0.45) return 'rare';
  if (r < 0.8) return 'epic';
  return 'legendary';
}

/**
 * 드래프트 3칸의 등급 슬롯을 한 번 추첨하여 P1/P2가 동일한 등급 분포를 공유하도록 함
 */
export function rollTierSlots(
  round: number,
  rng: () => number = Math.random,
): [AugmentTier, AugmentTier, AugmentTier] {
  return [
    pickTierForRound(round, rng),
    pickTierForRound(round, rng),
    pickTierForRound(round, rng),
  ];
}

export function getStealableAugments(
  myOwnedIds: string[],
  opponentOwnedIds: string[],
): string[] {
  return opponentOwnedIds.filter(
    (id) => id !== 'thief' && !myOwnedIds.includes(id),
  );
}

export function getExcludedUsedIds(player: PlayerState): string[] {
  const excluded: string[] = [];
  if (player.phoenixUsed) excluded.push('last_spark');
  if (player.usedBloodPact) excluded.push('blood_pact');
  if (player.usedAdrenaline) excluded.push('adrenaline');
  if (player.usedFairPlay) excluded.push('fair_play');
  if (player.usedHotPotato) excluded.push('hot_potato');
  return excluded;
}

export function rollAugmentChoices(
  ownedIds: string[],
  opponentOwnedIds: string[],
  round: number,
  mode: GameMode,
  tierSlots?: AugmentTier[],
  excludeIds: string[] = [],
  rng: () => number = Math.random,
  usedThief = false,
  playerHp?: number,
  consumedIds: string[] = [],
): string[] {
  const stealableCount = getStealableAugments(ownedIds, opponentOwnedIds).length;

  const baseEligible = AUGMENTS.filter((a) => {
    if (ownedIds.includes(a.id)) return false;
    if (consumedIds.includes(a.id)) return false;
    // 로컬 모드에서는 '심리전' 제외
    if (mode === 'local' && a.id === 'mind_games') return false;
    // 이미 도둑을 사용했거나, 상대가 보유한 증강 중 내가 미보유한 증강이 0개면 '도둑' 제외
    if (a.id === 'thief' && (usedThief || stealableCount === 0)) return false;
    // 체력이 20 이하이면 '피의 계약' 제외
    if (a.id === 'blood_pact' && playerHp !== undefined && playerHp <= 20) return false;
    // 보유한 증강이 2개 미만이면 '연금술' 제외
    if (a.id === 'alchemy' && ownedIds.length < 2) return false;
    return true;
  });

  const preferred = baseEligible.filter((a) => !excludeIds.includes(a.id));
  const poolSource = preferred.length >= 3 ? preferred : baseEligible;

  if (poolSource.length <= 3) {
    return poolSource.map((a) => a.id);
  }

  const slots: AugmentTier[] = tierSlots ?? rollTierSlots(round, rng);
  const chosen: string[] = [];

  for (let i = 0; i < 3; i++) {
    const desiredTier = slots[i] ?? pickTierForRound(round, rng);
    const tierPool = poolSource.filter(
      (a) => a.tier === desiredTier && !chosen.includes(a.id),
    );
    const fallbackPool = poolSource.filter((a) => !chosen.includes(a.id));
    const pool = tierPool.length > 0 ? tierPool : fallbackPool;
    if (pool.length === 0) break;
    const pick = pool[Math.floor(rng() * pool.length)];
    chosen.push(pick.id);
  }

  return chosen;
}

export function createInitialMatchState(
  p1Name: string,
  p2Name: string,
  mode: GameMode,
  rng: () => number = Math.random,
  options?: {
    p1Skin?: SkinId;
    p2Skin?: SkinId;
    p1Bg?: BgId;
    p2Bg?: BgId;
    p1Rating?: number;
    p2Rating?: number;
    roomToken?: string;
  },
): MatchState {
  const p1 = createInitialPlayer(
    'p1',
    p1Name,
    options?.p1Skin ?? 'default',
    options?.p1Rating,
    options?.p1Bg ?? 'default_cream',
  );
  const p2 = createInitialPlayer(
    'p2',
    p2Name,
    options?.p2Skin ?? 'default',
    options?.p2Rating,
    options?.p2Bg ?? 'default_cream',
  );
  const sharedTierSlots = rollTierSlots(1, rng);

  return {
    round: 1,
    phase: 'augment_draft',
    roomToken: options?.roomToken ?? generateRoomToken(),
    p1,
    p2,
    consecutiveDraws: 0,
    mjpState: null,
    fairPlayRoundsLeft: 0,
    p1Bluff: null,
    p2Bluff: null,
    draftNotice: null,
    p1DraftChoices: rollAugmentChoices([], [], 1, mode, sharedTierSlots, [], rng),
    p2DraftChoices: rollAugmentChoices([], [], 1, mode, sharedTierSlots, [], rng),
    p1DraftPicked: null,
    p2DraftPicked: null,
    p1Choice: null,
    p2Choice: null,
    lastResolution: null,
    matchWinner: null,
    stageBgOwner: null,
    localTurn: 'p1',
  };
}

/**
 * 증강 장착(또는 도둑 강탈) 시 새 장착과 동일하게 즉시 효과 적용
 */
export function applyImmediateAugmentEffect(
  player: PlayerState,
  augmentId: string,
): PlayerState {
  const next: PlayerState = { ...player };

  if (augmentId === 'first_aid') {
    const healAmt = next.augments.includes('solid_basics') ? 15 : 10;
    next.hp = Math.max(next.hp, Math.min(next.maxHp, next.hp + healAmt));
  }

  // 또 돌려야지: 리롤 횟수 +2회 획득
  if (augmentId === 'reroll_again') {
    next.rerollsLeft = (next.rerollsLeft ?? 0) + 2;
  }

  // 피의 계약: 획득 즉시 체력 20 소모 (최소 1 유지)
  if (augmentId === 'blood_pact') {
    next.hp = Math.max(1, next.hp - 20);
  }

  // 미친 단단한 방패: 장착 즉시 발동 제거 -> 장착 후 3라운드마다 1회 충전
  if (augmentId === 'insane_shield') {
    next.shieldReady = false;
    next.shieldCooldown = 3;
  }

  // 묵찌빠: 장착 후 3라운드마다 1회 활성화 (즉시 발동 제거)
  if (augmentId === 'muk_jji_ppa') {
    next.mjpReady = false;
    next.mjpCooldown = 3;
  }

  // 마지막 불꽃: 새로 장착(또는 강탈) 시 부활 횟수가 살아있는 새 상태로 획득
  if (augmentId === 'last_spark') {
    next.phoenixUsed = false;
  }

  // 재미없어. 안 할래.: 카드를 고른 시점부터 무승부 카운트 시작
  if (augmentId === 'bored_quit') {
    next.boredDraws = 0;
  }

  // 아드레날린: 획득 후 다음 3라운드 동안 활성
  if (augmentId === 'adrenaline') {
    next.adrenalineRoundsLeft = 3;
  }

  // 나비효과: 획득 시점부터 승리 스택 누적 시작
  if (augmentId === 'butterfly_effect') {
    next.butterflyStacks = 0;
  }

  return next;
}

export function applyAugmentEquip(
  player: PlayerState,
  augmentId: string,
): PlayerState {
  if (player.augments.includes(augmentId)) {
    return player;
  }
  const withAug: PlayerState = {
    ...player,
    augments: [...player.augments, augmentId],
  };
  return applyImmediateAugmentEffect(withAug, augmentId);
}

function removeAugmentFromPlayer(
  player: PlayerState,
  augmentId: string,
): PlayerState {
  const nextStolen = { ...(player.stolenCounts ?? {}) };
  delete nextStolen[augmentId];

  const next: PlayerState = {
    ...player,
    augments: player.augments.filter((id) => id !== augmentId),
    stolenCounts: nextStolen,
  };
  if (augmentId === 'insane_shield') {
    next.shieldReady = false;
    next.shieldCooldown = 0;
  }
  if (augmentId === 'muk_jji_ppa') {
    next.mjpReady = false;
    next.mjpCooldown = 0;
  }
  if (augmentId === 'bored_quit') {
    next.boredDraws = 0;
  }
  if (augmentId === 'adrenaline') {
    next.adrenalineRoundsLeft = 0;
  }
  if (augmentId === 'butterfly_effect') {
    next.butterflyStacks = 0;
  }
  return next;
}

export function applyDraftTimeout(
  state: MatchState,
  slot: PlayerSlot,
): MatchState {
  const target = slot === 'p1' ? state.p1 : state.p2;
  const nextCount = (target.draftTimeoutCount ?? 0) + 1;
  const updatedTarget: PlayerState = {
    ...target,
    draftTimeoutCount: nextCount,
  };
  const updatedState: MatchState =
    slot === 'p1'
      ? { ...state, p1: updatedTarget }
      : { ...state, p2: updatedTarget };

  if (nextCount >= 2) {
    const winnerSlot: PlayerSlot = slot === 'p1' ? 'p2' : 'p1';
    return {
      ...updatedState,
      phase: 'game_over',
      matchWinner: winnerSlot,
      forfeitLoser: slot,
    };
  }
  return updatedState;
}

export function rerollDraftForPlayer(
  state: MatchState,
  slot: PlayerSlot,
  mode: GameMode,
  rng: () => number = Math.random,
): MatchState {
  if (state.phase !== 'augment_draft') return state;
  const player = slot === 'p1' ? state.p1 : state.p2;
  const opponent = slot === 'p1' ? state.p2 : state.p1;
  const picked = slot === 'p1' ? state.p1DraftPicked : state.p2DraftPicked;
  if (player.rerollsLeft <= 0 || picked !== null) return state;

  const currentChoices = slot === 'p1' ? state.p1DraftChoices : state.p2DraftChoices;
  const newChoices = rollAugmentChoices(
    player.augments,
    opponent.augments,
    state.round,
    mode,
    undefined,
    currentChoices,
    rng,
    Boolean(player.usedThief),
    player.hp,
    getExcludedUsedIds(player),
  );

  const healedHp = player.augments.includes('reroll_again')
    ? Math.max(player.hp, Math.min(player.maxHp, player.hp + 5))
    : player.hp;

  const updatedPlayer: PlayerState = {
    ...player,
    hp: healedHp,
    rerollsLeft: player.rerollsLeft - 1,
  };

  return slot === 'p1'
    ? { ...state, p1: updatedPlayer, p1DraftChoices: newChoices }
    : { ...state, p2: updatedPlayer, p2DraftChoices: newChoices };
}

export function getRandomPlayableHand(rng: () => number = Math.random): HandType {
  return ALL_HANDS[Math.floor(rng() * ALL_HANDS.length)];
}

export function determineWinner(p1Hand: HandType, p2Hand: HandType): PlayerSlot | 'draw' {
  if (p1Hand === p2Hand) return 'draw';
  return HAND_META[p1Hand].beats === p2Hand ? 'p1' : 'p2';
}

/**
 * Resolves a single clash — handles both normal RPS rounds and Muk-Jji-Ppa overtime steps.
 */
export function resolveRound(
  p1: PlayerState,
  p2: PlayerState,
  p1Hand: HandType,
  p2Hand: HandType,
  round: number,
  consecutiveDraws: number,
  mjpState: MjpState | null,
  p1Bluff: HandType | null = null,
  p2Bluff: HandType | null = null,
  rng: () => number = Math.random,
  fairPlayRoundsLeft = 0,
): RoundResolution {
  const isFairPlayActive = fairPlayRoundsLeft > 0;
  const nextFairPlayRoundsLeft = isFairPlayActive ? Math.max(0, fairPlayRoundsLeft - 1) : 0;
  const hasAugment = (pl: PlayerState, id: string): boolean =>
    !isFairPlayActive && pl.augments.includes(id);
  const scaleCommon = (pl: PlayerState, base: number): number =>
    Math.round(base * (hasAugment(pl, 'solid_basics') ? 1.5 : 1));
  // 라운드 시작 시점의 누적 패 기록 및 직전 패를 보존 (전투력 측정기 / 유연한 사고 / 따라쟁이 판정용)
  const prevP1Hist = { ...p1.handHistory };
  const prevP2Hist = { ...p2.handHistory };
  const prevP1Hand = p1.lastHand;
  const prevP2Hand = p2.lastHand;

  const nextP1: PlayerState = {
    ...p1,
    lastHand: p1Hand,
    handHistory: {
      ...p1.handHistory,
      [p1Hand]: p1.handHistory[p1Hand] + 1,
    },
  };
  const nextP2: PlayerState = {
    ...p2,
    lastHand: p2Hand,
    handHistory: {
      ...p2.handHistory,
      [p2Hand]: p2.handHistory[p2Hand] + 1,
    },
  };

  const triggeredP1 = new Set<string>();
  const triggeredP2 = new Set<string>();
  const markTriggered = (slot: PlayerSlot, augId: string) => {
    if (slot === 'p1') triggeredP1.add(augId);
    else triggeredP2.add(augId);
  };

  const breakdown: DamageBreakdownItem[] = [];
  if (isFairPlayActive) {
    breakdown.push({
      icon: '⚖️',
      label: '정정당당 적용 중',
      value:
        nextFairPlayRoundsLeft > 0
          ? `증강 비활성화 (${nextFairPlayRoundsLeft}R 남음)`
          : '증강 비활성화 (마지막)',
      accent: 'yellow',
    });
  }
  const popups: CombatPopup[] = [];
  let popupCounter = 0;
  const pushPopup = (
    target: PlayerSlot | 'center',
    text: string,
    variant: CombatPopup['variant'],
    subtext?: string,
  ) => {
    popupCounter++;
    popups.push({
      id: `r${round}-p${popupCounter}-${Math.floor(rng() * 10000)}`,
      target,
      text,
      subtext,
      variant,
    });
  };

  let p1DamageTaken = 0;
  let p2DamageTaken = 0;
  let p1Heal = 0;
  let p2Heal = 0;
  let p1Lucky = false;
  let p2Lucky = false;
  let p1ShieldCapped = false;
  let p2ShieldCapped = false;
  let p1Phoenix = false;
  let p2Phoenix = false;
  let mjpTriggered = false;
  let mjpContinued = false;
  let mjpFinished = false;
  let flashEvent: FlashEventBanner | null = null;

  let p1JustConsumedShield = false;
  let p2JustConsumedShield = false;
  let p1JustTriggeredMjp = false;
  let p2JustTriggeredMjp = false;

  const dealDamage = (target: PlayerSlot, amount: number) => {
    if (amount <= 0) return;
    if (target === 'p1') {
      p1DamageTaken += amount;
      nextP1.hp -= amount;
    } else {
      p2DamageTaken += amount;
      nextP2.hp -= amount;
    }
  };

  const healPlayer = (target: PlayerSlot, amount: number) => {
    if (amount <= 0) return;
    const pl = target === 'p1' ? nextP1 : nextP2;
    const actual = Math.min(pl.maxHp - pl.hp, amount);
    if (actual > 0) {
      pl.hp += actual;
      if (target === 'p1') p1Heal += actual;
      else p2Heal += actual;
    }
  };

  // ================= CASE A: MUK-JJI-PPA OVERTIME STEP =================
  if (mjpState && mjpState.active) {
    if (p1Hand !== p2Hand) {
      const newAttacker = determineWinner(p1Hand, p2Hand) as PlayerSlot;
      const attackerName = newAttacker === 'p1' ? nextP1.name : nextP2.name;
      mjpContinued = true;
      const nextMjp: MjpState = {
        ...mjpState,
        attacker: newAttacker,
        step: mjpState.step + 1,
      };

      breakdown.push({
        icon: '⚔️',
        label: '묵찌빠 연장전 계속!',
        value: `공격권 → ${attackerName}`,
        accent: 'purple',
      });
      pushPopup('center', '공격권 전환!', 'special', `${attackerName} 공격!`);

      return {
        round,
        p1Hand,
        p2Hand,
        winner: 'draw',
        p1DamageTaken: 0,
        p2DamageTaken: 0,
        p1Heal: 0,
        p2Heal: 0,
        p1Lucky: false,
        p2Lucky: false,
        p1ShieldCapped: false,
        p2ShieldCapped: false,
        p1Phoenix: false,
        p2Phoenix: false,
        mjpTriggered: false,
        mjpContinued: true,
        mjpFinished: false,
        triggeredAugments: { p1: [], p2: [] },
        flashEvent: null,
        shake: 'light',
        headline: `묵찌빠! 공격권 → ${attackerName}`,
        breakdown,
        popups,
        nextP1,
        nextP2,
        nextConsecutiveDraws: consecutiveDraws,
        nextMjpState: nextMjp,
        nextFairPlayRoundsLeft: fairPlayRoundsLeft,
        matchWinner: null,
      };
    }

    mjpFinished = true;
    markTriggered(mjpState.triggerSlot, 'muk_jji_ppa');
    breakdown.push({
      icon: '⚔️',
      label: '묵찌빠 연장전 결판!',
      value: `${mjpState.attacker === 'p1' ? nextP1.name : nextP2.name} 최종 승리`,
      accent: 'purple',
    });
  }

  const winner: PlayerSlot | 'draw' =
    mjpState && mjpState.active ? mjpState.attacker : determineWinner(p1Hand, p2Hand);

  // ================= CASE B: TRIGGER MUK-JJI-PPA ON NORMAL LOSS =================
  if (!mjpState && winner !== 'draw') {
    const defenderSlot: PlayerSlot = winner === 'p1' ? 'p2' : 'p1';
    const defender = defenderSlot === 'p1' ? nextP1 : nextP2;
    const attacker = winner === 'p1' ? nextP1 : nextP2;

    if (!isFairPlayActive && defender.mjpReady) {
      defender.mjpReady = false;
      defender.mjpCooldown = 3; // 이후 3라운드마다 1회 활성화
      // 만약 양쪽 모두 묵찌빠가 활성화된 턴이었다면 1회만 실행되도록 공격자 측도 함께 소비
      if (attacker.mjpReady) {
        attacker.mjpReady = false;
        attacker.mjpCooldown = 3;
        p1JustTriggeredMjp = true;
        p2JustTriggeredMjp = true;
      } else {
        if (defenderSlot === 'p1') p1JustTriggeredMjp = true;
        else p2JustTriggeredMjp = true;
      }
      mjpTriggered = true;
      markTriggered(defenderSlot, 'muk_jji_ppa');

      const nextMjp: MjpState = {
        active: true,
        attacker: winner,
        step: 1,
        triggerSlot: defenderSlot,
      };

      breakdown.push({
        icon: '⚔️',
        label: `${defender.name} 묵찌빠 발동!`,
        value: '피해 보류 · 연장전 돌입',
        accent: 'purple',
      });
      pushPopup(defenderSlot, '묵찌빠!!', 'special', '연장전 돌입!');

      return {
        round,
        p1Hand,
        p2Hand,
        winner,
        p1DamageTaken: 0,
        p2DamageTaken: 0,
        p1Heal: 0,
        p2Heal: 0,
        p1Lucky: false,
        p2Lucky: false,
        p1ShieldCapped: false,
        p2ShieldCapped: false,
        p1Phoenix: false,
        p2Phoenix: false,
        mjpTriggered: true,
        mjpContinued: false,
        mjpFinished: false,
        triggeredAugments: {
          p1: Array.from(triggeredP1),
          p2: Array.from(triggeredP2),
        },
        flashEvent: {
          icon: '⚔️',
          title: '묵찌빠 연장전 돌입!!',
          subtitle: `${defender.name} 발동! 현재 공격권: ${attacker.name}`,
          theme: 'rainbow',
        },
        shake: 'heavy',
        headline: `묵찌빠 발동! 공격권: ${attacker.name}`,
        breakdown,
        popups,
        nextP1,
        nextP2,
        nextConsecutiveDraws: 0,
        nextMjpState: nextMjp,
        nextFairPlayRoundsLeft: fairPlayRoundsLeft,
        matchWinner: null,
      };
    }
  }

  let nextConsecutiveDraws = consecutiveDraws;
  let headline = '';
  let boredQuitWinner: PlayerSlot | 'draw' | null = null;

  // ================= CASE C: DRAW =================
  if (winner === 'draw') {
    nextConsecutiveDraws = consecutiveDraws + 1;
    nextP1.lastWonHand = null;
    nextP2.lastWonHand = null;
    nextP1.lostLastRound = false;
    nextP2.lostLastRound = false;
    if (hasAugment(nextP1, 'bored_quit')) {
      nextP1.boredDraws = (nextP1.boredDraws ?? 0) + 1;
    }
    if (hasAugment(nextP2, 'bored_quit')) {
      nextP2.boredDraws = (nextP2.boredDraws ?? 0) + 1;
    }
    headline = nextConsecutiveDraws >= 2 ? `${nextConsecutiveDraws}연속 무승부!` : '무승부!';

    const checkDrawAugments = (
      owner: PlayerState,
      ownerSlot: PlayerSlot,
      enemySlot: PlayerSlot,
    ) => {
      if (hasAugment(owner, 'telepathy')) {
        markTriggered(ownerSlot, 'telepathy');
        dealDamage(enemySlot, 9);
        breakdown.push({
          icon: '⚡',
          label: `${owner.name} 텔레파시`,
          value: '관통 피해량 9',
          accent: 'yellow',
        });
        pushPopup(enemySlot, '-9', 'special', '텔레파시 관통!');
      }
      if (hasAugment(owner, 'catch_breath')) {
        markTriggered(ownerSlot, 'catch_breath');
        healPlayer(ownerSlot, 13);
        breakdown.push({
          icon: '💨',
          label: `${owner.name} 숨 고르기`,
          value: '체력 +13',
          accent: 'green',
        });
        pushPopup(ownerSlot, '+13', 'heal', '숨 고르기!');
      }
    };

    checkDrawAugments(nextP1, 'p1', 'p2');
    checkDrawAugments(nextP2, 'p2', 'p1');

    if (p1DamageTaken === 0 && p2DamageTaken === 0 && p1Heal === 0 && p2Heal === 0) {
      breakdown.push({ icon: '🤝', label: '무승부', value: '피해량 0', accent: 'blue' });
      pushPopup('center', '무승부!', 'block', '피해량 0');
    }
  } else {
    // ================= CASE D: DECISIVE WIN =================
    nextConsecutiveDraws = 0;
    nextP1.boredDraws = 0;
    nextP2.boredDraws = 0;
    const attacker = winner === 'p1' ? nextP1 : nextP2;
    const defender = winner === 'p1' ? nextP2 : nextP1;
    const attackerSlot: PlayerSlot = winner;
    const defenderSlot: PlayerSlot = winner === 'p1' ? 'p2' : 'p1';
    const winningHand = winner === 'p1' ? p1Hand : p2Hand;
    const attackerBluff = attackerSlot === 'p1' ? p1Bluff : p2Bluff;
    const defenderPrevHist = defenderSlot === 'p1' ? prevP1Hist : prevP2Hist;
    const attackerPrevHand = attackerSlot === 'p1' ? prevP1Hand : prevP2Hand;
    const defenderPrevHand = defenderSlot === 'p1' ? prevP1Hand : prevP2Hand;
    const attackerPrevLost = Boolean(attacker.lostLastRound);

    const prevWonHand = attacker.lastWonHand;
    attacker.winStreak += 1;
    attacker.lastWonHand = winningHand;
    attacker.lostLastRound = false;
    defender.winStreak = 0;
    defender.lastWonHand = null;
    defender.lostLastRound = true;

    const winLabel =
      attacker.winStreak >= 2 ? `${attacker.winStreak}연승!` : '승리!';
    headline = mjpFinished
      ? `묵찌빠 결판! ${attacker.name} ${winLabel}`
      : `${attacker.name} ${winLabel} (${HAND_META[winningHand].label} WIN)`;

    // 1) Base Damage (미친 럭키 펀치 보유 시 10~40 랜덤)
    let dmg = BASE_DAMAGE;
    if (hasAugment(attacker, 'crazy_lucky_punch')) {
      const crazyBase = 10 + Math.floor(rng() * 31);
      dmg = crazyBase;
      markTriggered(attackerSlot, 'crazy_lucky_punch');
      breakdown.push({
        icon: '🎰',
        label: '미친 럭키 펀치 (기본 피해)',
        value: `${crazyBase}`,
        accent: crazyBase >= 30 ? 'yellow' : 'purple',
      });
      if (crazyBase >= 35) {
        flashEvent = {
          icon: '🎰',
          title: `미친 럭키 펀치 ${crazyBase}!!`,
          subtitle: `${attacker.name} 잭팟 기본 피해 작렬!`,
          theme: 'gold',
        };
      }
    } else {
      breakdown.push({
        icon: '💥',
        label: '기본 승리 피해량',
        value: `${BASE_DAMAGE}`,
        accent: 'blue',
      });
    }

    // 2) Hand-specific Common Augments (+10, 기본기 충실 시 +15)
    if (winningHand === 'rock' && hasAugment(attacker, 'stronger_rock')) {
      const val = scaleCommon(attacker, 10);
      markTriggered(attackerSlot, 'stronger_rock');
      dmg += val;
      breakdown.push({ icon: '✊', label: '더 강한 바위', value: `+${val}`, accent: 'red' });
    }
    if (winningHand === 'scissors' && hasAugment(attacker, 'stronger_scissors')) {
      const val = scaleCommon(attacker, 10);
      markTriggered(attackerSlot, 'stronger_scissors');
      dmg += val;
      breakdown.push({ icon: '✌️', label: '더 강한 가위', value: `+${val}`, accent: 'yellow' });
    }
    if (winningHand === 'paper' && hasAugment(attacker, 'stronger_paper')) {
      const val = scaleCommon(attacker, 10);
      markTriggered(attackerSlot, 'stronger_paper');
      dmg += val;
      breakdown.push({ icon: '🖐️', label: '더 강한 보자기', value: `+${val}`, accent: 'blue' });
    }

    // 3) 심리전: 내가 예고한 패를 실제로 내서 승리 시 추가 피해량 +8 (기본기 충실 시 +12)
    if (hasAugment(attacker, 'mind_games') && attackerBluff === winningHand) {
      const val = scaleCommon(attacker, 8);
      markTriggered(attackerSlot, 'mind_games');
      dmg += val;
      breakdown.push({ icon: '🎭', label: '심리전 (예고 적중)', value: `+${val}`, accent: 'yellow' });
    }

    // 4) 전투력 측정기: 상대 최다 사용 패 카운터 승리 시 +7 (기본기 충실 시 +11)
    if (hasAugment(attacker, 'power_scouter')) {
      const maxCount = Math.max(
        defenderPrevHist.rock,
        defenderPrevHist.scissors,
        defenderPrevHist.paper,
      );
      if (maxCount > 0) {
        const mostUsedHands = ALL_HANDS.filter((h) => defenderPrevHist[h] === maxCount);
        const counteredHand = HAND_META[winningHand].beats;
        if (mostUsedHands.includes(counteredHand)) {
          const val = scaleCommon(attacker, 7);
          markTriggered(attackerSlot, 'power_scouter');
          dmg += val;
          breakdown.push({
            icon: '📊',
            label: '전투력 측정기 (패턴 카운터)',
            value: `+${val}`,
            accent: 'blue',
          });
        }
      }
    }

    // 5) 또 내야지: 직전 라운드와 같은 패로 연속 승리 시 +15
    if (hasAugment(attacker, 'play_it_again') && prevWonHand === winningHand) {
      markTriggered(attackerSlot, 'play_it_again');
      dmg += 15;
      breakdown.push({ icon: '🔁', label: '또 내야지', value: '+15', accent: 'purple' });
    }

    // 6) 피버타임: 연승당 +9 (2연승 +9, 3연승 +18...)
    if (hasAugment(attacker, 'fever_time') && attacker.winStreak >= 2) {
      markTriggered(attackerSlot, 'fever_time');
      const bonus = (attacker.winStreak - 1) * 9;
      dmg += bonus;
      breakdown.push({
        icon: '🚀',
        label: `피버타임 (${attacker.winStreak}연승)`,
        value: `+${bonus}`,
        accent: 'yellow',
      });
    }

    // 7) 화난 광전사: 잃은 체력 10마다 +3 (최대 +27)
    if (hasAugment(attacker, 'angry_berserker')) {
      const missing = Math.max(0, attacker.maxHp - attacker.hp);
      const stacks = Math.min(9, Math.floor(missing / 10));
      if (stacks > 0) {
        markTriggered(attackerSlot, 'angry_berserker');
        const bonus = stacks * 3;
        dmg += bonus;
        breakdown.push({ icon: '💢', label: '화난 광전사', value: `+${bonus}`, accent: 'red' });
      }
    }

    // 7b) 아드레날린: 획득 후 3라운드 동안 승리 시 +10 (기본기 충실 시 +15)
    if (hasAugment(attacker, 'adrenaline') && (attacker.adrenalineRoundsLeft ?? 0) > 0) {
      const val = scaleCommon(attacker, 10);
      markTriggered(attackerSlot, 'adrenaline');
      dmg += val;
      breakdown.push({
        icon: '💉',
        label: `아드레날린 (남은 ${attacker.adrenalineRoundsLeft}R)`,
        value: `+${val}`,
        accent: 'red',
      });
    }

    // 7c) 유연한 사고: 직전 라운드와 다른 패로 승리 시 +6 (기본기 충실 시 +9)
    if (
      hasAugment(attacker, 'flexible_mind') &&
      attackerPrevHand !== null &&
      attackerPrevHand !== winningHand
    ) {
      const val = scaleCommon(attacker, 6);
      markTriggered(attackerSlot, 'flexible_mind');
      dmg += val;
      breakdown.push({ icon: '🧠', label: '유연한 사고 (다른 패)', value: `+${val}`, accent: 'blue' });
    }

    // 7d) 따라쟁이: 직전 라운드에 상대가 낸 패와 같은 패로 승리 시 +10
    if (
      hasAugment(attacker, 'copycat') &&
      defenderPrevHand !== null &&
      defenderPrevHand === winningHand
    ) {
      markTriggered(attackerSlot, 'copycat');
      dmg += 10;
      breakdown.push({ icon: '🪞', label: '따라쟁이 (상대 직전 패)', value: '+10', accent: 'blue' });
    }

    // 7e) 처형자: 상대 체력 <= 40일 때 승리 시 +9
    if (hasAugment(attacker, 'executioner') && defender.hp <= 40) {
      markTriggered(attackerSlot, 'executioner');
      dmg += 9;
      breakdown.push({ icon: '🪓', label: '처형자 (상대 체력≤40)', value: '+9', accent: 'red' });
    }

    // 7f) 언더독: 내 체력이 상대보다 낮을 때 승리 시 +8
    if (hasAugment(attacker, 'underdog') && attacker.hp < defender.hp) {
      markTriggered(attackerSlot, 'underdog');
      dmg += 8;
      breakdown.push({ icon: '🐶', label: '언더독 (체력 열세)', value: '+8', accent: 'yellow' });
    }

    // 7g) 굳히기: 내 체력이 70 이상일 때 승리 시 +6 (기본기 충실 시 +9)
    if (hasAugment(attacker, 'keep_lead') && attacker.hp >= 70) {
      const val = scaleCommon(attacker, 6);
      markTriggered(attackerSlot, 'keep_lead');
      dmg += val;
      breakdown.push({ icon: '🔒', label: '굳히기 (체력≥70)', value: `+${val}`, accent: 'blue' });
    }

    // 7h) 복수극: 직전 라운드 패배 직후 승리 시 +11
    if (hasAugment(attacker, 'revenge') && attackerPrevLost) {
      markTriggered(attackerSlot, 'revenge');
      dmg += 11;
      breakdown.push({ icon: '🗡️', label: '복수극 (패배 후 반격)', value: '+11', accent: 'red' });
    }

    // 7i) 나비효과: 승리한 다음 라운드부터 승리당 영구 +4 누적 적용
    if (hasAugment(attacker, 'butterfly_effect')) {
      const currentStacks = attacker.butterflyStacks ?? 0;
      if (currentStacks > 0) {
        const bonus = currentStacks * 4;
        markTriggered(attackerSlot, 'butterfly_effect');
        dmg += bonus;
        breakdown.push({
          icon: '🦋',
          label: `나비효과 (${currentStacks}스택)`,
          value: `+${bonus}`,
          accent: 'purple',
        });
      }
      attacker.butterflyStacks = currentStacks + 1;
    }

    // 8) 럭키 펀치: 30% 확률로 추가 피해량 +20
    let isLucky = false;
    if (hasAugment(attacker, 'lucky_punch') && rng() < 0.3) {
      isLucky = true;
      markTriggered(attackerSlot, 'lucky_punch');
      dmg += 20;
      if (attackerSlot === 'p1') p1Lucky = true;
      else p2Lucky = true;
      breakdown.push({ icon: '🍀', label: '럭키 펀치 치명타!', value: '+20', accent: 'yellow' });
      flashEvent = {
        icon: '🍀',
        title: '럭키 펀치 치명타!!',
        subtitle: `${attacker.name} 추가 피해량 +20 작렬!`,
        theme: 'gold',
      };
    }

    // 9) 지금부터가 진짜: 내 체력 <= 30 시 승리 피해량 +15
    if (hasAugment(attacker, 'now_for_real') && attacker.hp <= 30) {
      markTriggered(attackerSlot, 'now_for_real');
      dmg += 15;
      breakdown.push({
        icon: '🔥',
        label: '지금부터가 진짜 (체력≤30)',
        value: '+15',
        accent: 'red',
      });
      flashEvent = {
        icon: '🔥',
        title: '지금부터가 진짜!! +15 폭딜!',
        subtitle: `${attacker.name} 역전의 일격 (${dmg} 피해량)!`,
        theme: 'red',
      };
    }

    // 10) 단단한 방패: 패배 시 받는 피해량 -6 (기본기 충실 시 -9, 최소 4)
    if (hasAugment(defender, 'sturdy_shield')) {
      const blockAmt = scaleCommon(defender, 6);
      const reduced = Math.max(4, dmg - blockAmt);
      const diff = dmg - reduced;
      dmg = reduced;
      if (diff > 0) {
        markTriggered(defenderSlot, 'sturdy_shield');
        breakdown.push({
          icon: '🛡️',
          label: `${defender.name} 단단한 방패`,
          value: `-${diff}`,
          accent: 'blue',
        });
      }
    }

    // 11) 미친 단단한 방패: 충전 시 패배 피해량 상한 최대 10으로 제한
    if (!isFairPlayActive && defender.shieldReady) {
      markTriggered(defenderSlot, 'insane_shield');
      defender.shieldReady = false;
      defender.shieldCooldown = 3;
      if (defenderSlot === 'p1') {
        p1ShieldCapped = true;
        p1JustConsumedShield = true;
      } else {
        p2ShieldCapped = true;
        p2JustConsumedShield = true;
      }
      if (dmg > 10) {
        const saved = dmg - 10;
        dmg = 10;
        breakdown.push({
          icon: '💎',
          label: `${defender.name} 미친 단단한 방패`,
          value: `상한 10 (-${saved})`,
          accent: 'purple',
        });
        pushPopup(defenderSlot, '-10', 'block', '방패 상한 제한!');
      } else {
        breakdown.push({
          icon: '💎',
          label: `${defender.name} 미친 단단한 방패`,
          value: '상한 10 발동',
          accent: 'purple',
        });
        pushPopup(defenderSlot, `-${dmg}`, 'block', '방패 발동!');
      }
    } else {
      pushPopup(
        defenderSlot,
        `-${dmg}`,
        isLucky || dmg >= 35 ? 'crit' : 'damage',
        isLucky ? 'LUCKY PUNCH!!' : dmg >= 35 ? '강타!!' : '피격!',
      );
    }

    // Apply main combat damage
    dealDamage(defenderSlot, dmg);

    // 12) 가시 갑옷: 패배 시 받은 피해량의 30% 반사
    if (hasAugment(defender, 'thorns_armor') && dmg > 0) {
      const reflectDmg = Math.round(dmg * 0.3);
      if (reflectDmg > 0) {
        markTriggered(defenderSlot, 'thorns_armor');
        dealDamage(attackerSlot, reflectDmg);
        breakdown.push({
          icon: '🌵',
          label: `${defender.name} 가시 갑옷 반사`,
          value: `피해량 ${reflectDmg}`,
          accent: 'yellow',
        });
        pushPopup(attackerSlot, `-${reflectDmg}`, 'reflect', '가시 반사!');
      }
    }

    // 13) 흡혈귀: 상대에게 가한 피해량의 35% 회복
    if (hasAugment(attacker, 'vampire') && dmg > 0) {
      const vampHeal = Math.round(dmg * 0.35);
      if (vampHeal > 0) {
        markTriggered(attackerSlot, 'vampire');
        healPlayer(attackerSlot, vampHeal);
        breakdown.push({
          icon: '🦇',
          label: `${attacker.name} 흡혈귀`,
          value: `체력 +${vampHeal}`,
          accent: 'green',
        });
        pushPopup(attackerSlot, `+${vampHeal}`, 'heal', '흡혈!');
      }
    }

    // 14) 응급 처치: 라운드 승리 시 체력 +5 (기본기 충실 시 +8)
    if (hasAugment(attacker, 'first_aid')) {
      const healAmt = scaleCommon(attacker, 5);
      markTriggered(attackerSlot, 'first_aid');
      healPlayer(attackerSlot, healAmt);
      breakdown.push({
        icon: '🩹',
        label: `${attacker.name} 응급 처치`,
        value: `체력 +${healAmt}`,
        accent: 'green',
      });
      pushPopup(attackerSlot, `+${healAmt}`, 'heal', '응급 처치');
    }
  }

  // 14b) 폭탄 돌리기: 승패가 갈렸을 때 승자가 폭탄을 들고 있으면 패배자에게 넘긴 뒤, 남은 턴 차감 및 폭발
  const p1BombBefore = nextP1.bombTurnsLeft ?? 0;
  const p2BombBefore = nextP2.bombTurnsLeft ?? 0;
  if (winner !== 'draw') {
    if (winner === 'p1' && p1BombBefore > 0) {
      nextP1.bombTurnsLeft = 0;
      nextP2.bombTurnsLeft = p2BombBefore > 0 ? Math.min(p2BombBefore, p1BombBefore) : p1BombBefore;
      breakdown.push({
        icon: '💣',
        label: `${nextP1.name} 폭탄 넘기기!`,
        value: `→ ${nextP2.name}`,
        accent: 'yellow',
      });
      pushPopup('p2', '폭탄 받음!', 'special', `${nextP1.name} 투척!`);
    } else if (winner === 'p2' && p2BombBefore > 0) {
      nextP2.bombTurnsLeft = 0;
      nextP1.bombTurnsLeft = p1BombBefore > 0 ? Math.min(p1BombBefore, p2BombBefore) : p2BombBefore;
      breakdown.push({
        icon: '💣',
        label: `${nextP2.name} 폭탄 넘기기!`,
        value: `→ ${nextP1.name}`,
        accent: 'yellow',
      });
      pushPopup('p1', '폭탄 받음!', 'special', `${nextP2.name} 투척!`);
    }
  }

  const tickBomb = (pl: PlayerState, slot: PlayerSlot) => {
    const turns = pl.bombTurnsLeft ?? 0;
    if (turns <= 0) return;
    const nextTurns = turns - 1;
    if (nextTurns <= 0) {
      pl.bombTurnsLeft = 0;
      dealDamage(slot, 20);
      breakdown.push({
        icon: '💣',
        label: `${pl.name} 폭탄 폭발!`,
        value: '피해량 20',
        accent: 'red',
      });
      pushPopup(slot, '-20', 'crit', '폭탄 폭발!!');
      flashEvent = {
        icon: '💣',
        title: '폭탄 폭발!!',
        subtitle: `${pl.name}에게 폭탄 피해 20 작렬!`,
        theme: 'red',
      };
    } else {
      pl.bombTurnsLeft = nextTurns;
    }
  };
  tickBomb(nextP1, 'p1');
  tickBomb(nextP2, 'p2');

  // 15) 마지막 불꽃: 체력 0 이하 시 1회 한정 체력 20 부활 + 반격 피해량 10
  const checkLastSpark = (
    victim: PlayerState,
    victimSlot: PlayerSlot,
    enemySlot: PlayerSlot,
  ) => {
    if (victim.hp <= 0 && hasAugment(victim, 'last_spark') && !victim.phoenixUsed) {
      victim.phoenixUsed = true;
      victim.hp = 20;
      markTriggered(victimSlot, 'last_spark');
      if (victimSlot === 'p1') p1Phoenix = true;
      else p2Phoenix = true;

      dealDamage(enemySlot, 10);
      breakdown.push({
        icon: '🦅',
        label: `${victim.name} 마지막 불꽃!`,
        value: '체력 20 부활 & 반격 10',
        accent: 'red',
      });
      pushPopup(victimSlot, '부활 +20!', 'special', '마지막 불꽃!');
      pushPopup(enemySlot, '-10', 'reflect', '화염 반격!');
      flashEvent = {
        icon: '🦅',
        title: '마지막 불꽃 부활!!',
        subtitle: `${victim.name} 체력 20으로 기적의 부활 & 반격 피해량 10!`,
        theme: 'rainbow',
      };
    }
  };

  checkLastSpark(nextP1, 'p1', 'p2');
  checkLastSpark(nextP2, 'p2', 'p1');

  // Clamp HP >= 0
  nextP1.hp = Math.max(0, nextP1.hp);
  nextP2.hp = Math.max(0, nextP2.hp);

  // 16) 재미없어. 안 할래. (카드 장착 시점부터 연속 3번 무승부 달성 시 즉시 매치 승리)
  if (winner === 'draw' && nextP1.hp > 0 && nextP2.hp > 0) {
    const p1Triggered = nextP1.augments.includes('bored_quit') && nextP1.boredDraws >= 3;
    const p2Triggered = nextP2.augments.includes('bored_quit') && nextP2.boredDraws >= 3;
    if (p1Triggered && p2Triggered) {
      markTriggered('p1', 'bored_quit');
      markTriggered('p2', 'bored_quit');
      if (nextP1.hp > nextP2.hp) boredQuitWinner = 'p1';
      else if (nextP2.hp > nextP1.hp) boredQuitWinner = 'p2';
      else boredQuitWinner = 'draw';
      headline = '😑 재미없어. 안 할래. (양측 발동 — 체력 판정!)';
      breakdown.push({
        icon: '😑',
        label: '재미없어. 안 할래. (양측)',
        value: `체력 비교 (${nextP1.hp} vs ${nextP2.hp})`,
        accent: 'purple',
      });
      pushPopup('center', '안 할래!!', 'special', '3연속 무승부 판정!');
      flashEvent = {
        icon: '😑',
        title: '재미없어. 안 할래!!',
        subtitle: `3연속 무승부 양측 발동! 체력 판정 (${nextP1.hp} vs ${nextP2.hp})`,
        theme: 'purple',
      };
    } else if (p1Triggered) {
      markTriggered('p1', 'bored_quit');
      boredQuitWinner = 'p1';
      headline = `😑 ${nextP1.name}: 재미없어. 안 할래. (즉시 승리!)`;
      breakdown.push({
        icon: '😑',
        label: `${nextP1.name} 재미없어. 안 할래.`,
        value: '3연속 무승부 즉시 승리!',
        accent: 'purple',
      });
      pushPopup('p1', '즉시 승리!', 'special', '재미없어. 안 할래.');
      flashEvent = {
        icon: '😑',
        title: '재미없어. 안 할래!!',
        subtitle: `${nextP1.name} 3연속 무승부 달성으로 즉시 매치 승리!`,
        theme: 'purple',
      };
    } else if (p2Triggered) {
      markTriggered('p2', 'bored_quit');
      boredQuitWinner = 'p2';
      headline = `😑 ${nextP2.name}: 재미없어. 안 할래. (즉시 승리!)`;
      breakdown.push({
        icon: '😑',
        label: `${nextP2.name} 재미없어. 안 할래.`,
        value: '3연속 무승부 즉시 승리!',
        accent: 'purple',
      });
      pushPopup('p2', '즉시 승리!', 'special', '재미없어. 안 할래.');
      flashEvent = {
        icon: '😑',
        title: '재미없어. 안 할래!!',
        subtitle: `${nextP2.name} 3연속 무승부 달성으로 즉시 매치 승리!`,
        theme: 'purple',
      };
    }
  }

  // Tick cooldowns at end of a completed round
  // 활성화 턴에 발동하지 못했더라도 턴이 끝나면 소모되어 다시 3라운드 대기
  const tickCooldowns = (
    pl: PlayerState,
    justShield: boolean,
    justMjp: boolean,
  ) => {
    if (pl.augments.includes('insane_shield')) {
      if (pl.shieldReady) {
        pl.shieldReady = false;
        pl.shieldCooldown = 3;
      } else if (!justShield) {
        pl.shieldCooldown = Math.max(0, pl.shieldCooldown - 1);
        if (pl.shieldCooldown === 0) {
          pl.shieldReady = true;
        }
      }
    }
    if (pl.augments.includes('muk_jji_ppa')) {
      if (pl.mjpReady) {
        pl.mjpReady = false;
        pl.mjpCooldown = 3;
      } else if (!justMjp) {
        pl.mjpCooldown = Math.max(0, pl.mjpCooldown - 1);
        if (pl.mjpCooldown === 0) {
          pl.mjpReady = true;
        }
      }
    }
    if (pl.augments.includes('adrenaline') && (pl.adrenalineRoundsLeft ?? 0) > 0) {
      pl.adrenalineRoundsLeft = Math.max(0, (pl.adrenalineRoundsLeft ?? 0) - 1);
    }
  };

  if (!isFairPlayActive) {
    tickCooldowns(nextP1, p1JustConsumedShield, p1JustTriggeredMjp);
    tickCooldowns(nextP2, p2JustConsumedShield, p2JustTriggeredMjp);
  }

  // Match Winner Check
  let matchWinner: PlayerSlot | 'draw' | null = null;
  if (nextP1.hp <= 0 && nextP2.hp <= 0) {
    matchWinner = 'draw';
  } else if (nextP2.hp <= 0) {
    matchWinner = 'p1';
  } else if (nextP1.hp <= 0) {
    matchWinner = 'p2';
  } else if (boredQuitWinner !== null) {
    matchWinner = boredQuitWinner;
  }

  // Screen Shake intensity
  const maxHit = Math.max(p1DamageTaken, p2DamageTaken);
  let shake: 'none' | 'light' | 'heavy' = 'none';
  if (
    flashEvent !== null ||
    p1Lucky ||
    p2Lucky ||
    p1Phoenix ||
    p2Phoenix ||
    maxHit >= 30 ||
    matchWinner !== null ||
    mjpFinished
  ) {
    shake = 'heavy';
  } else if (maxHit > 0) {
    shake = 'light';
  }

  return {
    round,
    p1Hand,
    p2Hand,
    winner,
    p1DamageTaken,
    p2DamageTaken,
    p1Heal,
    p2Heal,
    p1Lucky,
    p2Lucky,
    p1ShieldCapped,
    p2ShieldCapped,
    p1Phoenix,
    p2Phoenix,
    mjpTriggered,
    mjpContinued,
    mjpFinished,
    triggeredAugments: {
      p1: Array.from(triggeredP1),
      p2: Array.from(triggeredP2),
    },
    flashEvent,
    shake,
    headline,
    breakdown,
    popups,
    nextP1,
    nextP2,
    nextConsecutiveDraws,
    nextMjpState: null,
    nextFairPlayRoundsLeft,
    matchWinner,
  };
}

export function describeAugmentTag(augmentId: string): string {
  return AUGMENT_MAP[augmentId]?.shortTag ?? '';
}

/**
 * Called once BOTH players have chosen their augment for the current draft.
 * Equips both augments, resolves '도둑' theft (only unowned augments!) with fresh immediate effects.
 */
export function finalizeAugmentDraft(
  state: MatchState,
  p1AugmentId: string,
  p2AugmentId: string,
  rng: () => number = Math.random,
  _mode: GameMode = 'random',
): MatchState {
  let nextP1 = state.p1;
  let nextP2 = state.p2;
  const notices: string[] = [];

  const applyStandardOrAlchemy = (player: PlayerState, augId: string): PlayerState => {
    if (augId === 'thief' || augId === 'hot_potato') return player;
    if (augId === 'alchemy') {
      const toRemove = player.augments.slice(0, 2);
      let updated = player;
      const removedNames: string[] = [];
      for (const removeId of toRemove) {
        removedNames.push(AUGMENT_MAP[removeId]?.name ?? removeId);
        updated = removeAugmentFromPlayer(updated, removeId);
      }
      updated = { ...updated, hp: updated.hp + 60 }; // 오버 체력 가능
      if (removedNames.length > 0) {
        notices.push(
          `⚗️ ${updated.name} 연금술: [${removedNames.join(', ')}] 제거 → 체력 +60 회복!`,
        );
      } else {
        notices.push(`⚗️ ${updated.name} 연금술: 체력 +60 회복!`);
      }
      return updated;
    }
    return applyAugmentEquip(player, augId);
  };

  const p1PreDraftAugments = [...state.p1.augments];
  const p2PreDraftAugments = [...state.p2.augments];

  const p1GrantedIds =
    p1AugmentId === 'blood_pact'
      ? state.p1DraftChoices.filter((id) => id !== 'blood_pact')
      : [p1AugmentId];
  const p2GrantedIds =
    p2AugmentId === 'blood_pact'
      ? state.p2DraftChoices.filter((id) => id !== 'blood_pact')
      : [p2AugmentId];

  if (p1AugmentId === 'blood_pact') {
    nextP1 = {
      ...nextP1,
      hp: Math.max(1, nextP1.hp - 20),
      usedBloodPact: true,
    };
    notices.push(`🩸 ${nextP1.name} 피의 계약 발동! (체력 -20, 나머지 2장 획득)`);
  }
  if (p2AugmentId === 'blood_pact') {
    nextP2 = {
      ...nextP2,
      hp: Math.max(1, nextP2.hp - 20),
      usedBloodPact: true,
    };
    notices.push(`🩸 ${nextP2.name} 피의 계약 발동! (체력 -20, 나머지 2장 획득)`);
  }

  const executeTheft = (
    thief: PlayerState,
    victim: PlayerState,
    victimPreDraftAugments: string[],
  ): { thief: PlayerState; victim: PlayerState } => {
    // 카드 도둑 카드는 내 증강 목록에 남지 않고 사라지며, 훔친 카드만 장착됨 (매치당 1회만 등장)
    // 해당 라운드에서 상대가 새로 뽑은 증강은 훔칠 수 없고, 드래프트 이전 보유 증강 중에서만 강탈
    const thiefMarked: PlayerState = { ...thief, usedThief: true };
    const eligiblePool = victimPreDraftAugments.filter((id) => victim.augments.includes(id));
    const stealable = getStealableAugments(thiefMarked.augments, eligiblePool);

    if (stealable.length === 0) {
      notices.push(`🦝 ${thiefMarked.name}: 훔칠 증강 없음`);
      return { thief: thiefMarked, victim };
    }

    const stolenId = stealable[Math.floor(rng() * stealable.length)];
    const prevVictimStolenCount = victim.stolenCounts?.[stolenId] ?? 0;
    const v = removeAugmentFromPlayer(victim, stolenId);

    let t = applyAugmentEquip(thiefMarked, stolenId);
    const newStolenCount = prevVictimStolenCount + 1;
    t = {
      ...t,
      stolenCounts: {
        ...(t.stolenCounts ?? {}),
        [stolenId]: newStolenCount,
      },
    };

    const stolenDef = AUGMENT_MAP[stolenId];
    const stolenSuffix = '(훔침)'.repeat(newStolenCount);
    notices.push(
      `🦝 ${t.name} → ${v.name} [${stolenDef?.icon ?? ''} ${stolenDef?.name ?? stolenId}${stolenSuffix}] 강탈!`,
    );
    return { thief: t, victim: v };
  };

  if (p1GrantedIds.includes('thief')) {
    const res = executeTheft(nextP1, nextP2, p2PreDraftAugments);
    nextP1 = res.thief;
    nextP2 = res.victim;
  }
  if (p2GrantedIds.includes('thief')) {
    const res = executeTheft(nextP2, nextP1, p1PreDraftAugments);
    nextP2 = res.thief;
    nextP1 = res.victim;
  }

  for (const id of p1GrantedIds) {
    nextP1 = applyStandardOrAlchemy(nextP1, id);
  }
  for (const id of p2GrantedIds) {
    nextP2 = applyStandardOrAlchemy(nextP2, id);
  }

  if (p1GrantedIds.includes('hot_potato')) {
    nextP1 = { ...nextP1, usedHotPotato: true };
    nextP2 = { ...nextP2, bombTurnsLeft: 3 };
    notices.push(`💣 ${nextP1.name} → ${nextP2.name}에게 폭탄(피해량 20, 3턴) 투척!`);
  }
  if (p2GrantedIds.includes('hot_potato')) {
    nextP2 = { ...nextP2, usedHotPotato: true };
    nextP1 = { ...nextP1, bombTurnsLeft: 3 };
    notices.push(`💣 ${nextP2.name} → ${nextP1.name}에게 폭탄(피해량 20, 3턴) 투척!`);
  }

  let nextFairPlayRoundsLeft = state.fairPlayRoundsLeft ?? 0;
  if (p1GrantedIds.includes('fair_play') || p2GrantedIds.includes('fair_play')) {
    nextFairPlayRoundsLeft = 2;
    notices.push('⚖️ 정정당당 발동! 다음 2라운드 동안 모든 증강 효과 비활성화!');
  }

  return {
    ...state,
    p1: nextP1,
    p2: nextP2,
    fairPlayRoundsLeft: nextFairPlayRoundsLeft,
    p1Bluff: null,
    p2Bluff: null,
    draftNotice: notices.length > 0 ? notices.join(' / ') : null,
    p1DraftPicked: p1AugmentId,
    p2DraftPicked: p2AugmentId,
    p1Choice: null,
    p2Choice: null,
    phase: 'choosing',
    localTurn: 'p1',
  };
}

/**
 * Transitions from 'revealing' to either 'game_over', Muk-Jji-Ppa overtime 'choosing',
 * next round's 'augment_draft' (every 2 rounds: R3, R5, R7...), or next round's 'choosing'.
 */
export function advanceAfterReveal(
  state: MatchState,
  mode: GameMode,
  rng: () => number = Math.random,
): MatchState {
  const res = state.lastResolution;
  if (!res) return state;

  if (res.matchWinner) {
    return {
      ...state,
      p1: res.nextP1,
      p2: res.nextP2,
      consecutiveDraws: res.nextConsecutiveDraws,
      mjpState: null,
      matchWinner: res.matchWinner,
      phase: 'game_over',
    };
  }

  const nextFairPlayLeft = res.nextFairPlayRoundsLeft ?? state.fairPlayRoundsLeft ?? 0;
  const stripConsumedAugments = (pl: PlayerState): PlayerState => {
    const removeIds = new Set<string>();
    if (pl.phoenixUsed && pl.augments.includes('last_spark')) {
      removeIds.add('last_spark');
    }
    if (pl.augments.includes('adrenaline') && (pl.adrenalineRoundsLeft ?? 0) <= 0) {
      removeIds.add('adrenaline');
    }
    if (nextFairPlayLeft <= 0 && pl.augments.includes('fair_play')) {
      removeIds.add('fair_play');
    }
    if (removeIds.size === 0) return pl;
    return {
      ...pl,
      augments: pl.augments.filter((id) => !removeIds.has(id)),
      usedAdrenaline: Boolean(pl.usedAdrenaline) || removeIds.has('adrenaline'),
      usedFairPlay: Boolean(pl.usedFairPlay) || removeIds.has('fair_play'),
    };
  };

  const cleanedP1 = stripConsumedAugments(res.nextP1);
  const cleanedP2 = stripConsumedAugments(res.nextP2);

  // If Muk-Jji-Ppa overtime is active, stay on the SAME round and go straight to choosing!
  if (res.nextMjpState && res.nextMjpState.active) {
    return {
      ...state,
      p1: cleanedP1,
      p2: cleanedP2,
      consecutiveDraws: res.nextConsecutiveDraws,
      mjpState: res.nextMjpState,
      p1Bluff: null,
      p2Bluff: null,
      draftNotice: null,
      p1Choice: null,
      p2Choice: null,
      phase: 'choosing',
      localTurn: 'p1',
    };
  }

  // Draw if round 30 finishes without a winner
  if (state.round >= MAX_ROUNDS) {
    return {
      ...state,
      p1: cleanedP1,
      p2: cleanedP2,
      consecutiveDraws: res.nextConsecutiveDraws,
      mjpState: null,
      matchWinner: 'draw',
      phase: 'game_over',
    };
  }

  const nextRound = state.round + 1;
  const sharedTierSlots = rollTierSlots(nextRound, rng);

  const p1Choices = rollAugmentChoices(
    cleanedP1.augments,
    cleanedP2.augments,
    nextRound,
    mode,
    sharedTierSlots,
    [],
    rng,
    Boolean(cleanedP1.usedThief),
    cleanedP1.hp,
    getExcludedUsedIds(cleanedP1),
  );
  const p2Choices = rollAugmentChoices(
    cleanedP2.augments,
    cleanedP1.augments,
    nextRound,
    mode,
    sharedTierSlots,
    [],
    rng,
    Boolean(cleanedP2.usedThief),
    cleanedP2.hp,
    getExcludedUsedIds(cleanedP2),
  );

  const needsDraft =
    shouldDraftAugmentBeforeRound(nextRound) &&
    (p1Choices.length > 0 || p2Choices.length > 0);

  if (needsDraft) {
    return {
      ...state,
      round: nextRound,
      p1: cleanedP1,
      p2: cleanedP2,
      consecutiveDraws: res.nextConsecutiveDraws,
      mjpState: null,
      fairPlayRoundsLeft: nextFairPlayLeft,
      p1Bluff: null,
      p2Bluff: null,
      draftNotice: null,
      p1DraftChoices: p1Choices,
      p2DraftChoices: p2Choices,
      p1DraftPicked: null,
      p2DraftPicked: null,
      p1Choice: null,
      p2Choice: null,
      phase: 'augment_draft',
      localTurn: 'p1',
    };
  }

  return {
    ...state,
    round: nextRound,
    p1: cleanedP1,
    p2: cleanedP2,
    consecutiveDraws: res.nextConsecutiveDraws,
    mjpState: null,
    fairPlayRoundsLeft: nextFairPlayLeft,
    p1Bluff: null,
    p2Bluff: null,
    draftNotice: null,
    p1Choice: null,
    p2Choice: null,
    phase: 'choosing',
    localTurn: 'p1',
  };
}
