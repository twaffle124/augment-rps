export type HandType = 'rock' | 'paper' | 'scissors';

export type AugmentTier = 'silver' | 'gold' | 'prism';

export type GameMode = 'online' | 'local';

export type PlayerSlot = 'p1' | 'p2';

export interface AugmentDef {
  id: string;
  name: string;
  enName: string;
  tier: AugmentTier;
  icon: string;
  shortTag: string;
  description: string;
}

export interface PlayerState {
  slot: PlayerSlot;
  name: string;
  hp: number;
  maxHp: number;
  augments: string[];
  winStreak: number;
  lastHand: HandType | null;
  sealedHands: HandType[];
  pendingNextAttackBonus: number;
  shieldReady: boolean;
  shieldCooldown: number; // rounds remaining until shield refreshes
  phoenixUsed: boolean;
  reversalRoundsOwned: number; // how many rounds of reversal this player triggered
}

export interface CombatPopup {
  id: string;
  target: PlayerSlot | 'center';
  text: string;
  subtext?: string;
  variant: 'damage' | 'crit' | 'heal' | 'block' | 'reflect' | 'special';
}

export interface DamageBreakdownItem {
  label: string;
  value: string;
  accent?: 'red' | 'blue' | 'yellow' | 'green' | 'purple';
}

export interface RoundResolution {
  round: number;
  p1Hand: HandType;
  p2Hand: HandType;
  winner: PlayerSlot | 'draw';
  wasReversed: boolean;
  p1DamageTaken: number;
  p2DamageTaken: number;
  p1Heal: number;
  p2Heal: number;
  p1Crit: boolean;
  p2Crit: boolean;
  p1Blocked: boolean;
  p2Blocked: boolean;
  p1Phoenix: boolean;
  p2Phoenix: boolean;
  shake: 'none' | 'light' | 'heavy';
  headline: string;
  breakdown: DamageBreakdownItem[];
  popups: CombatPopup[];
  nextP1: PlayerState;
  nextP2: PlayerState;
  nextReversalRounds: number;
  matchWinner: PlayerSlot | 'draw' | null;
}

export type BattlePhase =
  | 'augment_draft'
  | 'local_handoff_draft'
  | 'choosing'
  | 'local_handoff_choose'
  | 'revealing'
  | 'game_over';

export interface MatchState {
  round: number;
  phase: BattlePhase;
  p1: PlayerState;
  p2: PlayerState;
  reversalRounds: number; // > 0 means RPS triangle is reversed!
  p1DraftChoices: string[];
  p2DraftChoices: string[];
  p1DraftPicked: string | null;
  p2DraftPicked: string | null;
  p1Choice: HandType | null;
  p2Choice: HandType | null;
  lastResolution: RoundResolution | null;
  matchWinner: PlayerSlot | 'draw' | null;
  // Local mode turn tracker ('p1' chooses first, then 'p2')
  localTurn: PlayerSlot;
}

// PeerJS wire protocol messages (Host = p1, Guest = p2)
export type NetMessage =
  | { type: 'HELLO'; name: string }
  | { type: 'START_MATCH'; state: MatchState }
  | { type: 'SYNC_STATE'; state: MatchState }
  | { type: 'GUEST_PICK_AUGMENT'; augmentId: string }
  | { type: 'GUEST_COMMIT_HAND'; hand: HandType }
  | { type: 'OPPONENT_READY'; phase: 'draft' | 'choose' }
  | { type: 'ROUND_RESOLVED'; resolution: RoundResolution; nextState: MatchState }
  | { type: 'REMATCH_REQUEST' }
  | { type: 'REMATCH_START'; state: MatchState };
