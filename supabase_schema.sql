-- ============================================================
-- Augmented RPS (증강 가위바위보) Supabase Schema & Security RPCs
-- Run this script in your Supabase project's SQL Editor.
-- ============================================================

-- 1. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname text UNIQUE NOT NULL CHECK (char_length(nickname) BETWEEN 2 AND 10),
  coins int4 NOT NULL DEFAULT 100 CHECK (coins >= 0),
  rating int4 NOT NULL DEFAULT 0 CHECK (rating >= 0),
  wins int4 NOT NULL DEFAULT 0 CHECK (wins >= 0),
  losses int4 NOT NULL DEFAULT 0 CHECK (losses >= 0),
  equipped_skin text NOT NULL DEFAULT 'default',
  owned_skins text[] NOT NULL DEFAULT ARRAY['default']::text[],
  equipped_bg text NOT NULL DEFAULT 'default_cream',
  owned_bgs text[] NOT NULL DEFAULT ARRAY['default_cream']::text[],
  last_daily_bonus_at date NULL,
  daily_friend_reward_date date NULL,
  daily_friend_reward_count int4 NOT NULL DEFAULT 0 CHECK (daily_friend_reward_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS daily_friend_reward_date date NULL,
  ADD COLUMN IF NOT EXISTS daily_friend_reward_count int4 NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS daily_ranked_reward_date date NULL,
  ADD COLUMN IF NOT EXISTS daily_ranked_reward_count int4 NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS equipped_bg text NOT NULL DEFAULT 'default_cream',
  ADD COLUMN IF NOT EXISTS owned_bgs text[] NOT NULL DEFAULT ARRAY['default_cream']::text[],
  ADD COLUMN IF NOT EXISTS stats jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS daily_mission_progress jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS owned_emotes text[] NOT NULL DEFAULT ARRAY['thumbs_up', 'laugh', 'shock', 'angry']::text[],
  ADD COLUMN IF NOT EXISTS equipped_emotes text[] NOT NULL DEFAULT ARRAY['thumbs_up', 'laugh', 'shock', 'angry']::text[],
  ADD COLUMN IF NOT EXISTS xmas_event_state jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 2. MATCHMAKING QUEUE TABLE
CREATE TABLE IF NOT EXISTS public.matchmaking_queue (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  peer_id text NOT NULL,
  rating int4 NOT NULL DEFAULT 0,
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

CREATE INDEX IF NOT EXISTS idx_match_history_winner_created
  ON public.match_history (winner_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_match_history_loser_created
  ON public.match_history (loser_id, created_at DESC);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matchmaking_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_history ENABLE ROW LEVEL SECURITY;

-- Profiles policies (strictly own row for privacy until a public leaderboard RPC is added)
DROP POLICY IF EXISTS "profiles_select_all" ON public.profiles;
DROP POLICY IF EXISTS "profiles_select_own" ON public.profiles;
CREATE POLICY "profiles_select_own"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (auth.uid() = id);

-- Enforce safe initial values on profile creation (prevent client-forged starting coins/skins/rating)
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = id
    AND coins = 100
    AND rating = 0
    AND wins = 0
    AND losses = 0
    AND equipped_skin = 'default'
    AND owned_skins = ARRAY['default']::text[]
    AND equipped_bg = 'default_cream'
    AND owned_bgs = ARRAY['default_cream']::text[]
    AND owned_emotes = ARRAY['thumbs_up', 'laugh', 'shock', 'angry']::text[]
    AND equipped_emotes = ARRAY['thumbs_up', 'laugh', 'shock', 'angry']::text[]
    AND stats = '{}'::jsonb
    AND daily_mission_progress = '{}'::jsonb
    AND xmas_event_state = '{}'::jsonb
    AND last_daily_bonus_at IS NULL
    AND daily_friend_reward_date IS NULL
    AND daily_friend_reward_count = 0
    AND daily_ranked_reward_date IS NULL
    AND daily_ranked_reward_count = 0
  );

-- Allow authenticated users to update ONLY equipped_skin / equipped_bg (enforced by column-level GRANT below)
-- and only to items they already own.
DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (
    auth.uid() = id
    AND equipped_skin = ANY(owned_skins)
    AND equipped_bg = ANY(owned_bgs)
    AND COALESCE(array_length(equipped_emotes, 1), 0) <= 4
    AND equipped_emotes <@ owned_emotes
  );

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
-- Drop legacy 4-arg signature so 5-arg signature with DEFAULT false has no overload ambiguity
DROP FUNCTION IF EXISTS public.claim_match_reward(text, boolean, boolean, text);

CREATE OR REPLACE FUNCTION public.claim_match_reward(
  p_room_token text,
  p_is_win boolean,
  p_is_afk_loss boolean,
  p_mode text,
  p_is_draw boolean DEFAULT false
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
  v_last_claim timestamptz;
  v_coins_reward int4 := 0;
  v_daily_bonus boolean := false;
  v_rating_delta int4 := 0;
  v_tier_floor int4 := 0;
  v_new_coins int4;
  v_new_rating int4;
  v_new_wins int4;
  v_new_losses int4;
  v_next_daily_date date;
  v_friend_date date;
  v_friend_count int4;
  v_ranked_date date;
  v_ranked_count int4;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  IF p_room_token IS NULL OR length(trim(p_room_token)) < 8 OR length(trim(p_room_token)) > 120 THEN
    RAISE EXCEPTION 'Invalid room token';
  END IF;

  -- Lock profile row first to serialize concurrent claims for the same user
  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  -- Per-player unique token prevents duplicate claims while allowing both players in a 1v1 match to claim
  v_claim_token := trim(p_room_token) || ':' || v_uid::text;

  IF EXISTS (SELECT 1 FROM public.match_history WHERE room_token = v_claim_token) THEN
    RETURN jsonb_build_object(
      'already_claimed', true,
      'granted_coins', 0,
      'daily_bonus_applied', false,
      'rating_delta', 0,
      'new_coins', COALESCE(v_profile.coins, 0),
      'new_rating', COALESCE(v_profile.rating, 0)
    );
  END IF;

  -- Server-side anti-farming cooldown (40s minimum interval; never bypasses forfeit penalties)
  SELECT max(created_at) INTO v_last_claim
  FROM public.match_history
  WHERE winner_id = v_uid OR loser_id = v_uid;

  IF NOT p_is_afk_loss AND v_last_claim IS NOT NULL AND v_last_claim > now() - interval '40 seconds' THEN
    RETURN jsonb_build_object(
      'already_claimed', true,
      'granted_coins', 0,
      'daily_bonus_applied', false,
      'rating_delta', 0,
      'new_coins', v_profile.coins,
      'new_rating', v_profile.rating
    );
  END IF;

  v_next_daily_date := v_profile.last_daily_bonus_at;
  v_friend_date := v_profile.daily_friend_reward_date;
  v_friend_count := CASE
    WHEN v_profile.daily_friend_reward_date IS DISTINCT FROM v_today THEN 0
    ELSE COALESCE(v_profile.daily_friend_reward_count, 0)
  END;
  v_ranked_date := v_profile.daily_ranked_reward_date;
  v_ranked_count := CASE
    WHEN v_profile.daily_ranked_reward_date IS DISTINCT FROM v_today THEN 0
    ELSE COALESCE(v_profile.daily_ranked_reward_count, 0)
  END;
  v_new_wins := v_profile.wins;
  v_new_losses := v_profile.losses;

  v_tier_floor := CASE
    WHEN v_profile.rating >= 1500 THEN 1500
    WHEN v_profile.rating >= 1200 THEN 1200
    WHEN v_profile.rating >= 900 THEN 900
    WHEN v_profile.rating >= 600 THEN 600
    WHEN v_profile.rating >= 300 THEN 300
    ELSE 0
  END;

  IF p_mode = 'random' THEN
    IF p_is_draw THEN
      v_coins_reward := 10;
      v_rating_delta := 0;
    ELSIF p_is_win THEN
      v_coins_reward := CASE
        WHEN v_profile.rating >= 1500 THEN 50
        WHEN v_profile.rating >= 1200 THEN 46
        WHEN v_profile.rating >= 900 THEN 42
        WHEN v_profile.rating >= 600 THEN 38
        WHEN v_profile.rating >= 300 THEN 34
        ELSE 30
      END;
      v_rating_delta := 27 + floor(random() * 7)::int4;
      v_new_wins := v_profile.wins + 1;
    ELSE
      IF p_is_afk_loss THEN
        v_coins_reward := 0;
      ELSE
        v_coins_reward := 10;
      END IF;
      v_rating_delta := CASE
        WHEN v_profile.rating < 300 THEN 0
        WHEN v_profile.rating < 600 THEN -(7 + floor(random() * 7)::int4)
        WHEN v_profile.rating < 900 THEN -(17 + floor(random() * 7)::int4)
        ELSE -(27 + floor(random() * 7)::int4)
      END;
      v_new_losses := v_profile.losses + 1;
    END IF;
    -- 일일 랭크 코인 보상 상한: 하루 30판 (랭크 점수/승패는 무제한)
    IF v_coins_reward > 0 THEN
      IF v_ranked_count < 30 THEN
        v_ranked_date := v_today;
        v_ranked_count := v_ranked_count + 1;
      ELSE
        v_coins_reward := 0;
      END IF;
    END IF;
  ELSIF p_mode = 'friend' THEN
    IF p_is_win AND NOT p_is_draw AND v_friend_count < 5 THEN
      v_coins_reward := 10;
      v_friend_date := v_today;
      v_friend_count := v_friend_count + 1;
    ELSE
      v_coins_reward := 0;
    END IF;
    v_rating_delta := 0;
  ELSE
    RAISE EXCEPTION 'Unsupported match mode: %', p_mode;
  END IF;

  v_new_coins := GREATEST(0, v_profile.coins + v_coins_reward);
  -- 강등 방지: 도달한 티어의 하한선 아래로 내려가지 않음
  v_new_rating := GREATEST(v_tier_floor, v_profile.rating + v_rating_delta);
  v_rating_delta := v_new_rating - v_profile.rating;

  INSERT INTO public.match_history (room_token, winner_id, loser_id, reward_coins)
  VALUES (
    v_claim_token,
    CASE WHEN p_is_win AND NOT p_is_draw THEN v_uid ELSE NULL END,
    CASE WHEN p_is_win AND NOT p_is_draw THEN NULL ELSE v_uid END,
    v_coins_reward
  );

  UPDATE public.profiles
  SET
    coins = v_new_coins,
    rating = v_new_rating,
    wins = v_new_wins,
    losses = v_new_losses,
    last_daily_bonus_at = v_next_daily_date,
    daily_friend_reward_date = v_friend_date,
    daily_friend_reward_count = v_friend_count,
    daily_ranked_reward_date = v_ranked_date,
    daily_ranked_reward_count = v_ranked_count,
    xmas_event_state = CASE
      WHEN p_mode = 'random' AND p_is_win AND NOT p_is_draw AND v_today <= DATE '2026-12-25' THEN
        jsonb_set(
          jsonb_set(
            COALESCE(v_profile.xmas_event_state, '{}'::jsonb),
            '{today_date}',
            to_jsonb(v_today::text),
            true
          ),
          '{today_wins}',
          to_jsonb(
            CASE
              WHEN COALESCE(v_profile.xmas_event_state->>'today_date', '') = v_today::text
                THEN COALESCE((v_profile.xmas_event_state->>'today_wins')::int4, 0) + 1
              ELSE 1
            END
          ),
          true
        )
      ELSE COALESCE(v_profile.xmas_event_state, '{}'::jsonb)
    END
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

GRANT EXECUTE ON FUNCTION public.claim_match_reward(text, boolean, boolean, text, boolean) TO authenticated;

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
    owned_skins = v_new_skins,
    stats = jsonb_set(
      COALESCE(v_profile.stats, '{}'::jsonb),
      '{coinsSpent}',
      to_jsonb(COALESCE((v_profile.stats->>'coinsSpent')::int4, 0) + v_expected_price),
      true
    )
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'coins', v_new_coins,
    'owned_skins', v_new_skins
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.buy_skin(text, int4) TO authenticated;

-- ============================================================
-- SECURITY RPC 2b: buy_bg (배경 테마 구매)
-- ============================================================
CREATE OR REPLACE FUNCTION public.buy_bg(
  p_bg_id text,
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
  v_new_bgs text[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  -- Server-side background catalog price validation (unified by tier)
  v_expected_price := CASE p_bg_id
    WHEN 'blueprint_grid' THEN 300
    WHEN 'retro_stripe' THEN 300
    WHEN 'checker_duel' THEN 300
    WHEN 'comic_halftone' THEN 300
    WHEN 'mint_breeze' THEN 300
    WHEN 'casino_felt' THEN 600
    WHEN 'arctic_frost' THEN 600
    WHEN 'sunset_coral' THEN 600
    WHEN 'botanical_sage' THEN 600
    WHEN 'indigo_wave' THEN 600
    WHEN 'volcanic_ember' THEN 1000
    WHEN 'golden_luxury' THEN 1000
    WHEN 'matrix_code' THEN 1000
    WHEN 'obsidian_royal' THEN 1000
    WHEN 'midnight_neon' THEN 1500
    WHEN 'cosmic_aurora' THEN 1500
    WHEN 'prism_holo' THEN 1500
    ELSE NULL
  END;

  IF v_expected_price IS NULL THEN
    RAISE EXCEPTION 'Invalid background id: %', p_bg_id;
  END IF;

  IF p_price IS NULL OR p_price <> v_expected_price THEN
    RAISE EXCEPTION 'Background price mismatch';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF p_bg_id = ANY(v_profile.owned_bgs) THEN
    RAISE EXCEPTION '이미 보유 중인 배경입니다.';
  END IF;

  IF v_profile.coins < v_expected_price THEN
    RAISE EXCEPTION '보유 코인이 부족합니다.';
  END IF;

  v_new_coins := v_profile.coins - v_expected_price;
  v_new_bgs := array_append(v_profile.owned_bgs, p_bg_id);

  UPDATE public.profiles
  SET
    coins = v_new_coins,
    owned_bgs = v_new_bgs,
    stats = jsonb_set(
      COALESCE(v_profile.stats, '{}'::jsonb),
      '{coinsSpent}',
      to_jsonb(COALESCE((v_profile.stats->>'coinsSpent')::int4, 0) + v_expected_price),
      true
    )
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'coins', v_new_coins,
    'owned_bgs', v_new_bgs
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.buy_bg(text, int4) TO authenticated;

-- ============================================================
-- 4. DAILY MISSION CLAIMS TABLE
-- ============================================================
CREATE TABLE IF NOT EXISTS public.daily_mission_claims (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mission_date date NOT NULL,
  mission_id text NOT NULL,
  reward_coins int4 NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, mission_date, mission_id)
);

ALTER TABLE public.daily_mission_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "missions_select_own" ON public.daily_mission_claims;
CREATE POLICY "missions_select_own"
  ON public.daily_mission_claims FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- ============================================================
-- SECURITY RPC 2c: claim_daily_mission (일일 미션 보상 수령)
-- ============================================================
CREATE OR REPLACE FUNCTION public.claim_daily_mission(
  p_mission_date text,
  p_mission_id text,
  p_reward int4
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_today date := (now() AT TIME ZONE 'Asia/Seoul')::date;
  v_req_date date;
  v_expected_reward int4;
  v_expected_target int4;
  v_cur_progress int4;
  v_profile public.profiles%ROWTYPE;
  v_claimed_today int4;
  v_new_coins int4;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  v_req_date := p_mission_date::date;
  IF v_req_date IS DISTINCT FROM v_today THEN
    RAISE EXCEPTION '오늘 날짜의 일일 미션만 수령할 수 있습니다.';
  END IF;

  -- Server-side daily mission catalog & target validation
  v_expected_reward := CASE p_mission_id
    WHEN 'rock_round_wins' THEN 30
    WHEN 'scissors_round_wins' THEN 30
    WHEN 'paper_round_wins' THEN 30
    WHEN 'play_rounds' THEN 30
    WHEN 'match_wins' THEN 40
    WHEN 'play_matches' THEN 40
    ELSE NULL
  END;

  v_expected_target := CASE p_mission_id
    WHEN 'rock_round_wins' THEN 3
    WHEN 'scissors_round_wins' THEN 3
    WHEN 'paper_round_wins' THEN 3
    WHEN 'play_rounds' THEN 10
    WHEN 'match_wins' THEN 2
    WHEN 'play_matches' THEN 3
    ELSE NULL
  END;

  IF v_expected_reward IS NULL OR v_expected_target IS NULL THEN
    RAISE EXCEPTION 'Invalid mission id: %', p_mission_id;
  END IF;

  IF p_reward IS NULL OR p_reward <> v_expected_reward THEN
    RAISE EXCEPTION 'Mission reward mismatch';
  END IF;

  -- Lock profile row first to prevent concurrent race conditions
  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF COALESCE(v_profile.daily_mission_progress->>'date', '') = to_char(v_today, 'YYYY-MM-DD') THEN
    v_cur_progress := COALESCE((v_profile.daily_mission_progress->'progress'->>p_mission_id)::int4, 0);
  ELSE
    v_cur_progress := 0;
  END IF;

  IF v_cur_progress < v_expected_target THEN
    RAISE EXCEPTION '아직 일일 미션 목표를 달성하지 못했습니다.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.daily_mission_claims
    WHERE user_id = v_uid AND mission_date = v_today AND mission_id = p_mission_id
  ) THEN
    RETURN jsonb_build_object(
      'already_claimed', true,
      'granted_coins', 0,
      'new_coins', COALESCE(v_profile.coins, 0)
    );
  END IF;

  -- Enforce max 3 daily mission claims per KST day (matches 3 assigned daily missions)
  SELECT count(*) INTO v_claimed_today
  FROM public.daily_mission_claims
  WHERE user_id = v_uid AND mission_date = v_today;

  IF v_claimed_today >= 3 THEN
    RAISE EXCEPTION '오늘의 일일 미션(최대 3개)을 모두 수령했습니다.';
  END IF;

  v_new_coins := GREATEST(0, v_profile.coins + v_expected_reward);

  INSERT INTO public.daily_mission_claims (user_id, mission_date, mission_id, reward_coins)
  VALUES (v_uid, v_today, p_mission_id, v_expected_reward);

  UPDATE public.profiles
  SET coins = v_new_coins
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'already_claimed', false,
    'granted_coins', v_expected_reward,
    'new_coins', v_new_coins
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_daily_mission(text, text, int4) TO authenticated;

-- ============================================================
-- 5. ACHIEVEMENT CLAIMS TABLE & RPC (영구 업적 보상)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.achievement_claims (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id text NOT NULL,
  reward_coins int4 NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);

ALTER TABLE public.achievement_claims ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "achievements_select_own" ON public.achievement_claims;
CREATE POLICY "achievements_select_own"
  ON public.achievement_claims FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.claim_achievement(
  p_achievement_id text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_expected_reward int4;
  v_req_target int4;
  v_cur_progress int4;
  v_owned_value int4 := 0;
  v_item_id text;
  v_profile public.profiles%ROWTYPE;
  v_new_coins int4;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  -- Server-side achievement catalog validation (tiered families)
  v_expected_reward := CASE p_achievement_id
    WHEN 'wins_5' THEN 40
    WHEN 'wins_20' THEN 70
    WHEN 'wins_50' THEN 100
    WHEN 'wins_100' THEN 150
    WHEN 'wins_200' THEN 220
    WHEN 'wins_500' THEN 350
    WHEN 'wins_1000' THEN 600
    WHEN 'rounds_50' THEN 40
    WHEN 'rounds_100' THEN 60
    WHEN 'rounds_500' THEN 120
    WHEN 'rounds_1000' THEN 200
    WHEN 'rounds_2000' THEN 320
    WHEN 'rounds_5000' THEN 500
    WHEN 'streak_3' THEN 40
    WHEN 'streak_5' THEN 80
    WHEN 'streak_10' THEN 200
    WHEN 'rock_30' THEN 40
    WHEN 'rock_100' THEN 90
    WHEN 'rock_200' THEN 160
    WHEN 'rock_500' THEN 300
    WHEN 'scissors_30' THEN 40
    WHEN 'scissors_100' THEN 90
    WHEN 'scissors_200' THEN 160
    WHEN 'scissors_500' THEN 300
    WHEN 'paper_30' THEN 40
    WHEN 'paper_100' THEN 90
    WHEN 'paper_200' THEN 160
    WHEN 'paper_500' THEN 300
    WHEN 'spent_300' THEN 30
    WHEN 'spent_1000' THEN 70
    WHEN 'spent_2000' THEN 120
    WHEN 'spent_5000' THEN 250
    WHEN 'spent_10000' THEN 450
    ELSE NULL
  END;

  IF v_expected_reward IS NULL THEN
    RAISE EXCEPTION 'Invalid achievement id: %', p_achievement_id;
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  -- Server-side achievement completion verification
  v_req_target := split_part(p_achievement_id, '_', 2)::int4;
  IF p_achievement_id LIKE 'wins_%' THEN
    v_cur_progress := COALESCE(v_profile.wins, 0);
  ELSIF p_achievement_id LIKE 'rounds_%' THEN
    v_cur_progress := COALESCE((v_profile.stats->>'roundsPlayed')::int4, 0);
  ELSIF p_achievement_id LIKE 'streak_%' THEN
    v_cur_progress := COALESCE((v_profile.stats->>'bestStreak')::int4, 0);
  ELSIF p_achievement_id LIKE 'rock_%' THEN
    v_cur_progress := COALESCE((v_profile.stats->'handWon'->>'rock')::int4, 0);
  ELSIF p_achievement_id LIKE 'scissors_%' THEN
    v_cur_progress := COALESCE((v_profile.stats->'handWon'->>'scissors')::int4, 0);
  ELSIF p_achievement_id LIKE 'paper_%' THEN
    v_cur_progress := COALESCE((v_profile.stats->'handWon'->>'paper')::int4, 0);
  ELSIF p_achievement_id LIKE 'spent_%' THEN
    FOREACH v_item_id IN ARRAY COALESCE(v_profile.owned_skins, ARRAY[]::text[])
    LOOP
      v_owned_value := v_owned_value + CASE v_item_id
        WHEN 'neon_cyber' THEN 300
        WHEN 'retro_pixel' THEN 300
        WHEN 'crystal_ice' THEN 700
        WHEN 'lava_magma' THEN 700
        WHEN 'golden_gauntlet' THEN 1500
        ELSE 0
      END;
    END LOOP;
    FOREACH v_item_id IN ARRAY COALESCE(v_profile.owned_bgs, ARRAY[]::text[])
    LOOP
      v_owned_value := v_owned_value + CASE v_item_id
        WHEN 'blueprint_grid' THEN 300
        WHEN 'retro_stripe' THEN 300
        WHEN 'checker_duel' THEN 300
        WHEN 'comic_halftone' THEN 300
        WHEN 'mint_breeze' THEN 300
        WHEN 'casino_felt' THEN 600
        WHEN 'arctic_frost' THEN 600
        WHEN 'sunset_coral' THEN 600
        WHEN 'botanical_sage' THEN 600
        WHEN 'indigo_wave' THEN 600
        WHEN 'volcanic_ember' THEN 1000
        WHEN 'golden_luxury' THEN 1000
        WHEN 'matrix_code' THEN 1000
        WHEN 'obsidian_royal' THEN 1000
        WHEN 'midnight_neon' THEN 1500
        WHEN 'cosmic_aurora' THEN 1500
        WHEN 'prism_holo' THEN 1500
        ELSE 0
      END;
    END LOOP;
    FOREACH v_item_id IN ARRAY COALESCE(v_profile.owned_emotes, ARRAY[]::text[])
    LOOP
      IF v_item_id = ANY(ARRAY[
        'cool', 'thinking', 'pray', 'fire', 'skull', 'crown', 'salute', 'party',
        'cry', 'devil', 'clown', 'heart_hands', 'melting', 'eyes', 'mind_blown',
        'nails', 'sleep', 'money', 'pleading', 'zipper', 'peek', 'clap',
        'victory', 'crossed', 'bomb', 'cold'
      ]::text[]) THEN
        v_owned_value := v_owned_value + 200;
      END IF;
    END LOOP;
    v_cur_progress := GREATEST(COALESCE((v_profile.stats->>'coinsSpent')::int4, 0), v_owned_value);
  ELSE
    v_cur_progress := 0;
  END IF;

  IF v_cur_progress < v_req_target THEN
    RAISE EXCEPTION '아직 업적 달성 조건을 충족하지 못했습니다.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.achievement_claims
    WHERE user_id = v_uid AND achievement_id = p_achievement_id
  ) THEN
    RETURN jsonb_build_object(
      'already_claimed', true,
      'granted_coins', 0,
      'new_coins', COALESCE(v_profile.coins, 0)
    );
  END IF;

  v_new_coins := GREATEST(0, v_profile.coins + v_expected_reward);

  INSERT INTO public.achievement_claims (user_id, achievement_id, reward_coins)
  VALUES (v_uid, p_achievement_id, v_expected_reward);

  UPDATE public.profiles
  SET coins = v_new_coins
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'already_claimed', false,
    'granted_coins', v_expected_reward,
    'new_coins', v_new_coins
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_achievement(text) TO authenticated;

-- ============================================================
-- 6. SYNC PLAYER STATS & DAILY MISSION PROGRESS RPC
-- ============================================================
CREATE OR REPLACE FUNCTION public.sync_player_progress(
  p_stats_delta jsonb DEFAULT '{}'::jsonb,
  p_mission_delta jsonb DEFAULT '{}'::jsonb,
  p_mission_date text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles%ROWTYPE;
  v_today text := to_char((now() AT TIME ZONE 'Asia/Seoul')::date, 'YYYY-MM-DD');
  v_cur_stats jsonb;
  v_next_stats jsonb;
  v_cur_augs jsonb;
  v_delta_augs jsonb;
  v_aug_key text;
  v_aug_val jsonb;
  v_cur_aug jsonb;
  v_cur_mission jsonb;
  v_cur_mprog jsonb;
  v_next_mprog jsonb;
  v_m_keys text[] := ARRAY[
    'rock_round_wins',
    'scissors_round_wins',
    'paper_round_wins',
    'play_rounds',
    'match_wins',
    'play_matches'
  ];
  v_m_key text;
  v_delta_val int4;
  v_cur_best_streak int4;
  v_delta_best_streak int4;
  v_delta_matches int4;
  v_valid_augments text[] := ARRAY[
    'stronger_rock', 'stronger_scissors', 'stronger_paper', 'sturdy_shield',
    'first_aid', 'mind_games', 'power_scouter', 'adrenaline', 'flexible_mind',
    'lucky_punch', 'vampire', 'fever_time', 'now_for_real', 'telepathy',
    'copycat', 'executioner', 'underdog', 'fair_play', 'reroll_again',
    'thorns_armor', 'play_it_again', 'bored_quit', 'catch_breath',
    'angry_berserker', 'revenge', 'butterfly_effect', 'blood_pact',
    'last_spark', 'insane_shield', 'muk_jji_ppa', 'thief',
    'crazy_lucky_punch', 'solid_basics', 'alchemy'
  ]::text[];
  v_aug_loop_count int4 := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  -- 1) Merge Player Stats Delta
  v_cur_stats := COALESCE(v_profile.stats, '{}'::jsonb);
  IF p_stats_delta IS NOT NULL AND p_stats_delta <> '{}'::jsonb THEN
    v_delta_matches := LEAST(20, GREATEST(0, COALESCE((p_stats_delta->>'matchesPlayed')::int4, 0)));
    v_cur_best_streak := COALESCE((v_cur_stats->>'bestStreak')::int4, 0);
    v_delta_best_streak := LEAST(50, GREATEST(0, COALESCE((p_stats_delta->>'bestStreak')::int4, 0)));

    v_cur_augs := COALESCE(v_cur_stats->'augmentStats', '{}'::jsonb);
    v_delta_augs := COALESCE(p_stats_delta->'augmentStats', '{}'::jsonb);
    FOR v_aug_key, v_aug_val IN SELECT key, value FROM jsonb_each(v_delta_augs)
    LOOP
      EXIT WHEN v_aug_loop_count >= 15;
      IF NOT (v_aug_key = ANY(v_valid_augments)) THEN
        CONTINUE;
      END IF;
      v_aug_loop_count := v_aug_loop_count + 1;
      v_cur_aug := COALESCE(v_cur_augs->v_aug_key, '{"picks":0,"wins":0}'::jsonb);
      v_cur_augs := jsonb_set(
        v_cur_augs,
        ARRAY[v_aug_key],
        jsonb_build_object(
          'picks', COALESCE((v_cur_aug->>'picks')::int4, 0) + LEAST(20, GREATEST(0, COALESCE((v_aug_val->>'picks')::int4, 0))),
          'wins', COALESCE((v_cur_aug->>'wins')::int4, 0) + LEAST(20, GREATEST(0, COALESCE((v_aug_val->>'wins')::int4, 0)))
        ),
        true
      );
    END LOOP;

    v_next_stats := jsonb_build_object(
      'matchesPlayed', COALESCE((v_cur_stats->>'matchesPlayed')::int4, 0) + v_delta_matches,
      'matchesWon', COALESCE((v_cur_stats->>'matchesWon')::int4, 0) + LEAST(20, GREATEST(0, COALESCE((p_stats_delta->>'matchesWon')::int4, 0))),
      'matchesLost', COALESCE((v_cur_stats->>'matchesLost')::int4, 0) + LEAST(20, GREATEST(0, COALESCE((p_stats_delta->>'matchesLost')::int4, 0))),
      'matchesDraw', COALESCE((v_cur_stats->>'matchesDraw')::int4, 0) + LEAST(20, GREATEST(0, COALESCE((p_stats_delta->>'matchesDraw')::int4, 0))),
      'currentStreak', CASE
        WHEN v_delta_matches > 0 THEN LEAST(50, GREATEST(0, COALESCE((p_stats_delta->>'currentStreak')::int4, 0)))
        ELSE COALESCE((v_cur_stats->>'currentStreak')::int4, 0)
      END,
      'bestStreak', GREATEST(v_cur_best_streak, v_delta_best_streak),
      'roundsPlayed', COALESCE((v_cur_stats->>'roundsPlayed')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->>'roundsPlayed')::int4, 0))),
      'roundsWon', COALESCE((v_cur_stats->>'roundsWon')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->>'roundsWon')::int4, 0))),
      'roundsLost', COALESCE((v_cur_stats->>'roundsLost')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->>'roundsLost')::int4, 0))),
      'roundsDraw', COALESCE((v_cur_stats->>'roundsDraw')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->>'roundsDraw')::int4, 0))),
      'handUsed', jsonb_build_object(
        'rock', COALESCE((v_cur_stats->'handUsed'->>'rock')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->'handUsed'->>'rock')::int4, 0))),
        'scissors', COALESCE((v_cur_stats->'handUsed'->>'scissors')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->'handUsed'->>'scissors')::int4, 0))),
        'paper', COALESCE((v_cur_stats->'handUsed'->>'paper')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->'handUsed'->>'paper')::int4, 0)))
      ),
      'handWon', jsonb_build_object(
        'rock', COALESCE((v_cur_stats->'handWon'->>'rock')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->'handWon'->>'rock')::int4, 0))),
        'scissors', COALESCE((v_cur_stats->'handWon'->>'scissors')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->'handWon'->>'scissors')::int4, 0))),
        'paper', COALESCE((v_cur_stats->'handWon'->>'paper')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->'handWon'->>'paper')::int4, 0)))
      ),
      'augmentStats', v_cur_augs,
      'totalDamageDealt', COALESCE((v_cur_stats->>'totalDamageDealt')::int4, 0) + LEAST(10000, GREATEST(0, COALESCE((p_stats_delta->>'totalDamageDealt')::int4, 0))),
      'totalHeal', COALESCE((v_cur_stats->>'totalHeal')::int4, 0) + LEAST(10000, GREATEST(0, COALESCE((p_stats_delta->>'totalHeal')::int4, 0))),
      'critCount', COALESCE((v_cur_stats->>'critCount')::int4, 0) + LEAST(200, GREATEST(0, COALESCE((p_stats_delta->>'critCount')::int4, 0))),
      'phoenixRevives', COALESCE((v_cur_stats->>'phoenixRevives')::int4, 0) + LEAST(20, GREATEST(0, COALESCE((p_stats_delta->>'phoenixRevives')::int4, 0))),
      'phoenixComebackWins', COALESCE((v_cur_stats->>'phoenixComebackWins')::int4, 0) + LEAST(20, GREATEST(0, COALESCE((p_stats_delta->>'phoenixComebackWins')::int4, 0))),
      'flawlessWins', COALESCE((v_cur_stats->>'flawlessWins')::int4, 0) + LEAST(20, GREATEST(0, COALESCE((p_stats_delta->>'flawlessWins')::int4, 0))),
      'coinsSpent', COALESCE((v_cur_stats->>'coinsSpent')::int4, 0)
    );
  ELSE
    v_next_stats := v_cur_stats;
  END IF;

  -- 2) Merge Daily Mission Progress Delta (only for today's KST date)
  v_cur_mission := COALESCE(v_profile.daily_mission_progress, '{}'::jsonb);
  IF (v_cur_mission->>'date') IS DISTINCT FROM v_today THEN
    v_cur_mprog := '{}'::jsonb;
  ELSE
    v_cur_mprog := COALESCE(v_cur_mission->'progress', '{}'::jsonb);
  END IF;

  v_next_mprog := v_cur_mprog;
  IF p_mission_date = v_today AND p_mission_delta IS NOT NULL AND p_mission_delta <> '{}'::jsonb THEN
    FOREACH v_m_key IN ARRAY v_m_keys
    LOOP
      v_delta_val := LEAST(100, GREATEST(0, COALESCE((p_mission_delta->>v_m_key)::int4, 0)));
      IF v_delta_val > 0 THEN
        v_next_mprog := jsonb_set(
          v_next_mprog,
          ARRAY[v_m_key],
          to_jsonb(COALESCE((v_next_mprog->>v_m_key)::int4, 0) + v_delta_val),
          true
        );
      END IF;
    END LOOP;
  END IF;

  v_cur_mission := jsonb_build_object(
    'date', v_today,
    'progress', v_next_mprog
  );

  UPDATE public.profiles
  SET
    stats = v_next_stats,
    daily_mission_progress = v_cur_mission
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'stats', v_next_stats,
    'daily_mission_progress', v_cur_mission
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.sync_player_progress(jsonb, jsonb, text) TO authenticated;

-- ============================================================
-- 7. COUPONS & REDEMPTIONS (쿠폰 시스템)
-- ============================================================
CREATE TABLE IF NOT EXISTS public.coupons (
  code text PRIMARY KEY,
  reward_coins int4 NOT NULL CHECK (reward_coins > 0),
  max_uses int4 NULL CHECK (max_uses IS NULL OR max_uses > 0),
  used_count int4 NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  expires_at timestamptz NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  code text NOT NULL REFERENCES public.coupons(code) ON DELETE CASCADE,
  reward_coins int4 NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, code)
);

ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;

