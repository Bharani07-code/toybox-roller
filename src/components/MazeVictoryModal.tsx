import React, { useState } from 'react';
import { ArrowRight, Check, Copy, Flame, Home, RotateCcw, Shuffle, Star, Trophy } from 'lucide-react';
import { formatMazeTime } from '../game/mazeConfig';
import { formatShareCode, type MazeRank } from '../game/mazeNextGen';

interface MazeVictoryModalProps {
  mapName: string;
  seed: number;
  elapsedSec: number;
  stars: number;
  rank: MazeRank;
  hintsUsed: number;
  bestTime: number | null;
  isNewBest: boolean;
  isDailyRun?: boolean;
  dailyStreak?: number;
  hasNextMap: boolean;
  onNextMap: () => void;
  onReplay: () => void;
  onNewSeed: () => void;
  onMenu: () => void;
}

const RANK_STYLES: Record<MazeRank, string> = {
  'S+': 'border-[#FFF5B8] bg-gradient-to-b from-[#FFD84D] to-[#F59E0B] text-[#1A1530]',
  S: 'border-[#7DD3FC] bg-gradient-to-b from-[#38BDF8] to-[#0284C7] text-[#082F49]',
  A: 'border-[#6EE7B7] bg-[#065F46] text-[#ECFDF5]',
  B: 'border-white/25 bg-[#1E2552] text-[#E2E8F0]',
};

export const MazeVictoryModal: React.FC<MazeVictoryModalProps> = ({
  mapName,
  seed,
  elapsedSec,
  stars,
  rank,
  hintsUsed,
  bestTime,
  isNewBest,
  isDailyRun,
  dailyStreak,
  hasNextMap,
  onNextMap,
  onReplay,
  onNewSeed,
  onMenu,
}) => {
  const [copied, setCopied] = useState(false);
  const shareCode = formatShareCode(seed);

  const handleCopy = () => {
    try {
      void navigator.clipboard?.writeText(shareCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restrictions
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 12, 30, 0.84)' }}
    >
      <div
        className="w-[92vw] max-w-[392px] rounded-[28px] border border-[#FFD129]/55 bg-[#121636] p-6 text-center text-[#FFF8EB]"
        style={{
          boxShadow: '0 24px 56px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,209,41,0.16)',
        }}
      >
        <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FFF5B8]/60 bg-gradient-to-b from-[#FFD84D] to-[#F59E0B] text-[#1A1530]">
          <Trophy className="h-6 w-6" />
        </div>

        <h2
          className="text-3xl leading-none tracking-wide text-[#FFD129]"
          style={{ fontFamily: '"Lilita One", sans-serif' }}
        >
          {isDailyRun ? 'DAILY CLEARED!' : 'MAZE CLEARED!'}
        </h2>
        <p className="mt-1 text-xs font-bold text-[#CBD5E1]/85">
          {mapName} · {shareCode}
        </p>

        {isDailyRun && typeof dailyStreak === 'number' && dailyStreak > 0 && (
          <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-[#F59E0B]/60 bg-[#3B210B] px-3 py-0.5 text-[11px] font-black text-[#FCD34D]">
            <Flame className="h-3.5 w-3.5 text-[#F97316]" />
            {dailyStreak} Day Streak
          </div>
        )}

        <div className="my-3.5 flex items-center justify-center gap-3">
          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((idx) => (
              <Star
                key={idx}
                className={`h-9 w-9 transition-transform ${
                  idx <= stars
                    ? 'scale-105 fill-[#FFD129] text-[#FFD129]'
                    : 'fill-[#1F2552] text-[#3B4275]'
                }`}
                strokeWidth={2}
              />
            ))}
          </div>
          <div
            className={`flex h-11 min-w-[46px] items-center justify-center rounded-xl border-2 px-2 text-xl leading-none font-black ${RANK_STYLES[rank]}`}
            style={{ fontFamily: '"Lilita One", sans-serif' }}
          >
            {rank}
          </div>
        </div>

        <div className="mb-3 grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl border border-white/15 bg-[#0A0D24] px-3 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Clear Time
            </div>
            <div
              className="mt-0.5 text-2xl leading-none tabular-nums text-[#FFF8EB]"
              style={{ fontFamily: '"Lilita One", sans-serif' }}
            >
              {formatMazeTime(elapsedSec)}
            </div>
            {isNewBest && (
              <div className="mt-1 text-[10px] font-black uppercase text-[#FFD129]">
                New Best · PB Ghost!
              </div>
            )}
            {!isNewBest && bestTime !== null && (
              <div className="mt-1 text-[10px] font-semibold text-[#94A3B8]">
                Best {formatMazeTime(bestTime)}
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-white/15 bg-[#0A0D24] px-3 py-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#94A3B8]">
              Hints Used
            </div>
            <div
              className="mt-0.5 text-2xl leading-none tabular-nums text-[#FFF8EB]"
              style={{ fontFamily: '"Lilita One", sans-serif' }}
            >
              {hintsUsed}
            </div>
            <div className="mt-1 text-[10px] font-bold text-[#34D399]">
              {hintsUsed === 0 ? 'Pure Solve!' : 'Smart Assist'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="mb-3 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#FFD129]/45 bg-[#2A2210] text-xs font-black text-[#FFF5B8] active:translate-y-0.5"
        >
          {copied ? <Check className="h-3.5 w-3.5 text-[#34D399]" /> : <Copy className="h-3.5 w-3.5 text-[#FFD129]" />}
          {copied ? `Copied ${shareCode}!` : `Share Maze Code: ${shareCode}`}
        </button>

        {hasNextMap && (
          <button
            type="button"
            onClick={onNextMap}
            className="mb-2.5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#FFF5B8]/60 bg-gradient-to-b from-[#FFD84D] to-[#F59E0B] text-lg font-black text-[#1A1530] active:translate-y-0.5"
            style={{ fontFamily: '"Lilita One", sans-serif' }}
          >
            NEXT MAZE <ArrowRight className="h-5 w-5" />
          </button>
        )}

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onReplay}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-[#F59E0B]/40 bg-[#2E1F14] text-xs font-bold text-[#FCD34D] active:translate-y-0.5"
          >
            <RotateCcw className="h-4 w-4" /> Replay
          </button>
          <button
            type="button"
            onClick={onNewSeed}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-[#C084FC]/35 bg-[#231942] text-xs font-bold text-[#E9D5FF] active:translate-y-0.5"
          >
            <Shuffle className="h-4 w-4" /> New
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex min-h-[42px] items-center justify-center gap-1 rounded-xl border border-white/20 bg-[#1A204C] text-xs font-bold text-white active:translate-y-0.5"
          >
            <Home className="h-4 w-4" /> Menu
          </button>
        </div>

        <div className="mt-3 text-[10px] font-black tracking-[0.3em] text-[#FFD129]/75 uppercase">
          BY KBT
        </div>
      </div>
    </div>
  );
};
