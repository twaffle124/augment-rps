import React, { useEffect } from 'react';
import { X, FileText, ShieldCheck } from 'lucide-react';
import { sound } from '../utils/sound';

interface LegalModalProps {
  docType: 'terms' | 'privacy';
  onClose: () => void;
}

export const LegalModal: React.FC<LegalModalProps> = ({ docType, onClose }) => {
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

  const isTerms = docType === 'terms';

  return (
    <div
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4"
      onClick={() => {
        sound.playClick();
        onClose();
      }}
    >
      <div
        className="brutal-card flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl bg-[#F4F1EA]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b-[3px] border-black bg-[#FFD60A] px-5 py-3.5">
          <div className="flex items-center gap-2">
            {isTerms ? (
              <FileText className="h-5 w-5 stroke-[2.8]" />
            ) : (
              <ShieldCheck className="h-5 w-5 stroke-[2.8]" />
            )}
            <h2 className="font-display text-xl text-black sm:text-2xl">
              {isTerms ? '서비스 이용약관' : '개인정보처리방침'}
            </h2>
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

        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs font-bold leading-relaxed text-neutral-800 sm:text-sm">
          {isTerms ? (
            <>
              <section className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-1.5 text-base text-black">제1조 (목적 및 서비스 제공)</h3>
                <p>
                  본 약관은 「증강 가위바위보(Augmented RPS)」(이하 &ldquo;서비스&rdquo;)의 이용 조건 및 절차,
                  회원과 운영자 간의 권리·의무를 규정함을 목적으로 합니다. 서비스는 온라인 랜덤 매치, 친구 대전,
                  로컬 2인 대전, 재화(코인) 및 스킨 상점 기능을 제공합니다.
                </p>
              </section>

              <section className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-1.5 text-base text-black">제2조 (유료/무료 코인 및 재화 규정)</h3>
                <ul className="list-disc space-y-1 pl-4">
                  <li>게임 내 코인은 매치 승리·패배 참여, 일일 첫 승리 보너스 등 플레이를 통해 무상으로 지급되는 가상 재화입니다.</li>
                  <li>무료 지급 코인은 현금으로 환급되거나 타인에게 양도·거래될 수 없습니다.</li>
                  <li>추후 유료 결제 재화가 도입되는 경우 관련 전자상거래법 기준에 따라 청약철회 및 환불 규정을 별도 고지하며, 사용 완료된 디지털 아이템(스킨 등)은 청약철회가 제한될 수 있습니다.</li>
                  <li>회원 탈퇴 시 보유 중인 모든 코인과 구매한 스킨은 즉시 소멸되며 복구되지 않습니다.</li>
                </ul>
              </section>

              <section className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-1.5 text-base text-black">제3조 (부정행위·어뷰징·AFK 제재 조항)</h3>
                <ul className="list-disc space-y-1 pl-4">
                  <li>다중 계정을 이용한 고의 패배, 레이팅·코인 부당 획득(어뷰징), 클라이언트 변조 및 비정상 패킷 전송 행위는 엄격히 금지됩니다.</li>
                  <li>대전 중 고의적인 잠수(AFK) 또는 드래프트 시간 초과 누적으로 인한 이탈 패배 시 패배 보상 코인(0 코인)이 미지급되며 레이팅이 차감됩니다.</li>
                  <li>부정행위가 적발된 계정은 사전 통보 없이 코인·레이팅 회수, 스킨 회수 또는 서비스 이용 영구 제한 조치를 받을 수 있습니다.</li>
                </ul>
              </section>

              <section className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-1.5 text-base text-black">제4조 (회원 탈퇴)</h3>
                <p>
                  회원은 언제든지 로비의 [설정 → 회원 탈퇴] 메뉴를 통해 계정을 삭제할 수 있으며, 탈퇴 완료 시
                  계정 정보 및 모든 게임 데이터는 즉시 파기됩니다.
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-1.5 text-base text-black">1. 수집하는 개인정보 항목</h3>
                <ul className="list-disc space-y-1 pl-4">
                  <li><strong>필수 수집 항목:</strong> 이메일 주소, 계정 고유 식별자(UID), 게임 닉네임</li>
                  <li><strong>서비스 이용 중 자동 생성·저장 항목:</strong> 매치 전적(승/패), 레이팅 점수, 보유 코인, 보유/장착 스킨 목록, 일일 첫 승리 보너스 수령일, 매치 매칭 대기열(일시적 Peer ID)</li>
                </ul>
              </section>

              <section className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-1.5 text-base text-black">2. 개인정보의 수집 및 이용 목적</h3>
                <ul className="list-disc space-y-1 pl-4">
                  <li>회원 식별, 소셜(Google) 및 이메일 로그인 인증 유지</li>
                  <li>10초 온라인 랜덤 매치 상대 매칭 및 레이팅·전적·코인·스킨 데이터 저장</li>
                  <li>중복 보상 방지, 어뷰징 및 비정상 이용(AFK 등) 방지</li>
                </ul>
              </section>

              <section className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-1.5 text-base text-black">3. 개인정보 보유 및 이용 기간</h3>
                <p>
                  회원의 개인정보 및 게임 프로필 데이터는 서비스 이용 기간 동안 보유하며,
                  <strong> 회원 탈퇴 요청 시 지체 없이 즉시 파기(DB 영구 삭제)</strong>합니다.
                  매칭 대기열 정보는 매칭 완료·취소 시 즉시 삭제됩니다.
                </p>
              </section>

              <section className="rounded-xl border-2 border-black bg-[#FFFDF7] p-4">
                <h3 className="font-display mb-1.5 text-base text-black">4. 이용자의 권리 및 파기 방법</h3>
                <p>
                  이용자는 언제든지 [설정 → 회원 탈퇴] 기능을 통해 본인의 계정(auth.users)과 프로필(profiles)
                  일체를 직접 삭제할 수 있으며, 삭제된 데이터는 복구가 불가능한 방식으로 즉시 제거됩니다.
                </p>
              </section>
            </>
          )}
        </div>

        <div className="border-t-2 border-black bg-[#FFFDF7] p-3 text-right">
          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            className="brutal-btn rounded-xl bg-black px-5 py-2 text-sm font-black text-[#FFD60A]"
          >
            확인
          </button>
        </div>
      </div>
    </div>
  );
};
