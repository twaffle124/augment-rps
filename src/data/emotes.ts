import { getKstDateString } from './dailyMissions';

export interface EmoteDef {
  id: string;
  emoji: string;
  label: string;
  price: number;
  isDefault?: boolean;
  isEvent?: boolean;
}

export const EMOTE_PRICE = 200;
export const MAX_EQUIPPED_EMOTES = 4;

export const DEFAULT_EMOTE_IDS: string[] = [
  'thumbs_up',
  'laugh',
  'shock',
  'angry',
];

export const EMOTES: EmoteDef[] = [
  // Default free 4
  { id: 'thumbs_up', emoji: '👍', label: '굿', price: 0, isDefault: true },
  { id: 'laugh', emoji: '😂', label: '웃음', price: 0, isDefault: true },
  { id: 'shock', emoji: '😱', label: '깜짝', price: 0, isDefault: true },
  { id: 'angry', emoji: '😤', label: '분노', price: 0, isDefault: true },

  // Daily rotating shop pool (26 purchasable, unified price 200)
  { id: 'cool', emoji: '😎', label: '여유', price: EMOTE_PRICE },
  { id: 'thinking', emoji: '🤔', label: '고민', price: EMOTE_PRICE },
  { id: 'pray', emoji: '🙏', label: '제발', price: EMOTE_PRICE },
  { id: 'fire', emoji: '🔥', label: '열정', price: EMOTE_PRICE },
  { id: 'skull', emoji: '💀', label: '망함', price: EMOTE_PRICE },
  { id: 'crown', emoji: '👑', label: '왕좌', price: EMOTE_PRICE },
  { id: 'salute', emoji: '🫡', label: '경례', price: EMOTE_PRICE },
  { id: 'party', emoji: '🥳', label: '축하', price: EMOTE_PRICE },
  { id: 'cry', emoji: '😭', label: '오열', price: EMOTE_PRICE },
  { id: 'devil', emoji: '😈', label: '도발', price: EMOTE_PRICE },
  { id: 'clown', emoji: '🤡', label: '광대', price: EMOTE_PRICE },
  { id: 'heart_hands', emoji: '🫶', label: '하트', price: EMOTE_PRICE },
  { id: 'melting', emoji: '🫠', label: '녹음', price: EMOTE_PRICE },
  { id: 'eyes', emoji: '👀', label: '관찰', price: EMOTE_PRICE },
  { id: 'mind_blown', emoji: '🤯', label: '충격', price: EMOTE_PRICE },
  { id: 'nails', emoji: '💅', label: '도도', price: EMOTE_PRICE },
  { id: 'sleep', emoji: '😴', label: '졸림', price: EMOTE_PRICE },
  { id: 'money', emoji: '🤑', label: '머니', price: EMOTE_PRICE },
  { id: 'pleading', emoji: '🥹', label: '감동', price: EMOTE_PRICE },
  { id: 'zipper', emoji: '🤐', label: '비밀', price: EMOTE_PRICE },
  { id: 'peek', emoji: '🫣', label: '빼꼼', price: EMOTE_PRICE },
  { id: 'clap', emoji: '👏', label: '박수', price: EMOTE_PRICE },
  { id: 'victory', emoji: '✌️', label: '브이', price: EMOTE_PRICE },
  { id: 'crossed', emoji: '🤞', label: '행운', price: EMOTE_PRICE },
  { id: 'bomb', emoji: '💣', label: '폭탄', price: EMOTE_PRICE },
  { id: 'cold', emoji: '🥶', label: '덜덜', price: EMOTE_PRICE },

  // Christmas 2026 event-exclusive emotes
  { id: 'xmas_snowflake', emoji: '❄️', label: '눈송이', price: 0, isEvent: true },
  { id: 'xmas_santa', emoji: '🎅', label: '산타', price: 0, isEvent: true },
  { id: 'xmas_tree', emoji: '🎄', label: '트리', price: 0, isEvent: true },
  { id: 'xmas_snowman', emoji: '⛄', label: '눈사람', price: 0, isEvent: true },
];

export const EMOTE_MAP: Record<string, EmoteDef> = Object.fromEntries(
  EMOTES.map((e) => [e.id, e]),
);

export const PURCHASABLE_EMOTES: EmoteDef[] = EMOTES.filter(
  (e) => e.price > 0 && !e.isEvent,
);

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns 3 deterministic random purchasable emojis for the given KST date. */
export function getDailyShopEmotes(kstDate: string = getKstDateString()): EmoteDef[] {
  const rng = mulberry32(hashString(`emote_shop:${kstDate}`));
  const pool = [...PURCHASABLE_EMOTES];
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3);
}

export function normalizeOwnedEmotes(raw?: unknown): string[] {
  const valid = Array.isArray(raw)
    ? raw.map((id) => String(id)).filter((id) => id in EMOTE_MAP)
    : [];
  return Array.from(new Set([...DEFAULT_EMOTE_IDS, ...valid]));
}

export function normalizeEquippedEmotes(raw: unknown, ownedEmotes: string[]): string[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_EMOTE_IDS];
  }
  const ownedSet = new Set(ownedEmotes);
  const valid = raw.map((id) => String(id)).filter((id) => ownedSet.has(id));
  return Array.from(new Set(valid)).slice(0, MAX_EQUIPPED_EMOTES);
}
