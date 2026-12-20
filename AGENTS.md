# Augmented RPS (증강 가위바위보) — Agent Guide

## Environment & Commands
- OS/Shell: Windows PowerShell 5.1 (no `&&`/`||`, no `rg`). Use `; if ($?) { ... }` and `Select-String`.
- Build: `npm.cmd run build` (must exit 0 before pushing).
- Deploy: `git add <files>; if ($?) { git commit -m "..."; git push origin main }` (Vercel auto-deploys `main`).
- DB changes: Update `supabase_schema.sql` and remind user to execute it in Supabase SQL Editor.

## UI & Product Rules
- Coin symbol: Always use `<CoinIcon />` (never raw `🪙` emoji), format as `n<CoinIcon />` (no `+n`).
- Battle HUD: Hide tier & `⭐` rating on both players (`hideTier`).
- One-time/duration augments (`blood_pact`, `last_spark`, `adrenaline`, `fair_play`, `thief`, `alchemy`) are removed from HUD once consumed and tracked via `used*` flags.
- Responses: Concise Korean with clickable `file://` links.

## File Map (Read `PROJECT_MAP.md` only if searching inside large files)
- `src/App.tsx`: Root state, P2P `handleNetMessage`, matchmaking, AI loop, ranked refresh-forfeit guard, modals.
- `src/engine/gameLogic.ts`: Draft rolling (`rollAugmentChoices`), `finalizeAugmentDraft`, `resolveRound`, `advanceAfterReveal`.
- `src/types/game.ts`: All TypeScript interfaces (`PlayerState`, `MatchState`, `NetMessage`, `UserProfile`, `GameSettings`).
- `src/data/`: `augments.ts` (34종), `backgrounds.ts` (19종), `emotes.ts` (34종), `skins.ts`, `tiers.ts`, `aiBots.ts`, `dailyMissions.ts`, `statsAndAchievements.ts`, `christmasEvent.ts`.
- `src/components/`:
  - `HomeScreen.tsx`, `SettingsModal.tsx`, `GameGuideModal.tsx`, `LegalModal.tsx`
  - `BattleArena.tsx`, `MatchIntroOverlay.tsx`, `HealthBar.tsx`, `AugmentModal.tsx`, `AugmentBadge.tsx`, `ComicPopupLayer.tsx`, `EmotePicker.tsx`, `HandIcon.tsx`, `CoinIcon.tsx`
  - `SkinShopModal.tsx`, `DailyMissionModal.tsx`, `ProfileStatsModal.tsx`, `LeaderboardModal.tsx`, `ChristmasEventModal.tsx`, `AugmentCodexModal.tsx`, `AuthModal.tsx`, `NicknameModal.tsx`
- `src/hooks/`: `useAuth.ts` (Supabase auth + all RPCs), `usePwaInstall.ts`.
- `src/network/`: `peerService.ts` (PeerJS + mobile auto-reconnect), `matchmakingService.ts`.
- `src/utils/`: `sound.ts` (Web Audio SFX + haptics), `bgm.ts` (Main/Holiday/Battle BGM + crossfade).
- `src/index.css`: Neo-Brutalist utilities, `.bg-theme-*` backgrounds, snowfall & combat animations.
- `supabase_schema.sql`: Tables, RLS policies, all `SECURITY DEFINER` RPCs.
