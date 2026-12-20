export type HandType = 'rock' | 'paper' | 'scissors';

export type AugmentTier = 'common' | 'rare' | 'epic' | 'legendary';

export type SkinId =
  | 'default'
  | 'neon_cyber'
  | 'retro_pixel'
  | 'crystal_ice'
  | 'lava_magma'
  | 'golden_gauntlet';

export type BgId =
  | 'default_cream'
  | 'blueprint_grid'
  | 'retro_stripe'
  | 'checker_duel'
  | 'comic_halftone'
  | 'casino_felt'
  | 'arctic_frost'
  | 'mint_breeze'
  | 'sunset_coral'
  | 'botanical_sage'
  | 'indigo_wave'
  | 'volcanic_ember'
  | 'golden_luxury'
  | 'matrix_code'
  | 'obsidian_royal'
  | 'midnight_neon'
  | 'cosmic_aurora'
  | 'prism_holo'
  | 'christmas_eve';

export type GameMode = 'online' | 'local' | 'random' | 'ai_random';

export type PlayerSlot = 'p1' | 'p2';

export interface XmasEventState {
  daily_dates: string[];
  win_reward_days: number;
  win_reward_dates: string[];
  today_date: string;
  today_wins: number;
}

export interface UserProfile {
  id: string;
  nickname: string;
  coins: number;
  rating: number;
  wins: number;
  losses: number;
  equipped_skin: SkinId;
  owned_skins: SkinId[];
  equipped_bg: BgId;
  owned_bgs: BgId[];
  owned_emotes: string[];
  equipped_emotes: string[];
  last_daily_bonus_at: string | null;
  stats?: Record<string, unknown>;
  daily_mission_progress?: {
    date?: string;
    progress?: Record<string, number>;
  };
  xmas_event_state?: XmasEventState;
}

export interface MatchRewardResult {
  already_claimed: boolean;
  granted_coins: number;
  daily_bonus_applied: boolean;
  rating_delta: number;
  new_coins: number;
  new_rating: number;
  new_wins?: number;
  new_losses?: number;
}

export interface AugmentDef {
  id: string;
  name: string;
  enName: string;
  tier: AugmentTier;
  icon: string;
  shortTag: string;
  description: string;
}

export interface GameSettings {
  shakeEnabled: boolean;
  hapticEnabled: boolean;
  bgmEnabled: boolean;
  volume: number; // 0 ~ 100
  defaultNickname: string;
}

export interface PlayerState {
  slot: PlayerSlot;
  name: string;
  skinId: SkinId;
  bgId?: BgId;
  rating?: number;
  hp: number;
  maxHp: number;
  augments: string[];
  stolenCounts: Record<string, number>;
  rerollsLeft: number;
  draftTimeoutCount: number;
  boredDraws: number;
  winStreak: number;
  lastHand: HandType | null;
  lastWonHand: HandType | null;
  handHistory: Record<HandType, number>;
  shieldReady: boolean;
  shieldCooldown: number;
  mjpReady: boolean;
  mjpCooldown: number;
  phoenixUsed: boolean;
  usedThief?: boolean;
  usedBloodPact?: boolean;
  usedAdrenaline?: boolean;
  usedFairPlay?: boolean;
  usedHotPotato?: boolean;
  bombTurnsLeft?: number;
  adrenalineRoundsLeft?: number;
  lostLastRound?: boolean;
  butterflyStacks?: number;
}

export interface MjpState {
  active: boolean;
  attacker: PlayerSlot;
  step: number;
  triggerSlot: PlayerSlot;
}

export interface CombatPopup {
  id: string;
  target: PlayerSlot | 'center';
  text: string;
  subtext?: string;
  variant: 'damage' | 'crit' | 'heal' | 'block' | 'reflect' | 'special';
}

export interface DamageBreakdownItem {
  icon?: string;
  label: string;
  value: string;
  accent?: 'red' | 'blue' | 'yellow' | 'green' | 'purple';
}

export interface FlashEventBanner {
  icon: string;
  title: string;
  subtitle: string;
  theme: 'gold' | 'red' | 'purple' | 'rainbow';
}

export interface RoundResolution {
  round: number;
  p1Hand: HandType;
  p2Hand: HandType;
  winner: PlayerSlot | 'draw';
  p1DamageTaken: number;
  p2DamageTaken: number;
  p1Heal: number;
  p2Heal: number;
  p1Lucky: boolean;
  p2Lucky: boolean;
  p1ShieldCapped: boolean;
  p2ShieldCapped: boolean;
  p1Phoenix: boolean;
  p2Phoenix: boolean;
  mjpTriggered: boolean;
  mjpContinued: boolean;
  mjpFinished: boolean;
  triggeredAugments: {
    p1: string[];
    p2: string[];
  };
  flashEvent: FlashEventBanner | null;
  shake: 'none' | 'light' | 'heavy';
  headline: string;
  breakdown: DamageBreakdownItem[];
  popups: CombatPopup[];
  nextP1: PlayerState;
  nextP2: PlayerState;
  nextConsecutiveDraws: number;
  nextMjpState: MjpState | null;
  nextFairPlayRoundsLeft?: number;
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
  roomToken: string;
  p1: PlayerState;
  p2: PlayerState;
  consecutiveDraws: number;
  mjpState: MjpState | null;
  fairPlayRoundsLeft?: number;
  p1Bluff: HandType | null;
  p2Bluff: HandType | null;
  draftNotice: string | null;
  p1DraftChoices: string[];
  p2DraftChoices: string[];
  p1DraftPicked: string | null;
  p2DraftPicked: string | null;
  p1Choice: HandType | null;
  p2Choice: HandType | null;
  lastResolution: RoundResolution | null;
  matchWinner: PlayerSlot | 'draw' | null;
  stageBgOwner?: PlayerSlot | null;
  forfeitLoser?: PlayerSlot | null;
  forfeitReason?: 'timeout' | 'surrender';
  sessionScore?: { p1: number; p2: number };
  localTurn: PlayerSlot;
}

// PeerJS wire protocol messages (Host = p1, Guest = p2)
export type NetMessage =
  | { type: 'HELLO'; name: string; skinId: SkinId; bgId?: BgId; rating?: number }
  | { type: 'REJOIN'; name: string; skinId: SkinId; bgId?: BgId; rating?: number }
  | { type: 'PING' }
  | { type: 'PONG' }
  | { type: 'START_MATCH'; state: MatchState }
  | { type: 'FORFEIT'; slot: PlayerSlot }
  | { type: 'SYNC_STATE'; state: MatchState }
  | { type: 'REQUEST_SYNC' }
  | { type: 'GUEST_PICK_AUGMENT'; augmentId: string; isTimeout?: boolean }
  | { type: 'GUEST_REROLL_AUGMENT' }
  | { type: 'GUEST_COMMIT_HAND'; hand: HandType }
  | { type: 'SEND_BLUFF'; slot: PlayerSlot; hand: HandType }
  | { type: 'SEND_EMOTE'; slot: PlayerSlot; emoteId: string }
  | { type: 'OPPONENT_READY'; phase: 'draft' | 'choose' }
  | { type: 'ROUND_RESOLVED'; resolution: RoundResolution; nextState: MatchState }
  | { type: 'REMATCH_READY'; slot: PlayerSlot }
  | { type: 'REMATCH_START'; state: MatchState };