-- Users cannot list secret coupon codes directly; only read their own redemptions
DROP POLICY IF EXISTS "coupon_redemptions_select_own" ON public.coupon_redemptions;
CREATE POLICY "coupon_redemptions_select_own"
  ON public.coupon_redemptions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.redeem_coupon(
  p_code text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text;
  v_coupon public.coupons%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_new_coins int4;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION '로그인이 필요합니다.';
  END IF;

  v_code := upper(trim(COALESCE(p_code, '')));
  IF length(v_code) < 2 OR length(v_code) > 40 THEN
    RAISE EXCEPTION '유효하지 않은 쿠폰 코드입니다.';
  END IF;

  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE upper(code) = v_code
  FOR UPDATE;

  IF NOT FOUND OR NOT v_coupon.active THEN
    RAISE EXCEPTION '유효하지 않은 쿠폰 코드입니다.';
  END IF;

  IF v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at <= now() THEN
    RAISE EXCEPTION '만료된 쿠폰입니다.';
  END IF;

  IF v_coupon.max_uses IS NOT NULL AND v_coupon.used_count >= v_coupon.max_uses THEN
    RAISE EXCEPTION '선착순 사용 한도가 모두 소진된 쿠폰입니다.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.coupon_redemptions
    WHERE user_id = v_uid AND code = v_coupon.code
  ) THEN
    RAISE EXCEPTION '이미 사용한 쿠폰입니다.';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION '프로필을 찾을 수 없습니다.';
  END IF;

  v_new_coins := GREATEST(0, v_profile.coins + v_coupon.reward_coins);

  INSERT INTO public.coupon_redemptions (user_id, code, reward_coins)
  VALUES (v_uid, v_coupon.code, v_coupon.reward_coins);

  UPDATE public.coupons
  SET used_count = used_count + 1
  WHERE code = v_coupon.code;

  UPDATE public.profiles
  SET coins = v_new_coins
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'code', v_coupon.code,
    'granted_coins', v_coupon.reward_coins,
    'new_coins', v_new_coins
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.redeem_coupon(text) TO authenticated;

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
-- SECURITY RPC 8: get_leaderboard (공개 랭킹 TOP 50 + 내 순위)
-- - 닉네임과 레이팅만 공개 (승/패·코인·UUID 등 비공개)
-- - 조건: 랭크전 최소 1판 이상 플레이
-- - 정렬: rating DESC, wins DESC, losses ASC, created_at ASC
-- - 비로그인(anon)도 열람 가능
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_profiles_leaderboard
  ON public.profiles (rating DESC, wins DESC, losses ASC, created_at ASC);

