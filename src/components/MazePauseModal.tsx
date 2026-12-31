import React, { useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Flag,
  Ghost,
  Home,
  Play,
  RotateCcw,
  Shuffle,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  formatMazeTime,
  MAZE_TEXTURE_THEMES,
  type MazeCameraMode,
  type MazeTextureTheme,
} from '../game/mazeConfig';
import { formatShareCode } from '../game/mazeNextGen';

interface MazePauseModalProps {
  mapName: string;
  gridSize: number;
  seed: number;
  elapsedSec: number;
  cameraMode: MazeCameraMode;
  headBob: boolean;
  muted: boolean;
  sfxEnabled: boolean;
  sfxVolume: number;
  qualityMode: 'high' | 'low';
  textureTheme: MazeTextureTheme;
  showPbGhost: boolean;
  hasPbGhost: boolean;
  onResume: () => void;
  onToggleCamera: () => void;
  onToggleHeadBob: () => void;
  onToggleMute: () => void;
  onToggleSfx: () => void;
  onChangeSfxVolume: (vol: number) => void;
  onToggleQuality: () => void;
  onChangeTextureTheme: (theme: MazeTextureTheme) => void;
  onTogglePbGhost: () => void;
  onCheckpointReset: () => void;
  onRestart: () => void;
  onNewSeed: () => void;
  onMainMenu: () => void;
}

