import { useCallback, useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase, supabaseAnonKey, supabaseUrl } from '../lib/supabase';
import { normalizeSkinId } from '../data/skins';
import { normalizeBgId } from '../data/backgrounds';
import { normalizeEquippedEmotes, normalizeOwnedEmotes } from '../data/emotes';
import { isChristmasEventActive, normalizeXmasEventState } from '../data/christmasEvent';
import { BgId, MatchRewardResult, SkinId, UserProfile } from '../types/game';
import {
  DailyMissionId,
  clearPendingMissionDelta,
  getKstDateString,
  loadPendingMissionDelta,
} from '../data/dailyMissions';
import {
  AchievementId,
  clearPendingStatsDelta,
  hasPendingStatsDelta,
  loadPendingStatsDelta,
} from '../data/statsAndAchievements';

export const TERMS_CONSENT_STORAGE_KEY = 'augrps_terms_consented_v1';

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('email rate limit exceeded') || lower.includes('over_email_send_rate_limit')) {
    return '이메일 발송 한도를 초과했습니다. 잠시 후 다시 시도하거나 Google 로그인을 이용해 주세요.';
  }
  if (lower.includes('invalid login credentials')) {
    return '이메일 또는 비밀번호가 올바르지 않습니다.';
  }
  if (lower.includes('email not confirmed')) {
    return '이메일 인증이 아직 완료되지 않았습니다. 메일함의 인증 링크를 눌러주세요.';
  }
  if (lower.includes('already registered') || lower.includes('user already exists')) {
    return '이미 가입된 이메일입니다. 로그인해 주세요.';
  }
  if (lower.includes('password should be at least')) {
    return '비밀번호는 최소 6자 이상이어야 합니다.';
  }
  if (lower.includes('unable to validate email address') || lower.includes('invalid format')) {
    return '올바른 이메일 주소를 입력해 주세요.';
  }
  if (lower.includes('signup is disabled')) {
    return '현재 신규 회원가입이 비활성화되어 있습니다.';
  }
  if (lower.includes('unsupported provider') || lower.includes('provider is not enabled')) {
    return '해당 소셜 로그인이 아직 서버에서 활성화되지 않았습니다.';
  }
  if (lower.includes('access_denied')) {
    return '소셜 로그인이 취소되었습니다.';
  }
  if (lower.includes('claim_achievement') && lower.includes('schema cache')) {
    return '서버 DB에 업적 함수가 아직 반영되지 않았습니다. Supabase SQL Editor에서 최신 SQL을 실행해 주세요.';
  }
  if (lower.includes('redeem_coupon') && lower.includes('schema cache')) {
    return '서버 DB에 쿠폰 함수가 아직 반영되지 않았습니다. Supabase SQL Editor에서 최신 SQL을 실행해 주세요.';
  }
  return message;
}

function parseProfile(row: Record<string, unknown>): UserProfile {
  const ownedRaw = Array.isArray(row.owned_skins) ? (row.owned_skins as string[]) : ['default'];
  const ownedSkins = ownedRaw.map((id) => normalizeSkinId(id));
  if (!ownedSkins.includes('default')) ownedSkins.unshift('default');

  const ownedBgsRaw = Array.isArray(row.owned_bgs)
    ? (row.owned_bgs as string[])
    : ['default_cream'];
  const ownedBgs = ownedBgsRaw.map((id) => normalizeBgId(id));
  if (!ownedBgs.includes('default_cream')) ownedBgs.unshift('default_cream');

  const ownedEmotes = normalizeOwnedEmotes(row.owned_emotes);
  const equippedEmotes = normalizeEquippedEmotes(row.equipped_emotes, ownedEmotes);

  return {
    id: String(row.id),
    nickname: String(row.nickname ?? '도전자'),
    coins: Number(row.coins ?? 100),
    rating: Number(row.rating ?? 0),
    wins: Number(row.wins ?? 0),
    losses: Number(row.losses ?? 0),
    equipped_skin: normalizeSkinId(String(row.equipped_skin ?? 'default')),
    owned_skins: Array.from(new Set(ownedSkins)),
    equipped_bg: normalizeBgId(String(row.equipped_bg ?? 'default_cream')),
    owned_bgs: Array.from(new Set(ownedBgs)),
    owned_emotes: ownedEmotes,
    equipped_emotes: equippedEmotes,
    last_daily_bonus_at: row.last_daily_bonus_at ? String(row.last_daily_bonus_at) : null,
    stats:
      row.stats && typeof row.stats === 'object'
        ? (row.stats as Record<string, unknown>)
        : undefined,
    daily_mission_progress:
      row.daily_mission_progress && typeof row.daily_mission_progress === 'object'
        ? (row.daily_mission_progress as { date?: string; progress?: Record<string, number> })
        : undefined,
    xmas_event_state: normalizeXmasEventState(row.xmas_event_state),
  };
}

