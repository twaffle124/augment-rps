-- ============================================================
-- Augmented RPS (증강 가위바위보) Supabase Schema & Security RPCs
-- Run this script in your Supabase project's SQL Editor.
-- ============================================================

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname text UNIQUE NOT NULL CHECK (char_length(nickname) BETWEEN 2 AND 10),
  coins int4 NOT NULL DEFAULT 100 CHECK (coins >= 0),
  rating int4 NOT NULL DEFAULT 1000 CHECK (rating >= 0),
  wins int4 NOT NULL DEFAULT 0 CHECK (wins >= 0),
  losses int4 NOT NULL DEFAULT 0 CHECK (losses >= 0),
  equipped_skin text NOT NULL DEFAULT 'default',
  owned_skins text[] NOT NULL DEFAULT ARRAY['default']::text[],
  last_daily_bonus_at date NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. MATCHMAKING QUEUE TABLE
CREATE TABLE IF NOT EXISTS public.matchmaking_queue (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  peer_id text NOT NULL,
  rating int4 NOT NULL DEFAULT 1000,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_matchmaking_queue_created_at
  ON public.matchmaking_queue (created_at DESC);

-- 3. MATCH HISTORY TABLE
CREATE TABLE IF NOT EXISTS public.match_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_token text UNIQUE NOT NULL,
  winner_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  loser_id uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  reward_coins int4 NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matchmaking_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_history ENABLE ROW LEVEL SECURITY;

-- Profiles policies
DROP POLICY IF EXISTS "profiles_select_all" ON public.profiles;
CREATE POLICY "profiles_select_all"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Matchmaking queue policies
DROP POLICY IF EXISTS "queue_select_auth" ON public.matchmaking_queue;
CREATE POLICY "queue_select_auth"
  ON public.matchmaking_queue FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "queue_insert_own" ON public.matchmaking_queue;
CREATE POLICY "queue_insert_own"
  ON public.matchmaking_queue FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "queue_update_own" ON public.matchmaking_queue;
CREATE POLICY "queue_update_own"
  ON public.matchmaking_queue FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "queue_delete_own" ON public.matchmaking_queue;
CREATE POLICY "queue_delete_own"
  ON public.matchmaking_queue FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

-- Match history policies (read own matches; writes go through SECURITY DEFINER RPC)
DROP POLICY IF EXISTS "history_select_own" ON public.match_history;
CREATE POLICY "history_select_own"
  ON public.match_history FOR SELECT
  TO authenticated
  USING (auth.uid() = winner_id OR auth.uid() = loser_id);

-- ============================================================
-- SECURITY RPC 1: claim_match_reward
-- ============================================================
CREATE OR REPLACE FUNCTION public.claim_match_reward(
  p_room_token text,
  p_is_win boolean,
  p_is_afk_loss boolean,
  p_mode text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_claim_token text;
  v_today date := (now() AT TIME ZONE 'Asia/Seoul')::date;
  v_coins_reward int4 := 0;
  v_daily_bonus boolean := false;
  v_rating_delta int4 := 0;
  v_new_coins int4;
  v_new_rating int4;
  v_new_wins int4;
  v_new_losses int4;
  v_next_daily_date date;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  IF p_room_token IS NULL OR length(trim(p_room_token)) < 4 THEN
    RAISE EXCEPTION 'Invalid room token';
  END IF;

  -- Per-player unique token prevents duplicate claims while allowing both players in a 1v1 match to claim
  v_claim_token := trim(p_room_token) || ':' || v_uid::text;

  IF EXISTS (SELECT 1 FROM public.match_history WHERE room_token = v_claim_token) THEN
    SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
    RETURN jsonb_build_object(
      'already_claimed', true,
      'granted_coins', 0,
      'daily_bonus_applied', false,
      'rating_delta', 0,
      'new_coins', COALESCE(v_profile.coins, 0),
      'new_rating', COALESCE(v_profile.rating, 1000)
    );
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  v_next_daily_date := v_profile.last_daily_bonus_at;
  v_new_wins := v_profile.wins;
  v_new_losses := v_profile.losses;

  IF p_mode = 'random' THEN
    IF p_is_win THEN
      v_coins_reward := 30;
      v_rating_delta := 20;
      v_new_wins := v_profile.wins + 1;
      IF v_profile.last_daily_bonus_at IS DISTINCT FROM v_today THEN
        v_coins_reward := v_coins_reward + 50;
        v_daily_bonus := true;
        v_next_daily_date := v_today;
      END IF;
    ELSE
      IF p_is_afk_loss THEN
        v_coins_reward := 0;
      ELSE
        v_coins_reward := 10;
      END IF;
      v_rating_delta := -15;
      v_new_losses := v_profile.losses + 1;
    END IF;
  ELSIF p_mode = 'friend' THEN
    IF p_is_win THEN
      v_coins_reward := 10;
    ELSE
      v_coins_reward := 0;
    END IF;
    v_rating_delta := 0;
  ELSE
    RAISE EXCEPTION 'Unsupported match mode: %', p_mode;
  END IF;

  v_new_coins := GREATEST(0, v_profile.coins + v_coins_reward);
  v_new_rating := GREATEST(0, v_profile.rating + v_rating_delta);

  INSERT INTO public.match_history (room_token, winner_id, loser_id, reward_coins)
  VALUES (
    v_claim_token,
    CASE WHEN p_is_win THEN v_uid ELSE NULL END,
    CASE WHEN p_is_win THEN NULL ELSE v_uid END,
    v_coins_reward
  );

  UPDATE public.profiles
  SET
    coins = v_new_coins,
    rating = v_new_rating,
    wins = v_new_wins,
    losses = v_new_losses,
    last_daily_bonus_at = v_next_daily_date
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'already_claimed', false,
    'granted_coins', v_coins_reward,
    'daily_bonus_applied', v_daily_bonus,
    'rating_delta', v_rating_delta,
    'new_coins', v_new_coins,
    'new_rating', v_new_rating,
    'new_wins', v_new_wins,
    'new_losses', v_new_losses
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_match_reward(text, boolean, boolean, text) TO authenticated;

-- ============================================================
-- SECURITY RPC 2: buy_skin
-- ============================================================
CREATE OR REPLACE FUNCTION public.buy_skin(
  p_skin_id text,
  p_price int4
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_expected_price int4;
  v_new_coins int4;
  v_new_skins text[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  -- Server-side skin catalog price validation
  v_expected_price := CASE p_skin_id
    WHEN 'neon_cyber' THEN 300
    WHEN 'retro_pixel' THEN 300
    WHEN 'crystal_ice' THEN 700
    WHEN 'lava_magma' THEN 700
    WHEN 'golden_gauntlet' THEN 1500
    ELSE NULL
  END;

  IF v_expected_price IS NULL THEN
    RAISE EXCEPTION 'Invalid skin id: %', p_skin_id;
  END IF;

  IF p_price IS NULL OR p_price <> v_expected_price THEN
    RAISE EXCEPTION 'Skin price mismatch';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF p_skin_id = ANY(v_profile.owned_skins) THEN
    RAISE EXCEPTION '이미 보유 중인 스킨입니다.';
  END IF;

  IF v_profile.coins < v_expected_price THEN
    RAISE EXCEPTION '보유 코인이 부족합니다.';
  END IF;

  v_new_coins := v_profile.coins - v_expected_price;
  v_new_skins := array_append(v_profile.owned_skins, p_skin_id);

  UPDATE public.profiles
  SET
    coins = v_new_coins,
    owned_skins = v_new_skins
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'coins', v_new_coins,
    'owned_skins', v_new_skins
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.buy_skin(text, int4) TO authenticated;

-- ============================================================
-- SECURITY RPC 3: delete_my_account (회원 탈퇴)
-- ============================================================
CREATE OR REPLACE FUNCTION public.delete_my_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  DELETE FROM public.matchmaking_queue WHERE user_id = v_uid;
  DELETE FROM public.profiles WHERE id = v_uid;
  DELETE FROM auth.users WHERE id = v_uid;
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_my_account() TO authenticated;

-- ============================================================
-- TABLE GRANTS (Explicit API role permissions)
-- ============================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT ON TABLE public.profiles TO anon, authenticated;
GRANT INSERT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.matchmaking_queue TO authenticated;
GRANT SELECT ON TABLE public.match_history TO authenticated;