CREATE OR REPLACE FUNCTION public.get_leaderboard(
  p_limit int4 DEFAULT 50
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_limit int4 := LEAST(GREATEST(COALESCE(p_limit, 50), 1), 50);
  v_entries jsonb;
  v_my_entry jsonb;
  v_total_ranked int4;
BEGIN
  WITH ranked AS (
    SELECT
      p.id,
      p.nickname,
      p.rating,
      ROW_NUMBER() OVER (
        ORDER BY p.rating DESC, p.wins DESC, p.losses ASC, p.created_at ASC
      )::int4 AS rank
    FROM public.profiles p
    WHERE (p.wins + p.losses) >= 1
       OR COALESCE((p.stats->>'matchesPlayed')::int4, 0) >= 1
  )
  SELECT
    (SELECT count(*)::int4 FROM ranked),
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'rank', r.rank,
            'nickname', r.nickname,
            'rating', r.rating,
            'is_me', (v_uid IS NOT NULL AND r.id = v_uid)
          )
          ORDER BY r.rank ASC
        )
        FROM (SELECT * FROM ranked ORDER BY rank ASC LIMIT v_limit) r
      ),
      '[]'::jsonb
    ),
    CASE
      WHEN v_uid IS NULL THEN NULL
      ELSE (
        SELECT jsonb_build_object(
          'rank', r.rank,
          'nickname', r.nickname,
          'rating', r.rating,
          'is_me', true
        )
        FROM ranked r
        WHERE r.id = v_uid
      )
    END
  INTO v_total_ranked, v_entries, v_my_entry;

  RETURN jsonb_build_object(
    'entries', COALESCE(v_entries, '[]'::jsonb),
    'total_ranked', COALESCE(v_total_ranked, 0),
    'my_entry', v_my_entry
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_leaderboard(int4) TO anon, authenticated;

-- ============================================================
-- SECURITY RPC 9: buy_emote (이모지 구매 - 통일 가격 200)
-- ============================================================
CREATE OR REPLACE FUNCTION public.buy_emote(
  p_emote_id text,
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
  v_expected_price int4 := 200;
  v_valid_ids text[] := ARRAY[
    'cool', 'thinking', 'pray', 'fire', 'skull', 'crown', 'salute', 'party',
    'cry', 'devil', 'clown', 'heart_hands', 'melting', 'eyes', 'mind_blown',
    'nails', 'sleep', 'money', 'pleading', 'zipper', 'peek', 'clap',
    'victory', 'crossed', 'bomb', 'cold'
  ]::text[];
  v_new_coins int4;
  v_new_emotes text[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  IF p_emote_id IS NULL OR NOT (p_emote_id = ANY(v_valid_ids)) THEN
    RAISE EXCEPTION 'Invalid emote id: %', p_emote_id;
  END IF;

  IF p_price IS NULL OR p_price <> v_expected_price THEN
    RAISE EXCEPTION 'Emote price mismatch';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  IF p_emote_id = ANY(COALESCE(v_profile.owned_emotes, ARRAY[]::text[])) THEN
    RAISE EXCEPTION '이미 보유 중인 이모지입니다.';
  END IF;

  IF v_profile.coins < v_expected_price THEN
    RAISE EXCEPTION '보유 코인이 부족합니다.';
  END IF;

  v_new_coins := v_profile.coins - v_expected_price;
  v_new_emotes := array_append(
    COALESCE(v_profile.owned_emotes, ARRAY['thumbs_up', 'laugh', 'shock', 'angry']::text[]),
    p_emote_id
  );

  UPDATE public.profiles
  SET
    coins = v_new_coins,
    owned_emotes = v_new_emotes,
    stats = jsonb_set(
      COALESCE(v_profile.stats, '{}'::jsonb),
      '{coinsSpent}',
      to_jsonb(COALESCE((v_profile.stats->>'coinsSpent')::int4, 0) + v_expected_price),
      true
    )
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'coins', v_new_coins,
    'owned_emotes', v_new_emotes
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.buy_emote(text, int4) TO authenticated;

-- ============================================================
-- TABLE GRANTS (Least-privilege API role permissions)
-- ============================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- Revoke broad permissions first so re-running this script tightens existing grants
REVOKE ALL ON TABLE public.profiles FROM anon, authenticated;
REVOKE ALL ON TABLE public.matchmaking_queue FROM anon, authenticated;
REVOKE ALL ON TABLE public.match_history FROM anon, authenticated;

-- Profiles: authenticated can read profiles, insert initial profile, and update ONLY equipped_skin / equipped_bg
GRANT SELECT, INSERT ON TABLE public.profiles TO authenticated;
GRANT UPDATE (equipped_skin, equipped_bg, equipped_emotes) ON TABLE public.profiles TO authenticated;

-- Matchmaking queue: authenticated manages own row (protected by RLS)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.matchmaking_queue TO authenticated;

-- Match history: read-only for authenticated (writes happen strictly inside SECURITY DEFINER RPC)
GRANT SELECT ON TABLE public.match_history TO authenticated;

-- Daily mission claims: read-only for authenticated (writes happen strictly inside SECURITY DEFINER RPC)
REVOKE ALL ON TABLE public.daily_mission_claims FROM anon, authenticated;
GRANT SELECT ON TABLE public.daily_mission_claims TO authenticated;

-- Achievement claims: read-only for authenticated (writes happen strictly inside SECURITY DEFINER RPC)
REVOKE ALL ON TABLE public.achievement_claims FROM anon, authenticated;
GRANT SELECT ON TABLE public.achievement_claims TO authenticated;

-- Coupons: no direct client access; redemptions: read-only own history
REVOKE ALL ON TABLE public.coupons FROM anon, authenticated;
REVOKE ALL ON TABLE public.coupon_redemptions FROM anon, authenticated;
GRANT SELECT ON TABLE public.coupon_redemptions TO authenticated;

-- Reload PostgREST schema cache so newly created RPCs are immediately callable
NOTIFY pgrst, 'reload schema';

-- ============================================================
-- CHRISTMAS 2026 EVENT (~ 2026-12-25 KST)
-- ============================================================
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS xmas_event_state jsonb NOT NULL DEFAULT '{}'::jsonb;

-- 1) 매일 출석 체크 (30코인)
CREATE OR REPLACE FUNCTION public.claim_xmas_daily()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_today text := ((now() AT TIME ZONE 'Asia/Seoul')::date)::text;
  v_profile public.profiles%ROWTYPE;
  v_state jsonb;
  v_daily_dates text[];
  v_new_coins int4;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  IF (now() AT TIME ZONE 'Asia/Seoul')::date > DATE '2026-12-25' THEN
    RAISE EXCEPTION '크리스마스 이벤트 기간이 종료되었습니다.';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  v_state := COALESCE(v_profile.xmas_event_state, '{}'::jsonb);
  SELECT COALESCE(array_agg(val), ARRAY[]::text[])
  INTO v_daily_dates
  FROM jsonb_array_elements_text(COALESCE(v_state->'daily_dates', '[]'::jsonb)) AS val;

  IF v_today = ANY(v_daily_dates) THEN
    RAISE EXCEPTION '오늘 출석 보상을 이미 받았습니다.';
  END IF;

  v_daily_dates := array_append(v_daily_dates, v_today);
  v_state := jsonb_set(v_state, '{daily_dates}', to_jsonb(v_daily_dates), true);
  v_new_coins := v_profile.coins + 30;

  UPDATE public.profiles
  SET
    coins = v_new_coins,
    xmas_event_state = v_state
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'coins', v_new_coins,
    'xmas_event_state', v_state
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_xmas_daily() TO authenticated;

-- 2) 매일 3승 달성 1~7일차 단계 보상 수령
CREATE OR REPLACE FUNCTION public.claim_xmas_win_reward()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_today text := ((now() AT TIME ZONE 'Asia/Seoul')::date)::text;
  v_profile public.profiles%ROWTYPE;
  v_state jsonb;
  v_win_dates text[];
  v_days int4;
  v_today_wins int4;
  v_next_day int4;
  v_new_coins int4;
  v_new_emotes text[];
  v_new_bgs text[];
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required';
  END IF;

  IF (now() AT TIME ZONE 'Asia/Seoul')::date > DATE '2026-12-25' THEN
    RAISE EXCEPTION '크리스마스 이벤트 기간이 종료되었습니다.';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  v_state := COALESCE(v_profile.xmas_event_state, '{}'::jsonb);
  SELECT COALESCE(array_agg(val), ARRAY[]::text[])
  INTO v_win_dates
  FROM jsonb_array_elements_text(COALESCE(v_state->'win_reward_dates', '[]'::jsonb)) AS val;

  v_days := COALESCE((v_state->>'win_reward_days')::int4, 0);
  IF COALESCE(v_state->>'today_date', '') = v_today THEN
    v_today_wins := COALESCE((v_state->>'today_wins')::int4, 0);
  ELSE
    v_today_wins := 0;
  END IF;

  IF v_days >= 7 THEN
    RAISE EXCEPTION '모든 일차 보상을 이미 수령했습니다.';
  END IF;

  IF v_today = ANY(v_win_dates) THEN
    RAISE EXCEPTION '오늘의 3승 보상을 이미 수령했습니다.';
  END IF;

  IF v_today_wins < 3 THEN
    RAISE EXCEPTION '오늘 랭크전 3승을 먼저 달성해야 합니다.';
  END IF;

  v_next_day := v_days + 1;
  v_new_coins := v_profile.coins;
  v_new_emotes := COALESCE(v_profile.owned_emotes, ARRAY['thumbs_up', 'laugh', 'shock', 'angry']::text[]);
  v_new_bgs := COALESCE(v_profile.owned_bgs, ARRAY['default_cream']::text[]);

  IF v_next_day = 1 THEN
    IF NOT ('xmas_snowflake' = ANY(v_new_emotes)) THEN
      v_new_emotes := array_append(v_new_emotes, 'xmas_snowflake');
    END IF;
  ELSIF v_next_day = 2 THEN
    IF NOT ('xmas_santa' = ANY(v_new_emotes)) THEN
      v_new_emotes := array_append(v_new_emotes, 'xmas_santa');
    END IF;
  ELSIF v_next_day = 3 THEN
    v_new_coins := v_new_coins + 500;
  ELSIF v_next_day = 4 THEN
    IF NOT ('xmas_tree' = ANY(v_new_emotes)) THEN
      v_new_emotes := array_append(v_new_emotes, 'xmas_tree');
    END IF;
  ELSIF v_next_day = 5 THEN
    IF NOT ('xmas_snowman' = ANY(v_new_emotes)) THEN
      v_new_emotes := array_append(v_new_emotes, 'xmas_snowman');
    END IF;
  ELSIF v_next_day = 6 THEN
    v_new_coins := v_new_coins + 500;
  ELSIF v_next_day = 7 THEN
    IF NOT ('christmas_eve' = ANY(v_new_bgs)) THEN
      v_new_bgs := array_append(v_new_bgs, 'christmas_eve');
    END IF;
  END IF;

  v_win_dates := array_append(v_win_dates, v_today);
  v_state := jsonb_set(v_state, '{win_reward_days}', to_jsonb(v_next_day), true);
  v_state := jsonb_set(v_state, '{win_reward_dates}', to_jsonb(v_win_dates), true);

  UPDATE public.profiles
  SET
    coins = v_new_coins,
    owned_emotes = v_new_emotes,
    owned_bgs = v_new_bgs,
    xmas_event_state = v_state
  WHERE id = v_uid;

  RETURN jsonb_build_object(
    'claimed_day', v_next_day,
    'coins', v_new_coins,
    'owned_emotes', v_new_emotes,
    'owned_bgs', v_new_bgs,
    'xmas_event_state', v_state
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_xmas_win_reward() TO authenticated;

-- ============================================================
-- DEV HELPER (Supabase SQL Editor 전용 — 클라이언트 호출 불가)
-- 사용법: SELECT public.dev_unlock_all_bgs('본인닉네임');
-- ============================================================
CREATE OR REPLACE FUNCTION public.dev_unlock_all_bgs(
  p_nickname text
)
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_all_bgs text[] := ARRAY[
    'default_cream', 'blueprint_grid', 'retro_stripe', 'checker_duel', 'comic_halftone',
    'casino_felt', 'arctic_frost', 'mint_breeze', 'sunset_coral', 'botanical_sage',
    'indigo_wave', 'volcanic_ember', 'golden_luxury', 'matrix_code', 'obsidian_royal',
    'midnight_neon', 'cosmic_aurora', 'prism_holo', 'christmas_eve'
  ]::text[];
  v_updated text[];
BEGIN
  UPDATE public.profiles
  SET owned_bgs = v_all_bgs
  WHERE nickname = p_nickname
  RETURNING owned_bgs INTO v_updated;

  IF NOT FOUND THEN
    RAISE EXCEPTION '해당 닉네임의 프로필을 찾을 수 없습니다: %', p_nickname;
  END IF;

  RETURN v_updated;
END;
$$;

REVOKE ALL ON FUNCTION public.dev_unlock_all_bgs(text) FROM PUBLIC, anon, authenticated;

NOTIFY pgrst, 'reload schema';
