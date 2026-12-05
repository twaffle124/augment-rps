import { ALL_HANDS, AUGMENTS, AUGMENT_MAP, HAND_META } from '../data/augments';
import {
  AugmentTier,
  CombatPopup,
  DamageBreakdownItem,
  HandType,
  MatchState,
  MjpState,
  PlayerSlot,
  PlayerState,
  RoundResolution,
} from '../types/game';

export const BASE_HP = 100;
export const BASE_DAMAGE = 20;
export const ROUND_TIMER_SECONDS = 10;

export function createInitialPlayer(slot: PlayerSlot, name: string): PlayerState {
  return {
    slot,
    name,
    hp: BASE_HP,
    maxHp: BASE_HP,
    augments: [],
    rerollsLeft: 1,
    winStreak: 0,
    lastHand: null,
    lastWonHand: null,
    handHistory: { rock: 0, scissors: 0, paper: 0 },
    shieldReady: false,
    shieldCooldown: 0,
    mjpReady: false,
    mjpCooldown: 0,
    phoenixUsed: false,
  };
}

export function shouldDraftAugmentBeforeRound(round: number): boolean {
  // Game start (round 1), and every 2 rounds thereafter (round 3, 5, 7, ...)
  return round === 1 || (round > 1 && (round - 1) % 2 === 0);
}

function pickTierForRound(round: number, rng: () => number): AugmentTier {
  const r = rng();
  if (round <= 1) {
    // Round 1: Common 45%, Rare 30%, Epic 18%, Legendary 7%
    if (r < 0.45) return 'common';
    if (r < 0.75) return 'rare';
    if (r < 0.93) return 'epic';
    return 'legendary';
  }
  if (round <= 3) {
    // Round 3: Common 25%, Rare 30%, Epic 28%, Legendary 17%
    if (r < 0.25) return 'common';
    if (r < 0.55) return 'rare';
    if (r < 0.83) return 'epic';
    return 'legendary';
  }
  // Round 5+: Common 15%, Rare 25%, Epic 32%, Legendary 28%
  if (r < 0.15) return 'common';
  if (r < 0.4) return 'rare';
  if (r < 0.72) return 'epic';
  return 'legendary';
}

