import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Coins,
  Flame,
  Gift,
  Home,
  Lightbulb,
  Magnet,
  Palette,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  Zap,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import {
  DIFFICULTIES,
  GAME_MODES,
  MISSIONS_POOL,
  ZONE_META,
  type GameModeId,
  type SaveData,
  type ZoneId,
} from './game/config';
import { ToyboxEngine, type HudSnapshot } from './game/engine';
import { createDefaultSave } from './game/progression';
import { formatStars, formatTime } from './game/worldLayout';
import { TitleEmblem } from './components/TitleEmblem';
import { StickerBookModal } from './components/StickerBookModal';
import { CapsuleModal } from './components/CapsuleModal';
import { CustomizeModal } from './components/CustomizeModal';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  mode: 'classic',
  diffIdx: 1,
  tier: 1,
  collectedGoal: 0,
  totalGoal: 0,
  totalRolled: 0,
  targetPct: DIFFICULTIES[1].targetPct,
  elapsed: 0,
  timeRemaining: null,
  hintsLeft: 3,
  combo: 0,
  maxCombo: 0,
  feverPct: 0,
  feverActive: false,
  magnetRemaining: 0,
  dashCharge: 0,
  overflowActive: false,
  camShort: 'Classic',
  muted: false,
  zoneId: 'hub',
  fortSmashed: false,
  topActive: false,
  radiusMeters: 1.1,
  victoryStars: 0,
  victoryPct: 0,
  victoryRank: 'B',
  coinsEarned: 0,
  failedTimeout: false,
};

