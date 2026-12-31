import { useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Home,
  Play,
  RotateCcw,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';

interface PauseDrawerModalProps {
  puzzleActive: boolean;
  chamberName: string;
  camShort: string;
  muted: boolean;
  qualityMode: 'high' | 'low';
  relicsFound: number;
  relicsTotal: number;
  switchesDone: number;
  switchesTotal: number;
  onResume: () => void;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onToggleQuality: () => void;
  onResetRoom: () => void;
  onFullRestart: () => void;
  onMenu: () => void;
}

export function PauseDrawerModal({
  puzzleActive,
  chamberName,
  camShort,
  muted,
  qualityMode,
  relicsFound,
  relicsTotal,
  switchesDone,
  switchesTotal,
  onResume,
  onCycleCamera,
  onToggleMute,
  onToggleQuality,
  onResetRoom,
  onFullRestart,
  onMenu,
}: PauseDrawerModalProps) {
  const [showHelp, setShowHelp] = useState(false);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#181B26]/65 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game paused menu"
    >
      <div className="w-full max-w-[360px] rounded-[26px] border-[3.5px] border-[#333847] bg-[#FDF5E3] p-5 shadow-[0_12px_0_rgba(51,56,71,0.35)] max-h-[92dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[#333847]/15">
          <div>
            <h2 className="font-display text-2xl leading-none tracking-wide text-[#333847]">
              PAUSED
            </h2>
            {puzzleActive && chamberName && (
              <p className="mt-1 text-xs font-extrabold uppercase tracking-wider text-[#666C7E]">
                {chamberName} · {switchesDone}/{switchesTotal} locks
                {relicsTotal > 0 ? ` · ${relicsFound}/${relicsTotal} ★` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onResume}
            className="min-h-[48px] min-w-[48px] flex items-center justify-center rounded-2xl border-[3px] border-[#333847] bg-[#6BCB77] text-white shadow-[0_3px_0_#333847] active:translate-y-[2px] active:shadow-none cursor-pointer"
            aria-label="Resume game"
          >
            <Play className="w-5 h-5 fill-current" />
          </button>
        </div>

        {/* Primary Resume */}
        <button
          type="button"
          onClick={onResume}
          className="mt-3 w-full min-h-[48px] flex items-center justify-center gap-2 rounded-2xl border-[3px] border-[#333847] bg-[#6BCB77] font-display text-xl tracking-wide text-white shadow-[0_4px_0_#333847] active:translate-y-[2px] active:shadow-none cursor-pointer"
        >
          <Play className="w-5 h-5 fill-current" />
          RESUME
        </button>

        {/* Compact Settings Row */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onCycleCamera}
            className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-2xl border-[2.5px] border-[#333847] bg-white px-2 text-[#333847] shadow-[0_3px_0_#333847] active:translate-y-[2px] active:shadow-none cursor-pointer"
          >
            <Camera className="w-4 h-4 text-[#4DA8E0]" />
            <span className="text-[10px] font-black uppercase tracking-wide leading-none">
              {camShort}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-2xl border-[2.5px] border-[#333847] bg-white px-2 text-[#333847] shadow-[0_3px_0_#333847] active:translate-y-[2px] active:shadow-none cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4 text-[#FF5A5F]" />
            ) : (
              <Volume2 className="w-4 h-4 text-[#6BCB77]" />
            )}
            <span className="text-[10px] font-black uppercase tracking-wide leading-none">
              {muted ? 'MUTED' : 'SOUND'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleQuality}
            className="min-h-[54px] flex flex-col items-center justify-center gap-1 rounded-2xl border-[2.5px] border-[#333847] bg-white px-2 text-[#333847] shadow-[0_3px_0_#333847] active:translate-y-[2px] active:shadow-none cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#FFB703]" />
            <span className="text-[10px] font-black uppercase tracking-wide leading-none">
              {qualityMode === 'high' ? 'HIGH FX' : 'LOW FX'}
            </span>
          </button>
        </div>

        {/* Reset / Restart Actions */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {puzzleActive ? (
            <button
              type="button"
              onClick={onResetRoom}
              className="min-h-[48px] flex items-center justify-center gap-1.5 rounded-2xl border-[2.5px] border-[#333847] bg-[#FFD129] px-3 text-xs font-black uppercase tracking-wide text-[#333847] shadow-[0_3px_0_#333847] active:translate-y-[2px] active:shadow-none cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reset Room
            </button>
          ) : (
            <button
              type="button"
              onClick={onFullRestart}
              className="min-h-[48px] flex items-center justify-center gap-1.5 rounded-2xl border-[2.5px] border-[#333847] bg-[#FFD129] px-3 text-xs font-black uppercase tracking-wide text-[#333847] shadow-[0_3px_0_#333847] active:translate-y-[2px] active:shadow-none cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Restart
            </button>
          )}
          <button
            type="button"
            onClick={onFullRestart}
            className="min-h-[48px] flex items-center justify-center gap-1.5 rounded-2xl border-[2.5px] border-[#333847] bg-[#FFF4DC] px-3 text-xs font-black uppercase tracking-wide text-[#333847] shadow-[0_3px_0_#333847] active:translate-y-[2px] active:shadow-none cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            {puzzleActive ? 'Full Map' : 'Try Again'}
          </button>
        </div>

        {/* Collapsible Controls Help */}
        <button
          type="button"
          onClick={() => setShowHelp((v) => !v)}
          className="mt-3 w-full min-h-[42px] flex items-center justify-between rounded-xl border-2 border-[#333847]/25 bg-white/75 px-3 text-xs font-black uppercase tracking-wide text-[#333847] cursor-pointer"
        >
          <span className="flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-[#4DA8E0]" />
            Controls
          </span>
          {showHelp ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showHelp && (
          <div className="mt-2 rounded-xl border-2 border-[#333847]/20 bg-white/85 p-3 text-[11px] font-bold text-[#444A5C] space-y-1">
            <div><span className="text-[#333847] font-black">WASD / Arrows</span> — Steer &amp; Roll</div>
            <div><span className="text-[#333847] font-black">Space</span> — Jump</div>
            <div><span className="text-[#333847] font-black">Shift (Hold)</span> — Charge Dash &amp; Break Cracked Walls</div>
            <div><span className="text-[#333847] font-black">F (Hold on Shrink Pad)</span> — Unload Toys to Shrink</div>
            <div><span className="text-[#333847] font-black">H</span> — Smart Hint (3 stages)</div>
            <div><span className="text-[#333847] font-black">R / Shift+R</span> — Reset Room / Full Restart</div>
          </div>
        )}

        {/* Back to Menu */}
        <button
          type="button"
          onClick={onMenu}
          className="mt-3 w-full min-h-[48px] flex items-center justify-center gap-2 rounded-2xl border-[2.5px] border-[#333847] bg-[#FF5A5F] text-sm font-black uppercase tracking-wide text-white shadow-[0_3px_0_#333847] active:translate-y-[2px] active:shadow-none cursor-pointer"
        >
          <Home className="w-4 h-4" />
          Main Menu
        </button>
      </div>
    </div>
  );
}
