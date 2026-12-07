import React, { useEffect, useState } from 'react';
import { X, Check, ShoppingBag, Sparkles, Hand, Image as ImageIcon } from 'lucide-react';
import { ALL_HANDS, HAND_META, TIER_META } from '../data/augments';
import { SKINS, SKIN_MAP } from '../data/skins';
import { BACKGROUNDS, BG_MAP } from '../data/backgrounds';
import { BgId, HandType, SkinId, UserProfile } from '../types/game';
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
}

export const SkinShopModal: React.FC<SkinShopModalProps> = ({
  profile,
  onClose,
  onOpenAuth,
  onBuySkin,
  onEquipSkin,
  onBuyBg,
  onEquipBg,
}) => {
  const [shopTab, setShopTab] = useState<'skin' | 'bg'>('skin');
  const [selectedSkinId, setSelectedSkinId] = useState<SkinId>(
    profile?.equipped_skin ?? 'default',
  );
  const [selectedBgId, setSelectedBgId] = useState<BgId>(
    profile?.equipped_bg ?? 'default_cream',
  );
  const [previewHand, setPreviewHand] = useState<HandType>('rock');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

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

  // Active item derived state (skin vs bg)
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

  const handleBuy = async () => {
    if (!profile || busy || isOwned) return;
    setFeedback(null);
    setBusy(true);
    const res =
      shopTab === 'skin'
        ? await onBuySkin(selectedSkin.id, selectedSkin.price)
        : await onBuyBg(selectedBg.id, selectedBg.price);
    setBusy(false);
    if (res.error) {
      sound.playDefeat();
      setFeedback({ type: 'err', text: res.error });
    } else {
      sound.playAugmentPick(activeItem.tier);
      setFeedback({
        type: 'ok',
        text: `[${activeItem.name}] ${shopTab === 'skin' ? '스킨을' : '배경을'} 구매했습니다!`,
      });
    }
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
        className="brutal-card flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-black bg-[#FFD60A] px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5 stroke-[2.8]" />
              <h2 className="font-display text-2xl text-black sm:text-3xl">상점</h2>
            </div>

            {/* Category Tabs: Hand Skins / Backgrounds */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShopTab('skin');
                  setFeedback(null);
                }}
                className={`brutal-btn flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black sm:px-3 sm:text-sm ${
                  shopTab === 'skin' ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
                }`}
              >
                <Hand className="h-3.5 w-3.5 stroke-[2.8]" />
                <span>손 스킨</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setShopTab('bg');
                  setFeedback(null);
                }}
                className={`brutal-btn flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-black sm:px-3 sm:text-sm ${
                  shopTab === 'bg' ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 stroke-[2.8]" />
                <span>배경</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isLoggedInProfile && onOpenAuth && (
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onClose();
                  onOpenAuth();
                }}
                className="brutal-btn rounded-xl bg-black px-3 py-1.5 text-xs font-black text-[#FFD60A]"
              >
                로그인
              </button>
            )}
            <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-black bg-[#FFFDF7] px-3 py-1 font-num text-sm font-black shadow-[2px_2px_0px_#111]">
              <CoinIcon className="h-4 w-4 shrink-0" />
              <span>{profile ? profile.coins.toLocaleString() : '-'}</span>
              <span className="text-xs text-neutral-600">코인</span>
            </div>

            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onClose();
              }}
              className="brutal-btn flex h-9 w-9 items-center justify-center rounded-lg bg-[#FFFDF7]"
              aria-label="닫기"
            >
              <X className="h-5 w-5 stroke-[3]" />
            </button>
          </div>
        </div>

        {/* Main Content: Interactive Preview + Catalog Grid */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 md:grid-cols-[310px_1fr] sm:p-5">
          {/* Left: Interactive Preview Panel */}
          <div className="flex flex-col justify-between rounded-2xl border-[3px] border-black bg-[#FFFDF7] p-4 shadow-[4px_4px_0px_#111]">
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <span
                  className={`rounded border-2 border-black px-2 py-0.5 text-[11px] font-black ${activeTier.badgeBg} ${activeTier.badgeText}`}
                >
                  ★ {activeTier.label}
                </span>
                <span className="inline-flex items-center gap-1 font-num text-xs font-black text-neutral-500">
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

              <h3 className="font-display text-2xl text-black">{activeItem.name}</h3>
              <p className="mt-1 h-[3.6rem] overflow-hidden text-xs font-bold leading-relaxed text-neutral-700">
                {activeItem.description}
              </p>

              {/* Big Preview Stage */}
              {shopTab === 'skin' ? (
                <div className="mt-3 flex flex-col items-center rounded-xl border-2 border-black bg-[#F4F1EA] p-4">
                  <HandIcon
                    hand={previewHand}
                    skinId={selectedSkin.id}
                    size={112}
                    isWinner={selectedSkin.id === 'golden_gauntlet'}
                  />
                  <div className="mt-2 flex h-6 items-center justify-center">
                    {selectedSkin.id === 'golden_gauntlet' && (
                      <span className="inline-flex items-center gap-0.5 rounded border border-black bg-[#FFD60A] px-1.5 py-0.5 text-[10px] font-black text-black">
                        <Sparkles className="h-3 w-3" /> 승리 스파크
                      </span>
                    )}
                  </div>

                  {/* 3 Motion Toggle Buttons */}
                  <div className="mt-3 grid w-full grid-cols-3 gap-2">
                    {ALL_HANDS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => {
                          sound.playClick();
                          setPreviewHand(h);
                        }}
                        className={`brutal-btn rounded-lg py-1.5 text-xs font-black ${
                          previewHand === h ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
                        }`}
                      >
                        {HAND_META[h].label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-col items-center rounded-xl border-2 border-black bg-[#F4F1EA] p-4">
                  {/* Live Miniature Background Preview with Equipped Hands */}
                  <div
                    className={`flex h-[156px] w-full flex-col items-center justify-center gap-2 rounded-xl border-[2.5px] border-black p-3 shadow-[3px_3px_0px_#111] ${selectedBg.cssClass}`}
                  >
                    <div className="flex items-center gap-2">
                      <HandIcon hand="rock" skinId={equippedSkinForPreview} size={44} className="-rotate-6" />
                      <HandIcon
                        hand="scissors"
                        skinId={equippedSkinForPreview}
                        size={48}
                        className="-translate-y-1 rotate-3"
                      />
                      <HandIcon hand="paper" skinId={equippedSkinForPreview} size={44} className="rotate-6" />
                    </div>
                    <span
                      className={`font-display text-base ${
                        selectedBg.isDark
                          ? 'text-[#FFFDF7] drop-shadow-[0_2px_0_#000]'
                          : 'text-black'
                      }`}
                    >
                      증강 가위바위보
                    </span>
                  </div>
                  <div className="mt-2 flex h-6 items-center justify-center">
                    <span className="text-[11px] font-black text-neutral-600">
                      로비 · 전투 화면 전체 적용
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-4">
              {feedback && (
                <div
                  className={`mb-2.5 rounded-lg border-2 border-black px-3 py-1.5 text-center text-xs font-black ${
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
                  className="brutal-btn w-full rounded-xl bg-[#E5E0D5] py-3 font-display text-lg text-neutral-600"
                >
                  로그인 후 구매 가능
                </button>
              ) : isEquipped ? (
                <button
                  type="button"
                  disabled
                  className="brutal-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#22C55E] py-3 font-display text-lg text-white"
                >
                  <Check className="h-5 w-5 stroke-[3]" />
                  {isLoggedInProfile ? '현재 장착 중' : '장착됨'}
                </button>
              ) : isOwned ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleEquip}
                  className="brutal-btn w-full rounded-xl bg-[#2563EB] py-3 font-display text-xl text-white"
                >
                  {busy ? '장착 중...' : '장착하기'}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy || !canAfford}
                  onClick={handleBuy}
                  className={`brutal-btn flex w-full items-center justify-center gap-1.5 rounded-xl py-3 font-display text-xl ${
                    canAfford ? 'bg-[#FFD60A] text-black' : 'bg-[#E5E0D5] text-neutral-600'
                  }`}
                >
                  {busy ? (
                    '구매 중...'
                  ) : canAfford ? (
                    <>
                      <CoinIcon className="h-5 w-5 shrink-0" />
                      <span>{activeItem.price.toLocaleString()} 코인으로 구매</span>
                    </>
                  ) : (
                    `코인 부족 (${activeItem.price.toLocaleString()} 필요)`
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Right: 6 Items Catalog Grid */}
          {shopTab === 'skin' ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {SKINS.map((skin) => {
                const tier = TIER_META[skin.tier];
                const owned = profile ? profile.owned_skins.includes(skin.id) : skin.id === 'default';
                const equipped = profile ? profile.equipped_skin === skin.id : skin.id === 'default';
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
                    className={`brutal-card-interactive flex flex-col rounded-2xl p-1.5 text-left ${tier.cardClass} ${
                      selected ? 'ring-4 ring-black scale-[1.01]' : ''
                    }`}
                  >
                    <div className="flex h-full flex-col items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] p-3 text-center">
                      <div className="flex w-full items-center justify-between gap-1">
                        <span
                          className={`rounded border border-black px-1.5 py-0.5 text-[10px] font-black ${tier.badgeBg} ${tier.badgeText}`}
                        >
                          {tier.label}
                        </span>
                        {equipped ? (
                          <span className="rounded border border-black bg-[#22C55E] px-1.5 py-0.5 text-[10px] font-black text-white">
                            장착 중
                          </span>
                        ) : owned ? (
                          <span className="rounded border border-black bg-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-black text-black">
                            보유
                          </span>
                        ) : null}
                      </div>

                      <div className="my-2.5">
                        <HandIcon
                          hand={previewHand}
                          skinId={skin.id}
                          size={68}
                          isWinner={skin.id === 'golden_gauntlet'}
                        />
                      </div>

                      <div className="w-full">
                        <div className="font-display text-base leading-tight text-black">
                          {skin.name}
                        </div>
                        <div className="mt-1 inline-flex items-center justify-center gap-1 font-num text-xs font-black text-neutral-700">
                          {skin.price === 0 ? (
                            '무료'
                          ) : (
                            <>
                              <CoinIcon className="h-3.5 w-3.5 shrink-0" />
                              {skin.price.toLocaleString()}
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {BACKGROUNDS.map((bg) => {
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
                    className={`brutal-card-interactive flex flex-col rounded-2xl p-1.5 text-left ${tier.cardClass} ${
                      selected ? 'ring-4 ring-black scale-[1.01]' : ''
                    }`}
                  >
                    <div className="flex h-full flex-col items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] p-3 text-center">
                      <div className="flex w-full items-center justify-between gap-1">
                        <span
                          className={`rounded border border-black px-1.5 py-0.5 text-[10px] font-black ${tier.badgeBg} ${tier.badgeText}`}
                        >
                          {tier.label}
                        </span>
                        {equipped ? (
                          <span className="rounded border border-black bg-[#22C55E] px-1.5 py-0.5 text-[10px] font-black text-white">
                            장착 중
                          </span>
                        ) : owned ? (
                          <span className="rounded border border-black bg-[#E2E8F0] px-1.5 py-0.5 text-[10px] font-black text-black">
                            보유
                          </span>
                        ) : null}
                      </div>

                      <div
                        className={`my-2.5 h-[68px] w-full rounded-xl border-[2.5px] border-black shadow-[2px_2px_0px_#111] ${bg.cssClass}`}
                      />

                      <div className="w-full">
                        <div className="font-display text-base leading-tight text-black">
                          {bg.name}
                        </div>
                        <div className="mt-1 inline-flex items-center justify-center gap-1 font-num text-xs font-black text-neutral-700">
                          {bg.price === 0 ? (
                            '무료'
                          ) : (
                            <>
                              <CoinIcon className="h-3.5 w-3.5 shrink-0" />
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
          )}
        </div>
      </div>
    </div>
  );
};