function consumeOAuthUrlError(): string | null {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const rawError =
      searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      searchParams.get('error') ||
      hashParams.get('error');

    if (!rawError) return null;

    // Clean OAuth error params from URL while preserving ?room= if present
    searchParams.delete('error');
    searchParams.delete('error_code');
    searchParams.delete('error_description');
    const nextSearch = searchParams.toString();
    const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
    window.history.replaceState({}, '', cleanUrl);
    return translateAuthError(decodeURIComponent(rawError.replace(/\+/g, ' ')));
  } catch {
    return null;
  }
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);
  const [needsNickname, setNeedsNickname] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [oauthError, setOauthError] = useState<string | null>(() => consumeOAuthUrlError());
  const [passwordRecoveryOpen, setPasswordRecoveryOpen] = useState<boolean>(false);

  const fetchProfile = useCallback(async (uid: string) => {
    if (!supabase) return null;
    setProfileError(null);
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', uid)
      .maybeSingle();

    if (error) {
      console.error('Failed to fetch profile:', error.message);
      setProfileError(error.message);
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

    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setUser(data.session?.user ?? null);
      setAccessToken(data.session?.access_token ?? null);
      setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      setUser(session?.user ?? null);
      setAccessToken(session?.access_token ?? null);
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryOpen(true);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      setNeedsNickname(false);
      setProfileError(null);
      return;
    }
    void fetchProfile(user.id);
  }, [user, fetchProfile]);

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
    if (error) return { error: translateAuthError(error.message) };
    return {};
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<{ error?: string }> => {
      if (!supabase) {
        return { error: 'Supabase 환경변수(VITE_SUPABASE_URL / ANON_KEY)가 설정되지 않았습니다.' };
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        return { error: translateAuthError(error.message) };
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
        return { error: translateAuthError(error.message) };
      }
      // Supabase returns an empty identities array instead of an error when email is already registered
      // while email confirmation is enabled.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return { error: '이미 가입된 이메일입니다. 로그인해 주세요.' };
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
    try {
      sessionStorage.removeItem(TERMS_CONSENT_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    await supabase.auth.signOut();
    setUser(null);
    setAccessToken(null);
    setProfile(null);
    setNeedsNickname(false);
    setProfileError(null);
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
          rating: 0,
          wins: 0,
          losses: 0,
          equipped_skin: 'default',
          owned_skins: ['default'],
          equipped_bg: 'default_cream',
          owned_bgs: ['default_cream'],
        })
        .select('*')
        .single();

      if (error) {
        if (error.code === '23505') {
          if (error.message.includes('profiles_pkey')) {
            await fetchProfile(user.id);
            return {};
          }
          return { error: '이미 사용 중인 닉네임입니다. 다른 닉네임을 입력해 주세요.' };
        }
        return { error: translateAuthError(error.message) };
      }

      setProfile(parseProfile(data as Record<string, unknown>));
      setNeedsNickname(false);
      setProfileError(null);
      return {};
    },
    [user, fetchProfile],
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
      if (!supabase || !user) return { error: '로그인이 필요합니다.' };

      const { error } = await supabase
        .from('profiles')
        .update({ equipped_skin: skinId })
        .eq('id', user.id);

      if (error) return { error: translateAuthError(error.message) };
      setProfile((prev) => (prev ? { ...prev, equipped_skin: skinId } : prev));
      return {};
    },
    [user],
  );

  const buyBg = useCallback(
    async (bgId: BgId, price: number): Promise<{ error?: string }> => {
      if (!supabase || !user) return { error: '로그인이 필요합니다.' };
      const { data, error } = await supabase.rpc('buy_bg', {
        p_bg_id: bgId,
        p_price: price,
      });

      if (error) {
        return { error: error.message };
      }

      if (data && typeof data === 'object') {
        const res = data as { coins?: number; owned_bgs?: string[] };
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                coins: Number(res.coins ?? prev.coins),
                owned_bgs: Array.isArray(res.owned_bgs)
                  ? res.owned_bgs.map((b) => normalizeBgId(b))
                  : Array.from(new Set([...prev.owned_bgs, bgId])),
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

  const equipBg = useCallback(
    async (bgId: BgId): Promise<{ error?: string }> => {
      if (!supabase || !user) return { error: '로그인이 필요합니다.' };

      const { error } = await supabase
        .from('profiles')
        .update({ equipped_bg: bgId })
        .eq('id', user.id);

      if (error) return { error: translateAuthError(error.message) };
      setProfile((prev) => (prev ? { ...prev, equipped_bg: bgId } : prev));
      return {};
    },
    [user],
  );

  const buyEmote = useCallback(
    async (emoteId: string, price: number): Promise<{ error?: string }> => {
      if (!supabase || !user) return { error: '로그인이 필요합니다.' };
      const { data, error } = await supabase.rpc('buy_emote', {
        p_emote_id: emoteId,
        p_price: price,
      });

      if (error) {
        return { error: error.message };
      }

      if (data && typeof data === 'object') {
        const res = data as { coins?: number; owned_emotes?: string[] };
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                coins: Number(res.coins ?? prev.coins),
                owned_emotes: Array.isArray(res.owned_emotes)
                  ? normalizeOwnedEmotes(res.owned_emotes)
                  : normalizeOwnedEmotes([...prev.owned_emotes, emoteId]),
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

  const equipEmotes = useCallback(
    async (nextEquipped: string[]): Promise<{ error?: string }> => {
      if (!supabase || !user) return { error: '로그인이 필요합니다.' };

      const normalized = normalizeEquippedEmotes(
        nextEquipped,
        profile?.owned_emotes ?? normalizeOwnedEmotes(),
      );

      const { error } = await supabase
        .from('profiles')
        .update({ equipped_emotes: normalized })
        .eq('id', user.id);

      if (error) return { error: translateAuthError(error.message) };
      setProfile((prev) => (prev ? { ...prev, equipped_emotes: normalized } : prev));
      return {};
    },
    [user, profile?.owned_emotes],
  );

  const claimMatchReward = useCallback(
    async (
      roomToken: string,
      isWin: boolean,
      isAfkLoss: boolean,
      mode: 'random' | 'friend',
      isDraw = false,
    ): Promise<MatchRewardResult | null> => {
      if (!supabase || !user || !profile) return null;

      const { data, error } = await supabase.rpc('claim_match_reward', {
        p_room_token: roomToken,
        p_is_win: isWin,
        p_is_afk_loss: isAfkLoss,
        p_mode: mode,
        p_is_draw: isDraw,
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
        if (isWin && !isDraw && mode === 'random' && isChristmasEventActive()) {
          void fetchProfile(user.id);
        }
      }
      return result;
    },
    [user, profile, fetchProfile],
  );

  const claimXmasDaily = useCallback(async (): Promise<{ error?: string }> => {
    if (!supabase || !user || !profile) return { error: '로그인이 필요합니다.' };
    const { data, error } = await supabase.rpc('claim_xmas_daily');
    if (error) return { error: translateAuthError(error.message) };
    if (data && typeof data === 'object') {
      const payload = data as { coins?: number; xmas_event_state?: unknown };
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              coins: payload.coins !== undefined ? Number(payload.coins) : prev.coins,
              xmas_event_state: normalizeXmasEventState(payload.xmas_event_state),
            }
          : prev,
      );
    }
    return {};
  }, [user, profile]);

  const claimXmasWinReward = useCallback(async (): Promise<{
    error?: string;
    claimedDay?: number;
  }> => {
    if (!supabase || !user || !profile) return { error: '로그인이 필요합니다.' };
    const { data, error } = await supabase.rpc('claim_xmas_win_reward');
    if (error) return { error: translateAuthError(error.message) };
    if (data && typeof data === 'object') {
      const payload = data as {
        claimed_day?: number;
        coins?: number;
        owned_emotes?: unknown;
        owned_bgs?: unknown;
        xmas_event_state?: unknown;
      };
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              coins: payload.coins !== undefined ? Number(payload.coins) : prev.coins,
              owned_emotes: payload.owned_emotes
                ? normalizeOwnedEmotes(payload.owned_emotes)
                : prev.owned_emotes,
              owned_bgs: Array.isArray(payload.owned_bgs)
                ? Array.from(new Set(payload.owned_bgs.map((id) => normalizeBgId(String(id)))))
                : prev.owned_bgs,
              xmas_event_state: normalizeXmasEventState(payload.xmas_event_state),
            }
          : prev,
      );
      return { claimedDay: payload.claimed_day };
    }
    return {};
  }, [user, profile]);

  const claimDailyMission = useCallback(
    async (
      missionDate: string,
      missionId: DailyMissionId,
      reward: number,
    ): Promise<{ error?: string }> => {
      if (!supabase || !user || !profile) return { error: '로그인이 필요합니다.' };

      const { data, error } = await supabase.rpc('claim_daily_mission', {
        p_mission_date: missionDate,
        p_mission_id: missionId,
        p_reward: reward,
      });

      if (error) {
        return { error: translateAuthError(error.message) };
      }

      if (data && typeof data === 'object') {
        const res = data as { new_coins?: number };
        if (res.new_coins !== undefined) {
          setProfile((prev) => (prev ? { ...prev, coins: Number(res.new_coins) } : prev));
        }
      }
      return {};
    },
    [user, profile],
  );

  const fetchClaimedMissionsToday = useCallback(async (): Promise<string[]> => {
    if (!supabase || !user) return [];
    const today = getKstDateString();
    const { data, error } = await supabase
      .from('daily_mission_claims')
      .select('mission_id')
      .eq('user_id', user.id)
      .eq('mission_date', today);
    if (error || !data) return [];
    return (data as Array<{ mission_id: string }>).map((r) => r.mission_id);
  }, [user]);

  const claimAchievement = useCallback(
    async (achievementId: AchievementId): Promise<{ error?: string }> => {
      if (!supabase || !user || !profile) return { error: '로그인이 필요합니다.' };

      const { data, error } = await supabase.rpc('claim_achievement', {
        p_achievement_id: achievementId,
      });

      if (error) {
        return { error: translateAuthError(error.message) };
      }

      if (data && typeof data === 'object') {
        const res = data as { new_coins?: number };
        if (res.new_coins !== undefined) {
          setProfile((prev) => (prev ? { ...prev, coins: Number(res.new_coins) } : prev));
        }
      }
      return {};
    },
    [user, profile],
  );

  const fetchClaimedAchievements = useCallback(async (): Promise<string[]> => {
    if (!supabase || !user) return [];
    const { data, error } = await supabase
      .from('achievement_claims')
      .select('achievement_id')
      .eq('user_id', user.id);
    if (error || !data) return [];
    return (data as Array<{ achievement_id: string }>).map((r) => r.achievement_id);
  }, [user]);

  const syncPlayerProgress = useCallback(async (): Promise<{
    stats?: Record<string, unknown>;
    daily_mission_progress?: { date?: string; progress?: Record<string, number> };
  } | null> => {
    if (!supabase || !user) return null;
    const statsDelta = loadPendingStatsDelta();
    const missionDelta = loadPendingMissionDelta();
    const hasStats = hasPendingStatsDelta(statsDelta);
    const hasMissions = Object.values(missionDelta.progress).some((v) => Number(v ?? 0) > 0);
    if (!hasStats && !hasMissions) return null;

    const { data, error } = await supabase.rpc('sync_player_progress', {
      p_stats_delta: hasStats ? statsDelta : {},
      p_mission_delta: hasMissions ? missionDelta.progress : {},
      p_mission_date: missionDelta.date,
    });

    if (error || !data || typeof data !== 'object') {
      return null;
    }

    if (hasStats) clearPendingStatsDelta(statsDelta);
    if (hasMissions) clearPendingMissionDelta(missionDelta);

    const payload = data as {
      stats?: Record<string, unknown>;
      daily_mission_progress?: { date?: string; progress?: Record<string, number> };
    };
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            stats: payload.stats ?? prev.stats,
            daily_mission_progress:
              payload.daily_mission_progress ?? prev.daily_mission_progress,
          }
        : prev,
    );
    return payload;
  }, [user]);

  const syncPlayerProgressKeepalive = useCallback(() => {
    if (!user || !accessToken || !supabaseUrl || !supabaseAnonKey) return;
    const statsDelta = loadPendingStatsDelta();
    const missionDelta = loadPendingMissionDelta();
    const hasStats = hasPendingStatsDelta(statsDelta);
    const hasMissions = Object.values(missionDelta.progress).some((v) => Number(v ?? 0) > 0);
    if (!hasStats && !hasMissions) return;

    try {
      const endpoint = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/sync_player_progress`;
      void fetch(endpoint, {
        method: 'POST',
        keepalive: true,
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          p_stats_delta: hasStats ? statsDelta : {},
          p_mission_delta: hasMissions ? missionDelta.progress : {},
          p_mission_date: missionDelta.date,
        }),
      })
        .then((res) => {
          if (res.ok) {
            if (hasStats) clearPendingStatsDelta(statsDelta);
            if (hasMissions) clearPendingMissionDelta(missionDelta);
          }
        })
        .catch(() => {});
    } catch {
      // ignore unload errors
    }
  }, [user, accessToken]);

  const claimMatchRewardKeepalive = useCallback(
    (
      roomToken: string,
      isWin: boolean,
      isAfkLoss: boolean,
      mode: 'random' | 'friend',
      isDraw = false,
    ) => {
      if (!user || !accessToken || !supabaseUrl || !supabaseAnonKey) return;
      try {
        const endpoint = `${supabaseUrl.replace(/\/$/, '')}/rest/v1/rpc/claim_match_reward`;
        void fetch(endpoint, {
          method: 'POST',
          keepalive: true,
          headers: {
            apikey: supabaseAnonKey,
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            p_room_token: roomToken,
            p_is_win: isWin,
            p_is_afk_loss: isAfkLoss,
            p_mode: mode,
            p_is_draw: isDraw,
          }),
        }).catch(() => {});
      } catch {
        // ignore unload errors
      }
    },
    [user, accessToken],
  );

  const redeemCoupon = useCallback(
    async (code: string): Promise<{ error?: string; grantedCoins?: number }> => {
      if (!supabase || !user || !profile) return { error: '로그인 후 쿠폰을 등록할 수 있습니다.' };
      const trimmed = code.trim();
      if (trimmed.length < 2) {
        return { error: '쿠폰 코드를 입력해 주세요.' };
      }

      const { data, error } = await supabase.rpc('redeem_coupon', {
        p_code: trimmed,
      });

      if (error) {
        return { error: translateAuthError(error.message) };
      }

      if (data && typeof data === 'object') {
        const res = data as { granted_coins?: number; new_coins?: number };
        if (res.new_coins !== undefined) {
          setProfile((prev) => (prev ? { ...prev, coins: Number(res.new_coins) } : prev));
        }
        return { grantedCoins: Number(res.granted_coins ?? 0) };
      }
      return {};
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
      sessionStorage.removeItem(TERMS_CONSENT_STORAGE_KEY);
      await supabase.auth.signOut({ scope: 'local' });
    } catch {
      // ignore if session already invalidated after user deletion
    }
    setUser(null);
    setAccessToken(null);
    setProfile(null);
    setNeedsNickname(false);
    setProfileError(null);
    return {};
  }, [user]);

  const refreshProfile = useCallback(
    () => (user ? fetchProfile(user.id) : Promise.resolve(null)),
    [user, fetchProfile],
  );

  const resetPassword = useCallback(async (email: string): Promise<{ error?: string }> => {
    if (!supabase) return { error: 'Supabase가 설정되지 않았습니다.' };
    const trimmed = email.trim();
    if (!trimmed) return { error: '이메일 주소를 입력해 주세요.' };
    const { error } = await supabase.auth.resetPasswordForEmail(trimmed, {
      redirectTo: window.location.origin,
    });
    if (error) return { error: translateAuthError(error.message) };
    return {};
  }, []);

  const updatePassword = useCallback(async (newPassword: string): Promise<{ error?: string }> => {
    if (!supabase) return { error: 'Supabase가 설정되지 않았습니다.' };
    if (newPassword.length < 6) return { error: '비밀번호는 최소 6자 이상이어야 합니다.' };
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { error: translateAuthError(error.message) };
    setPasswordRecoveryOpen(false);
    return {};
  }, []);

  const closePasswordRecovery = useCallback(() => setPasswordRecoveryOpen(false), []);

  const openNicknameSetup = useCallback(() => setNeedsNickname(true), []);
  const clearOAuthError = useCallback(() => setOauthError(null), []);

  return {
    user,
    accessToken,
    profile,
    loading,
    needsNickname,
    profileError,
    oauthError,
    passwordRecoveryOpen,
    isSupabaseConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    resetPassword,
    updatePassword,
    closePasswordRecovery,
    signOut,
    createProfile,
    refreshProfile,
    openNicknameSetup,
    clearOAuthError,
    buySkin,
    equipSkin,
    buyBg,
    equipBg,
    buyEmote,
    equipEmotes,
    claimMatchReward,
    claimMatchRewardKeepalive,
    claimDailyMission,
    fetchClaimedMissionsToday,
    claimAchievement,
    fetchClaimedAchievements,
    syncPlayerProgress,
    syncPlayerProgressKeepalive,
    redeemCoupon,
    claimXmasDaily,
    claimXmasWinReward,
    deleteAccount,
  };
}