export const MazePauseModal: React.FC<MazePauseModalProps> = ({
  mapName,
  gridSize,
  seed,
  elapsedSec,
  cameraMode,
  headBob,
  muted,
  sfxEnabled,
  sfxVolume,
  qualityMode,
  textureTheme,
  showPbGhost,
  hasPbGhost,
  onResume,
  onToggleCamera,
  onToggleHeadBob,
  onToggleMute,
  onToggleSfx,
  onChangeSfxVolume,
  onToggleQuality,
  onChangeTextureTheme,
  onTogglePbGhost,
  onCheckpointReset,
  onRestart,
  onNewSeed,
  onMainMenu,
}) => {
  const [showControls, setShowControls] = useState(false);
  const [copied, setCopied] = useState(false);
  const sfxActive = !muted && sfxEnabled;
  const pct = Math.round(sfxVolume * 100);
  const shareCode = formatShareCode(seed);

  const handleCopyCode = () => {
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
      style={{ backgroundColor: 'rgba(10, 12, 30, 0.8)' }}
    >
      <div
        className="max-h-[94dvh] w-[92vw] max-w-[392px] overflow-y-auto rounded-[26px] border border-[#FFD129]/45 bg-[#121636] p-4 text-[#FFF8EB]"
        style={{
          boxShadow: '0 24px 48px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,209,41,0.12)',
        }}
      >
        <div className="mb-2.5 flex items-start justify-between gap-2">
          <div>
            <h2
              className="text-xl leading-none tracking-wide text-[#FFD129]"
              style={{ fontFamily: '"Lilita One", sans-serif' }}
            >
              PAUSED
            </h2>
            <p className="mt-0.5 text-[11px] font-bold text-[#CBD5E1]/80">
              {mapName} · {gridSize}×{gridSize} · #{seed}
            </p>
          </div>
          <div className="rounded-xl border border-[#FFD129]/35 bg-[#0A0D24] px-2.5 py-1 text-sm font-black tabular-nums text-[#FFD129]">
            {formatMazeTime(elapsedSec)}
          </div>
        </div>

        <button
          type="button"
          onClick={onResume}
          className="mb-2.5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-[#FFF5B8]/60 bg-gradient-to-b from-[#FFD84D] to-[#F59E0B] text-base font-black text-[#1A1530] active:translate-y-0.5"
          style={{ fontFamily: '"Lilita One", sans-serif' }}
        >
          <Play className="h-4 w-4 fill-current" /> RESUME
        </button>

        {/* Dedicated Audio & Interactive SFX Section */}
        <div className="mb-2.5 rounded-2xl border border-[#FFD129]/28 bg-[#0A0D24]/92 p-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-black tracking-[0.14em] text-[#FFD129] uppercase">
              Audio &amp; Interactive SFX
            </span>
            <span className="text-[10px] font-bold text-[#CBD5E1]/75">
              Keys · Doors · Wall Shifts
            </span>
          </div>

          <div className="mb-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onToggleMute}
              aria-pressed={!muted}
              className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold active:translate-y-0.5 ${
                muted
                  ? 'border-[#FF6B6B]/45 bg-[#321728] text-[#FDA4AF]'
                  : 'border-[#34D399]/40 bg-[#0F2A2E] text-[#6EE7B7]'
              }`}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              {muted ? 'Muted' : 'Audio On'}
            </button>

            <button
              type="button"
              onClick={onToggleSfx}
              aria-pressed={sfxEnabled}
              className={`flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold active:translate-y-0.5 ${
                sfxEnabled
                  ? 'border-[#FFD129]/50 bg-[#2A2210] text-[#FFF5B8]'
                  : 'border-white/15 bg-[#1A204C] text-white/55'
              }`}
            >
              {sfxEnabled ? <Bell className="h-4 w-4 text-[#FFD129]" /> : <BellOff className="h-4 w-4" />}
              {sfxEnabled ? 'SFX On' : 'SFX Off'}
            </button>
          </div>

          <label className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#E2E8F0]">
              <span>SFX Volume</span>
              <span className={`tabular-nums ${sfxActive ? 'text-[#FFD129]' : 'text-white/40'}`}>
                {sfxActive ? `${pct}%` : 'OFF'}
              </span>
            </div>
            <input
              type="range"
              aria-label="Interactive sound effects volume"
              min={0}
              max={100}
              step={1}
              value={pct}
              disabled={!sfxEnabled || muted}
              onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
              className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[#1E2552] accent-[#FFD129] disabled:cursor-not-allowed disabled:opacity-45"
            />
          </label>
        </div>

        {/* Maze Theme Selector */}
        <div className="mb-2.5 rounded-2xl border border-[#FFD129]/28 bg-[#0A0D24]/92 p-2.5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-black tracking-[0.14em] text-[#FFD129] uppercase">
              Maze Theme
            </span>
            <span className="text-[10px] font-bold text-[#CBD5E1]/75">
              {MAZE_TEXTURE_THEMES.find((t) => t.id === textureTheme)?.label ?? 'Toybox'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Maze texture theme">
            {MAZE_TEXTURE_THEMES.map((theme) => {
              const active = textureTheme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  data-theme-option={theme.id}
                  aria-pressed={active}
                  aria-label={`Use ${theme.label} maze theme`}
                  onClick={() => onChangeTextureTheme(theme.id)}
                  className={`flex min-h-[46px] flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 text-center transition-colors active:translate-y-0.5 ${
                    active
                      ? 'border-[#FFD129] bg-[#2B2310] text-[#FFF5B8] ring-1 ring-[#FFD129]/60'
                      : 'border-white/15 bg-[#161C42] text-[#E2E8F0] hover:border-[#FFD129]/45'
                  }`}
                >
                  <span className="flex h-2.5 w-full max-w-[60px] overflow-hidden rounded-md border border-white/25">
                    <span className="h-full w-[42%]" style={{ backgroundColor: theme.swatchWall }} />
                    <span className="h-full w-[38%]" style={{ backgroundColor: theme.swatchFloor }} />
                    <span className="h-full w-[20%]" style={{ backgroundColor: theme.swatchAccent }} />
                  </span>
                  <span className="text-[10px] font-extrabold leading-tight">
                    {theme.id === 'neon' ? 'Neon Cyberpunk' : theme.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mb-2.5 grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onToggleCamera}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#818CF8]/40 bg-[#1A204C] px-2 text-xs font-bold text-[#CBD5FF] active:translate-y-0.5"
          >
            <Video className="h-4 w-4" /> Cam: {cameraMode.toUpperCase()}
          </button>

          <button
            type="button"
            onClick={onToggleHeadBob}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#FFD129]/35 bg-[#1A204C] px-2 text-xs font-bold text-[#FFF5B8] active:translate-y-0.5"
          >
            Head-Bob: {headBob ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={onToggleQuality}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#1A204C] px-2 text-xs font-bold text-white active:translate-y-0.5"
          >
            GFX: {qualityMode === 'high' ? 'High' : 'Low'}
          </button>

          <button
            type="button"
            onClick={onTogglePbGhost}
            aria-pressed={showPbGhost}
            className={`flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-bold active:translate-y-0.5 ${
              showPbGhost
                ? 'border-[#38BDF8]/50 bg-[#0D2338] text-[#7DD3FC]'
                : 'border-white/15 bg-[#1A204C] text-white/60'
            }`}
          >
            <Ghost className="h-4 w-4" /> Ghost: {showPbGhost ? 'On' : 'Off'}
            {!hasPbGhost && <span className="text-[9px] opacity-60">(PB)</span>}
          </button>

          <button
            type="button"
            onClick={handleCopyCode}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#FFD129]/45 bg-[#2A2210] px-2 text-xs font-bold text-[#FFF5B8] active:translate-y-0.5"
          >
            {copied ? <Check className="h-4 w-4 text-[#34D399]" /> : <Copy className="h-4 w-4 text-[#FFD129]" />}
            {copied ? 'Copied!' : shareCode}
          </button>

          <button
            type="button"
            onClick={onCheckpointReset}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#34D399]/35 bg-[#0F2A2E] px-2 text-xs font-bold text-[#6EE7B7] active:translate-y-0.5"
          >
            <Flag className="h-4 w-4" /> Checkpoint
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#F59E0B]/40 bg-[#2E1F14] px-2 text-xs font-bold text-[#FCD34D] active:translate-y-0.5"
          >
            <RotateCcw className="h-4 w-4" /> Restart
          </button>

          <button
            type="button"
            onClick={onNewSeed}
            className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#C084FC]/35 bg-[#231942] px-2 text-xs font-bold text-[#E9D5FF] active:translate-y-0.5"
          >
            <Shuffle className="h-4 w-4" /> New Seed
          </button>
        </div>

        <button
          type="button"
          onClick={() => setShowControls((s) => !s)}
          className="mb-2 flex w-full items-center justify-between rounded-xl border border-white/15 bg-[#0A0D24] px-3 py-1.5 text-xs font-bold text-[#CBD5E1]"
        >
          <span>Controls</span>
          {showControls ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showControls && (
          <div className="mb-3 grid grid-cols-2 gap-x-3 gap-y-1 rounded-xl border border-white/10 bg-[#0A0D24]/90 p-3 text-[11px] font-semibold text-[#E2E8F0]">
            <div>Arrows: Turn + Move</div>
            <div>WASD / Stick: Roll</div>
            <div>Drag: 360° Free Look</div>
            <div>E / ECHO: Use · 6s Clone</div>
            <div>Q / BELL: Decoy Bell</div>
            <div>C / Cam: FPP / TPP</div>
            <div>B / Mark: Chalk Dot</div>
            <div>Space: Hop · Shift: Dash</div>
          </div>
        )}

        <button
          type="button"
          onClick={onMainMenu}
          className="flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl border border-[#FF6B6B]/40 bg-[#321728] text-sm font-bold text-[#FDA4AF] active:translate-y-0.5"
        >
          <Home className="h-4 w-4" /> Main Menu
        </button>
      </div>
    </div>
  );
};