type TitleModal = 'none' | 'stickers' | 'capsule' | 'customize';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const popupCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ToyboxEngine | null>(null);

  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPtrIdRef = useRef<number | null>(null);

  const [selectedMode, setSelectedMode] = useState<GameModeId>('classic');
  const [selectedDiffIdx, setSelectedDiffIdx] = useState(1);
  const [save, setSave] = useState<SaveData>(() => createDefaultSave());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [toast, setToast] = useState<string | null>(null);
  const [zoneBanner, setZoneBanner] = useState<{ id: ZoneId; seq: number } | null>(null);
  const [victorySnap, setVictorySnap] = useState<HudSnapshot | null>(null);
  const [activeModal, setActiveModal] = useState<TitleModal>('none');

  const toastTimerRef = useRef<number | null>(null);
  const zoneTimerRef = useRef<number | null>(null);
  const zoneSeqRef = useRef(0);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const engine = new ToyboxEngine(mount, {
      onHudUpdate: (snap) => setHud(snap),
      onToast: (msg, durationMs = 2200) => {
        setToast(msg);
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setToast(null), durationMs);
      },
      onZoneChange: (zoneId) => {
        zoneSeqRef.current += 1;
        setZoneBanner({ id: zoneId, seq: zoneSeqRef.current });
        if (zoneTimerRef.current) window.clearTimeout(zoneTimerRef.current);
        zoneTimerRef.current = window.setTimeout(() => setZoneBanner(null), 2450);
      },
      onVictoryReady: (snap) => setVictorySnap(snap),
      onSaveChange: (s) => setSave({ ...s }),
    });

    engineRef.current = engine;
    if (minimapRef.current) engine.setMinimapCanvas(minimapRef.current);
    if (popupCanvasRef.current) engine.setPopupCanvas(popupCanvasRef.current);

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      engine.startGame(1, 'classic');
    }

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (zoneTimerRef.current) window.clearTimeout(zoneTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setMinimapCanvas(minimapRef.current);
    engineRef.current?.setPopupCanvas(popupCanvasRef.current);
  }, [hud.phase]);

  const handleSelectMode = (mode: GameModeId) => {
    engineRef.current?.sfx.playClick();
    setSelectedMode(mode);
    engineRef.current?.selectMode(mode);
  };

  const handleSelectDifficulty = (idx: number) => {
    engineRef.current?.sfx.playClick();
    setSelectedDiffIdx(idx);
    engineRef.current?.selectDifficulty(idx);
  };

  const handleStart = () => {
    setVictorySnap(null);
    setActiveModal('none');
    engineRef.current?.sfx.playClick();
    engineRef.current?.startGame(selectedDiffIdx, selectedMode);
  };

  const handleNextChallenge = () => {
    const modeIdx = GAME_MODES.findIndex((m) => m.id === selectedMode);
    const nextMode = GAME_MODES[(modeIdx + 1) % GAME_MODES.length].id;
    const nextDiff = selectedMode === 'classic' ? (selectedDiffIdx + 1) % DIFFICULTIES.length : selectedDiffIdx;
    setSelectedMode(selectedMode === 'classic' && nextDiff !== 0 ? 'classic' : nextMode);
    setSelectedDiffIdx(nextDiff);
    setVictorySnap(null);
    engineRef.current?.sfx.playClick();
    engineRef.current?.startGame(
      nextDiff,
      selectedMode === 'classic' && nextDiff !== 0 ? 'classic' : nextMode
    );
  };

  const handleReturnToTitle = () => {
    setVictorySnap(null);
    setZoneBanner(null);
    setActiveModal('none');
    engineRef.current?.sfx.playClick();
    engineRef.current?.returnToTitle();
  };

  const updateJoystick = (clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    const knob = joyKnobRef.current;
    if (!base || !knob) return;
    const rect = base.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
    engineRef.current?.setJoystickVector(dx / maxR, dy / maxR);
  };

  const resetJoystick = () => {
    joyPtrIdRef.current = null;
    if (joyKnobRef.current) joyKnobRef.current.style.transform = 'translate(-50%, -50%)';
    engineRef.current?.setJoystickVector(0, 0);
  };

  const activePreset = DIFFICULTIES[selectedDiffIdx];
  const activeModeMeta = GAME_MODES.find((m) => m.id === selectedMode) ?? GAME_MODES[0];
  const pct = hud.totalGoal > 0 ? hud.collectedGoal / hud.totalGoal : 0;
  const pctDisplay = Math.round(pct * 100);
  const targetDisplay = Math.round(hud.targetPct * 100);
  const fillWidth = Math.min(100, hud.targetPct > 0 ? (pct / hud.targetPct) * 100 : 0);

  const tierBg =
    hud.tier >= 4
      ? 'bg-[#FFD129] text-[#333847]'
      : hud.tier === 3
        ? 'bg-[#9B5DE5] text-white'
        : hud.tier === 2
          ? 'bg-[#4DA8E0] text-white'
          : 'bg-[#FFD93D] text-[#333847]';

  const tierLabel =
    hud.tier >= 4
      ? 'TIER 4 · MEGA'
      : hud.tier === 3
        ? 'TIER 3 · JUMBO'
        : hud.tier === 2
          ? 'TIER 2 · MEDIUM'
          : 'TIER 1 · SMALL';

  const showVictoryModal = hud.phase === 'victory' && victorySnap !== null;
  const showDiffRow = selectedMode === 'classic' || selectedMode === 'timetrial' || selectedMode === 'endless' || selectedMode === 'zen';

  const rankColors: Record<string, string> = {
    'S+': '#FFD129',
    S: '#FF9F43',
    A: '#6BCB77',
    B: '#4DA8E0',
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#E6F1F8]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Lightweight 2D Canvas Overlay for World-Space Floating Popups (+1, BONUS ★, MEGA!) */}
      {hud.phase === 'playing' && (
        <canvas
          ref={popupCanvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none z-[15]"
        />
      )}

      {/* ================= TITLE SCREEN ================= */}
      {hud.phase === 'title' && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-between p-3 sm:p-5 pointer-events-none">
          {/* Top Bar: Currencies & Progression Buttons */}
          <div className="w-full max-w-[1180px] flex items-start justify-between gap-2 pointer-events-auto">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <div className="flex items-center gap-1 bg-[#FDF5E3]/95 border-[3px] border-[#333847] rounded-full px-3 py-1 shadow-[0_3px_0_#333847] font-display text-xs sm:text-sm text-[#333847] tabular-nums">
                <Star className="w-4 h-4 text-[#FFB703] fill-[#FFD129]" />
                {save.totalStars}
              </div>
              <div className="flex items-center gap-1 bg-[#FDF5E3]/95 border-[3px] border-[#333847] rounded-full px-3 py-1 shadow-[0_3px_0_#333847] font-display text-xs sm:text-sm text-[#333847] tabular-nums">
                <Coins className="w-4 h-4 text-[#D99B00]" />
                {save.coins}
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx.playClick();
                  setActiveModal('customize');
                }}
                className="font-display text-xs sm:text-sm bg-[#4DA8E0] text-white border-[3px] border-[#333847] rounded-xl px-2.5 py-1.5 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1"
              >
                <Palette className="w-4 h-4" />
                <span className="hidden sm:inline">SKINS</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx.playClick();
                  setActiveModal('stickers');
                }}
                className="font-display text-xs sm:text-sm bg-[#FFD93D] text-[#333847] border-[3px] border-[#333847] rounded-xl px-2.5 py-1.5 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1"
              >
                <BookOpen className="w-4 h-4" />
                <span className="hidden sm:inline">STICKERS</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current?.sfx.playClick();
                  setActiveModal('capsule');
                }}
                className="font-display text-xs sm:text-sm bg-[#FF8FBD] text-white border-[3px] border-[#333847] rounded-xl px-2.5 py-1.5 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1"
              >
                <Gift className="w-4 h-4" />
                <span className="hidden sm:inline">CAPSULE</span>
              </button>
            </div>
          </div>

          {/* Center-Upper SVG Emblem Lockup (unobstructed playroom below!) */}
          <div className="flex flex-col items-center -mt-2 sm:-mt-4">
            <TitleEmblem />
          </div>

          {/* Bottom Dock: Quick Missions (desktop left) + Compact Mode/Difficulty/Start Card */}
          <div className="w-full max-w-[1180px] flex items-end justify-center lg:justify-between gap-4">
            {/* 3 Quick Missions (desktop corner card) */}
            <div className="hidden lg:block w-[240px] bg-[#FDF5E3]/95 border-[3px] border-[#333847] rounded-2xl shadow-[0_5px_0_#333847] p-3 pointer-events-auto">
              <div className="font-display text-xs tracking-wider text-[#FF6B6B] mb-2">
                TODAY&apos;S 3 MISSIONS
              </div>
              <div className="flex flex-col gap-1.5">
                {save.missions.map((m) => {
                  const def = MISSIONS_POOL.find((d) => d.id === m.id);
                  if (!def) return null;
                  return (
                    <div
                      key={m.id}
                      className={`text-[11px] font-bold flex items-center justify-between gap-1.5 px-2 py-1 rounded-lg border border-[#333847]/25 ${
                        m.completed ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-white text-[#333847]'
                      }`}
                    >
                      <span className="flex items-center gap-1 truncate">
                        {m.completed && <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />}
                        <span className="truncate">{def.title}</span>
                      </span>
                      <span className="text-[10px] font-display text-[#D99B00] shrink-0">
                        {m.completed ? 'DONE' : `+${def.rewardCoins}c`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Central Mode + Difficulty + ROLL OUT Card */}
            <div className="w-full max-w-[600px] flex flex-col items-center gap-2 pointer-events-auto">
              <div className="w-full bg-[#FDF5E3]/96 border-[3.5px] border-[#333847] rounded-[24px] shadow-[0_7px_0_#333847] p-3.5 sm:p-4 text-center">
                {/* Mode Selector */}
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mb-2.5">
                  {GAME_MODES.map((m) => {
                    const isActive = m.id === selectedMode;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectMode(m.id)}
                        style={isActive ? { backgroundColor: m.color } : undefined}
                        className={`font-display text-[10px] sm:text-[11px] py-1.5 px-1 rounded-xl border-[2.5px] border-[#333847] cursor-pointer transition-transform active:translate-y-0.5 ${
                          isActive
                            ? 'text-white shadow-[0_3px_0_#333847] -translate-y-0.5'
                            : 'bg-[#FFF9EC] text-[#333847] shadow-[0_2px_0_#333847] hover:bg-white'
                        }`}
                      >
                        <span className="block truncate">{m.short}</span>
                        <span className="block text-[9px] font-body font-bold opacity-85 leading-none mt-0.5">
                          {m.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Difficulty Selector */}
                {showDiffRow && (
                  <div className="grid grid-cols-5 gap-1.5 mb-2 max-[480px]:grid-cols-3">
                    {DIFFICULTIES.map((d, idx) => {
                      const isActive = idx === selectedDiffIdx;
                      const rec = save.records[d.id];
                      const starStr = rec ? formatStars(rec.stars) : '☆☆☆';
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => handleSelectDifficulty(idx)}
                          style={isActive ? { backgroundColor: d.color } : undefined}
                          className={`font-display text-[11px] sm:text-xs py-1.5 px-1 rounded-xl border-[2.5px] border-[#333847] cursor-pointer transition-transform active:translate-y-0.5 ${
                            isActive
                              ? 'text-white shadow-[0_3px_0_#333847] -translate-y-0.5'
                              : 'bg-white text-[#333847] shadow-[0_2px_0_#333847]'
                          }`}
                        >
                          <span className="block whitespace-nowrap">{d.name}</span>
                          {selectedMode === 'classic' && (
                            <span className="block text-[9px] leading-tight text-[#FFD129] [text-shadow:0_1px_0_#333847]">
                              {starStr}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                <p className="text-xs font-bold text-[#4A5065] mb-2.5 leading-snug min-h-[1.6rem] flex items-center justify-center">
                  {selectedMode === 'classic' ? activePreset.desc : activeModeMeta.desc}
                  {selectedMode === 'daily' && save.dailyBestTime && ` · Best: ${formatTime(save.dailyBestTime)}`}
                  {selectedMode === 'tinygiant' && save.tinyGiantBestTime && ` · Best: ${formatTime(save.tinyGiantBestTime)}`}
                </p>

                <button
                  type="button"
                  data-start="true"
                  onClick={handleStart}
                  className="font-display text-xl sm:text-2xl tracking-wide bg-[#6BCB77] hover:brightness-105 text-white [text-shadow:2px_2px_0_#333847] border-[3.5px] border-[#333847] rounded-[18px] px-10 py-2 shadow-[0_5px_0_#333847] active:translate-y-1 active:shadow-[0_2px_0_#333847] cursor-pointer transition-all"
                >
                  ROLL OUT!
                </button>
              </div>

              <div className="hidden sm:block text-[11px] font-bold text-[#333847] bg-[#FDF5E3]/85 px-3 py-1 rounded-full tracking-wide text-center">
                Arrows: Steer+Look · WASD: Move · Shift: Spin-Dash · Space: Jump · Drag: Free Look · R: Restart
              </div>
            </div>

            {/* Balance spacer for desktop flex symmetry */}
            <div className="hidden lg:block w-[240px]" />
          </div>
        </div>
      )}

      {/* ================= ACTIVE PLAYING HUD ================= */}
      {(hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'victory') && (
        <div className="fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-4 pointer-events-none">
          {/* Top Row */}
          <div className="flex items-start justify-between gap-2 sm:gap-3">
            {/* Top-Left Status Cluster + Fever Bar */}
            <div className="flex flex-col gap-1.5 pointer-events-auto">
              <div className="flex items-center gap-2 sm:gap-2.5 bg-[#FDF5E3]/95 border-[3px] border-[#333847] rounded-[16px] sm:rounded-[18px] shadow-[0_4px_0_#333847] px-2.5 sm:px-3 py-1.5">
                <div
                  className={`font-display text-xs sm:text-sm px-2 sm:px-2.5 py-0.5 rounded-full border-2 border-[#333847] whitespace-nowrap ${tierBg}`}
                >
                  <span className="hidden sm:inline">{tierLabel}</span>
                  <span className="sm:hidden">T{hud.tier}</span>
                </div>

                <div className="flex flex-col leading-none">
                  <span className="hidden sm:block text-[9px] font-bold uppercase opacity-70 tracking-wider">
                    {hud.mode === 'endless' ? 'Rolled' : `Goal ${targetDisplay}%`}
                  </span>
                  <span
                    className="font-display text-sm sm:text-lg text-[#333847] tabular-nums whitespace-nowrap"
                    data-testid="hud-progress"
                  >
                    {hud.mode === 'endless' || hud.mode === 'zen'
                      ? `${hud.totalRolled} toys`
                      : `${hud.collectedGoal}/${hud.totalGoal}`}
                    {hud.mode !== 'endless' && hud.mode !== 'zen' && (
                      <span className="hidden sm:inline"> ({pctDisplay}%)</span>
                    )}
                  </span>
                </div>

                {hud.mode !== 'endless' && hud.mode !== 'zen' && (
                  <div className="hidden sm:block w-20 md:w-28 h-3 bg-[#E9DEC5] border-2 border-[#333847] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#6BCB77] transition-[width] duration-200"
                      style={{ width: `${fillWidth}%` }}
                    />
                  </div>
                )}

                <div className="flex flex-col leading-none pl-2 border-l-2 border-[#E3D5B8]">
                  <span className="hidden sm:block text-[9px] font-bold uppercase opacity-70 tracking-wider">
                    {hud.timeRemaining !== null ? 'Left' : 'Time'}
                  </span>
                  <span
                    className={`font-display text-sm sm:text-lg tabular-nums ${
                      hud.timeRemaining !== null && hud.timeRemaining <= 15
                        ? 'text-[#FF6B6B]'
                        : 'text-[#333847]'
                    }`}
                  >
                    {formatTime(hud.timeRemaining !== null ? hud.timeRemaining : hud.elapsed)}
                  </span>
                </div>
              </div>

              {/* Compact Fever Meter + Active Power-Up Chips */}
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1.5 bg-[#FDF5E3]/92 border-2 border-[#333847] rounded-full px-2.5 py-0.5 shadow-[0_2px_0_#333847]">
                  <Flame className={`w-3.5 h-3.5 ${hud.feverActive ? 'text-[#FF6B6B]' : 'text-[#FF9F43]'}`} />
                  <div className="w-16 sm:w-24 h-2 bg-[#E9DEC5] border border-[#333847] rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-[width] duration-100 ${
                        hud.feverActive ? 'bg-[#FFD129]' : 'bg-[#FF9F43]'
                      }`}
                      style={{ width: `${Math.min(100, Math.round(hud.feverPct))}%` }}
                    />
                  </div>
                  <span className="font-display text-[10px] text-[#333847] whitespace-nowrap">
                    {hud.feverActive ? 'FEVER!' : 'FEVER'}
                  </span>
                </div>

                {hud.magnetRemaining > 0 && (
                  <div className="flex items-center gap-1 bg-[#E63946] text-white border-2 border-[#333847] rounded-full px-2 py-0.5 font-display text-[11px] tabular-nums">
                    <Magnet className="w-3.5 h-3.5" /> {hud.magnetRemaining.toFixed(1)}s
                  </div>
                )}

                {hud.overflowActive && (
                  <div className="bg-[#FFD93D] text-[#333847] border-2 border-[#333847] rounded-full px-2 py-0.5 font-display text-[10px] whitespace-nowrap">
                    TOYBOX OVERFLOW!
                  </div>
                )}
              </div>
            </div>

            {/* Top-Right Controls */}
            <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto">
              <button
                type="button"
                tabIndex={-1}
                aria-label="Use hint beacon"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.triggerHint();
                }}
                className="font-display text-xs sm:text-sm bg-[#FFD93D] hover:brightness-105 text-[#333847] border-[3px] border-[#333847] rounded-xl px-2.5 py-2 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1"
              >
                <Lightbulb className="w-4 h-4 shrink-0" />
                <span className="tabular-nums hidden sm:inline">
                  {hud.mode === 'zen' ? 'Hint' : `Hint (${hud.hintsLeft})`}
                </span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Switch camera mode"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.cycleCamera();
                }}
                className="font-display text-xs sm:text-sm bg-[#4DA8E0] hover:brightness-105 text-white border-[3px] border-[#333847] rounded-xl px-2.5 py-2 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline">{hud.camShort}</span>
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.toggleMute();
                }}
                className="bg-[#FDF5E3] hover:bg-white text-[#333847] border-[3px] border-[#333847] rounded-xl p-2 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer"
              >
                {hud.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause game"
                onClick={(e) => {
                  e.currentTarget.blur();
                  engineRef.current?.togglePause();
                }}
                className="bg-[#FF6B6B] hover:brightness-105 text-white border-[3px] border-[#333847] rounded-xl p-2 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Zone Entry Banner */}
          {zoneBanner && hud.phase === 'playing' && (
            <div
              key={zoneBanner.seq}
              className="fixed top-[84px] sm:top-[90px] left-1/2 z-20 animate-zone-banner pointer-events-none"
            >
              <div className="bg-[#FDF5E3]/95 border-[3px] border-[#333847] rounded-2xl shadow-[0_4px_0_#333847] px-4 py-1.5 text-center">
                <div
                  className="font-display text-sm sm:text-base tracking-wider whitespace-nowrap"
                  style={{ color: ZONE_META[zoneBanner.id].accentHex }}
                >
                  {ZONE_META[zoneBanner.id].name}
                </div>
                <div className="text-[11px] font-bold text-[#52596E] leading-tight whitespace-nowrap">
                  {ZONE_META[zoneBanner.id].subtitle}
                </div>
              </div>
            </div>
          )}

          {/* Event Toast */}
          {toast && hud.phase === 'playing' && (
            <div className="fixed top-[148px] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
              <div className="bg-[#333847] text-[#FDF5E3] font-display text-xs sm:text-sm px-4 py-1.5 rounded-full border-[2.5px] border-[#FFD93D] shadow-[0_4px_12px_rgba(51,56,71,0.3)] whitespace-nowrap">
                {toast}
              </div>
            </div>
          )}

          {/* Combo Badge */}
          {hud.combo >= 3 && hud.phase === 'playing' && (
            <div
              key={hud.combo}
              className="fixed top-[190px] left-1/2 z-20 animate-combo-pop pointer-events-none"
            >
              <div className="font-display text-2xl sm:text-3xl text-[#FF9F43] [text-shadow:2px_2px_0_#333847] tabular-nums whitespace-nowrap">
                {hud.combo}× COMBO!
              </div>
            </div>
          )}

          {/* Bottom Row */}
          <div className="flex items-end justify-between gap-3">
            {/* Desktop Flat Hint */}
            <div className="hidden md:block bg-[#FDF5E3]/88 border-2 border-[#333847] rounded-xl px-3 py-1.5 text-xs font-bold text-[#333847]">
              Arrows: Steer+Look · WASD: Move · Shift: Spin-Dash · Space: Jump · Drag: Look · R: Restart
            </div>

            {/* Mobile Virtual Joystick */}
            <div
              ref={joyBaseRef}
              onPointerDown={(e) => {
                joyPtrIdRef.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateJoystick(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (e.pointerId === joyPtrIdRef.current) updateJoystick(e.clientX, e.clientY);
              }}
              onPointerUp={(e) => {
                if (e.pointerId === joyPtrIdRef.current) resetJoystick();
              }}
              onPointerCancel={resetJoystick}
              className="md:hidden w-[104px] h-[104px] rounded-full bg-[#333847]/20 border-[3px] border-[#333847]/60 relative pointer-events-auto touch-none"
              aria-label="Movement joystick"
            >
              <div
                ref={joyKnobRef}
                className="w-10 h-10 rounded-full bg-[#FF6B6B] border-[3px] border-[#333847] shadow-[0_3px_0_#333847] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
              />
            </div>

            {/* Right Corner: Minimap Radar + Mobile Jump & Dash */}
            <div className="flex items-end gap-2">
              <div className="flex flex-col items-end gap-1 pointer-events-none">
                <div className="text-[10px] font-display text-[#333847] bg-[#FDF5E3]/90 border-2 border-[#333847] rounded-md px-1.5 py-0.5 leading-none tracking-wide">
                  {hud.topActive ? '★ TOP ACTIVE' : ZONE_META[hud.zoneId].name}
                </div>
                <canvas
                  ref={minimapRef}
                  width={156}
                  height={118}
                  data-testid="minimap-canvas"
                  className="hidden sm:block w-[156px] h-[118px] shadow-[0_4px_0_#333847] rounded-[14px]"
                />
              </div>

              {/* Mobile Dash Charge Button */}
              <button
                type="button"
                aria-label="Dash charge"
                onPointerDown={() => engineRef.current?.startDashCharge()}
                onPointerUp={() => engineRef.current?.releaseDashCharge()}
                onPointerCancel={() => engineRef.current?.releaseDashCharge()}
                className="md:hidden w-[58px] h-[58px] rounded-full bg-[#FF9F43] border-[3px] border-[#333847] shadow-[0_3px_0_#333847] active:translate-y-0.5 font-display text-[11px] text-white flex flex-col items-center justify-center pointer-events-auto"
              >
                <Zap className="w-4 h-4" />
                DASH
              </button>

              {/* Mobile Jump Button */}
              <button
                type="button"
                aria-label="Jump"
                onPointerDown={() => engineRef.current?.triggerTouchJump()}
                onPointerUp={() => engineRef.current?.releaseTouchJump()}
                onPointerCancel={() => engineRef.current?.releaseTouchJump()}
                className="md:hidden w-[70px] h-[70px] rounded-full bg-[#FFD93D] border-[3.5px] border-[#333847] shadow-[0_4px_0_#333847] active:translate-y-0.5 font-display text-sm text-[#333847] pointer-events-auto"
              >
                JUMP
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= PAUSE MODAL ================= */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#333847]/42 p-4">
          <div className="w-full max-w-[390px] bg-[#FDF5E3] border-4 border-[#333847] rounded-[26px] shadow-[0_9px_0_#333847] p-6 text-center">
            <h2 className="font-display text-3xl text-[#FF6B6B] [text-shadow:2px_2px_0_#333847] mb-1">
              PAUSED
            </h2>
            <p className="text-xs font-bold text-[#52596E] mb-3 tabular-nums">
              {hud.collectedGoal}/{hud.totalGoal} toys · {formatTime(hud.elapsed)} · {ZONE_META[hud.zoneId].name}
            </p>

            {/* Quick Missions inside Pause Modal */}
            <div className="text-left bg-white/80 border-2 border-[#333847]/30 rounded-xl p-2.5 mb-4">
              <div className="font-display text-[11px] text-[#FF6B6B] mb-1.5">TODAY&apos;S MISSIONS</div>
              {save.missions.map((m) => {
                const def = MISSIONS_POOL.find((d) => d.id === m.id);
                if (!def) return null;
                return (
                  <div key={m.id} className="text-[11px] font-bold flex items-center justify-between py-0.5">
                    <span className={m.completed ? 'text-[#16A34A] line-through' : 'text-[#333847]'}>
                      {def.title}
                    </span>
                    <span className="font-display text-[10px] text-[#D99B00]">
                      {m.completed ? 'DONE' : `${m.progress}/${def.target}`}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="font-display text-lg bg-[#6BCB77] text-white [text-shadow:1.5px_1.5px_0_#333847] border-[3px] border-[#333847] rounded-2xl py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5" /> RESUME
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="font-display text-base bg-[#FFD93D] text-[#333847] border-[3px] border-[#333847] rounded-2xl py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" /> RESTART (R)
              </button>
              <button
                type="button"
                onClick={handleReturnToTitle}
                className="font-display text-base bg-[#4DA8E0] text-white border-[3px] border-[#333847] rounded-2xl py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" /> TITLE SCREEN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= VICTORY TURNTABLE SNAPSHOT ================= */}
      {showVictoryModal && victorySnap && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-between p-5 pointer-events-none">
          {/* Top Stylized Banner (leaves the orbiting toy-covered ball crystal clear in the center!) */}
          <div className="flex flex-col items-center text-center pointer-events-auto">
            <h2 className="font-display text-3xl sm:text-5xl text-[#6BCB77] [text-shadow:3px_3px_0_#333847] leading-none">
              {victorySnap.failedTimeout ? 'TIME UP!' : 'PLAYROOM CLEARED!'}
            </h2>
            {!victorySnap.failedTimeout && (
              <div className="flex items-center gap-3 mt-2">
                <div
                  className="font-display text-3xl sm:text-4xl text-white [text-shadow:2px_2px_0_#333847] border-4 border-[#333847] rounded-2xl px-4 py-1 shadow-[0_5px_0_#333847]"
                  style={{ backgroundColor: rankColors[victorySnap.victoryRank] ?? '#4DA8E0' }}
                >
                  {victorySnap.victoryRank}
                </div>
                <div className="text-4xl sm:text-5xl text-[#FFD129] [text-shadow:3px_3px_0_#333847]">
                  {formatStars(victorySnap.victoryStars)}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Shareable Snapshot Badge + Zero-Friction Replay */}
          <div className="w-full max-w-[540px] bg-[#FDF5E3]/95 border-4 border-[#333847] rounded-[26px] shadow-[0_8px_0_#333847] p-4 sm:p-5 text-center pointer-events-auto">
            <div className="grid grid-cols-4 gap-2 mb-4">
              <div className="bg-[#F4E9D2] border-2 border-[#333847] rounded-xl p-2">
                <span className="block text-[10px] font-bold uppercase opacity-70">Size</span>
                <strong className="font-display text-base sm:text-lg tabular-nums">
                  {victorySnap.radiusMeters.toFixed(2)}m
                </strong>
              </div>
              <div className="bg-[#F4E9D2] border-2 border-[#333847] rounded-xl p-2">
                <span className="block text-[10px] font-bold uppercase opacity-70">Rolled</span>
                <strong className="font-display text-base sm:text-lg tabular-nums">
                  {victorySnap.totalRolled}
                </strong>
              </div>
              <div className="bg-[#F4E9D2] border-2 border-[#333847] rounded-xl p-2">
                <span className="block text-[10px] font-bold uppercase opacity-70">Max Combo</span>
                <strong className="font-display text-base sm:text-lg tabular-nums">
                  {victorySnap.maxCombo}×
                </strong>
              </div>
              <div className="bg-[#FFF3BF] border-2 border-[#333847] rounded-xl p-2">
                <span className="block text-[10px] font-bold uppercase opacity-70">Coins</span>
                <strong className="font-display text-base sm:text-lg text-[#B47800] tabular-nums">
                  +{victorySnap.coinsEarned}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={handleNextChallenge}
                className="font-display text-lg bg-[#6BCB77] hover:brightness-105 text-white [text-shadow:2px_2px_0_#333847] border-[3.5px] border-[#333847] rounded-[16px] px-5 py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1.5"
              >
                NEXT CHALLENGE <ArrowRight className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="font-display text-base bg-[#FFD93D] text-[#333847] border-[3px] border-[#333847] rounded-[16px] px-4 py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer"
              >
                REPLAY (R)
              </button>
              <button
                type="button"
                onClick={handleReturnToTitle}
                className="font-display text-base bg-[#4DA8E0] text-white border-[3px] border-[#333847] rounded-[16px] px-4 py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer"
              >
                MENU
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= TITLE SCREEN MODALS ================= */}
      {activeModal === 'stickers' && (
        <StickerBookModal save={save} onClose={() => setActiveModal('none')} />
      )}
      {activeModal === 'capsule' && (
        <CapsuleModal
          save={save}
          onRoll={() => engineRef.current?.openPrizeCapsule() ?? null}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'customize' && (
        <CustomizeModal
          save={save}
          onSelectSkin={(id) => {
            engineRef.current?.sfx.playClick();
            engineRef.current?.selectSkin(id);
          }}
          onBuySkin={(id, cost) => engineRef.current?.buySkin(id, cost)}
          onSelectTrail={(id) => {
            engineRef.current?.sfx.playClick();
            engineRef.current?.selectTrail(id);
          }}
          onBuyTrail={(id, cost) => engineRef.current?.buyTrail(id, cost)}
          onClose={() => setActiveModal('none')}
        />
      )}
    </div>
  );
}
