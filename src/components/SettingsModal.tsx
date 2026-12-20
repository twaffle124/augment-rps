import React, { useState } from 'react';
import { Download, FileText, Settings, Ticket, Trash2, X } from 'lucide-react';
import { GameSettings } from '../types/game';
import { CoinText } from './CoinIcon';
import { sound } from '../utils/sound';
import { bgm } from '../utils/bgm';
import { usePwaInstall } from '../hooks/usePwaInstall';

interface SettingsModalProps {
  muted: boolean;
  settings: GameSettings;
  isLoggedIn: boolean;
  onClose: () => void;
  onToggleMute: () => void;
  onUpdateSettings: (next: Partial<GameSettings>) => void;
  onOpenAuth: (reason?: string) => void;
  onRedeemCoupon: (code: string) => Promise<{ error?: string; grantedCoins?: number }>;
  onDeleteAccount: () => Promise<{ error?: string }>;
  onOpenLegal: (doc: 'terms' | 'privacy') => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  muted,
  settings,
  isLoggedIn,
  onClose,
  onToggleMute,
  onUpdateSettings,
  onOpenAuth,
  onRedeemCoupon,
  onDeleteAccount,
  onOpenLegal,
}) => {
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [withdrawing, setWithdrawing] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponFeedback, setCouponFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const pwa = usePwaInstall();

  const handleSubmitCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (couponBusy) return;
    if (!isLoggedIn) {
      sound.playClick();
      onClose();
      onOpenAuth('쿠폰을 등록하려면 로그인해 주세요.');
      return;
    }
    setCouponFeedback(null);
    setCouponBusy(true);
    const res = await onRedeemCoupon(couponCode);
    setCouponBusy(false);
    if (res.error) {
      sound.playDefeat();
      setCouponFeedback({ type: 'err', text: res.error });
    } else {
      sound.playVictory();
      setCouponCode('');
      setCouponFeedback({
        type: 'ok',
        text: `쿠폰 등록 완료! ${(res.grantedCoins ?? 0).toLocaleString()}🪙 지급되었습니다.`,
      });
    }
  };

  const handleConfirmWithdraw = async () => {
    setWithdrawError(null);
    setWithdrawing(true);
    const res = await onDeleteAccount();
    setWithdrawing(false);
    if (res.error) {
      setWithdrawError(res.error);
    } else {
      sound.playClick();
      setConfirmWithdraw(false);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="brutal-card max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-[#F4F1EA] p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b-[3px] border-black pb-3">
          <div className="flex items-center gap-2">
            <Settings className="h-5 w-5 stroke-[2.8]" />
            <h2 className="font-display text-2xl text-black">게임 설정</h2>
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

        <div className="space-y-3">
          {/* Sound Toggle & Volume Slider */}
          <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-black text-black">효과음 (SFX)</div>
                <div className="text-xs font-bold text-neutral-600">
                  타격음, 카드 뒤집기, 타이머 소리
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleMute}
                className={`brutal-btn rounded-lg px-3.5 py-1.5 text-xs font-black ${
                  !muted ? 'bg-[#22C55E] text-white' : 'bg-neutral-300 text-black'
                }`}
              >
                {!muted ? '켜짐' : '꺼짐'}
              </button>
            </div>

            <div className="mt-3 flex items-center gap-3 border-t border-dashed border-black/20 pt-2.5">
              <span className="text-xs font-black text-neutral-700">볼륨</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                disabled={muted}
                value={settings.volume}
                onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                onPointerUp={() => sound.playClick()}
                onKeyUp={() => sound.playClick()}
                aria-label="효과음 볼륨"
                className="h-2.5 flex-1 cursor-pointer appearance-none rounded-full border-2 border-black bg-[#E5E0D5] accent-[#FFD60A] disabled:opacity-45"
              />
              <span className="font-num w-10 text-right text-xs font-black text-black">
                {muted ? '0%' : `${settings.volume}%`}
              </span>
            </div>
          </div>

          {/* BGM Toggle */}
          <div className="flex items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
            <div>
              <div className="flex items-center gap-1.5 text-sm font-black text-black">
                <span>배경음악 (BGM)</span>
                {bgm.isHolidayActive() && (
                  <span className="rounded border border-black bg-[#E0F2FE] px-1.5 py-0.5 text-[10px] font-black text-black">
                    ❄️ 홀리데이 리믹스
                  </span>
                )}
              </div>
              <div className="text-xs font-bold text-neutral-600">
                메인 화면 및 매치 중 배경음악 재생
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onUpdateSettings({ bgmEnabled: !settings.bgmEnabled });
              }}
              className={`brutal-btn rounded-lg px-3.5 py-1.5 text-xs font-black ${
                settings.bgmEnabled ? 'bg-[#22C55E] text-white' : 'bg-neutral-300 text-black'
              }`}
            >
              {settings.bgmEnabled ? '켜짐' : '꺼짐'}
            </button>
          </div>

          {/* Screen Shake Toggle */}
          <div className="flex items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
            <div>
              <div className="text-sm font-black text-black">화면 흔들림 연출</div>
              <div className="text-xs font-bold text-neutral-600">
                강타 및 특수 증강 발동 시 타격감
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onUpdateSettings({ shakeEnabled: !settings.shakeEnabled });
              }}
              className={`brutal-btn rounded-lg px-3.5 py-1.5 text-xs font-black ${
                settings.shakeEnabled ? 'bg-[#22C55E] text-white' : 'bg-neutral-300 text-black'
              }`}
            >
              {settings.shakeEnabled ? '켜짐' : '꺼짐'}
            </button>
          </div>

          {/* Mobile Haptic Vibration Toggle */}
          <div className="flex items-center justify-between rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
            <div>
              <div className="text-sm font-black text-black">모바일 진동 (햅틱)</div>
              <div className="text-xs font-bold text-neutral-600">
                패 선택 및 타격 시 진동 피드백 (지원 기기)
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                const next = !settings.hapticEnabled;
                onUpdateSettings({ hapticEnabled: next });
                sound.setHapticEnabled(next);
                sound.playClick();
              }}
              className={`brutal-btn rounded-lg px-3.5 py-1.5 text-xs font-black ${
                settings.hapticEnabled ? 'bg-[#22C55E] text-white' : 'bg-neutral-300 text-black'
              }`}
            >
              {settings.hapticEnabled ? '켜짐' : '꺼짐'}
            </button>
          </div>

          {/* PWA App Install */}
          {!pwa.isStandalone && (pwa.canInstall || pwa.isIos) && (
            <div className="rounded-xl border-2 border-black bg-[#FFF3B0] px-4 py-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-black text-black">
                    <Download className="h-4 w-4 stroke-[2.6]" />
                    <span>앱으로 설치 (PWA)</span>
                  </div>
                  <div className="mt-0.5 text-xs font-bold text-neutral-700">
                    {pwa.canInstall
                      ? '홈 화면에 추가해 전체 화면 앱처럼 실행할 수 있어요.'
                      : 'Safari 하단 [공유] 버튼 → [홈 화면에 추가]를 눌러 설치하세요.'}
                  </div>
                </div>
                {pwa.canInstall && (
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      void pwa.promptInstall();
                    }}
                    className="brutal-btn shrink-0 rounded-lg bg-black px-3.5 py-1.5 text-xs font-black text-[#FFD60A]"
                  >
                    설치
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Coupon Redemption */}
          <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-sm font-black text-black">
                  <Ticket className="h-4 w-4 stroke-[2.5]" />
                  <span>쿠폰 등록</span>
                </div>
                <div className="text-xs font-bold text-neutral-600">
                  이벤트·프로모션 쿠폰 코드를 입력하세요
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setCouponOpen((v) => !v);
                  setCouponFeedback(null);
                }}
                className="brutal-btn shrink-0 rounded-lg bg-[#FFD60A] px-3.5 py-1.5 text-xs font-black text-black"
              >
                {couponOpen ? '닫기' : '쿠폰 입력'}
              </button>
            </div>

            {couponOpen && (
              <form
                onSubmit={(e) => void handleSubmitCoupon(e)}
                className="mt-3 space-y-2 border-t border-dashed border-black/20 pt-3"
              >
                <div className="flex gap-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                    placeholder="쿠폰 코드 입력"
                    className="min-w-0 flex-1 rounded-lg border-2 border-black bg-[#F4F1EA] px-3 py-1.5 font-num text-sm font-black uppercase outline-none focus:bg-white"
                  />
                  <button
                    type="submit"
                    disabled={couponBusy}
                    className="brutal-btn shrink-0 rounded-lg bg-black px-4 py-1.5 text-xs font-black text-[#FFD60A] disabled:opacity-50"
                  >
                    {couponBusy ? '확인 중...' : '등록'}
                  </button>
                </div>
                {couponFeedback && (
                  <p
                    className={`text-xs font-black ${
                      couponFeedback.type === 'ok' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                    }`}
                  >
                    <CoinText text={couponFeedback.text} />
                  </p>
                )}
              </form>
            )}
          </div>

          {/* Terms & Privacy Policy Replay Buttons */}
          <div className="rounded-xl border-2 border-black bg-[#FFFDF7] px-4 py-3">
            <div className="mb-2 flex items-center gap-1.5 text-sm font-black text-black">
              <FileText className="h-4 w-4 stroke-[2.5]" />
              <span>약관 및 정책</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onOpenLegal('terms');
                }}
                className="brutal-btn rounded-lg bg-[#F4F1EA] py-2 text-xs font-black text-black"
              >
                서비스 이용약관
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  onOpenLegal('privacy');
                }}
                className="brutal-btn rounded-lg bg-[#F4F1EA] py-2 text-xs font-black text-black"
              >
                개인정보처리방침
              </button>
            </div>
          </div>

          {/* Account Withdrawal (회원 탈퇴) — Bottom of Settings Modal */}
          {isLoggedIn && (
            <div className="mt-4 border-t-2 border-dashed border-black/25 pt-4">
              {!confirmWithdraw ? (
                <button
                  type="button"
                  onClick={() => {
                    sound.playClick();
                    setConfirmWithdraw(true);
                  }}
                  className="brutal-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FFFDF7] py-2.5 text-xs font-black text-[#FF4D4D]"
                >
                  <Trash2 className="h-4 w-4 stroke-[2.5]" />
                  <span>회원 탈퇴</span>
                </button>
              ) : (
                <div className="rounded-xl border-2 border-black bg-[#FEF2F2] p-3.5">
                  <p className="text-xs font-black leading-relaxed text-[#B91C1C]">
                    ⚠️ 정말 탈퇴하시겠습니까? 계정과 전적, 보유 코인, 구매한 스킨이 즉시 영구 삭제되며
                    복구할 수 없습니다.
                  </p>
                  {withdrawError && (
                    <p className="mt-2 text-xs font-black text-[#FF4D4D]">{withdrawError}</p>
                  )}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={withdrawing}
                      onClick={() => void handleConfirmWithdraw()}
                      className="brutal-btn rounded-lg bg-[#FF4D4D] py-2 text-xs font-black text-white"
                    >
                      {withdrawing ? '탈퇴 처리 중...' : '네, 영구 탈퇴'}
                    </button>
                    <button
                      type="button"
                      disabled={withdrawing}
                      onClick={() => {
                        sound.playClick();
                        setConfirmWithdraw(false);
                      }}
                      className="brutal-btn rounded-lg bg-[#FFFDF7] py-2 text-xs font-black text-black"
                    >
                      취소
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
