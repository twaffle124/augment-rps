import { ALL_HANDS, AUGMENTS, AUGMENT_MAP, HAND_META } from '../data/augments';
import {
  AugmentTier,
  CombatPopup,
  DamageBreakdownItem,
  HandType,
  MatchState,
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
    winStreak: 0,
    lastHand: null,
    sealedHands: [],
    pendingNextAttackBonus: 0,
    shieldReady: false,
    shieldCooldown: 0,
    phoenixUsed: false,
    reversalRoundsOwned: 0,
  };
}

export function shouldDraftAugmentBeforeRound(round: number): boolean {
  // Game start (round 1), and every 2 rounds thereafter (round 3, 5, 7, ...)
  return round === 1 || (round > 1 && (round - 1) % 2 === 0);
}

function pickTierForRound(round: number, rng: () => number): AugmentTier {
  const r = rng();
  if (round <= 1) {
    // Round 1: Silver 50%, Gold 35%, Prism 15%
    if (r < 0.5) return 'silver';
    if (r < 0.85) return 'gold';
    return 'prism';
  }
  if (round <= 3) {
    // Round 3: Silver 25%, Gold 45%, Prism 30%
    if (r < 0.25) return 'silver';
    if (r < 0.7) return 'gold';
    return 'prism';
  }
  // Round 5+: Silver 15%, Gold 40%, Prism 45%
  if (r < 0.15) return 'silver';
  if (r < 0.55) return 'gold';
  return 'prism';
}

export function rollAugmentChoices(
  ownedIds: string[],
  round: number,
  rng: () => number = Math.random,
): string[] {
  const available = AUGMENTS.filter((a) => !ownedIds.includes(a.id));
  if (available.length <= 3) {
    return available.map((a) => a.id);
  }

  const chosen: string[] = [];
  let safety = 0;

  while (chosen.length < 3 && safety < 40) {
    safety++;
    const desiredTier = pickTierForRound(round, rng);
    const tierPool = available.filter(
      (a) => a.tier === desiredTier && !chosen.includes(a.id),
    );
    const fallbackPool = available.filter((a) => !chosen.includes(a.id));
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
    reversalRounds: 0,
    p1DraftChoices: rollAugmentChoices([], 1, rng),
    p2DraftChoices: rollAugmentChoices([], 1, rng),
    p1DraftPicked: null,
    p2DraftPicked: null,
    p1Choice: null,
    p2Choice: null,
    lastResolution: null,
    matchWinner: null,
    localTurn: 'p1',
  };
}

export function applyAugmentEquip(
  player: PlayerState,
  augmentId: string,
): { updatedPlayer: PlayerState; addedReversalRounds: number } {
  if (player.augments.includes(augmentId)) {
    return { updatedPlayer: player, addedReversalRounds: 0 };
  }

  const next: PlayerState = {
    ...player,
    augments: [...player.augments, augmentId],
  };

  let addedReversalRounds = 0;

  if (augmentId === 'first_aid') {
    next.hp = Math.min(next.maxHp, next.hp + 15);
  }

  if (augmentId === 'aegis_barrier') {
    next.shieldReady = true;
    next.shieldCooldown = 0;
  }

  if (augmentId === 'gravity_reversal') {
    addedReversalRounds = 2;
    next.reversalRoundsOwned += 2;
  }

  return { updatedPlayer: next, addedReversalRounds };
}

/**
 * Compute sealed hands for both players entering a round.
 * Always guarantees at least 1 hand remains playable.
 */
export function applyRoundStartSeals(
  p1: PlayerState,
  p2: PlayerState,
  p1SealedFromWin: HandType | null,
  p2SealedFromWin: HandType | null,
  rng: () => number = Math.random,
): { p1: PlayerState; p2: PlayerState } {
  const buildSeals = (
    target: PlayerState,
    attacker: PlayerState,
    chainSealed: HandType | null,
  ): HandType[] => {
    const sealed = new Set<HandType>();
    if (chainSealed) {
      sealed.add(chainSealed);
    }
    if (attacker.augments.includes('cursed_lock')) {
      const candidates = ALL_HANDS.filter((h) => !sealed.has(h));
      // Keep at least 1 playable hand!
      if (candidates.length > 1) {
        const pick = candidates[Math.floor(rng() * candidates.length)];
        sealed.add(pick);
      }
    }
    return Array.from(sealed);
  };

  return {
    p1: { ...p1, sealedHands: buildSeals(p1, p2, p2SealedFromWin) },
    p2: { ...p2, sealedHands: buildSeals(p2, p1, p1SealedFromWin) },
  };
}

