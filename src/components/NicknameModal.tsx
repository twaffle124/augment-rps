import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { sound } from '../utils/sound';
import { CoinIcon } from './CoinIcon';

interface NicknameModalProps {
  onSubmit: (nickname: string) => Promise<{ error?: string }>;
  onSignOut: () => void;
}

export const NicknameModal: React.FC<NicknameModalProps> = ({ onSubmit, onSignOut }) => {
  const [nickname, setNickname] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmed = nickname.trim();
    if (trimmed.length < 2 || trimmed.length > 10) {
      setErrorMsg('닉네임은 2~10자로 입력해 주세요.');
      return;
    }

    sound.playTokenPlace();
    setSubmitting(true);
    const res = await onSubmit(trimmed);
    setSubmitting(false);
    if (res.error) {
      setErrorMsg(res.error);
    } else {
      sound.playVictory();
    }
  };

  return (
    <div className="fixed inset-0 z-[75] flex items-center justify-center bg-black/65 p-4">
      <div className="brutal-card w-full max-w-md rounded-2xl bg-[#F4F1EA] p-6">
        <div className="mb-4 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border-[3px] border-black bg-[#FFD60A] shadow-[4px_4px_0px_#111]">
            <Sparkles className="h-7 w-7 stroke-[2.8]" />
          </div>
          <h2 className="font-display text-3xl text-black">환영합니다!</h2>
          <p className="mt-1 text-xs font-bold text-neutral-700 sm:text-sm">
            게임에서 사용할 닉네임(2~10자)을 설정하세요.
            <br />
            가입 축하{' '}
            <strong className="inline-flex items-center gap-0.5 align-bottom">
              <CoinIcon className="h-3.5 w-3.5 shrink-0" /> 100 코인
            </strong>
            이 기본 지급됩니다!
          </p>
        </div>

        {errorMsg && (
          <div className="mb-3 rounded-xl border-2 border-black bg-[#FF4D4D] px-3 py-2 text-xs font-black text-white">
            ⚠️ {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            maxLength={10}
            value={nickname}
            onChange={(e) => setNickname(e.target.value)}
            placeholder="2~10자 닉네임 입력"
            autoFocus
            className="w-full rounded-xl border-[3px] border-black bg-[#FFFDF7] px-4 py-3 text-center text-lg font-black shadow-[3px_3px_0px_#111] outline-none focus:bg-white"
          />
          <button
            type="submit"
            disabled={submitting || nickname.trim().length < 2}
            className="brutal-btn w-full rounded-xl bg-[#FFD60A] py-3 font-display text-xl text-black"
          >
            {submitting ? '프로필 생성 중...' : '닉네임 확정하고 시작!'}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            sound.playClick();
            onSignOut();
          }}
          className="mt-3 w-full text-center text-xs font-bold text-neutral-500 underline"
        >
          다른 계정으로 로그인
        </button>
      </div>
    </div>
  );
};
