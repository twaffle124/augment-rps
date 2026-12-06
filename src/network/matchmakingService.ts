import { supabase } from '../lib/supabase';

export interface QueueEntry {
  user_id: string;
  peer_id: string;
  rating: number;
  created_at: string;
}

export function generateMatchmakingPeerId(userId: string): string {
  const short = userId.replace(/-/g, '').slice(0, 8);
  const rand = Math.random().toString(36).slice(2, 7);
  return `augrps-mm-${short}-${rand}`;
}

export async function upsertMatchmakingQueue(
  userId: string,
  peerId: string,
  rating: number,
): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase.from('matchmaking_queue').upsert(
    {
      user_id: userId,
      peer_id: peerId,
      rating,
      created_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' },
  );
  if (error) {
    console.error('upsertMatchmakingQueue error:', error.message);
    return false;
  }
  return true;
}

export async function leaveMatchmakingQueue(userId: string): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.from('matchmaking_queue').delete().eq('user_id', userId);
  } catch {
    // ignore cleanup failures
  }
}

/**
 * Finds another active player in matchmaking_queue registered within the last 20 seconds,
 * preferring the closest rating to `myRating`.
 */
export async function findOpponentInQueue(
  myUserId: string,
  myRating: number,
): Promise<QueueEntry | null> {
  if (!supabase) return null;
  const cutoffIso = new Date(Date.now() - 20_000).toISOString();

  const { data, error } = await supabase
    .from('matchmaking_queue')
    .select('user_id, peer_id, rating, created_at')
    .neq('user_id', myUserId)
    .gte('created_at', cutoffIso)
    .order('created_at', { ascending: false })
    .limit(10);

  if (error || !data || data.length === 0) return null;

  const entries = data as QueueEntry[];
  entries.sort((a, b) => Math.abs(a.rating - myRating) - Math.abs(b.rating - myRating));
  return entries[0];
}
