import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { normalizeSkinId } from '../data/skins';
import { MatchRewardResult, SkinId, UserProfile } from '../types/game';

function parseProfile(row: Record<string, unknown>): UserProfile {
  const ownedRaw = Array.isArray(row.owned_skins) ? (row.owned_skins as string[]) : ['default'];
  const ownedSkins = ownedRaw.map((id) => normalizeSkinId(id));
  if (!ownedSkins.includes('default')) ownedSkins.unshift('default');

  return {
    id: String(row.id),
    nickname: String(row.nickname ?? '도전자'),
    coins: Number(row.coins ?? 100),
    rating: Number(row.rating ?? 1000),
    wins: Number(row.wins ?? 0),
    losses: Number(row.losses ?? 0),
    equipped_skin: normalizeSkinId(String(row.equipped_skin ?? 'default')),
    owned_skins: Array.from(new Set(ownedSkins)),
    last_daily_bonus_at: row.last_daily_bonus_at ? String(row.last_daily_bonus_at) : null,
  };
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [needsNickname, setNeedsNickname] = useState<boolean>(false);

  const fetchProfile = useCallback(async (uid: string) => {
    if (!supabase) return null;
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (error) {
      console.error('Failed to fetch profile:', error.message);
      return null;
    }

    if (!data) {
      setProfile(null);
      setNeedsNickname(true);
      return null;
    }

    const parsed = parseProfile(data as Record<string, unknown>);
    setProfile(parsed);
    setNeedsNickname(false);
    return parsed;
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const currentUser = data.session?.user ?? null;
      setUser(currentUser);
      if (currentUser) {
        await fetchProfile(currentUser.id);
      } else {
        setProfile(null);
        setNeedsNickname(false);
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!active) return;
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        await fetchProfile(nextUser.id);
      } else {
        setProfile(null);
        setNeedsNickname(false);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const signInWithGoogle = useCallback(async (): Promise<{ error?: string }> => {
    if (!supabase) {
      return { error: 'Supabase 환경변수(VITE_SUPABASE_URL / ANON_KEY)가 설정되지 않았습니다.' };
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    if (error) return { error: error.message };
    return {};
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<{ error?: string }> => {
      if (!supabase) {
        return { error: 'Supabase 환경변수(VITE_SUPABASE_URL / ANON_KEY)가 설정되지 않았습니다.' };
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          return { error: '이메일 또는 비밀번호가 올바르지 않습니다.' };
        }
        return { error: error.message };
      }
      return {};
    },
    [],
  );

  const signUpWithEmail = useCallback(
    async (
      email: string,
      password: string,
    ): Promise<{ error?: string; needsEmailConfirm?: boolean }> => {
      if (!supabase) {
        return { error: 'Supabase 환경변수(VITE_SUPABASE_URL / ANON_KEY)가 설정되지 않았습니다.' };
      }
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) {
        if (error.message.toLowerCase().includes('already registered')) {
          return { error: '이미 가입된 이메일입니다. 로그인해 주세요.' };
        }
        return { error: error.message };
      }
      if (!data.session) {
        return { needsEmailConfirm: true };
      }
      return {};
    },
    [],
  );

  const signOut = useCallback(async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
    setProfile(null);
    setNeedsNickname(false);
  }, []);

  const createProfile = useCallback(
    async (nickname: string): Promise<{ error?: string }> => {
      if (!supabase || !user) return { error: '로그인이 필요합니다.' };
      const trimmed = nickname.trim();
      if (trimmed.length < 2 || trimmed.length > 10) {
        return { error: '닉네임은 2~10자로 입력해 주세요.' };
      }

      const { data, error } = await supabase
        .from('profiles')
        .insert({
          id: user.id,
          nickname: trimmed,
          coins: 100,
          rating: 1000,
          wins: 0,
          losses: 0,
          equipped_skin: 'default',
          owned_skins: ['default'],
        })
        .select('*')
        .single();

      if (error) {
        if (error.code === '23505') {
          return { error: '이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요.' };
        }
        return { error: error.message };
      }

      setProfile(parseProfile(data as Record<string, unknown>));
      setNeedsNickname(false);
      return {};
    },
    [user],
  );

  const buySkin = useCallback(
    async (skinId: SkinId, price: number): Promise<{ error?: string }> => {
      if (!supabase || !user) return { error: '로그인이 필요합니다.' };
      const { data, error } = await supabase.rpc('buy_skin', {
        p_skin_id: skinId,
        p_price: price,
      });

      if (error) {
        return { error: error.message };
      }

      if (data && typeof data === 'object') {
        const res = data as { coins?: number; owned_skins?: string[] };
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                coins: Number(res.coins ?? prev.coins),
                owned_skins: Array.isArray(res.owned_skins)
                  ? res.owned_skins.map((s) => normalizeSkinId(s))
                  : Array.from(new Set([...prev.owned_skins, skinId])),
              }
            : prev,
        );
      } else {
        await fetchProfile(user.id);
      }

      return {};
    },
    [user, fetchProfile],
  );

  const equipSkin = useCallback(
    async (skinId: SkinId): Promise<{ error?: string }> => {
      if (!supabase || !user || !profile) return { error: '로그인이 필요합니다.' };
      if (!profile.owned_skins.includes(skinId)) {
        return { error: '보유하지 않은 스킨입니다.' };
      }

      const { error } = await supabase
        .from('profiles')
        .update({ equipped_skin: skinId })
        .eq('id', user.id);

      if (error) return { error: error.message };
      setProfile((prev) => (prev ? { ...prev, equipped_skin: skinId } : prev));
      return {};
    },
    [user, profile],
  );

  const claimMatchReward = useCallback(
    async (
      roomToken: string,
      isWin: boolean,
      isAfkLoss: boolean,
      mode: 'random' | 'friend',
    ): Promise<MatchRewardResult | null> => {
      if (!supabase || !user || !profile) return null;

      const { data, error } = await supabase.rpc('claim_match_reward', {
        p_room_token: roomToken,
        p_is_win: isWin,
        p_is_afk_loss: isAfkLoss,
        p_mode: mode,
      });

      if (error) {
        console.error('claim_match_reward failed:', error.message);
        return null;
      }

      const result = data as MatchRewardResult;
      if (result) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                coins: Number(result.new_coins ?? prev.coins),
                rating: Number(result.new_rating ?? prev.rating),
                wins: result.new_wins !== undefined ? Number(result.new_wins) : prev.wins,
                losses: result.new_losses !== undefined ? Number(result.new_losses) : prev.losses,
              }
            : prev,
        );
      }
      return result;
    },
    [user, profile],
  );

  const deleteAccount = useCallback(async (): Promise<{ error?: string }> => {
    if (!supabase || !user) return { error: '로그인이 필요합니다.' };

    const { error } = await supabase.rpc('delete_my_account');
    if (error) {
      return { error: error.message };
    }

    try {
      await supabase.auth.signOut();
    } catch {
      // ignore if session already invalidated after user deletion
    }
    setUser(null);
    setProfile(null);
    setNeedsNickname(false);
    return {};
  }, [user]);

  return {
    user,
    profile,
    loading,
    needsNickname,
    isSupabaseConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    createProfile,
    refreshProfile: () => (user ? fetchProfile(user.id) : Promise.resolve(null)),
    buySkin,
    equipSkin,
    claimMatchReward,
    deleteAccount,
  };
}
