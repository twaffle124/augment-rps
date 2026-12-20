# PROJECT_MAP.md — Quick Section Anchors for Large Files

Use `Select-String -Path <file> -Pattern "<symbol>"` to jump directly instead of reading whole files.

## `src/App.tsx`
- `ACTIVE_RANKED_MATCH_KEY` / `loadActiveRankedMatch`: Mid-match refresh forfeit guard.
- `sanitizeStateForGuest`: Hides Host choices/picks from Guest.
- `hostAdvanceAfterReveal` / `hostTryResolveRound` / `hostTryFinalizeDraft`: Core match state transitions.
- `SMART AI BOT LOOP`: AI draft & hand selection timers (`mode === 'ai_random'`).
- `handleNetMessage`: Host (`slot === 'p1'`) & Guest (`slot === 'p2'`) P2P message switch.
- `handlePickAugment` / `handleRerollAugment` / `handleSelectHand` / `handleForfeitExit`: Player actions.

## `src/engine/gameLogic.ts`
- `createInitialPlayer` / `rollTierSlots` / `rollAugmentChoices`: Draft pool & exclusions (`usedThief`, `getExcludedUsedIds`).
- `applyImmediateAugmentEffect` / `applyAugmentEquip` / `removeAugmentFromPlayer`: Augment lifecycle.
- `rerollDraftForPlayer`: Draft reroll + `reroll_again` (+5 HP).
- `resolveRound`: Combat calculation (`isFairPlayActive`, `scaleCommon` for `solid_basics`, MJP, draw, decisive win, `checkLastSpark`, `tickCooldowns`).
- `finalizeAugmentDraft`: `blood_pact` (remaining 2 cards), `thief` (pre-draft pool only), `alchemy`, `fair_play`.
- `advanceAfterReveal`: `stripConsumedAugments` & next round transition.

## `src/components/BattleArena.tsx`
- `getHandCardBonusBadge`: Hand card damage bonus preview (respects `fair_play` & `solid_basics`).
- `draftNotice` `useEffect`: Cut-in flash banner for `thief` / `alchemy` / `blood_pact` / `fair_play`.
- `disconnectedNotice` banner: Auto-reconnect notice & manual retry button.
- `Center Duel Card Slots` & `Bottom Controls`: Mobile-compacted battle UI & round-1 damage hint.
- `GAME OVER STAGE`: Result headline, tier promotion banner, reward settlement, rematch/new match buttons.

## `src/hooks/useAuth.ts`
- `parseProfile`: Normalizes profile row (`owned_*`, `equipped_*`, `xmas_event_state`).
- Shop RPCs: `buySkin`, `buyBg`, `buyEmote`, `equipSkin`, `equipBg`, `equipEmotes`.
- Match/Progress RPCs: `claimMatchReward`, `claimMatchRewardKeepalive`, `syncPlayerProgress`, `syncPlayerProgressKeepalive`.
- Event/Mission RPCs: `claimDailyMission`, `claimAchievement`, `redeemCoupon`, `claimXmasDaily`, `claimXmasWinReward`.

## `supabase_schema.sql`
- Tables & RLS: `profiles`, `matchmaking_queue`, `match_history`, `daily_mission_claims`, `achievement_claims`, `coupons`, `coupon_redemptions`.
- RPCs: `claim_match_reward` (40s cooldown, 30/day ranked coin cap), `buy_skin`, `buy_bg`, `buy_emote`, `claim_daily_mission`, `claim_achievement`, `sync_player_progress`, `redeem_coupon`, `get_leaderboard`, `claim_xmas_daily`, `claim_xmas_win_reward`, `delete_my_account`, `dev_unlock_all_bgs`.