export function rollAugmentChoices(
  ownedIds: string[],
  opponentOwnedCount: number,
  round: number,
  excludeIds: string[] = [],
  rng: () => number = Math.random,
): string[] {
  const baseEligible = AUGMENTS.filter((a) => {
    if (ownedIds.includes(a.id)) return false;
    // '도둑'은 상대가 증강을 0개 보유 중일 때 드래프트 선택지에 등장하지 않음
    if (a.id === 'thief' && opponentOwnedCount <= 0) return false;
    return true;
  });

  const preferred = baseEligible.filter((a) => !excludeIds.includes(a.id));
  const poolSource = preferred.length >= 3 ? preferred : baseEligible;

  if (poolSource.length <= 3) {
    return poolSource.map((a) => a.id);
  }

  const chosen: string[] = [];
  let safety = 0;

  while (chosen.length < 3 && safety < 50) {
    safety++;
    const desiredTier = pickTierForRound(round, rng);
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
  rng: () => number = Math.random,
): MatchState {
  const p1 = createInitialPlayer('p1', p1Name);
  const p2 = createInitialPlayer('p2', p2Name);

  return {
    round: 1,
    phase: 'augment_draft',
    p1,
    p2,
    consecutiveDraws: 0,
    mjpState: null,
    p1Bluff: null,
    p2Bluff: null,
    draftNotice: null,
    p1DraftChoices: rollAugmentChoices([], 0, 1, [], rng),
    p2DraftChoices: rollAugmentChoices([], 0, 1, [], rng),
    p1DraftPicked: null,
    p2DraftPicked: null,
    p1Choice: null,
    p2Choice: null,
    lastResolution: null,
    matchWinner: null,
    localTurn: 'p1',
  };
}

export function applyImmediateAugmentEffect(
  player: PlayerState,
  augmentId: string,
): PlayerState {
  const next: PlayerState = { ...player };

  if (augmentId === 'first_aid') {
    next.hp = Math.min(next.maxHp, next.hp + 15);
  }

  if (augmentId === 'insane_shield') {
    next.shieldReady = true;
    next.shieldCooldown = 0;
  }

  if (augmentId === 'muk_jji_ppa') {
    next.mjpReady = true;
    next.mjpCooldown = 0;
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
  const next: PlayerState = {
    ...player,
    augments: player.augments.filter((id) => id !== augmentId),
  };
  if (augmentId === 'insane_shield') {
    next.shieldReady = false;
    next.shieldCooldown = 0;
  }
  if (augmentId === 'muk_jji_ppa') {
    next.mjpReady = false;
    next.mjpCooldown = 0;
  }
  return next;
}

export function rerollDraftForPlayer(
  state: MatchState,
  slot: PlayerSlot,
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
    opponent.augments.length,
    state.round,
    currentChoices,
    rng,
  );

  const updatedPlayer: PlayerState = {
    ...player,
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
  rng: () => number = Math.random,
): RoundResolution {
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

  const breakdown: DamageBreakdownItem[] = [];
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
      // Different hands -> RPS winner takes attack initiative, loop continues with 0 damage!
      const newAttacker = determineWinner(p1Hand, p2Hand) as PlayerSlot;
      const attackerName = newAttacker === 'p1' ? nextP1.name : nextP2.name;
      mjpContinued = true;
      const nextMjp: MjpState = {
        ...mjpState,
        attacker: newAttacker,
        step: mjpState.step + 1,
      };

      breakdown.push({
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
        shake: 'light',
        headline: `묵찌빠! 공격권 → ${attackerName}`,
        breakdown,
        popups,
        nextP1,
        nextP2,
        nextConsecutiveDraws: consecutiveDraws,
        nextMjpState: nextMjp,
        matchWinner: null,
      };
    }

    // Same hand in Muk-Jji-Ppa -> Current attacker wins the round!
    mjpFinished = true;
    breakdown.push({
      label: '묵찌빠 연장전 결판!',
      value: `${mjpState.attacker === 'p1' ? nextP1.name : nextP2.name} 최종 승리`,
      accent: 'purple',
    });
  }

  // Determine winner (Normal RPS or Muk-Jji-Ppa final winner)
  const winner: PlayerSlot | 'draw' =
    mjpState && mjpState.active ? mjpState.attacker : determineWinner(p1Hand, p2Hand);

  // ================= CASE B: TRIGGER MUK-JJI-PPA ON NORMAL LOSS =================
  if (!mjpState && winner !== 'draw') {
    const defenderSlot: PlayerSlot = winner === 'p1' ? 'p2' : 'p1';
    const defender = defenderSlot === 'p1' ? nextP1 : nextP2;
    const attacker = winner === 'p1' ? nextP1 : nextP2;

    if (defender.mjpReady) {
      defender.mjpReady = false;
      defender.mjpCooldown = 2;
      if (defenderSlot === 'p1') p1JustTriggeredMjp = true;
      else p2JustTriggeredMjp = true;
      mjpTriggered = true;

      const nextMjp: MjpState = {
        active: true,
        attacker: winner,
        step: 1,
        triggerSlot: defenderSlot,
      };

      breakdown.push({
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
        shake: 'heavy',
        headline: `묵찌빠 발동! 공격권: ${attacker.name}`,
        breakdown,
        popups,
        nextP1,
        nextP2,
        nextConsecutiveDraws: 0,
        nextMjpState: nextMjp,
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
    headline = `무승부! (연속 ${nextConsecutiveDraws}회)`;

    const checkDrawAugments = (
      owner: PlayerState,
      ownerSlot: PlayerSlot,
      enemySlot: PlayerSlot,
    ) => {
      if (owner.augments.includes('telepathy')) {
        dealDamage(enemySlot, 10);
        breakdown.push({
          label: `${owner.name} 텔레파시`,
          value: '관통 피해량 10',
          accent: 'yellow',
        });
        pushPopup(enemySlot, '-10', 'special', '텔레파시 관통!');
      }
      if (owner.augments.includes('catch_breath')) {
        healPlayer(ownerSlot, 10);
        breakdown.push({
          label: `${owner.name} 숨 고르기`,
          value: '체력 +10',
          accent: 'green',
        });
        pushPopup(ownerSlot, '+10', 'heal', '숨 고르기!');
      }
    };

    checkDrawAugments(nextP1, 'p1', 'p2');
    checkDrawAugments(nextP2, 'p2', 'p1');

    if (p1DamageTaken === 0 && p2DamageTaken === 0 && p1Heal === 0 && p2Heal === 0) {
      breakdown.push({ label: '무승부', value: '피해량 0', accent: 'blue' });
      pushPopup('center', '무승부!', 'block', '피해량 0');
    }
  } else {
    // ================= CASE D: DECISIVE WIN =================
    nextConsecutiveDraws = 0;
    const attacker = winner === 'p1' ? nextP1 : nextP2;
    const defender = winner === 'p1' ? nextP2 : nextP1;
    const attackerSlot: PlayerSlot = winner;
    const defenderSlot: PlayerSlot = winner === 'p1' ? 'p2' : 'p1';
    const winningHand = winner === 'p1' ? p1Hand : p2Hand;

    const prevWonHand = attacker.lastWonHand;
    attacker.winStreak += 1;
    attacker.lastWonHand = winningHand;
    defender.winStreak = 0;
    defender.lastWonHand = null;

    headline = mjpFinished
      ? `묵찌빠 결판! ${attacker.name} 승리!`
      : `${attacker.name} 승리! (${HAND_META[winningHand].label} WIN)`;

    // 1) Base Damage
    let dmg = BASE_DAMAGE;
    breakdown.push({ label: '기본 승리 피해량', value: `${BASE_DAMAGE}`, accent: 'blue' });

    // 2) Hand-specific Common Augments (+15)
    if (winningHand === 'rock' && attacker.augments.includes('stronger_rock')) {
      dmg += 15;
      breakdown.push({ label: '더 강한 바위', value: '+15', accent: 'red' });
    }
    if (winningHand === 'scissors' && attacker.augments.includes('stronger_scissors')) {
      dmg += 15;
      breakdown.push({ label: '더 강한 가위', value: '+15', accent: 'yellow' });
    }
    if (winningHand === 'paper' && attacker.augments.includes('stronger_paper')) {
      dmg += 15;
      breakdown.push({ label: '더 강한 보자기', value: '+15', accent: 'blue' });
    }

    // 3) 또 내야지: 직전 라운드와 같은 패로 연속 승리 시 +15
    if (attacker.augments.includes('play_it_again') && prevWonHand === winningHand) {
      dmg += 15;
      breakdown.push({ label: '또 내야지 (같은 패 연승)', value: '+15', accent: 'purple' });
    }

    // 4) 피버타임: 연승당 +10 (2연승 +10, 3연승 +20...)
    if (attacker.augments.includes('fever_time') && attacker.winStreak >= 2) {
      const bonus = (attacker.winStreak - 1) * 10;
      dmg += bonus;
      breakdown.push({
        label: `피버타임 (${attacker.winStreak}연승)`,
        value: `+${bonus}`,
        accent: 'yellow',
      });
    }

    // 5) 화난 광전사: 잃은 체력 10마다 +3 (최대 +27)
    if (attacker.augments.includes('angry_berserker')) {
      const missing = Math.max(0, attacker.maxHp - attacker.hp);
      const stacks = Math.min(9, Math.floor(missing / 10));
      if (stacks > 0) {
        const bonus = stacks * 3;
        dmg += bonus;
        breakdown.push({ label: '화난 광전사', value: `+${bonus}`, accent: 'red' });
      }
    }

    // 6) 럭키 펀치: 30% 확률로 추가 피해량 +20
    let isLucky = false;
    if (attacker.augments.includes('lucky_punch') && rng() < 0.3) {
      isLucky = true;
      dmg += 20;
      if (attackerSlot === 'p1') p1Lucky = true;
      else p2Lucky = true;
      breakdown.push({ label: '럭키 펀치 발동!', value: '+20', accent: 'yellow' });
    }

    // 7) 지금부터가 진짜: 내 체력 <= 30 시 승리 피해량 1.75배
    if (attacker.augments.includes('now_for_real') && attacker.hp <= 30) {
      dmg = Math.round(dmg * 1.75);
      breakdown.push({ label: '지금부터가 진짜 (체력≤30)', value: '×1.75', accent: 'red' });
    }

    // 8) 단단한 방패: 패배 시 받는 피해량 -6 (최소 4)
    if (defender.augments.includes('sturdy_shield')) {
      const reduced = Math.max(4, dmg - 6);
      const diff = dmg - reduced;
      dmg = reduced;
      if (diff > 0) {
        breakdown.push({
          label: `${defender.name} 단단한 방패`,
          value: `피해량 -${diff}`,
          accent: 'blue',
        });
      }
    }

    // 9) 미친 단단한 방패: 충전 시 패배 피해량 상한 최대 10으로 제한
    if (defender.shieldReady) {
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
          label: `${defender.name} 미친 단단한 방패`,
          value: `상한 10 제한 (-${saved})`,
          accent: 'purple',
        });
        pushPopup(defenderSlot, '-10', 'block', '방패 상한 제한!');
      } else {
        breakdown.push({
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
        isLucky ? 'LUCKY PUNCH!!' : dmg >= 35 ? '강타!!' : '적중!',
      );
    }

    // Apply main combat damage
    dealDamage(defenderSlot, dmg);

    // 10) 가시 갑옷: 패배 시 받은 피해량의 50% 반사
    if (defender.augments.includes('thorns_armor') && dmg > 0) {
      const reflectDmg = Math.round(dmg * 0.5);
      dealDamage(attackerSlot, reflectDmg);
      breakdown.push({
        label: `${defender.name} 가시 갑옷 반사`,
        value: `피해량 ${reflectDmg}`,
        accent: 'yellow',
      });
      pushPopup(attackerSlot, `-${reflectDmg}`, 'reflect', '가시 반사!');
    }

    // 11) 흡혈귀: 상대에게 가한 피해량의 35% 회복
    if (attacker.augments.includes('vampire') && dmg > 0) {
      const vampHeal = Math.round(dmg * 0.35);
      healPlayer(attackerSlot, vampHeal);
      breakdown.push({
        label: `${attacker.name} 흡혈귀`,
        value: `체력 +${vampHeal}`,
        accent: 'green',
      });
      pushPopup(attackerSlot, `+${vampHeal}`, 'heal', '흡혈!');
    }

    // 12) 응급 처치: 라운드 승리 시 체력 +5
    if (attacker.augments.includes('first_aid')) {
      healPlayer(attackerSlot, 5);
      breakdown.push({
        label: `${attacker.name} 응급 처치`,
        value: '체력 +5',
        accent: 'green',
      });
      pushPopup(attackerSlot, '+5', 'heal', '응급 처치');
    }
  }

  // 13) 마지막 불꽃: 체력 0 이하 시 1회 한정 체력 20 부활 + 반격 피해량 10
  const checkLastSpark = (
    victim: PlayerState,
    victimSlot: PlayerSlot,
    enemySlot: PlayerSlot,
  ) => {
    if (victim.hp <= 0 && victim.augments.includes('last_spark') && !victim.phoenixUsed) {
      victim.phoenixUsed = true;
      victim.hp = 20;
      if (victimSlot === 'p1') p1Phoenix = true;
      else p2Phoenix = true;

      dealDamage(enemySlot, 10);
      breakdown.push({
        label: `${victim.name} 마지막 불꽃!`,
        value: '체력 20 부활 & 반격 피해량 10',
        accent: 'red',
      });
      pushPopup(victimSlot, '부활 +20!', 'special', '마지막 불꽃!');
      pushPopup(enemySlot, '-10', 'reflect', '화염 반격!');
    }
  };

  checkLastSpark(nextP1, 'p1', 'p2');
  checkLastSpark(nextP2, 'p2', 'p1');

  // Clamp HP >= 0
  nextP1.hp = Math.max(0, nextP1.hp);
  nextP2.hp = Math.max(0, nextP2.hp);

  // 14) 재미없어. 안 할래. (3연속 무승부 즉시 매치 승리)
  if (winner === 'draw' && nextConsecutiveDraws >= 3 && nextP1.hp > 0 && nextP2.hp > 0) {
    const p1Has = nextP1.augments.includes('bored_quit');
    const p2Has = nextP2.augments.includes('bored_quit');
    if (p1Has && p2Has) {
      if (nextP1.hp > nextP2.hp) boredQuitWinner = 'p1';
      else if (nextP2.hp > nextP1.hp) boredQuitWinner = 'p2';
      else boredQuitWinner = 'draw';
      headline = '😑 재미없어. 안 할래. (양측 발동 — 체력 판정!)';
      breakdown.push({
        label: '재미없어. 안 할래. (양측)',
        value: `체력 비교 (${nextP1.hp} vs ${nextP2.hp})`,
        accent: 'purple',
      });
      pushPopup('center', '안 할래!!', 'special', '3연속 무승부 판정!');
    } else if (p1Has) {
      boredQuitWinner = 'p1';
      headline = `😑 ${nextP1.name}: 재미없어. 안 할래. (즉시 승리!)`;
      breakdown.push({
        label: `${nextP1.name} 재미없어. 안 할래.`,
        value: '3연속 무승부 즉시 승리!',
        accent: 'purple',
      });
      pushPopup('p1', '즉시 승리!', 'special', '재미없어. 안 할래.');
    } else if (p2Has) {
      boredQuitWinner = 'p2';
      headline = `😑 ${nextP2.name}: 재미없어. 안 할래. (즉시 승리!)`;
      breakdown.push({
        label: `${nextP2.name} 재미없어. 안 할래.`,
        value: '3연속 무승부 즉시 승리!',
        accent: 'purple',
      });
      pushPopup('p2', '즉시 승리!', 'special', '재미없어. 안 할래.');
    }
  }

  // Tick cooldowns at end of a completed round
  const tickCooldowns = (
    pl: PlayerState,
    justShield: boolean,
    justMjp: boolean,
  ) => {
    if (pl.augments.includes('insane_shield') && !pl.shieldReady && !justShield) {
      pl.shieldCooldown = Math.max(0, pl.shieldCooldown - 1);
      if (pl.shieldCooldown === 0) {
        pl.shieldReady = true;
      }
    }
    if (pl.augments.includes('muk_jji_ppa') && !pl.mjpReady && !justMjp) {
      pl.mjpCooldown = Math.max(0, pl.mjpCooldown - 1);
      if (pl.mjpCooldown === 0) {
        pl.mjpReady = true;
      }
    }
  };

  tickCooldowns(nextP1, p1JustConsumedShield, p1JustTriggeredMjp);
  tickCooldowns(nextP2, p2JustConsumedShield, p2JustTriggeredMjp);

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
    p1Lucky ||
    p2Lucky ||
    p1Phoenix ||
    p2Phoenix ||
    maxHit >= 32 ||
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
    shake,
    headline,
    breakdown,
    popups,
    nextP1,
    nextP2,
    nextConsecutiveDraws,
    nextMjpState: null,
    matchWinner,
  };
}

export function describeAugmentTag(augmentId: string): string {
  return AUGMENT_MAP[augmentId]?.shortTag ?? '';
}

/**
 * Called once BOTH players have chosen their augment for the current draft.
 * Equips both augments, resolves '도둑' theft if chosen, and moves to choosing phase.
 */
export function finalizeAugmentDraft(
  state: MatchState,
  p1AugmentId: string,
  p2AugmentId: string,
  rng: () => number = Math.random,
): MatchState {
  let nextP1 = state.p1;
  let nextP2 = state.p2;
  const notices: string[] = [];

  // Equip non-thief augments first so newly equipped augments are settled cleanly
  if (p1AugmentId !== 'thief') {
    nextP1 = applyAugmentEquip(nextP1, p1AugmentId);
  }
  if (p2AugmentId !== 'thief') {
    nextP2 = applyAugmentEquip(nextP2, p2AugmentId);
  }

  const executeTheft = (thief: PlayerState, victim: PlayerState): { thief: PlayerState; victim: PlayerState } => {
    let t = applyAugmentEquip(thief, 'thief');
    const stealableAll = victim.augments.filter((id) => id !== 'thief');
    const preferUnowned = stealableAll.filter((id) => !t.augments.includes(id));
    const pool = preferUnowned.length > 0 ? preferUnowned : stealableAll;

    if (pool.length === 0) {
      notices.push(`🦝 ${t.name}의 도둑 발동! 하지만 훔칠 수 있는 증강이 없었습니다.`);
      return { thief: t, victim };
    }

    const stolenId = pool[Math.floor(rng() * pool.length)];
    const v = removeAugmentFromPlayer(victim, stolenId);
    t = applyAugmentEquip(t, stolenId);
    const stolenName = AUGMENT_MAP[stolenId]?.name ?? stolenId;
    notices.push(`🦝 도둑 발동! ${t.name}이(가) ${v.name}의 [${stolenName}]을(를) 강탈했습니다!`);
    return { thief: t, victim: v };
  };

  if (p1AugmentId === 'thief') {
    const res = executeTheft(nextP1, nextP2);
    nextP1 = res.thief;
    nextP2 = res.victim;
  }
  if (p2AugmentId === 'thief') {
    const res = executeTheft(nextP2, nextP1);
    nextP2 = res.thief;
    nextP1 = res.victim;
  }

  return {
    ...state,
    p1: nextP1,
    p2: nextP2,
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

  // If Muk-Jji-Ppa overtime is active, stay on the SAME round and go straight to choosing!
  if (res.nextMjpState && res.nextMjpState.active) {
    return {
      ...state,
      p1: res.nextP1,
      p2: res.nextP2,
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

  const nextRound = state.round + 1;
  const p1EligibleCount = AUGMENTS.filter(
    (a) => !res.nextP1.augments.includes(a.id) && !(a.id === 'thief' && res.nextP2.augments.length === 0),
  ).length;
  const p2EligibleCount = AUGMENTS.filter(
    (a) => !res.nextP2.augments.includes(a.id) && !(a.id === 'thief' && res.nextP1.augments.length === 0),
  ).length;

  const needsDraft =
    shouldDraftAugmentBeforeRound(nextRound) &&
    (p1EligibleCount > 0 || p2EligibleCount > 0);

  if (needsDraft) {
    return {
      ...state,
      round: nextRound,
      p1: res.nextP1,
      p2: res.nextP2,
      consecutiveDraws: res.nextConsecutiveDraws,
      mjpState: null,
      p1Bluff: null,
      p2Bluff: null,
      draftNotice: null,
      p1DraftChoices: rollAugmentChoices(
        res.nextP1.augments,
        res.nextP2.augments.length,
        nextRound,
        [],
        rng,
      ),
      p2DraftChoices: rollAugmentChoices(
        res.nextP2.augments,
        res.nextP1.augments.length,
        nextRound,
        [],
        rng,
      ),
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
    p1: res.nextP1,
    p2: res.nextP2,
    consecutiveDraws: res.nextConsecutiveDraws,
    mjpState: null,
    p1Bluff: null,
    p2Bluff: null,
    draftNotice: null,
    p1Choice: null,
    p2Choice: null,
    phase: 'choosing',
    localTurn: 'p1',
  };
}
