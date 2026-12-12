import React, { useEffect, useRef } from 'react';
import { Smile, VolumeX } from 'lucide-react';
import { EMOTE_MAP } from '../data/emotes';
import { sound } from '../utils/sound';

interface EmotePickerProps {
  equippedEmotes: string[];
  open: boolean;
  onToggleOpen: () => void;
  onClose: () => void;
  cooldownSec: number;
  muted: boolean;
  onToggleMute: () => void;
  onSelectEmote: (emoteId: string) => void;
  popoverAlign?: 'left' | 'right' | 'center';
  popoverDirection?: 'up' | 'down';
}

export const EmotePicker: React.FC<EmotePickerProps> = ({
  equippedEmotes,
  open,
  onToggleOpen,
  onClose,
  cooldownSec,
  muted,
  onToggleMute,
  onSelectEmote,
  popoverAlign = 'left',
  popoverDirection = 'up',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [open, onClose]);

  const alignClass =
    popoverAlign === 'right'
      ? 'right-0'
      : popoverAlign === 'center'
        ? 'left-1/2 -translate-x-1/2'
        : 'left-0';
  const dirClass = popoverDirection === 'down' ? 'top-10' : 'bottom-10';

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => {
          sound.playClick();
          onToggleOpen();
        }}
        aria-label="이모지 보내기"
        title={cooldownSec > 0 ? `대기 중 (${cooldownSec}초)` : '이모지 보내기'}
        className={`brutal-btn flex h-8 items-center justify-center gap-1 rounded-lg px-2.5 text-xs font-black whitespace-nowrap ${
          open ? 'bg-[#FFD60A] text-black' : 'bg-[#FFFDF7] text-black'
        }`}
      >
        <Smile className="h-4 w-4 stroke-[2.6]" />
        {cooldownSec > 0 && <span className="font-num text-[11px]">{cooldownSec}</span>}
      </button>

      {open && (
        <div className={`brutal-card absolute z-50 w-56 rounded-xl bg-[#FFFDF7] p-2.5 ${dirClass} ${alignClass}`}>
          <div className="mb-2 flex items-center justify-between gap-2 border-b-2 border-black/15 pb-1.5">
            <span className="text-[11px] font-black text-black">
              {cooldownSec > 0 ? `대기 중 (${cooldownSec}초)` : '이모지 보내기'}
            </span>
            <button
              type="button"
              onClick={() => {
                sound.playClick();
                onToggleMute();
              }}
              className={`inline-flex items-center gap-1 rounded border border-black px-1.5 py-0.5 text-[10px] font-black ${
                muted ? 'bg-[#FF4D4D] text-white' : 'bg-[#F4F1EA] text-neutral-700'
              }`}
            >
              <VolumeX className="h-3 w-3" />
              <span>{muted ? '차단됨' : '상대 차단'}</span>
            </button>
          </div>
          {equippedEmotes.length === 0 ? (
            <div className="py-3 text-center text-xs font-bold text-neutral-400">
              장착된 이모지 없음
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-1.5">
              {equippedEmotes.slice(0, 4).map((id) => {
                const def = EMOTE_MAP[id];
                if (!def) return null;
                return (
                  <button
                    key={id}
                    type="button"
                    disabled={cooldownSec > 0}
                    onClick={() => {
                      if (cooldownSec > 0) return;
                      sound.playClick();
                      onSelectEmote(id);
                      onClose();
                    }}
                    title={def.label}
                    className="brutal-btn flex flex-col items-center justify-center rounded-lg bg-[#FFF3B0] py-1.5 text-center disabled:opacity-45"
                  >
                    <span className="text-xl leading-none">{def.emoji}</span>
                    <span className="mt-0.5 text-[9px] font-black text-black">{def.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