export function getRandomPlayableHand(
  sealedHands: HandType[],
  rng: () => number = Math.random,
): HandType {
  const playable = ALL_HANDS.filter((h) => !sealedHands.includes(h));
  const pool = playable.length > 0 ? playable : ALL_HANDS;
  return pool[Math.floor(rng() * pool.length)];
}

export function determineWinner(
  p1Hand: HandType,
  p2Hand: HandType,
  isReversed: boolean,
): PlayerSlot | 'draw' {
  if (p1Hand === p2Hand) return 'draw';
  const normalP1Wins = HAND_META[p1Hand].beats === p2Hand;
  if (isReversed) {
    return normalP1Wins ? 'p2' : 'p1';
  }
  return normalP1Wins ? 'p1' : 'p2';
}

export function resolveRound(
  p1: PlayerState,
  p2: PlayerState,
  p1Hand: HandType,
  p2Hand: HandType,
  round: number,
  reversalRounds: number,
  rng: () => number = Math.random,
): RoundResolution {
  const wasReversed = reversalRounds > 0;
  const winner = determineWinner(p1Hand, p2Hand, wasReversed);

  const nextP1: PlayerState = {
    ...p1,
    lastHand: p1Hand,
    sealedHands: [],
  };
  const nextP2: PlayerState = {
    ...p2,
    lastHand: p2Hand,
    sealedHands: [],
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
  let p1Crit = false;
  let p2Crit = false;
  let p1Blocked = false;
  let p2Blocked = false;
  let p1Phoenix = false;
  let p2Phoenix = false;

  let p1ChainSealTargetHand: HandType | null = null;
  let p2ChainSealTargetHand: HandType | null = null;

  if (wasReversed) {
    breakdown.push({
      label: '차원 역전 활성!',
      value: '상성 반전',
      accent: 'purple',
    });
  }

  // Helper to apply damage to a player and track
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

  let headline = '';

  if (winner === 'draw') {
    headline = 'DRAW! 팽팽한 접전!';

    // Check Piercing Draw & Mirror Break for both players
    const checkDrawAugments = (
      owner: PlayerState,
      enemy: PlayerState,
      ownerSlot: PlayerSlot,
      enemySlot: PlayerSlot,
    ) => {
      if (owner.augments.includes('piercing_draw')) {
        dealDamage(enemySlot, 10);
        breakdown.push({
          label: `${owner.name} 압박 전술`,
          value: '관통 -10',
          accent: 'yellow',
        });
        pushPopup(enemySlot, '-10', 'special', '압박 관통!');
      }
      if (owner.augments.includes('mirror_break')) {
        dealDamage('p1', 15);
        dealDamage('p2', 15);
        owner.pendingNextAttackBonus += 15;
        breakdown.push({
          label: `${owner.name} 거울 파쇄`,
          value: '양측 -15 & 다음공격 +15',
          accent: 'purple',
        });
        pushPopup('center', 'MIRROR -15!', 'special', `${owner.name} 다음공격 +15`);
      }
    };

    checkDrawAugments(nextP1, nextP2, 'p1', 'p2');
    checkDrawAugments(nextP2, nextP1, 'p2', 'p1');

    if (p1DamageTaken === 0 && p2DamageTaken === 0) {
      breakdown.push({ label: '무승부', value: '피해 0', accent: 'blue' });
      pushPopup('center', 'CLASH!', 'block', '무승부 0 DMG');
    }
  } else {
    const attacker = winner === 'p1' ? nextP1 : nextP2;
    const defender = winner === 'p1' ? nextP2 : nextP1;
    const attackerSlot: PlayerSlot = winner;
    const defenderSlot: PlayerSlot = winner === 'p1' ? 'p2' : 'p1';
    const winningHand = winner === 'p1' ? p1Hand : p2Hand;
    const losingHand = winner === 'p1' ? p2Hand : p1Hand;

    headline = `${attacker.name} 승리! (${HAND_META[winningHand].label} WIN)`;

    // Update streaks
    attacker.winStreak += 1;
    defender.winStreak = 0;

    // 1) Base Damage
    let dmg = BASE_DAMAGE;
    breakdown.push({ label: '기본 승리 피해', value: `${BASE_DAMAGE}`, accent: 'blue' });

    // 2) Hand-specific Silver Augments (+15)
    if (winningHand === 'rock' && attacker.augments.includes('iron_fist')) {
      dmg += 15;
      breakdown.push({ label: '강철 주먹 (바위)', value: '+15', accent: 'red' });
    }
    if (winningHand === 'scissors' && attacker.augments.includes('razor_scissors')) {
      dmg += 15;
      breakdown.push({ label: '면도날 가위', value: '+15', accent: 'yellow' });
    }
    if (winningHand === 'paper' && attacker.augments.includes('titan_palm')) {
      dmg += 15;
      breakdown.push({ label: '철벽 보자기', value: '+15', accent: 'blue' });
    }

    // 3) Momentum Streak (+10 per consecutive win >= 2, i.e., previous streak * 10 or current streak? Let's grant +10 on 2nd+ consecutive win, or +10 * (winStreak - 1) — wait: "연속 승리 중일 때 연승 1회당 추가 데미지 +10" -> on 2nd win = +10, 3rd win = +20! Clear & balanced!)
    if (attacker.augments.includes('momentum_streak') && attacker.winStreak >= 2) {
      const bonus = (attacker.winStreak - 1) * 10;
      dmg += bonus;
      breakdown.push({
        label: `연승 가속 (${attacker.winStreak}연승)`,
        value: `+${bonus}`,
        accent: 'yellow',
      });
    }

    // 4) Mirror Break stored bonus (+15)
    if (attacker.pendingNextAttackBonus > 0) {
      const bonus = attacker.pendingNextAttackBonus;
      dmg += bonus;
      attacker.pendingNextAttackBonus = 0;
      breakdown.push({ label: '거울 파쇄 버프', value: `+${bonus}`, accent: 'purple' });
    }

    // 5) Berserker Rage (+4 per 10 missing HP, max +36)
    if (attacker.augments.includes('berserker_rage')) {
      const missing = Math.max(0, attacker.maxHp - attacker.hp);
      const stacks = Math.min(9, Math.floor(missing / 10));
      if (stacks > 0) {
        const bonus = stacks * 4;
        dmg += bonus;
        breakdown.push({
          label: `광전사의 분노`,
          value: `+${bonus}`,
          accent: 'red',
        });
      }
    }

    // 6) Last Stand (HP <= 30 -> 2x damage!)
    if (attacker.augments.includes('last_stand') && attacker.hp <= 30) {
      dmg *= 2;
      breakdown.push({ label: '배수의 진 (HP≤30)', value: '×2.0', accent: 'red' });
    }

    // 7) Gambler's Dice (50% chance Critical 1.75x!)
    let isCrit = false;
    if (attacker.augments.includes('gamblers_dice') && rng() < 0.5) {
      isCrit = true;
      dmg = Math.round(dmg * 1.75);
      if (attackerSlot === 'p1') p1Crit = true;
      else p2Crit = true;
      breakdown.push({ label: '도박사의 주사위 CRIT!', value: '×1.75', accent: 'yellow' });
    }

    // 8) Defender Aegis Barrier check (complete nullify!)
    if (defender.shieldReady) {
      defender.shieldReady = false;
      defender.shieldCooldown = 3;
      if (defenderSlot === 'p1') p1Blocked = true;
      else p2Blocked = true;
      breakdown.push({
        label: `${defender.name} 황금 방어막`,
        value: '피해 완전 무효!',
        accent: 'purple',
      });
      pushPopup(defenderSlot, 'BLOCKED!', 'block', '황금 방어막 발동!');
      dmg = 0;
    } else {
      // 9) Defender Sturdy Guard (-6 incoming damage, min 4)
      if (defender.augments.includes('sturdy_guard')) {
        const reduced = Math.max(4, dmg - 6);
        const diff = dmg - reduced;
        dmg = reduced;
        if (diff > 0) {
          breakdown.push({ label: `${defender.name} 단단한 방패`, value: `-${diff}`, accent: 'blue' });
        }
      }

      // Apply main combat damage!
      dealDamage(defenderSlot, dmg);
      pushPopup(
        defenderSlot,
        `-${dmg}`,
        isCrit || dmg >= 35 ? 'crit' : 'damage',
        isCrit ? 'CRITICAL HIT!!' : dmg >= 35 ? 'SMASH!!' : 'HIT!',
      );

      // 10) Thorns Armor (Reflect 50% of received damage)
      if (defender.augments.includes('thorns_armor') && dmg > 0) {
        const reflectDmg = Math.round(dmg * 0.5);
        dealDamage(attackerSlot, reflectDmg);
        breakdown.push({
          label: `${defender.name} 가시 갑옷 반사`,
          value: `-${reflectDmg}`,
          accent: 'yellow',
        });
        pushPopup(attackerSlot, `-${reflectDmg}`, 'reflect', '가시 반사!');
      }

      // 11) Vampiric Bite (Heal 35% of damage dealt)
      if (attacker.augments.includes('vampiric_bite') && dmg > 0) {
        const vampHeal = Math.round(dmg * 0.35);
        healPlayer(attackerSlot, vampHeal);
        breakdown.push({
          label: `${attacker.name} 흡혈의 이빨`,
          value: `HP +${vampHeal}`,
          accent: 'green',
        });
        pushPopup(attackerSlot, `+${vampHeal}`, 'heal', '흡혈!');
      }
    }

    // 12) First Aid (+5 HP on win)
    if (attacker.augments.includes('first_aid')) {
      healPlayer(attackerSlot, 5);
      breakdown.push({ label: `${attacker.name} 응급 처치`, value: 'HP +5', accent: 'green' });
      pushPopup(attackerSlot, '+5', 'heal', '응급 처치');
    }

    // 13) Seal Chain (Seal loser's last hand next round)
    if (attacker.augments.includes('seal_chain')) {
      if (attackerSlot === 'p1') p1ChainSealTargetHand = losingHand;
      else p2ChainSealTargetHand = losingHand;
      breakdown.push({
        label: '봉인의 사슬',
        value: `다음R ${HAND_META[losingHand].label} 봉인`,
        accent: 'purple',
      });
    }
  }

  // 14) Phoenix Ember Revival Check (if HP <= 0 and not yet used!)
  const checkPhoenix = (
    victim: PlayerState,
    enemy: PlayerState,
    victimSlot: PlayerSlot,
    enemySlot: PlayerSlot,
  ) => {
    if (victim.hp <= 0 && victim.augments.includes('phoenix_ember') && !victim.phoenixUsed) {
      victim.phoenixUsed = true;
      victim.hp = 20;
      if (victimSlot === 'p1') p1Phoenix = true;
      else p2Phoenix = true;

      dealDamage(enemySlot, 15);
      breakdown.push({
        label: `${victim.name} 최후의 불꽃!`,
        value: 'HP 20 부활 & 반격 -15',
        accent: 'red',
      });
      pushPopup(victimSlot, 'REVIVE +20!', 'special', '최후의 불꽃!');
      pushPopup(enemySlot, '-15', 'reflect', '화염 반격!');
    }
  };

  checkPhoenix(nextP1, nextP2, 'p1', 'p2');
  checkPhoenix(nextP2, nextP1, 'p2', 'p1');

  // Clamp HP >= 0
  nextP1.hp = Math.max(0, nextP1.hp);
  nextP2.hp = Math.max(0, nextP2.hp);

  // Tick shield cooldowns for next round
  const tickShield = (pl: PlayerState) => {
    if (pl.augments.includes('aegis_barrier') && !pl.shieldReady) {
      pl.shieldCooldown = Math.max(0, pl.shieldCooldown - 1);
      if (pl.shieldCooldown === 0) {
        pl.shieldReady = true;
      }
    }
  };
  tickShield(nextP1);
  tickShield(nextP2);

  // Tick Reversal Rounds
  const nextReversalRounds = Math.max(0, reversalRounds - 1);

  // Match Winner Check
  let matchWinner: PlayerSlot | 'draw' | null = null;
  if (nextP1.hp <= 0 && nextP2.hp <= 0) {
    matchWinner = 'draw';
  } else if (nextP2.hp <= 0) {
    matchWinner = 'p1';
  } else if (nextP1.hp <= 0) {
    matchWinner = 'p2';
  }

  // Apply seals for the next round (if match continues)
  let sealedNext = { p1: nextP1, p2: nextP2 };
  if (!matchWinner) {
    sealedNext = applyRoundStartSeals(
      nextP1,
      nextP2,
      p1ChainSealTargetHand,
      p2ChainSealTargetHand,
      rng,
    );
  }

  // Determine Screen Shake intensity
  const maxHit = Math.max(p1DamageTaken, p2DamageTaken);
  let shake: 'none' | 'light' | 'heavy' = 'none';
  if (p1Crit || p2Crit || p1Phoenix || p2Phoenix || maxHit >= 32 || matchWinner !== null) {
    shake = 'heavy';
  } else if (maxHit > 0) {
    shake = 'light';
  }

  return {
    round,
    p1Hand,
    p2Hand,
    winner,
    wasReversed,
    p1DamageTaken,
    p2DamageTaken,
    p1Heal,
    p2Heal,
    p1Crit,
    p2Crit,
    p1Blocked,
    p2Blocked,
    p1Phoenix,
    p2Phoenix,
    shake,
    headline,
    breakdown,
    popups,
    nextP1: sealedNext.p1,
    nextP2: sealedNext.p2,
    nextReversalRounds,
    matchWinner,
  };
}

export function describeAugmentTag(augmentId: string): string {
  return AUGMENT_MAP[augmentId]?.shortTag ?? '';
}

/**
 * Called once BOTH players have chosen their augment for the current draft.
 * Equips both augments, applies immediate bonuses, sets up seals if needed,
 * and moves to the choosing phase.
 */
export function finalizeAugmentDraft(
  state: MatchState,
  p1AugmentId: string,
  p2AugmentId: string,
  rng: () => number = Math.random,
): MatchState {
  const res1 = applyAugmentEquip(state.p1, p1AugmentId);
  const res2 = applyAugmentEquip(state.p2, p2AugmentId);

  let nextP1 = res1.updatedPlayer;
  let nextP2 = res2.updatedPlayer;

  // If either player just equipped cursed_lock, apply a random seal for this upcoming round
  const addCursedIfNewlyEquipped = (
    target: PlayerState,
    attacker: PlayerState,
    newlyPickedId: string,
  ): PlayerState => {
    if (newlyPickedId !== 'cursed_lock') return target;
    const sealed = new Set<HandType>(target.sealedHands);
    const candidates = ALL_HANDS.filter((h) => !sealed.has(h));
    if (candidates.length > 1) {
      sealed.add(candidates[Math.floor(rng() * candidates.length)]);
    }
    return { ...target, sealedHands: Array.from(sealed) };
  };

  nextP1 = addCursedIfNewlyEquipped(nextP1, nextP2, p2AugmentId);
  nextP2 = addCursedIfNewlyEquipped(nextP2, nextP1, p1AugmentId);

  const nextReversalRounds =
    state.reversalRounds + res1.addedReversalRounds + res2.addedReversalRounds;

  return {
    ...state,
    p1: nextP1,
    p2: nextP2,
    reversalRounds: nextReversalRounds,
    p1DraftPicked: p1AugmentId,
    p2DraftPicked: p2AugmentId,
    p1Choice: null,
    p2Choice: null,
    phase: 'choosing',
    localTurn: 'p1',
  };
}

/**
 * Transitions from the 'revealing' phase to either 'game_over',
 * the next round's 'augment_draft' (every 2 rounds: R3, R5, R7...),
 * or the next round's 'choosing' phase.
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
      reversalRounds: res.nextReversalRounds,
      matchWinner: res.matchWinner,
      phase: 'game_over',
    };
  }

  const nextRound = state.round + 1;
  const needsDraft =
    shouldDraftAugmentBeforeRound(nextRound) &&
    (res.nextP1.augments.length < AUGMENTS.length ||
      res.nextP2.augments.length < AUGMENTS.length);

  if (needsDraft) {
    return {
      ...state,
      round: nextRound,
      p1: res.nextP1,
      p2: res.nextP2,
      reversalRounds: res.nextReversalRounds,
      p1DraftChoices: rollAugmentChoices(res.nextP1.augments, nextRound, rng),
      p2DraftChoices: rollAugmentChoices(res.nextP2.augments, nextRound, rng),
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
    reversalRounds: res.nextReversalRounds,
    p1Choice: null,
    p2Choice: null,
    phase: 'choosing',
    localTurn: 'p1',
  };
}
