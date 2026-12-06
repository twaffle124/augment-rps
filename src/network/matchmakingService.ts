import { supabase, supabaseAnonKey, supabaseUrl } from '../lib/supabase';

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
 * Best-effort keepalive DELETE for tab close / mobile pagehide so browser does not abort cleanup.
 */
export function leaveMatchmakingQueueKeepalive(userId: string, accessToken?: string): void {
  if (!supabaseUrl || !supabaseAnonKey || !accessToken) {
    void leaveMatchmakingQueue(userId);
    return;
  }
  try {
    const endpoint = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/matchmaking_queue?user_id=eq.${encodeURIComponent(userId)}`;
    void fetch(endpoint, {
      method: 'DELETE',
      keepalive: true,
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    }).catch(() => {});
  } catch {
    void leaveMatchmakingQueue(userId);
  }
}

/**
 * Finds another active player in matchmaking_queue registered within the last 20 seconds,
 * skipping any peers that already failed to connect, and preferring the closest rating.
 */
export async function findOpponentInQueue(
  myUserId: string,
  myRating: number,
  excludePeerIds?: Set<string>,
): Promise<QueueEntry | null> {
  if (!supabase) return null;
  const cutoffIso = new Date(Date.now() - 20_000).toISOString();

  const { data, error } = await supabase
    .from('matchmaking_queue')
    .select('user_id, peer_id, rating, created_at')
    .neq('user_id', myUserId)
    .gte('created_at', cutoffIso)
    .order('created_at', { ascending: false })
    .limit(15);

  if (error || !data || data.length === 0) return null;

  const entries = (data as QueueEntry[]).filter(
    (entry) => !excludePeerIds || !excludePeerIds.has(entry.peer_id),
  );
  if (entries.length === 0) return null;

  entries.sort((a, b) => Math.abs(a.rating - myRating) - Math.abs(b.rating - myRating));
  return entries[0];
}
