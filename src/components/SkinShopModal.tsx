import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Check,
  ShoppingBag,
  Sparkles,
  Hand,
  Image as ImageIcon,
  ChevronLeft,
  ChevronRight,
  Smile,
  RefreshCw,
} from 'lucide-react';
import { ALL_HANDS, HAND_META, TIER_META } from '../data/augments';
import { SKINS, SKIN_MAP } from '../data/skins';
import { BACKGROUNDS, BG_MAP } from '../data/backgrounds';
import {
  EMOTES,
  EMOTE_MAP,
  EMOTE_PRICE,
  MAX_EQUIPPED_EMOTES,
  getDailyShopEmotes,
  normalizeEquippedEmotes,
  normalizeOwnedEmotes,
} from '../data/emotes';
import { BgId, SkinId, UserProfile } from '../types/game';
import { sound } from '../utils/sound';
import { HandIcon } from './HandIcon';
import { CoinIcon } from './CoinIcon';

interface SkinShopModalProps {
  profile: UserProfile | null;
  onClose: () => void;
  onOpenAuth?: () => void;
  onBuySkin: (skinId: SkinId, price: number) => Promise<{ error?: string }>;
  onEquipSkin: (skinId: SkinId) => Promise<{ error?: string }>;
  onBuyBg: (bgId: BgId, price: number) => Promise<{ error?: string }>;
  onEquipBg: (bgId: BgId) => Promise<{ error?: string }>;
  onBuyEmote: (emoteId: string, price: number) => Promise<{ error?: string }>;
  onEquipEmotes: (emoteIds: string[]) => Promise<{ error?: string }>;
}

