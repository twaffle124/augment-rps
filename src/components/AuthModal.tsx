import React, { useEffect, useState } from 'react';
import { X, Mail, Lock, LogIn, UserPlus, AlertCircle } from 'lucide-react';
import { sound } from '../utils/sound';
import { TERMS_CONSENT_STORAGE_KEY } from '../hooks/useAuth';
import { LegalModal } from './LegalModal';

interface AuthModalProps {
  reasonMessage?: string | null;
  initialError?: string | null;
  isSupabaseConfigured: boolean;
  onClose: () => void;
  onGoogleLogin: () => Promise<{ error?: string }>;
  onEmailLogin: (email: string, password: string) => Promise<{ error?: string }>;
  onEmailSignUp: (
    email: string,
    password: string,
  ) => Promise<{ error?: string; needsEmailConfirm?: boolean }>;
  onResetPassword: (email: string) => Promise<{ error?: string }>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  reasonMessage,
  initialError,
  isSupabaseConfigured,
  onClose,
  onGoogleLogin,
  onEmailLogin,
  onEmailSignUp,
  onResetPassword,
}) => {
  const [tab, setTab] = useState<'login' | 'signup' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'terms' | 'privacy' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(initialError ?? null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialError) setErrorMsg(initialError);
  }, [initialError]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !legalDoc) {
        sound.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose, legalDoc]);

  const handleGoogle = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    if (tab === 'signup' && !agreedTerms) {
      setErrorMsg('회원가입을 위해 [필수] 서비스 이용약관 및 개인정보처리방침에 동의해 주세요.');
      return;
    }
    if (tab === 'signup' && agreedTerms) {
      try {
        sessionStorage.setItem(TERMS_CONSENT_STORAGE_KEY, '1');
      } catch {
        // ignore storage errors
      }
    }
    sound.playClick();
    setSubmitting(true);
    const res = await onGoogleLogin();
    setSubmitting(false);
    if (res.error) setErrorMsg(res.error);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (tab === 'reset') {
      if (!email.trim()) {
        setErrorMsg('비밀번호를 재설정할 이메일 주소를 입력해 주세요.');
        return;
      }
      sound.playTokenPlace();
      setSubmitting(true);
      const res = await onResetPassword(email.trim());
      setSubmitting(false);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        sound.playVictory();
        setInfoMsg('비밀번호 재설정 링크를 이메일로 보냈습니다. 메일함(스팸함 포함)을 확인해 주세요!');
      }
      return;
    }

    if (!email.trim() || password.length < 6) {
      setErrorMsg('올바른 이메일과 6자 이상의 비밀번호를 입력해 주세요.');
      return;
    }

    if (tab === 'signup' && !agreedTerms) {
      setErrorMsg('[필수] 서비스 이용약관 및 개인정보처리방침에 동의해야 가입할 수 있습니다.');
      return;
    }

    sound.playTokenPlace();
    setSubmitting(true);

    if (tab === 'login') {
      const res = await onEmailLogin(email.trim(), password);
      setSubmitting(false);
      if (res.error) {
        setErrorMsg(res.error);
      } else {
        onClose();
      }
    } else {
      if (tab === 'signup') {
        try {
          sessionStorage.setItem(TERMS_CONSENT_STORAGE_KEY, '1');
        } catch {
          // ignore storage errors
        }
      }
      const res = await onEmailSignUp(email.trim(), password);
      setSubmitting(false);
      if (res.error) {
        setErrorMsg(res.error);
      } else if (res.needsEmailConfirm) {
        setInfoMsg('가입 확인 이메일이 발송되었습니다! 메일함에서 인증 후 로그인해 주세요.');
        setTab('login');
      } else {
        onClose();
      }
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[65] flex items-center justify-center bg-black/60 p-4"
        onClick={() => {
          sound.playClick();
          onClose();
        }}
      >
        <div
          className="brutal-card w-full max-w-md overflow-hidden rounded-2xl bg-[#F4F1EA]"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b-[3px] border-black bg-[#FFD60A] px-5 py-3.5">
            <div className="flex items-center gap-2">
              {tab === 'login' ? (
                <LogIn className="h-5 w-5 stroke-[2.8]" />
              ) : (
                <UserPlus className="h-5 w-5 stroke-[2.8]" />
              )}
              <h2 className="font-display text-2xl text-black">
                {tab === 'login' ? '로그인' : '회원가입'}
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

          <div className="p-5">
            {/* Reason Prompt Banner */}
            {reasonMessage && (
              <div className="mb-4 flex items-start gap-2 rounded-xl border-2 border-black bg-[#2563EB] px-3.5 py-2.5 text-xs font-black text-white shadow-[3px_3px_0px_#111]">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{reasonMessage}</span>
              </div>
            )}

            {!isSupabaseConfigured && (
              <div className="mb-4 rounded-xl border-2 border-black bg-[#FFF3B0] px-3.5 py-2.5 text-xs font-bold text-black">
                ⚠️ 현재 <code>VITE_SUPABASE_URL</code> / <code>VITE_SUPABASE_ANON_KEY</code> 환경변수가
                설정되지 않았습니다. <code>.env</code> 또는 Vercel 환경변수에 키를 입력하면 로그인·랜덤매치·상점이
                활성화됩니다.
              </div>
            )}

            {/* Tab Switcher */}
            <div className="mb-4 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setTab('login');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`brutal-btn rounded-xl py-2 text-sm font-black ${
                  tab === 'login' ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
                }`}
              >
                로그인
              </button>
              <button
                type="button"
                onClick={() => {
                  sound.playClick();
                  setTab('signup');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`brutal-btn rounded-xl py-2 text-sm font-black ${
                  tab === 'signup' ? 'bg-black text-[#FFD60A]' : 'bg-[#FFFDF7] text-black'
                }`}
              >
                회원가입
              </button>
            </div>

            {errorMsg && (
              <div className="mb-3 rounded-xl border-2 border-black bg-[#FF4D4D] px-3.5 py-2.5 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
                ⚠️ {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div className="mb-3 rounded-xl border-2 border-black bg-[#22C55E] px-3.5 py-2.5 text-xs font-black text-white shadow-[2px_2px_0px_#111]">
                ✅ {infoMsg}
              </div>
            )}

            {/* Google Social Login */}
            <button
              type="button"
              disabled={submitting}
              onClick={handleGoogle}
              className="brutal-btn mb-4 flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#FFFDF7] py-3 text-sm font-black text-black"
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                />
                <path
                  fill="#34A853"
                  d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                />
              </svg>
              <span>Google 계정으로 계속하기</span>
            </button>

            <div className="mb-4 flex items-center gap-2 text-xs font-black text-neutral-500">
              <div className="h-[2px] flex-1 bg-black/15" />
              <span>또는</span>
              <div className="h-[2px] flex-1 bg-black/15" />
            </div>

            {/* Email / Password Form */}
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-black text-neutral-700">이메일</label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border-2 border-black bg-[#FFFDF7] py-2.5 pl-9 pr-3 text-sm font-bold outline-none focus:bg-white"
                  />
                </div>
              </div>

              {tab !== 'reset' && (
                <div>
                  <label className="mb-1 block text-xs font-black text-neutral-700">
                    비밀번호 (6자 이상)
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full rounded-xl border-2 border-black bg-[#FFFDF7] py-2.5 pl-9 pr-3 text-sm font-bold outline-none focus:bg-white"
                    />
                  </div>
                </div>
              )}

              {/* Mandatory Terms & Privacy Consent for Sign Up */}
              {tab === 'signup' && (
                <div className="rounded-xl border-2 border-black bg-[#FFFDF7] p-3">
                  <label className="flex cursor-pointer items-start gap-2 text-xs font-black text-black">
                    <input
                      type="checkbox"
                      checked={agreedTerms}
                      onChange={(e) => setAgreedTerms(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-black"
                    />
                    <span>[필수] 서비스 이용약관 및 개인정보처리방침에 동의합니다</span>
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2 pl-6">
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setLegalDoc('terms');
                      }}
                      className="rounded border-2 border-black bg-[#F4F1EA] px-2 py-0.5 text-[11px] font-black text-black hover:bg-[#FFD60A]"
                    >
                      약관 보기
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sound.playClick();
                        setLegalDoc('privacy');
                      }}
                      className="rounded border-2 border-black bg-[#F4F1EA] px-2 py-0.5 text-[11px] font-black text-black hover:bg-[#FFD60A]"
                    >
                      방침 보기
                    </button>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || (tab === 'signup' && !agreedTerms)}
                className="brutal-btn mt-1 w-full rounded-xl bg-[#FFD60A] py-3 font-display text-xl text-black"
              >
                {submitting
                  ? '처리 중...'
                  : tab === 'login'
                    ? '이메일로 로그인'
                    : tab === 'reset'
                      ? '재설정 메일 보내기'
                      : '동의하고 회원가입'}
              </button>

              {tab === 'login' && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setTab('reset');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="text-xs font-black text-neutral-600 underline underline-offset-2 hover:text-black"
                  >
                    비밀번호를 잊으셨나요?
                  </button>
                </div>
              )}
              {tab === 'reset' && (
                <div className="pt-1 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playClick();
                      setTab('login');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="text-xs font-black text-neutral-600 underline underline-offset-2 hover:text-black"
                  >
                    로그인으로 돌아가기
                  </button>
                </div>
              )}
            </form>
          </div>
        </div>
      </div>

      {legalDoc && <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />}
    </>
  );
};
