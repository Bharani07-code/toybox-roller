import { Camera, Minus, Plus, Sparkles, X } from 'lucide-react';
import { useState } from 'react';

const PHOTO_STICKERS = [
  { id: '', label: 'None' },
  { id: 'TOYBOX!', label: 'TOYBOX!' },
  { id: 'MEGA!', label: 'MEGA!' },
  { id: 'GG!', label: 'GG!' },
  { id: '★', label: '★' },
];

interface PhotoModeOverlayProps {
  onZoom: (delta: number) => void;
  onSnapshot: (opts: { vignette: boolean; bokeh: boolean; sticker: string }) => void;
  onExit: () => void;
}

export function PhotoModeOverlay({ onZoom, onSnapshot, onExit }: PhotoModeOverlayProps) {
  const [vignette, setVignette] = useState(true);
  const [bokeh, setBokeh] = useState(false);
  const [sticker, setSticker] = useState('TOYBOX!');

  return (
    <div className="fixed inset-0 z-30 pointer-events-none flex flex-col justify-between p-4">
      {/* Optional visual framing vignette (pure CSS radial gradient, no backdrop-filter) */}
      {vignette && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(0,0,0,0) 56%, rgba(25,28,38,0.48) 100%)',
          }}
        />
      )}
      {bokeh && (
        <div className="fixed inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-[14%] left-[10%] w-24 h-24 rounded-full bg-[#FFE8A3]/25 border border-white/25" />
          <div className="absolute top-[22%] right-[12%] w-32 h-32 rounded-full bg-[#A8E0FF]/20 border border-white/25" />
          <div className="absolute bottom-[18%] left-[18%] w-28 h-28 rounded-full bg-[#FFC2DA]/20 border border-white/25" />
          <div className="absolute bottom-[24%] right-[20%] w-20 h-20 rounded-full bg-white/20 border border-white/25" />
        </div>
      )}

      {/* Top badge */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="bg-[#FDF5E3]/95 border-[3px] border-[#333847] rounded-2xl px-4 py-1.5 shadow-[0_4px_0_#333847] font-display text-sm text-[#333847] flex items-center gap-2">
          <Camera className="w-4 h-4 text-[#FF6B6B]" />
          PHOTO MODE · DRAG TO ORBIT · SCROLL TO ZOOM
        </div>
        <button
          type="button"
          onClick={onExit}
          aria-label="Exit photo mode"
          className="pointer-events-auto bg-[#FF6B6B] text-white border-[3px] border-[#333847] rounded-xl p-2 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Sticker preview */}
      {sticker && (
        <div className="relative z-10 flex justify-center">
          <div className="font-display text-5xl sm:text-6xl text-[#FFD93D] [text-shadow:4px_4px_0_#333847] opacity-85">
            {sticker}
          </div>
        </div>
      )}

      {/* Bottom toolbar */}
      <div className="relative z-10 flex justify-center">
        <div className="pointer-events-auto bg-[#FDF5E3]/95 border-[3.5px] border-[#333847] rounded-2xl shadow-[0_6px_0_#333847] p-3 flex flex-wrap items-center justify-center gap-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => onZoom(-1.2)}
              aria-label="Zoom in"
              className="bg-white text-[#333847] border-2 border-[#333847] rounded-lg p-1.5 cursor-pointer hover:bg-[#FFF9EC]"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onZoom(1.2)}
              aria-label="Zoom out"
              className="bg-white text-[#333847] border-2 border-[#333847] rounded-lg p-1.5 cursor-pointer hover:bg-[#FFF9EC]"
            >
              <Minus className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setVignette((v) => !v)}
            className={`font-display text-xs px-3 py-1.5 rounded-xl border-2 border-[#333847] cursor-pointer ${
              vignette ? 'bg-[#4DA8E0] text-white' : 'bg-white text-[#333847]'
            }`}
          >
            Vignette
          </button>

          <button
            type="button"
            onClick={() => setBokeh((b) => !b)}
            className={`font-display text-xs px-3 py-1.5 rounded-xl border-2 border-[#333847] cursor-pointer flex items-center gap-1 ${
              bokeh ? 'bg-[#9B5DE5] text-white' : 'bg-white text-[#333847]'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" /> Bokeh
          </button>

          <div className="flex items-center gap-1">
            {PHOTO_STICKERS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => setSticker(s.id)}
                className={`font-display text-xs px-2 py-1 rounded-lg border-2 border-[#333847] cursor-pointer ${
                  sticker === s.id ? 'bg-[#FFD93D] text-[#333847]' : 'bg-white text-[#333847]'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onSnapshot({ vignette, bokeh, sticker })}
            className="font-display text-sm bg-[#6BCB77] hover:brightness-105 text-white [text-shadow:1.5px_1.5px_0_#333847] border-[2.5px] border-[#333847] rounded-xl px-4 py-1.5 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1.5"
          >
            <Camera className="w-4 h-4" /> SNAP PNG
          </button>
        </div>
      </div>
    </div>
  );
}