export const SkinShopModal: React.FC<SkinShopModalProps> = ({
  profile,
  onClose,
  onOpenAuth,
  onBuySkin,
  onEquipSkin,
  onBuyBg,
  onEquipBg,
  onBuyEmote,
  onEquipEmotes,
}) => {
  const [shopTab, setShopTab] = useState<'skin' | 'bg' | 'emote'>('bg');
  const [selectedSkinId, setSelectedSkinId] = useState<SkinId>(
    profile?.equipped_skin ?? 'default',
  );
  const [selectedBgId, setSelectedBgId] = useState<BgId>(
    profile?.equipped_bg ?? 'default_cream',
  );
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        sound.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const isLoggedInProfile = Boolean(profile);
  const equippedSkinForPreview: SkinId = profile?.equipped_skin ?? 'default';

  const selectedSkin = SKIN_MAP[selectedSkinId];
  const selectedBg = BG_MAP[selectedBgId];
  const activeItem = shopTab === 'skin' ? selectedSkin : selectedBg;
  const activeTier = TIER_META[activeItem.tier];

  const isOwned =
    shopTab === 'skin'
      ? profile
        ? profile.owned_skins.includes(selectedSkinId)
        : selectedSkinId === 'default'
      : profile
        ? profile.owned_bgs.includes(selectedBgId)
        : selectedBgId === 'default_cream';

  const isEquipped =
    shopTab === 'skin'
      ? profile
        ? profile.equipped_skin === selectedSkinId
        : selectedSkinId === 'default'
      : profile
        ? profile.equipped_bg === selectedBgId
        : selectedBgId === 'default_cream';

  const canAfford = profile ? profile.coins >= activeItem.price : false;

  const scrollCarousel = (dir: -1 | 1) => {
    const el = carouselRef.current;
    if (!el) return;
    sound.playClick();
    el.scrollBy({ left: dir * 240, behavior: 'smooth' });
  };

  const handleBuy = async () => {
    if (!profile || busy || isOwned) return;
    setFeedback(null);
    setBusy(true);
    const res =
      shopTab === 'skin'
        ? await onBuySkin(selectedSkin.id, selectedSkin.price)
        : await onBuyBg(selectedBg.id, selectedBg.price);
    if (res.error) {
      setBusy(false);
      sound.playDefeat();
      setFeedback({ type: 'err', text: res.error });
      return;
    }

    // Auto-equip immediately after purchase for 1-click convenience
    const equipRes =
      shopTab === 'skin'
        ? await onEquipSkin(selectedSkin.id)
        : await onEquipBg(selectedBg.id);
    setBusy(false);

    sound.playAugmentPick(activeItem.tier);
    setFeedback({
      type: 'ok',
      text: equipRes.error
        ? `[${activeItem.name}] ${shopTab === 'skin' ? '스킨을' : '배경을'} 구매했습니다!`
        : `[${activeItem.name}] ${shopTab === 'skin' ? '스킨을' : '배경을'} 구매하고 바로 적용했습니다!`,
    });
  };

  const handleEquip = async () => {
    if (!profile || busy || !isOwned || isEquipped) return;
    setFeedback(null);
    setBusy(true);
    const res =
      shopTab === 'skin'
        ? await onEquipSkin(selectedSkin.id)
        : await onEquipBg(selectedBg.id);
    setBusy(false);
    if (res.error) {
      setFeedback({ type: 'err', text: res.error });
    } else {
      sound.playTokenPlace();
      setFeedback({
        type: 'ok',
        text: `[${activeItem.name}] ${shopTab === 'skin' ? '스킨이' : '배경이'} 장착되었습니다!`,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 p-3 sm:p-5"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="brutal-card flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-[3px] border-black bg-[#FFD60A] px-3 py-2.5 sm:px-5 sm:py-3">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              <ShoppingBag className="h-4 w-4 stroke-[2.8] sm:h-5 sm:w-5" />
              <h2 className="font-display text-xl text-black sm:text-3xl">상점</h2>
            </div>

            {/* Category Tabs: 배경 / 스킨(업데이트 예정) */}
            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShopTab('bg');
                  setFeedback(null);
                  carouselRef.current?.scrollTo({ left: 0, behavior: 'auto' });
                }}
                className={`brutal-btn flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-black sm:px-3 sm:text-sm ${
                  shopTab === 'bg' ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 stroke-[2.8]" />
                <span>배경</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShopTab('emote');
                  setFeedback(null);
                }}
                className={`brutal-btn flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-black sm:px-3 sm:text-sm ${
                  shopTab === 'emote' ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
                }`}
              >
                <Smile className="h-3.5 w-3.5 stroke-[2.8]" />
                <span>이모지</span>
              </button>
              <button
                type="button"
                disabled
                title="스킨 상점은 업데이트 예정입니다."
                className="flex cursor-not-allowed items-center gap-1 whitespace-nowrap rounded-lg border-2 border-black/40 bg-[#E5E0D5]/80 px-2 py-1 text-[10px] font-black text-neutral-500 opacity-75 sm:px-3 sm:text-xs"
              >
                <Hand className="h-3 w-3 shrink-0 stroke-[2.5] sm:h-3.5 sm:w-3.5" />
                <span>스킨(준비중)</span>
              </button>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {!isLoggedInProfile && onOpenAuth && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onClose();
                  onOpenAuth();
                }}
                className="brutal-btn rounded-lg bg-black px-2 py-1 text-[11px] font-black text-[#FFD60A] sm:rounded-xl sm:px-3 sm:py-1.5 sm:text-xs"
              >
                로그인
              </button>
            )}
            <div className="inline-flex h-8 items-center gap-1 rounded-lg border-2 border-black bg-[#FFFDF7] px-2 font-num text-xs font-black shadow-[2px_2px_0px_#111] sm:h-9 sm:gap-1.5 sm:rounded-xl sm:px-3 sm:text-sm">
              <CoinIcon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span>{profile ? profile.coins.toLocaleString() : '-'}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="brutal-btn flex h-8 w-8 items-center justify-center rounded-lg bg-[#FFFDF7] sm:h-9 sm:w-9"
              aria-label="닫기"
            >
              <X className="h-4 w-4 stroke-[3] sm:h-5 sm:w-5" />
            </button>
          </div>
        </div>

        {shopTab === 'emote' ? (
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {feedback && (
              <div
                className={`rounded-xl border-2 border-black px-3.5 py-2 text-center text-xs font-black ${
                  feedback.type === 'ok' ? 'bg-[#22C55E] text-white' : 'bg-[#FF4D4D] text-white'
                }`}
              >
                {feedback.text}
              </div>
            )}

            {/* Today's 5 Random Rotating Emojis */}
            {(() => {
              const dailyEmotes = getDailyShopEmotes();
              const ownedEmotes = normalizeOwnedEmotes(profile?.owned_emotes);
              const equippedEmotes = normalizeEquippedEmotes(
                profile?.equipped_emotes,
                ownedEmotes,
              );

              const handleBuyEmote = async (emoteId: string) => {
                if (!isLoggedInProfile) {
                  onClose();
                  onOpenAuth?.();
                  return;
                }
                if (busy) return;
                setFeedback(null);
                setBusy(true);
                const res = await onBuyEmote(emoteId, EMOTE_PRICE);
                setBusy(false);
                if (res.error) {
                  sound.playDefeat();
                  setFeedback({ type: 'err', text: res.error });
                } else {
                  sound.playVictory();
                  const def = EMOTE_MAP[emoteId];
                  setFeedback({
                    type: 'ok',
                    text: `${def?.emoji ?? ''} [${def?.label ?? emoteId}] 이모지를 구매했습니다!`,
                  });
                }
              };

              const handleToggleEquipEmote = async (emoteId: string) => {
                if (!isLoggedInProfile) {
                  onClose();
                  onOpenAuth?.();
                  return;
                }
                if (busy) return;
                const isEquipped = equippedEmotes.includes(emoteId);
                let next: string[];
                if (isEquipped) {
                  if (equippedEmotes.length <= 1) {
                    sound.playDefeat();
                    setFeedback({
                      type: 'err',
                      text: '최소 1개 이상의 이모지를 장착해야 합니다.',
                    });
                    return;
                  }
                  next = equippedEmotes.filter((id) => id !== emoteId);
                } else {
                  if (equippedEmotes.length >= MAX_EQUIPPED_EMOTES) {
                    sound.playDefeat();
                    setFeedback({
                      type: 'err',
                      text: `최대 ${MAX_EQUIPPED_EMOTES}개까지 장착할 수 있습니다. 기존 슬롯을 눌러 해제해 주세요.`,
                    });
                    return;
                  }
                  next = [...equippedEmotes, emoteId];
                }
                setBusy(true);
                setFeedback(null);
                const res = await onEquipEmotes(next);
                setBusy(false);
                if (res.error) {
                  sound.playDefeat();
                  setFeedback({ type: 'err', text: res.error });
                } else {
                  sound.playTokenPlace();
                }
              };

              return (
                <>
                  <div className="rounded-2xl border-[3px] border-black bg-[#FFFDF7] p-4 shadow-[4px_4px_0px_#111]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-xl text-black">오늘의 이모지 상점</h3>
                        <p className="text-[11px] font-bold text-neutral-600">
                          매일 자정(KST) 무작위 5종이 진열됩니다.
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-lg border-2 border-black bg-[#FFF3B0] px-2.5 py-1 text-[11px] font-black text-black">
                        <RefreshCw className="h-3 w-3 stroke-[2.8]" />
                        매일 00:00 갱신
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
                      {dailyEmotes.map((em) => {
                        const isOwned = ownedEmotes.includes(em.id);
                        const canAfford = (profile?.coins ?? 0) >= EMOTE_PRICE;
                        return (
                          <div
                            key={em.id}
                            className={`flex flex-col items-center justify-between rounded-xl border-2 border-black p-2.5 text-center ${
                              isOwned ? 'bg-[#ECFDF5]' : 'bg-[#F4F1EA]'
                            }`}
                          >
                            <div className="text-3xl leading-none">{em.emoji}</div>
                            <div className="mt-1.5 text-xs font-black text-black">{em.label}</div>
                            {isOwned ? (
                              <span className="mt-2 inline-flex w-full items-center justify-center gap-0.5 rounded-lg border-2 border-black bg-[#22C55E] py-1 text-[11px] font-black text-white">
                                <Check className="h-3 w-3 stroke-[3]" />
                                보유 중
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={busy || (isLoggedInProfile && !canAfford)}
                                onClick={() => void handleBuyEmote(em.id)}
                                className={`mt-2 inline-flex w-full items-center justify-center gap-1 rounded-lg border-2 border-black py-1 font-num text-[11px] font-black ${
                                  !isLoggedInProfile || canAfford
                                    ? 'brutal-btn bg-[#FFD60A] text-black'
                                    : 'cursor-not-allowed bg-neutral-200 text-neutral-500 opacity-70'
                                }`}
                              >
                                <CoinIcon className="h-3 w-3 shrink-0" />
                                <span>{EMOTE_PRICE}</span>
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Equipped 4-Slot Emote Deck */}
                  <div className="rounded-2xl border-[3px] border-black bg-[#FFFDF7] p-4 shadow-[4px_4px_0px_#111]">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-lg text-black">
                        장착 중인 이모지 ({equippedEmotes.length}/{MAX_EQUIPPED_EMOTES})
                      </h3>
                      <span className="text-[11px] font-bold text-neutral-600">
                        대전 중 최대 4개 사용
                      </span>
                    </div>

                    <div className="mt-2.5 grid grid-cols-4 gap-2">
                      {Array.from({ length: MAX_EQUIPPED_EMOTES }).map((_, idx) => {
                        const id = equippedEmotes[idx];
                        const def = id ? EMOTE_MAP[id] : null;
                        return def ? (
                          <button
                            key={id}
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleEquipEmote(id)}
                            title="눌러서 장착 해제"
                            className="brutal-btn flex flex-col items-center justify-center rounded-xl bg-[#FFF3B0] py-2.5 text-center"
                          >
                            <span className="text-2xl leading-none">{def.emoji}</span>
                            <span className="mt-1 text-[10px] font-black text-black">
                              {def.label}
                            </span>
                          </button>
                        ) : (
                          <div
                            key={`empty-${idx}`}
                            className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-black/30 bg-[#F4F1EA] py-3 text-[10px] font-bold text-neutral-400"
                          >
                            빈 슬롯
                          </div>
                        );
                      })}
                    </div>

                    <h4 className="mt-4 text-xs font-black text-neutral-700">
                      보유 이모지 ({ownedEmotes.length}/{EMOTES.length})
                    </h4>
                    <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
                      {EMOTES.filter((e) => ownedEmotes.includes(e.id)).map((em) => {
                        const isEquipped = equippedEmotes.includes(em.id);
                        return (
                          <button
                            key={em.id}
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleEquipEmote(em.id)}
                            className={`flex flex-col items-center justify-center rounded-xl border-2 border-black py-2 text-center transition-transform active:scale-95 ${
                              isEquipped
                                ? 'bg-[#FFD60A] shadow-[2px_2px_0px_#111]'
                                : 'bg-[#F4F1EA] hover:bg-white'
                            }`}
                          >
                            <span className="text-2xl leading-none">{em.emoji}</span>
                            <span className="mt-1 text-[10px] font-black text-black">
                              {em.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        ) : (
          <>
        {/* Fixed Preview Panel (Top) */}
        <div className="shrink-0 p-4 pb-2 sm:p-5 sm:pb-3">
          <div className="rounded-2xl border-[3px] border-black bg-[#FFFDF7] p-4 shadow-[4px_4px_0px_#111]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="mb-1 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`rounded border-2 border-black px-2 py-0.5 text-[11px] font-black ${activeTier.badgeBg} ${activeTier.badgeText}`}
                  >
                    ★ {activeTier.label}
                  </span>
                  {shopTab === 'skin' && selectedSkin.id === 'golden_gauntlet' && (
                    <span className="inline-flex items-center gap-0.5 rounded border border-black bg-[#FFD60A] px-1.5 py-0.5 text-[10px] font-black text-black">
                      <Sparkles className="h-3 w-3" /> 승리 스파크
                    </span>
                  )}
                </div>
                <h3 className="font-display text-2xl leading-tight text-black">
                  {activeItem.name}
                </h3>
              </div>

              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg border-2 border-black bg-[#F4F1EA] px-2.5 py-1 font-num text-xs font-black text-black">
                {activeItem.price === 0 ? (
                  '무료 기본'
                ) : (
                  <>
                    <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                    {activeItem.price.toLocaleString()}
                  </>
                )}
              </span>
            </div>

            <p className="mt-1.5 h-[2.5rem] overflow-hidden text-xs font-bold leading-relaxed text-neutral-700">
              {activeItem.description}
            </p>

            {/* Preview Stage (Fixed Height — All 3 Hands at Once for Skin / Live Lobby for Bg) */}
            {shopTab === 'skin' ? (
              <div className="mt-2.5 flex h-[138px] w-full items-center justify-around gap-2 rounded-xl border-2 border-black bg-[#F4F1EA] px-3 py-3 sm:h-[152px] sm:gap-4">
                {ALL_HANDS.map((h) => (
                  <div key={h} className="flex flex-col items-center gap-1.5">
                    <HandIcon
                      hand={h}
                      skinId={selectedSkin.id}
                      size={84}
                      isWinner={selectedSkin.id === 'golden_gauntlet'}
                    />
                    <span className="rounded border border-black bg-[#FFFDF7] px-2 py-0.5 text-[11px] font-black text-black">
                      {HAND_META[h].label}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div
                className={`mt-2.5 flex h-[138px] w-full flex-col items-center justify-center gap-2 rounded-xl border-[2.5px] border-black p-3 shadow-[inset_0_0_0_2px_rgba(0,0,0,0.06)] sm:h-[152px] ${selectedBg.cssClass}`}
              >
                <div className="flex items-center gap-2.5">
                  <HandIcon hand="rock" skinId={equippedSkinForPreview} size={52} className="-rotate-6" />
                  <HandIcon
                    hand="scissors"
                    skinId={equippedSkinForPreview}
                    size={56}
                    className="-translate-y-1 rotate-3"
                  />
                  <HandIcon hand="paper" skinId={equippedSkinForPreview} size={52} className="rotate-6" />
                </div>
                <span
                  className={`font-display text-lg ${
                    selectedBg.isDark
                      ? 'text-[#FFFDF7] drop-shadow-[0_2px_0_#000]'
                      : 'text-black'
                  }`}
                >
                  증강 가위바위보
                </span>
              </div>
            )}

            {/* Action Bar */}
            <div className="mt-3">
              {feedback && (
                <div
                  className={`mb-2 rounded-lg border-2 border-black px-3 py-1.5 text-center text-xs font-black ${
                    feedback.type === 'ok' ? 'bg-[#22C55E] text-white' : 'bg-[#FF4D4D] text-white'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              {!isLoggedInProfile && !isEquipped ? (
                <button
                  type="button"
                  disabled
                  className="brutal-btn w-full rounded-xl bg-[#E5E0D5] py-2.5 font-display text-lg text-neutral-600"
                >
                  로그인 후 구매 가능
                </button>
              ) : isEquipped ? (
                <button
                  type="button"
                  disabled
                  className="brutal-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#22C55E] py-2.5 font-display text-lg text-white"
                >
                  <Check className="h-5 w-5 stroke-[3]" />
                  선택됨
                </button>
              ) : isOwned ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleEquip}
                  className="brutal-btn w-full rounded-xl bg-[#2563EB] py-2.5 font-display text-lg text-white"
                >
                  {busy ? '장착 중...' : '장착하기'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || !canAfford}
                  onClick={handleBuy}
                  className={`brutal-btn flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 font-display text-lg ${
                    canAfford ? 'bg-[#FFD60A] text-black' : 'bg-[#E5E0D5] text-neutral-600'
                  }`}
                >
                  {busy ? (
                    '구매 중...'
                  ) : canAfford ? (
                    <>
                      <CoinIcon className="h-5 w-5 shrink-0" />
                      <span>{activeItem.price.toLocaleString()} 구매</span>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <CoinIcon className="h-4 w-4 shrink-0 opacity-60" />
                      <span>부족 ({activeItem.price.toLocaleString()} 필요)</span>
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Horizontal Scrollable Carousel */}
        <div className="relative shrink-0 px-4 pb-4 pt-1 sm:px-5 sm:pb-5">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[11px] font-black text-neutral-600">
              ← 좌우로 드래그해서 {shopTab === 'skin' ? '스킨' : '배경'} 선택 →
            </span>
            <div className="hidden items-center gap-1 sm:flex">
              <button
                type="button"
                onClick={() => scrollCarousel(-1)}
                aria-label="이전"
                className="brutal-btn flex h-7 w-7 items-center justify-center rounded-md bg-[#FFFDF7]"
              >
                <ChevronLeft className="h-4 w-4 stroke-[3]" />
              </button>
              <button
                type="button"
                onClick={() => scrollCarousel(1)}
                aria-label="다음"
                className="brutal-btn flex h-7 w-7 items-center justify-center rounded-md bg-[#FFFDF7]"
              >
                <ChevronRight className="h-4 w-4 stroke-[3]" />
              </button>
            </div>
          </div>

          <div
            ref={carouselRef}
            className="no-scrollbar flex gap-2.5 overflow-x-auto pb-1.5 pt-1 snap-x snap-mandatory"
          >
            {shopTab === 'skin'
              ? SKINS.map((skin) => {
                  const tier = TIER_META[skin.tier];
                  const owned = profile
                    ? profile.owned_skins.includes(skin.id)
                    : skin.id === 'default';
                  const equipped = profile
                    ? profile.equipped_skin === skin.id
                    : skin.id === 'default';
                  const selected = selectedSkinId === skin.id;

                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setSelectedSkinId(skin.id);
                        setFeedback(null);
                      }}
                      className={`brutal-card-interactive flex w-[124px] shrink-0 snap-start flex-col rounded-2xl p-1 text-left sm:w-[134px] ${tier.cardClass} ${
                        selected ? 'ring-4 ring-black -translate-y-0.5' : 'opacity-90 hover:opacity-100'
                      }`}
                    >
                      <div className="flex h-full flex-col items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] p-2 text-center">
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className={`rounded border border-black px-1 py-0.5 text-[9px] font-black ${tier.badgeBg} ${tier.badgeText}`}
                          >
                            {tier.label}
                          </span>
                          {equipped ? (
                            <span className="rounded border border-black bg-[#22C55E] px-1 py-0.5 text-[9px] font-black text-white">
                              장착
                            </span>
                          ) : owned ? (
                            <span className="rounded border border-black bg-[#E2E8F0] px-1 py-0.5 text-[9px] font-black text-black">
                              보유
                            </span>
                          ) : null}
                        </div>

                        <div className="my-1.5">
                          <HandIcon
                            hand="rock"
                            skinId={skin.id}
                            size={56}
                            isWinner={skin.id === 'golden_gauntlet'}
                          />
                        </div>

                        <div className="w-full">
                          <div className="font-display truncate text-sm leading-tight text-black">
                            {skin.name}
                          </div>
                          <div className="mt-0.5 inline-flex items-center justify-center gap-0.5 font-num text-[11px] font-black text-neutral-700">
                            {skin.price === 0 ? (
                              '무료'
                            ) : (
                              <>
                                <CoinIcon className="h-3 w-3 shrink-0" />
                                {skin.price.toLocaleString()}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              : BACKGROUNDS.map((bg) => {
                  const tier = TIER_META[bg.tier];
                  const owned = profile
                    ? profile.owned_bgs.includes(bg.id)
                    : bg.id === 'default_cream';
                  const equipped = profile
                    ? profile.equipped_bg === bg.id
                    : bg.id === 'default_cream';
                  const selected = selectedBgId === bg.id;

                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setSelectedBgId(bg.id);
                        setFeedback(null);
                      }}
                      className={`brutal-card-interactive flex w-[124px] shrink-0 snap-start flex-col rounded-2xl p-1 text-left sm:w-[134px] ${tier.cardClass} ${
                        selected ? 'ring-4 ring-black -translate-y-0.5' : 'opacity-90 hover:opacity-100'
                      }`}
                    >
                      <div className="flex h-full flex-col items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] p-2 text-center">
                        <div className="flex w-full items-center justify-between gap-1">
                          <span
                            className={`rounded border border-black px-1 py-0.5 text-[9px] font-black ${tier.badgeBg} ${tier.badgeText}`}
                          >
                            {tier.label}
                          </span>
                          {equipped ? (
                            <span className="rounded border border-black bg-[#22C55E] px-1 py-0.5 text-[9px] font-black text-white">
                              장착
                            </span>
                          ) : owned ? (
                            <span className="rounded border border-black bg-[#E2E8F0] px-1 py-0.5 text-[9px] font-black text-black">
                              보유
                            </span>
                          ) : null}
                        </div>

                        <div
                          className={`my-1.5 h-[56px] w-full rounded-xl border-2 border-black shadow-[2px_2px_0px_#111] ${bg.cssClass}`}
                        />

                        <div className="w-full">
                          <div className="font-display truncate text-sm leading-tight text-black">
                            {bg.name}
                          </div>
                          <div className="mt-0.5 inline-flex items-center justify-center gap-0.5 font-num text-[11px] font-black text-neutral-700">
                            {bg.price === 0 ? (
                              '무료'
                            ) : (
                              <>
                                <CoinIcon className="h-3 w-3 shrink-0" />
                                {bg.price.toLocaleString()}
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
          </div>
        </div>
          </>
        )}
      </div>
    </div>
  );
};
