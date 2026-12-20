import React from 'react';
import { X } from 'lucide-react';
import { AUGMENTS } from '../data/augments';
import { CoinIcon } from './CoinIcon';
import { sound } from '../utils/sound';

interface GameGuideModalProps {
  onClose: () => void;
}

export const GameGuideModal: React.FC<GameGuideModalProps> = ({ onClose }) => {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="brutal-card flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between border-b-[3px] border-black bg-[#FFD60A] px-5 py-3.5">
          <h2 className="font-display text-2xl text-black">게임 설명</h2>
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

        <div className="space-y-3 overflow-y-auto p-5 text-xs font-bold leading-relaxed text-neutral-800 sm:text-sm">
          <p className="rounded-xl border-2 border-black bg-[#FFF3B0] p-3 text-black">
            매 2라운드마다 랜덤 증강 카드를 장착해 가위바위보의 규칙을 뒤집는 전략 심리 대전!
            랭크전, 비공개 대전, 오프라인 대전을 모두 즐길 수 있습니다.
          </p>

          <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
            <h3 className="font-display mb-2 text-base text-black">⚔️ 기본 규칙 & 증강</h3>
            <ul className="space-y-1.5">
              <li>
                • <strong>체력 · 피해량:</strong> 양쪽 체력 100으로 시작하며, 기본 승리 피해량은 20입니다.
              </li>
              <li>
                • <strong>제한 시간:</strong> 패 선택 10초, 증강 선택 30초입니다. (온라인에서 증강 시간 초과 2회 누적 또는 나가기 시 기권 패배 처리)
              </li>
              <li>
                • <strong>증강 드래프트:</strong> 1R 시작과 매 2라운드(3R, 5R, ...)마다 3장 중 1장을 선택합니다. (총 {AUGMENTS.length}종 · 매치당 리롤 1회 · 상단 <strong>증강</strong>에서 전체 확인)
              </li>
              <li>
                • <strong>최대 라운드:</strong> 30라운드까지 결판이 나지 않으면 무승부로 종료됩니다.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
            <h3 className="font-display mb-2 text-base text-black">🌐 대전 모드 안내</h3>
            <ul className="space-y-1.5">
              <li>
                • <strong>랭크전 (로그인):</strong> 실시간으로 무작위 상대와 1:1 대결을 펼칩니다!
              </li>
              <li>
                • <strong>비공개 대전:</strong> 로그인 없이도 4자리 방 코드로 친구를 초대해 1:1 대결이 가능합니다.
              </li>
              <li>
                • <strong>오프라인 대전:</strong> 한 기기에서 화면을 번갈아 보며 친구와 바로 대결합니다!
              </li>
            </ul>
          </div>

          <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
            <h3 className="font-display mb-2 flex items-center gap-1.5 text-base text-black">
              <CoinIcon className="h-4 w-4 shrink-0" />
              <span>보상 · 상점 · 전적</span>
            </h3>
            <ul className="space-y-1.5">
              <li>
                • <strong>랭크전:</strong> 승리 <strong>30~50<CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" /></strong>(티어별 차등) · <strong>⭐ +27~33</strong> / 패배·무승부 <strong>10<CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" /></strong> (패배 감점: 브론즈 0 · 실버 -7~13 · 골드 -17~23 · 플래티넘+ -27~33 · 티어 강등 없음, 이탈·기권 시 <strong>0</strong><CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" />)
              </li>
              <li>
                • <strong>비공개 대전:</strong> 로그인 상태에서 승리 시 <strong>10<CoinIcon className="ml-0.5 inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" /></strong> 지급 (하루 최대 5회)
              </li>
              <li>
                • <strong>미션 · 업적:</strong> 하단 <strong>미션 · 업적</strong>에서 일일 미션(매일 자정 초기화)과 영구 업적을 달성해 추가 <CoinIcon className="inline-block h-3.5 w-3.5 align-middle -translate-y-[1px]" />을 받을 수 있습니다.
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};
