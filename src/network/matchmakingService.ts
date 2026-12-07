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

const QUEUE_LOCK_TTL_MS = 12_000;

export type ClaimQueueResult = 'ok' | 'already_in_queue' | 'error';

/**
 * Atomically claims a matchmaking queue slot for this account + peerId.
 * Prevents the same account from queuing concurrently on two devices/tabs.
 */
export async function claimMatchmakingQueue(
  userId: string,
  peerId: string,
  rating: number,
): Promise<ClaimQueueResult> {
  if (!supabase) return 'error';

  const { data: existing, error: selectError } = await supabase
    .from('matchmaking_queue')
    .select('peer_id, created_at')
    .eq('user_id', userId)
    .maybeSingle();

  if (selectError) {
    console.error('claimMatchmakingQueue select error:', selectError.message);
    return 'error';
  }

  if (existing) {
    const ageMs = Date.now() - new Date(existing.created_at).getTime();
    if (existing.peer_id !== peerId && ageMs < QUEUE_LOCK_TTL_MS) {
      return 'already_in_queue';
    }
    // Stale entry (e.g. crashed tab without keepalive cleanup): remove only that stale peer_id
    await supabase
      .from('matchmaking_queue')
      .delete()
      .eq('user_id', userId)
      .eq('peer_id', existing.peer_id);
  }

  const { error: insertError } = await supabase.from('matchmaking_queue').insert({
    user_id: userId,
    peer_id: peerId,
    rating,
    created_at: new Date().toISOString(),
  });

  if (insertError) {
    if (insertError.code === '23505') {
      return 'already_in_queue';
    }
    console.error('claimMatchmakingQueue insert error:', insertError.message);
    return 'error';
  }

  return 'ok';
}

export async function refreshMatchmakingQueue(
  userId: string,
  peerId: string,
  rating: number,
): Promise<boolean> {
  if (!supabase) return false;
  const { error } = await supabase
    .from('matchmaking_queue')
    .update({
      rating,
      created_at: new Date().toISOString(),
    })
    .eq('user_id', userId)
    .eq('peer_id', peerId);
  if (error) {
    console.error('refreshMatchmakingQueue error:', error.message);
    return false;
  }
  return true;
}

export async function leaveMatchmakingQueue(userId: string, peerId: string): Promise<void> {
  if (!supabase || !peerId) return;
  try {
    await supabase
      .from('matchmaking_queue')
      .delete()
      .eq('user_id', userId)
      .eq('peer_id', peerId);
  } catch {
    // ignore cleanup failures
  }
}

/**
 * Best-effort keepalive DELETE for tab close / mobile pagehide so browser does not abort cleanup.
 * Scoped to peerId so another device's active queue entry is never deleted.
 */
export function leaveMatchmakingQueueKeepalive(
  userId: string,
  peerId: string,
  accessToken?: string,
): void {
  if (!peerId) return;
  if (!supabaseUrl || !supabaseAnonKey || !accessToken) {
    void leaveMatchmakingQueue(userId, peerId);
    return;
  }
  try {
    const endpoint = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/matchmaking_queue?user_id=eq.${encodeURIComponent(userId)}&peer_id=eq.${encodeURIComponent(peerId)}`;
    void fetch(endpoint, {
      method: 'DELETE',
      keepalive: true,
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${accessToken}`,
      },
    }).catch(() => {});
  } catch {
    void leaveMatchmakingQueue(userId, peerId);
  }
}

/**
 * Finds any active player in matchmaking_queue registered within the last 20 seconds,
 * skipping any peers that already failed to connect.
 */
export async function findOpponentInQueue(
  myUserId: string,
  _myRating: number,
  excludePeerIds?: Set<string>,
): Promise<QueueEntry | null> {
  if (!supabase) return null;
  const cutoffIso = new Date(Date.now() - 20_000).toISOString();

  const { data, error } = await supabase
    .from('matchmaking_queue')
    .select('user_id, peer_id, rating, created_at')
    .neq('user_id', myUserId)
    .gte('created_at', cutoffIso)
    .order('created_at', { ascending: true })
    .limit(15);

  if (error || !data || data.length === 0) return null;

  const entries = (data as QueueEntry[]).filter(
    (entry) => !excludePeerIds || !excludePeerIds.has(entry.peer_id),
  );
  if (entries.length === 0) return null;

  return entries[0];
}
