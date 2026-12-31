import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  Copy,
  Flame,
  Hand,
  KeyRound,
  Lightbulb,
  Lock,
  Menu,
  Paintbrush,
  Play,
  Radio,
  Shuffle,
  Sparkles,
  Star,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { KbtIntroSplash } from './components/KbtIntroSplash';
import { TitleEmblem } from './components/TitleEmblem';
import { MazePauseModal } from './components/MazePauseModal';
import { MazeVictoryModal } from './components/MazeVictoryModal';
import {
  CHALK_MARKERS,
  formatMazeTime,
  KEY_COLORS,
  loadMazeSave,
  MAZE_MAPS,
  MAZE_TOOLTIP_COPY,
  MAX_MAZE_HINTS,
  persistMazeSave,
  type MazeCameraMode,
  type MazeSaveData,
  type MazeTextureTheme,
  type MazeTipId,
} from './game/mazeConfig';
import {
  dailyMapIndexFromDateKey,
  dailySeedFromDateKey,
  formatDateKey,
  formatShareCode,
  parseShareCode,
  updateDailyStreak,
  type MazeRank,
} from './game/mazeNextGen';
import { MazeGameEngine, type MazeHudSnapshot } from './game/mazeEngine';

function readUrlParams(): {
  autostart: boolean;
  skipIntro: boolean;
  mapIndex: number;
  seed?: number;
  cam?: MazeCameraMode;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    const skipIntro = autostart || params.get('skipintro') === '1';
    const rawMap = Number(params.get('map'));
    const mapIndex = Number.isFinite(rawMap)
      ? Math.max(0, Math.min(MAZE_MAPS.length - 1, Math.floor(rawMap)))
      : 0;
    const rawSeed = params.get('seed');
    const seedNum = rawSeed !== null ? Number(rawSeed) : NaN;
    const seed = Number.isFinite(seedNum) && seedNum > 0 ? Math.floor(seedNum) : undefined;
    const rawCam = params.get('cam');
    const cam: MazeCameraMode | undefined = rawCam === 'tpp' ? 'tpp' : rawCam === 'fpp' ? 'fpp' : undefined;
    return { autostart, skipIntro, mapIndex, seed, cam };
  } catch {
    return { autostart: false, skipIntro: false, mapIndex: 0 };
  }
}

function makeRandomSeed(): number {
  return 1000 + Math.floor(Math.random() * 8999);
}

const INITIAL_HUD: MazeHudSnapshot = {
  phase: 'title',
  cameraMode: 'fpp',
  headBob: true,
  mapIndex: 0,
  mapId: MAZE_MAPS[0].id,
  mapName: MAZE_MAPS[0].name,
  mapShortName: MAZE_MAPS[0].shortName,
  gridSize: MAZE_MAPS[0].gridSize,
  seed: MAZE_MAPS[0].defaultSeed,
  elapsedSec: 0,
  keysCollected: [],
  requiredKeys: MAZE_MAPS[0].requiredKeys,
  checkpointIndex: 0,
  totalCheckpoints: 0,
  currentLevel: 1,
  totalLevels: 1,
  hintsRemaining: MAX_MAZE_HINTS,
  hintsUsed: 0,
  fireflyActive: false,
  chalkCount: 0,
  nextChalkLabel: CHALK_MARKERS[0].label,
  nextChalkCss: CHALK_MARKERS[0].css,
  timedGateCountdown: null,
  toggleState: 'red',
  dashCooldownPct: 0,
  jumpReady: true,
  muted: false,
  sfxEnabled: true,
  sfxVolume: 0.85,
  qualityMode: 'high',
  textureTheme: 'toybox',
  starsEarned: 0,
  isNewBest: false,
  toastText: null,
  toastKey: 0,
  shiftCountdownSec: MAZE_MAPS[0].shiftIntervalSec,
  shiftIntervalSec: MAZE_MAPS[0].shiftIntervalSec,
  shiftWarning: false,
  shiftLocked: false,
  glyphProgress: 0,
  glyphTotal: 0,
  glyphSequence: [],
  mirrorSolved: false,
  hasMirrorPuzzle: false,
  interactPrompt: null,
  interactLabel: null,
  activeTip: null,
  activeTipKey: 0,
  hintPulse: false,
  echoUnlocked: false,
  echoMode: 'idle',
  echoPct: 0,
  hasWardens: false,
  bellCooldownPct: 0,
  bellActive: false,
  wardenDanger: 0,
  wardenAlerted: false,
  warpFlash: 0,
  showPbGhost: true,
  hasPbGhost: false,
};

export function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MazeGameEngine | null>(null);
  const initialParams = useRef(readUrlParams());

  const [showIntro, setShowIntro] = useState(!initialParams.current.skipIntro);
  const [save, setSave] = useState<MazeSaveData>(() => loadMazeSave());
  const saveRef = useRef(save);
  saveRef.current = save;

  const [selectedMap, setSelectedMap] = useState(initialParams.current.mapIndex);
  const [currentSeed, setCurrentSeed] = useState(
    initialParams.current.seed ?? MAZE_MAPS[initialParams.current.mapIndex].defaultSeed,
  );
  const [hud, setHud] = useState<MazeHudSnapshot>(INITIAL_HUD);
  const [victoryInfo, setVictoryInfo] = useState<{
    mapIndex: number;
    seed: number;
    elapsedSec: number;
    stars: number;
    rank: MazeRank;
    hintsUsed: number;
    isNewBest: boolean;
    bestTime: number | null;
    isDailyRun: boolean;
    dailyStreak: number;
  } | null>(null);
  const [isDailyRun, setIsDailyRun] = useState(false);
  const isDailyRunRef = useRef(false);
  isDailyRunRef.current = isDailyRun;
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const todayKey = formatDateKey();
  const dailyMapIdx = dailyMapIndexFromDateKey(todayKey);
  const dailySeed = dailySeedFromDateKey(todayKey);

  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0, active: false });
  const [showControlsOverlay, setShowControlsOverlay] = useState(false);

  const dismissControlsOverlay = useCallback(() => {
    setShowControlsOverlay(false);
    if (!saveRef.current.hasSeenControls) {
      const nextSave: MazeSaveData = { ...saveRef.current, hasSeenControls: true };
      saveRef.current = nextSave;
      setSave(nextSave);
      persistMazeSave(nextSave);
    }
  }, []);

  useEffect(() => {
    if (showIntro || hud.phase !== 'playing') {
      if (hud.phase !== 'playing') setShowControlsOverlay(false);
      return;
    }
    if (saveRef.current.hasSeenControls) return;

    setShowControlsOverlay(true);
    const timer = window.setTimeout(dismissControlsOverlay, 3200);

    const onFirstKey = (e: KeyboardEvent) => {
      if (
        e.code.startsWith('Arrow') ||
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'Space' ||
        e.code === 'ShiftLeft' ||
        e.code === 'ShiftRight' ||
        e.code === 'KeyE'
      ) {
        dismissControlsOverlay();
      }
    };
    const onFirstPointer = () => dismissControlsOverlay();

    window.addEventListener('keydown', onFirstKey, { passive: true });
    window.addEventListener('pointerdown', onFirstPointer, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onFirstKey);
      window.removeEventListener('pointerdown', onFirstPointer);
    };
  }, [showIntro, hud.phase, dismissControlsOverlay]);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const initialSave = saveRef.current;
    const engine = new MazeGameEngine(
      el,
      initialParams.current.mapIndex,
      initialParams.current.seed ?? MAZE_MAPS[initialParams.current.mapIndex].defaultSeed,
      {
        muted: initialSave.muted,
        sfxEnabled: initialSave.sfxEnabled,
        sfxVolume: initialSave.sfxVolume,
        seenTips: initialSave.seenTips,
        showPbGhost: initialSave.showPbGhost,
        pbGhosts: initialSave.pbGhosts,
        qualityMode: initialSave.qualityMode,
        textureTheme: initialSave.textureTheme,
        headBob: initialSave.headBob,
        cameraMode: initialParams.current.cam ?? initialSave.cameraMode,
      },
      {
        onHudUpdate: (snap) => setHud(snap),
        onTipSeen: (tip: MazeTipId) => {
          const prev = saveRef.current;
          if (prev.seenTips.includes(tip)) return;
          const nextSave: MazeSaveData = {
            ...prev,
            seenTips: [...prev.seenTips, tip],
          };
          saveRef.current = nextSave;
          setSave(nextSave);
          persistMazeSave(nextSave);
        },
        onVictory: (info) => {
          const mapDef = MAZE_MAPS[info.mapIndex];
          const prev = saveRef.current;
          const prevRec = prev.records[mapDef.id];
          const isNewBest = !prevRec || info.elapsedSec < prevRec.bestTime;
          const nextRec = {
            stars: Math.max(prevRec?.stars ?? 0, info.stars),
            bestTime: isNewBest ? info.elapsedSec : prevRec!.bestTime,
            bestSeed: isNewBest ? info.seed : prevRec!.bestSeed,
          };
          const dailyActive = isDailyRunRef.current;
          const today = formatDateKey();
          const streakRes = dailyActive
            ? updateDailyStreak(prev.dailyLastDate, prev.dailyStreak, today)
            : { streak: prev.dailyStreak, isNewDay: false };
          const nextPbGhosts =
            isNewBest && info.ghostSamples.length >= 2
              ? { ...prev.pbGhosts, [mapDef.id]: info.ghostSamples }
              : prev.pbGhosts;
          const nextSave: MazeSaveData = {
            ...prev,
            highestUnlocked: Math.max(
              prev.highestUnlocked,
              Math.min(MAZE_MAPS.length - 1, info.mapIndex + 1),
            ),
            records: {
              ...prev.records,
              [mapDef.id]: nextRec,
            },
            pbGhosts: nextPbGhosts,
            dailyLastDate: dailyActive ? today : prev.dailyLastDate,
            dailyStreak: dailyActive ? streakRes.streak : prev.dailyStreak,
            dailyBestDate:
              dailyActive && (prev.dailyBestDate !== today || prev.dailyBestTime === null || info.elapsedSec < prev.dailyBestTime)
                ? today
                : prev.dailyBestDate,
            dailyBestTime:
              dailyActive && (prev.dailyBestDate !== today || prev.dailyBestTime === null || info.elapsedSec < prev.dailyBestTime)
                ? info.elapsedSec
                : prev.dailyBestTime,
          };
          saveRef.current = nextSave;
          setSave(nextSave);
          persistMazeSave(nextSave);
          if (isNewBest && info.ghostSamples.length >= 2) {
            engineRef.current?.setPbGhostForMap(mapDef.id, info.ghostSamples);
          }
          setVictoryInfo({
            mapIndex: info.mapIndex,
            seed: info.seed,
            elapsedSec: info.elapsedSec,
            stars: info.stars,
            rank: info.rank,
            hintsUsed: info.hintsUsed,
            isNewBest,
            bestTime: nextRec.bestTime,
            isDailyRun: dailyActive,
            dailyStreak: nextSave.dailyStreak,
          });
        },
      },
    );
    engineRef.current = engine;

    if (initialParams.current.autostart) {
      engine.startRun();
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleSelectMap = useCallback((idx: number) => {
    if (idx > saveRef.current.highestUnlocked) return;
    const seed = MAZE_MAPS[idx].defaultSeed;
    setSelectedMap(idx);
    setCurrentSeed(seed);
    setVictoryInfo(null);
    engineRef.current?.loadMap(idx, seed, false);
  }, []);

  const handleRandomizeTitleSeed = useCallback(() => {
    const nextSeed = makeRandomSeed();
    setCurrentSeed(nextSeed);
    engineRef.current?.loadMap(selectedMap, nextSeed, false);
  }, [selectedMap]);

  const handlePlay = useCallback(() => {
    setIsDailyRun(false);
    setVictoryInfo(null);
    engineRef.current?.loadMap(selectedMap, currentSeed, true);
  }, [selectedMap, currentSeed]);

  const handlePlayDaily = useCallback(() => {
    setIsDailyRun(true);
    setSelectedMap(dailyMapIdx);
    setCurrentSeed(dailySeed);
    setVictoryInfo(null);
    engineRef.current?.loadMap(dailyMapIdx, dailySeed, true);
  }, [dailyMapIdx, dailySeed]);

  const handleSubmitShareCode = useCallback(() => {
    const parsed = parseShareCode(codeInput);
    if (parsed === null) {
      setCodeError('Enter a valid code like KBT-4821');
      return;
    }
    setCodeError(null);
    setShowCodeModal(false);
    setIsDailyRun(false);
    setCurrentSeed(parsed);
    setVictoryInfo(null);
    engineRef.current?.loadMap(selectedMap, parsed, true);
  }, [codeInput, selectedMap]);

  const handleNewSeedInGame = useCallback(() => {
    setIsDailyRun(false);
    const nextSeed = makeRandomSeed();
    setCurrentSeed(nextSeed);
    setVictoryInfo(null);
    const activeIdx = engineRef.current?.getMapIndex() ?? selectedMap;
    engineRef.current?.loadMap(activeIdx, nextSeed, true);
  }, [selectedMap]);

  const handleTogglePbGhost = useCallback(() => {
    const next = !saveRef.current.showPbGhost;
    const nextSave = { ...saveRef.current, showPbGhost: next };
    saveRef.current = nextSave;
    setSave(nextSave);
    persistMazeSave(nextSave);
    engineRef.current?.setShowPbGhost(next);
  }, []);

  const handleToggleCamera = useCallback(() => {
    engineRef.current?.toggleCameraMode();
    const nextMode = engineRef.current?.getCameraMode() ?? 'fpp';
    const nextSave = { ...saveRef.current, cameraMode: nextMode };
    saveRef.current = nextSave;
    setSave(nextSave);
    persistMazeSave(nextSave);
  }, []);

  const handleToggleHeadBob = useCallback(() => {
    const next = !saveRef.current.headBob;
    const nextSave = { ...saveRef.current, headBob: next };
    saveRef.current = nextSave;
    setSave(nextSave);
    persistMazeSave(nextSave);
    engineRef.current?.setHeadBob(next);
  }, []);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !saveRef.current.muted;
    const nextSave = { ...saveRef.current, muted: nextMuted };
    saveRef.current = nextSave;
    setSave(nextSave);
    persistMazeSave(nextSave);
    engineRef.current?.setMuted(nextMuted);
  }, []);

  const handleToggleSfx = useCallback(() => {
    const nextSfx = !saveRef.current.sfxEnabled;
    const nextSave = { ...saveRef.current, sfxEnabled: nextSfx };
    saveRef.current = nextSave;
    setSave(nextSave);
    persistMazeSave(nextSave);
    engineRef.current?.setSfxEnabled(nextSfx);
  }, []);

  const handleChangeSfxVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    const nextSave = { ...saveRef.current, sfxVolume: clamped };
    saveRef.current = nextSave;
    setSave(nextSave);
    persistMazeSave(nextSave);
    engineRef.current?.setSfxVolume(clamped);
  }, []);

  const handleToggleQuality = useCallback(() => {
    const nextQ: 'high' | 'low' = saveRef.current.qualityMode === 'high' ? 'low' : 'high';
    const nextSave = { ...saveRef.current, qualityMode: nextQ };
    saveRef.current = nextSave;
    setSave(nextSave);
    persistMazeSave(nextSave);
    engineRef.current?.setQualityMode(nextQ);
  }, []);

  const handleChangeTextureTheme = useCallback((theme: MazeTextureTheme) => {
    const nextSave = { ...saveRef.current, textureTheme: theme };
    saveRef.current = nextSave;
    setSave(nextSave);
    persistMazeSave(nextSave);
    engineRef.current?.setTextureTheme(theme);
  }, []);

  // Floating virtual joystick handlers
  const updateJoystickFromClient = useCallback((clientX: number, clientY: number) => {
    const base = joyBaseRef.current;
    if (!base) return;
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
    setJoyOffset({ x: dx, y: dy, active: true });
    engineRef.current?.setVirtualJoystick(dx / maxR, dy / maxR);
  }, []);

  const handleJoyDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.stopPropagation();
      dismissControlsOverlay();
      e.currentTarget.setPointerCapture(e.pointerId);
      joyPointerId.current = e.pointerId;
      updateJoystickFromClient(e.clientX, e.clientY);
    },
    [updateJoystickFromClient, dismissControlsOverlay],
  );

  const handleJoyMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (joyPointerId.current !== e.pointerId) return;
      e.stopPropagation();
      updateJoystickFromClient(e.clientX, e.clientY);
    },
    [updateJoystickFromClient],
  );

  const handleJoyUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (joyPointerId.current !== e.pointerId) return;
    e.stopPropagation();
    joyPointerId.current = null;
    setJoyOffset({ x: 0, y: 0, active: false });
    engineRef.current?.setVirtualJoystick(0, 0);
  }, []);

  const isTimedUrgent = hud.timedGateCountdown !== null && hud.timedGateCountdown > 0;
  const dashReady = hud.dashCooldownPct <= 0.01;
  const dashRingCircumference = 2 * Math.PI * 24;
  const shiftPct = Math.max(0, Math.min(100, (hud.shiftCountdownSec / Math.max(1, hud.shiftIntervalSec)) * 100));

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#0E1128] select-none">
      {/* Live 3D WebGL Maze Canvas */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Developer Brand Intro Splash */}
      {showIntro && (
        <KbtIntroSplash
          onComplete={() => setShowIntro(false)}
          onUnlockAudio={() => {}}
        />
      )}

      {/* ================= TITLE SCREEN (zero-scroll 100dvh, dark-indigo & gold) ================= */}
      {!showIntro && hud.phase === 'title' && (
        <div
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-between px-4"
          style={{
            paddingTop: 'max(18px, env(safe-area-inset-top))',
            paddingBottom: 'max(14px, env(safe-area-inset-bottom))',
            background:
              'linear-gradient(180deg, rgba(11,14,34,0.72) 0%, rgba(11,14,34,0.12) 45%, rgba(11,14,34,0.86) 100%)',
          }}
        >
          <div className="flex flex-col items-center">
            <TitleEmblem />
            <p className="mt-1 text-[11px] font-bold tracking-[0.26em] text-[#FFD129]/90 uppercase">
              3D Changing Maze · FPP &amp; Close TPP
            </p>
          </div>

          <div className="pointer-events-auto flex w-full max-w-[700px] flex-col items-center gap-3">
            {/* 5 Maze Map Cards */}
            <div className="grid w-full grid-cols-5 gap-1.5 sm:gap-2">
              {MAZE_MAPS.map((m) => {
                const locked = m.index > save.highestUnlocked;
                const active = selectedMap === m.index;
                const rec = save.records[m.id];
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={locked}
                    onClick={() => handleSelectMap(m.index)}
                    className={`relative flex min-h-[70px] flex-col items-center justify-center rounded-2xl border px-1 py-2 text-center transition-transform ${
                      locked
                        ? 'cursor-not-allowed border-white/10 bg-[#121633]/75 text-white/35'
                        : active
                          ? 'scale-[1.03] border-[#FFD129] bg-[#161B42]/95 text-[#FFF8EB]'
                          : 'border-white/15 bg-[#121633]/88 text-[#E2E8F0] hover:border-[#FFD129]/55 active:translate-y-0.5'
                    }`}
                    style={{
                      boxShadow: active
                        ? '0 0 0 2px rgba(255,209,41,0.35), 0 8px 20px rgba(0,0,0,0.45)'
                        : '0 4px 12px rgba(0,0,0,0.3)',
                    }}
                  >
                    {locked ? (
                      <Lock className="h-4 w-4 opacity-55" />
                    ) : (
                      <span
                        className="h-1.5 w-7 rounded-full"
                        style={{ backgroundColor: m.accentCss }}
                      />
                    )}
                    <span className="mt-1 truncate text-[10px] font-black leading-tight sm:text-xs">
                      {m.shortName}
                    </span>
                    <span className="text-[9px] font-bold text-[#FFD129]/85 tabular-nums">
                      {m.gridSize}×{m.gridSize} · {m.shiftIntervalSec}s
                    </span>
                    <div className="mt-0.5 flex items-center gap-0.5">
                      {[1, 2, 3].map((s) => (
                        <Star
                          key={s}
                          className={`h-2.5 w-2.5 ${
                            rec && s <= rec.stars
                              ? 'fill-[#FFD129] text-[#FFD129]'
                              : 'fill-transparent text-white/25'
                          }`}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex w-full max-w-[520px] items-center gap-2">
              <button
                type="button"
                onClick={handleRandomizeTitleSeed}
                aria-label="Randomize maze seed"
                title={`New Seed (${formatShareCode(currentSeed)})`}
                className="flex min-h-[54px] flex-col items-center justify-center rounded-2xl border border-[#FFD129]/45 bg-[#161B42]/92 px-3 text-[#FFD129] active:translate-y-0.5"
                style={{ boxShadow: '0 4px 14px rgba(0,0,0,0.4)' }}
              >
                <Shuffle className="h-4 w-4" />
                <span className="mt-0.5 text-[9px] font-black tabular-nums">
                  {formatShareCode(currentSeed)}
                </span>
              </button>

              <button
                type="button"
                data-start="true"
                onClick={handlePlay}
                className="flex min-h-[54px] flex-1 items-center justify-center gap-2 rounded-2xl border-2 border-[#FFF5B8]/60 bg-gradient-to-b from-[#FFD84D] to-[#F59E0B] text-xl tracking-wide text-[#1A1530] active:translate-y-0.5 sm:text-2xl"
                style={{
                  fontFamily: '"Lilita One", sans-serif',
                  boxShadow: '0 5px 0 #78350F, 0 12px 24px rgba(0,0,0,0.45)',
                }}
              >
                <Play className="h-5 w-5 fill-current sm:h-6 sm:w-6" />
                PLAY {MAZE_MAPS[selectedMap].shortName.toUpperCase()}
              </button>

              <button
                type="button"
                onClick={handlePlayDaily}
                aria-label="Play Daily Maze"
                className="relative flex min-h-[54px] flex-col items-center justify-center rounded-2xl border border-[#38BDF8]/65 bg-[#0F2342]/94 px-3 text-[#7DD3FC] active:translate-y-0.5"
                style={{ boxShadow: '0 4px 14px rgba(0,0,0,0.4)' }}
              >
                <Calendar className="h-4 w-4" />
                <span className="mt-0.5 text-[9px] font-black tracking-wider uppercase">
                  DAILY
                </span>
                {save.dailyStreak > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex items-center gap-0.5 rounded-full border border-[#0F132E] bg-[#F97316] px-1.5 text-[9px] font-black text-white">
                    <Flame className="h-2.5 w-2.5" />
                    {save.dailyStreak}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setCodeInput(formatShareCode(currentSeed));
                  setCodeError(null);
                  setShowCodeModal(true);
                }}
                aria-label="Enter share code"
                className="flex min-h-[54px] flex-col items-center justify-center rounded-2xl border border-[#C084FC]/55 bg-[#20163E]/94 px-3 text-[#E9D5FF] active:translate-y-0.5"
                style={{ boxShadow: '0 4px 14px rgba(0,0,0,0.4)' }}
              >
                <Copy className="h-4 w-4" />
                <span className="mt-0.5 text-[9px] font-black tracking-wider uppercase">
                  CODE
                </span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-[11px] font-bold tracking-wide text-[#E2E8F0]/88">
              <span>{MAZE_MAPS[selectedMap].difficultyLabel}</span>
              <span aria-hidden="true" className="text-[#FFD129]">·</span>
              <span>{MAZE_MAPS[selectedMap].featureSummary}</span>
            </div>

            <div className="mt-0.5 text-[10px] font-black tracking-[0.32em] text-[#FFD129]/80 uppercase">
              BY KBT
            </div>
          </div>
        </div>
      )}

      {/* ================= SHARE CODE MODAL ================= */}
      {showCodeModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(10, 12, 30, 0.82)' }}
        >
          <div className="w-[90vw] max-w-[340px] rounded-[24px] border border-[#FFD129]/50 bg-[#121636] p-5 text-[#FFF8EB]">
            <div className="mb-3 flex items-center justify-between">
              <h3
                className="text-xl tracking-wide text-[#FFD129]"
                style={{ fontFamily: '"Lilita One", sans-serif' }}
              >
                ENTER MAZE CODE
              </h3>
              <button
                type="button"
                aria-label="Close code modal"
                onClick={() => setShowCodeModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-[#0A0D24] text-white/75"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={codeInput}
              onChange={(e) => {
                setCodeInput(e.target.value);
                setCodeError(null);
              }}
              placeholder="KBT-4821"
              className="mb-2 w-full rounded-xl border border-[#FFD129]/45 bg-[#0A0D24] px-3.5 py-2.5 text-center text-lg font-black tracking-widest text-[#FFF8EB] uppercase outline-none"
            />
            {codeError && (
              <p className="mb-2 text-center text-xs font-bold text-[#FDA4AF]">{codeError}</p>
            )}
            <button
              type="button"
              onClick={handleSubmitShareCode}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border-2 border-[#FFF5B8]/60 bg-gradient-to-b from-[#FFD84D] to-[#F59E0B] text-base font-black text-[#1A1530]"
              style={{ fontFamily: '"Lilita One", sans-serif' }}
            >
              PLAY CODE
            </button>
          </div>
        </div>
      )}

      {/* ================= MINIMALIST DARK-GLASS MAZE HUD (85%+ unobstructed) ================= */}
      {!showIntro && hud.phase === 'playing' && (
        <>
          {/* Crimson low-heartbeat vignette near Labyrinth Warden spotlight */}
          {hud.wardenDanger > 0.04 && (
            <div
              className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-150"
              style={{
                opacity: Math.min(0.82, hud.wardenDanger),
                background: 'radial-gradient(circle at center, rgba(255,40,75,0) 48%, rgba(220,38,38,0.68) 100%)',
              }}
            />
          )}

          {/* Portal Archway warp flash */}
          {hud.warpFlash > 0.02 && (
            <div
              className="pointer-events-none absolute inset-0 z-30"
              style={{
                opacity: Math.min(0.75, hud.warpFlash * 0.7),
                background: 'radial-gradient(circle at center, rgba(165,243,252,0.85) 0%, rgba(45,212,191,0.55) 100%)',
              }}
            />
          )}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-1.5 px-2.5 sm:gap-2 sm:px-3"
            style={{ paddingTop: 'max(10px, env(safe-area-inset-top))' }}
          >
            {/* Top-Left: Compact dark-glass status pill (Map Name · Keys · Glyphs · Phase Dot) */}
            <div
              data-hud="status"
              className="flex shrink-0 flex-col items-start gap-1 rounded-2xl border border-[#FFD129]/35 bg-[#0F132E]/90 px-2.5 py-1.5 text-[#FFF8EB] sm:flex-row sm:items-center sm:gap-2.5 sm:px-3"
              style={{ boxShadow: '0 4px 16px rgba(0,0,0,0.4)' }}
            >
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="hidden truncate text-[11px] font-black tracking-wide text-[#FFD129] sm:inline">
                  {hud.mapShortName}
                </span>
                {hud.totalLevels > 1 && (
                  <span className="rounded bg-[#FFD129]/20 px-1 py-0.5 text-[9px] font-black leading-none text-[#FFD129]">
                    F{hud.currentLevel}
                  </span>
                )}

                <div className="flex items-center gap-1 sm:border-l sm:border-white/15 sm:pl-2">
                  <KeyRound className="h-3.5 w-3.5 text-[#FFD129]" />
                  {hud.requiredKeys.map((kc) => {
                    const got = hud.keysCollected.includes(kc);
                    return (
                      <span
                        key={kc}
                        className="hidden h-3 w-3 rounded-full border border-white/60 sm:inline-block"
                        style={{
                          backgroundColor: got ? KEY_COLORS[kc].css : 'rgba(255,255,255,0.12)',
                        }}
                      />
                    );
                  })}
                  <span className="text-[10px] font-black leading-none tabular-nums sm:text-[11px]">
                    {hud.keysCollected.length}/{hud.requiredKeys.length}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                {hud.glyphTotal > 0 && (
                  <div className="flex items-center gap-1 text-[10px] font-black leading-none text-[#2DD4BF] tabular-nums sm:border-l sm:border-white/15 sm:pl-2 sm:text-[11px]">
                    <Sparkles className="h-3 w-3" />
                    {hud.glyphProgress}/{hud.glyphTotal}
                  </div>
                )}

                <div
                  className={`flex items-center gap-1 sm:border-l sm:border-white/15 sm:pl-2 ${
                    hud.glyphTotal > 0 ? 'border-l border-white/15 pl-1.5' : ''
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor: hud.toggleState === 'red' ? '#FF4D6D' : '#3B82F6',
                      boxShadow: `0 0 8px ${hud.toggleState === 'red' ? '#FF4D6D' : '#3B82F6'}`,
                    }}
                  />
                  <span className="hidden text-[10px] font-black uppercase tracking-wide text-white/90 sm:inline">
                    {hud.toggleState === 'red' ? 'RED' : 'BLUE'}
                  </span>
                </div>
              </div>
            </div>

            {/* Top-Center: Floating Timer + Sleek Maze Shift Countdown Bar */}
            <div data-hud="timer" className="flex shrink-0 flex-col items-center gap-1">
              <div
                className={`rounded-2xl border px-3 py-1 text-base leading-none tabular-nums sm:px-4 sm:text-xl ${
                  isTimedUrgent
                    ? 'animate-pulse border-[#FF4D6D] bg-[#7F1D1D]/92 text-white'
                    : hud.shiftWarning
                      ? 'border-[#FFD129] bg-[#78350F]/92 text-[#FFF5B8]'
                      : 'border-[#FFD129]/35 bg-[#0F132E]/90 text-[#FFF8EB]'
                }`}
                style={{
                  fontFamily: '"Lilita One", sans-serif',
                  boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
                }}
              >
                {isTimedUrgent
                  ? `${hud.timedGateCountdown!.toFixed(1)}s`
                  : formatMazeTime(hud.elapsedSec)}
              </div>

              {/* Sleek Maze Shift Bar */}
              <div className="flex w-[96px] flex-col items-center gap-0.5 sm:w-[138px]">
                <div className="h-1.5 w-full overflow-hidden rounded-full border border-white/15 bg-[#0F132E]/90">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.shiftLocked
                        ? 'bg-[#2DD4BF]'
                        : hud.shiftWarning
                          ? 'animate-pulse bg-[#F59E0B]'
                          : 'bg-[#FFD129]'
                    }`}
                    style={{ width: hud.shiftLocked ? '100%' : `${shiftPct}%` }}
                  />
                </div>
                <span
                  className={`rounded-md bg-[#0F132E]/82 px-1.5 py-[1px] text-[9px] font-black tracking-[0.12em] uppercase tabular-nums ${
                    hud.shiftLocked
                      ? 'text-[#2DD4BF]'
                      : hud.shiftWarning
                        ? 'animate-pulse text-[#FFD129]'
                        : 'text-[#FFF8EB]'
                  }`}
                >
                  {hud.shiftLocked
                    ? 'WALLS LOCKED'
                    : hud.shiftWarning
                      ? `SHIFTING ${Math.ceil(hud.shiftCountdownSec)}S!`
                      : `SHIFT ${Math.ceil(hud.shiftCountdownSec)}S`}
                </span>
              </div>
            </div>

            {/* Top-Right: 3 high-contrast icon + micro-label buttons */}
            <div data-hud="actions" className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                aria-label="Release Guide Firefly"
                onClick={() => engineRef.current?.triggerFireflyHint()}
                className={`relative flex min-h-[44px] min-w-[40px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1 active:translate-y-0.5 sm:min-h-[48px] sm:min-w-[52px] sm:px-1.5 ${
                  hud.fireflyActive
                    ? 'border-[#FFF5B8] bg-[#FFD129] text-[#1A1530]'
                    : hud.hintPulse
                      ? 'animate-pulse border-[#FFD129] bg-[#2C230C]/95 text-[#FFD129] ring-2 ring-[#FFD129]/80'
                      : 'border-[#FFD129]/55 bg-[#0F132E]/92 text-[#FFD129]'
                }`}
                style={{
                  boxShadow: hud.hintPulse
                    ? '0 0 18px rgba(255,209,41,0.65), 0 4px 12px rgba(0,0,0,0.45)'
                    : '0 4px 12px rgba(0,0,0,0.45)',
                }}
              >
                <Lightbulb className="h-4 w-4" />
                <span className="text-[9px] font-black leading-none tracking-wider uppercase">
                  HINT
                </span>
                <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full border border-[#0F132E] bg-[#FFD129] px-1 text-[9px] font-black text-[#1A1530] tabular-nums">
                  {hud.hintsRemaining}
                </span>
              </button>

              <button
                type="button"
                aria-label="Toggle camera mode"
                onClick={handleToggleCamera}
                className="relative flex min-h-[44px] min-w-[40px] flex-col items-center justify-center gap-0.5 rounded-xl border border-[#818CF8]/65 bg-[#0F132E]/92 px-1 py-1 text-[#E0E7FF] active:translate-y-0.5 sm:min-h-[48px] sm:min-w-[52px] sm:px-1.5"
                style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.45)' }}
              >
                <Video className="h-4 w-4 text-[#A5B4FC]" />
                <span className="text-[9px] font-black leading-none tracking-wider uppercase">
                  {hud.cameraMode}
                </span>
              </button>

              <button
                type="button"
                aria-label="Pause game"
                onClick={() => engineRef.current?.togglePause()}
                className="flex min-h-[44px] min-w-[40px] flex-col items-center justify-center gap-0.5 rounded-xl border border-[#FFD129]/55 bg-[#0F132E]/92 px-1 py-1 text-[#FFF8EB] active:translate-y-0.5 sm:min-h-[48px] sm:min-w-[52px] sm:px-1.5"
                style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.45)' }}
              >
                <Menu className="h-4 w-4" />
                <span className="text-[9px] font-black leading-none tracking-wider uppercase">
                  MENU
                </span>
              </button>
            </div>
          </div>

          {/* Subtle center dot crosshair in FPP */}
          {hud.cameraMode === 'fpp' && (
            <div className="pointer-events-none absolute left-1/2 top-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#0F132E]/80 bg-[#FFD129]/85" />
          )}

          {/* First-sight 1-line puzzle tooltip */}
          {hud.activeTip && (
            <div
              key={`tip-${hud.activeTipKey}`}
              className="pointer-events-none absolute left-1/2 top-[76px] z-20 flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-2xl border bg-[#0F132E]/94 px-3.5 py-1.5 text-[11px] font-bold text-[#FFF8EB] sm:top-[84px] sm:text-xs"
              style={{
                borderColor: MAZE_TOOLTIP_COPY[hud.activeTip].accent,
                boxShadow: '0 6px 20px rgba(0,0,0,0.52)',
              }}
            >
              <span
                className="shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-black tracking-wider text-[#0F132E] uppercase"
                style={{ backgroundColor: MAZE_TOOLTIP_COPY[hud.activeTip].accent }}
              >
                {MAZE_TOOLTIP_COPY[hud.activeTip].title}
              </span>
              <span className="leading-snug">{MAZE_TOOLTIP_COPY[hud.activeTip].body}</span>
            </div>
          )}

          {/* Non-blocking upper-third action/switch counter toast */}
          {hud.toastText && (
            <div
              key={hud.toastKey}
              className={`pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 rounded-full border border-[#FFD129] bg-[#161B42]/95 px-4 py-1 text-xs font-black tracking-wide text-[#FFD129] ${
                hud.activeTip ? 'top-[120px] sm:top-[128px]' : 'top-[76px] sm:top-[84px]'
              }`}
              style={{ boxShadow: '0 4px 16px rgba(0,0,0,0.5)' }}
            >
              {hud.toastText}
            </div>
          )}

          {/* Centered proximity interaction prompt */}
          {hud.interactPrompt && (
            <div
              className="pointer-events-none absolute left-1/2 top-[59%] z-20 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#FFD129]/80 bg-[#0F132E]/94 px-4 py-1.5 text-xs font-black tracking-wide text-[#FFF8EB] uppercase"
              style={{ boxShadow: '0 0 18px rgba(255,209,41,0.3), 0 6px 18px rgba(0,0,0,0.55)' }}
            >
              {hud.interactLabel && hud.interactLabel !== 'PUSH' && (
                <span className="hidden rounded border border-[#FFD129]/70 bg-[#FFD129] px-1.5 py-0.5 text-[10px] font-black leading-none text-[#1A1530] md:inline-flex">
                  E
                </span>
              )}
              <span>{hud.interactPrompt}</span>
            </div>
          )}

          {/* First-run 3-second controls overlay (auto-hides after 3.2s or first input) */}
          {showControlsOverlay && (
            <div className="pointer-events-none absolute inset-x-0 top-[24%] z-20 flex justify-center px-4">
              <div
                className="flex max-w-[92vw] flex-col items-center gap-2 rounded-2xl border border-[#FFD129]/65 bg-[#0F132E]/94 px-4 py-3 text-center text-[#FFF8EB]"
                style={{ boxShadow: '0 10px 28px rgba(0,0,0,0.58)' }}
              >
                <span className="text-[10px] font-black tracking-[0.22em] text-[#FFD129] uppercase">
                  Quick Controls
                </span>
                <div className="hidden flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-bold text-[#E2E8F0] md:flex">
                  <span><strong className="text-[#FFD129]">Arrows / WASD</strong> Move</span>
                  <span><strong className="text-[#FFD129]">Drag</strong> Look</span>
                  <span><strong className="text-[#FFD129]">E</strong> Use</span>
                  <span><strong className="text-[#FFD129]">Space</strong> Hop</span>
                  <span><strong className="text-[#FFD129]">Shift</strong> Dash</span>
                  <span><strong className="text-[#FFD129]">C</strong> Cam</span>
                  <span><strong className="text-[#FFD129]">B</strong> Mark</span>
                  <span><strong className="text-[#FFD129]">H</strong> Hint</span>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-bold text-[#E2E8F0] md:hidden">
                  <span><strong className="text-[#FFD129]">Left Stick</strong> Move</span>
                  <span><strong className="text-[#FFD129]">Drag Screen</strong> Look</span>
                  <span><strong className="text-[#FFD129]">Right Buttons</strong> Jump · Dash · Mark</span>
                </div>
              </div>
            </div>
          )}

          {/* Desktop controls strip + contextual ECHO / BELL / MARK buttons */}
          <div className="kb-hints-desktop pointer-events-auto absolute bottom-4 left-4 z-20 hidden items-center gap-2 md:flex">
            <div className="pointer-events-none rounded-xl border border-white/20 bg-[#0F132E]/90 px-3 py-1.5 text-[11px] font-bold text-[#E2E8F0]">
              Arrows/WASD Move · E Use/Echo · Q Bell · Space Hop · Shift Dash · C Cam · B Mark
            </div>
            {hud.echoUnlocked && (
              <button
                type="button"
                onClick={() => engineRef.current?.toggleEchoRecord()}
                className={`relative flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-black active:translate-y-0.5 ${
                  hud.echoMode === 'recording'
                    ? 'animate-pulse border-[#FF4D6D] bg-[#3B1120]/94 text-[#FECDD3]'
                    : hud.echoMode === 'playing'
                      ? 'border-[#FFD129] bg-[#33260A]/94 text-[#FFD129]'
                      : 'border-[#FFD129]/55 bg-[#0F132E]/92 text-[#FFF5B8]'
                }`}
                style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.4)' }}
              >
                <Radio className="h-3.5 w-3.5" />
                {hud.echoMode === 'recording'
                  ? `REC ${Math.round(hud.echoPct * 6)}s`
                  : hud.echoMode === 'playing'
                    ? 'ECHO LIVE'
                    : 'ECHO [E]'}
              </button>
            )}
            {hud.hasWardens && (
              <button
                type="button"
                onClick={() => engineRef.current?.dropDecoyBell()}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-black active:translate-y-0.5 ${
                  hud.bellCooldownPct > 0.01
                    ? 'border-white/20 bg-[#0F132E]/80 text-white/45'
                    : 'border-[#38BDF8]/65 bg-[#0F2342]/92 text-[#7DD3FC]'
                }`}
                style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.4)' }}
              >
                <Bell className="h-3.5 w-3.5" />
                BELL <span className="opacity-85">[Q]</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => engineRef.current?.dropChalkMarker()}
              className="flex items-center gap-1.5 rounded-xl border border-[#FFD129]/55 bg-[#0F132E]/92 px-3 py-1.5 text-[11px] font-black text-[#FFF8EB] active:translate-y-0.5"
              style={{ boxShadow: '0 4px 12px rgba(0,0,0,0.4)' }}
            >
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: hud.nextChalkCss }}
              />
              MARK <span className="text-[#FFD129]/90">[B]</span> ({hud.chalkCount})
            </button>
          </div>

          {/* ================= MOBILE TOUCH CONTROLS ================= */}
          <div
            className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-end justify-between px-4 md:hidden"
            style={{ paddingBottom: 'max(18px, env(safe-area-inset-bottom))' }}
          >
            {/* Left Virtual Joystick with MOVE micro-label */}
            <div className="flex flex-col items-center gap-1.5">
              <div
                ref={joyBaseRef}
                onPointerDown={handleJoyDown}
                onPointerMove={handleJoyMove}
                onPointerUp={handleJoyUp}
                onPointerCancel={handleJoyUp}
                className={`pointer-events-auto relative flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 transition-opacity ${
                  joyOffset.active
                    ? 'border-[#FFD129] bg-[#0F132E]/90 opacity-100'
                    : 'border-[#FFD129]/60 bg-[#0F132E]/82 opacity-92'
                }`}
                style={{ boxShadow: '0 4px 16px rgba(0,0,0,0.48)' }}
              >
                <div
                  className="h-12 w-12 rounded-full border-2 border-[#FFF5B8] bg-[#FFD129]/90"
                  style={{
                    transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)`,
                    boxShadow: '0 2px 10px rgba(0,0,0,0.45)',
                  }}
                />
              </div>
              <span className="rounded-md border border-[#FFD129]/35 bg-[#0F132E]/90 px-2 py-0.5 text-[9px] font-black tracking-widest text-[#FFD129] uppercase">
                MOVE
              </span>
            </div>

            {/* Right Actions: optional ECHO (6s ring) + BELL + USE + MARK stacked above DASH + JUMP */}
            <div className="pointer-events-auto flex flex-col items-end gap-2">
              <div className="flex items-center gap-2">
                {hud.echoUnlocked && (
                  <button
                    type="button"
                    aria-label="Echo Recorder"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.toggleEchoRecord();
                    }}
                    className={`relative flex h-12 w-12 touch-none flex-col items-center justify-center rounded-full border-2 active:translate-y-0.5 ${
                      hud.echoMode === 'recording'
                        ? 'animate-pulse border-[#FF4D6D] bg-[#3B1120]/94 text-[#FECDD3]'
                        : hud.echoMode === 'playing'
                          ? 'border-[#FFD129] bg-[#33260A]/94 text-[#FFD129]'
                          : 'border-[#FFD129]/65 bg-[#0F132E]/92 text-[#FFF5B8]'
                    }`}
                    style={{ boxShadow: '0 4px 14px rgba(0,0,0,0.45)' }}
                  >
                    <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 48 48">
                      <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="3" />
                      {hud.echoMode !== 'idle' && (
                        <circle
                          cx="24"
                          cy="24"
                          r="20"
                          fill="none"
                          stroke={hud.echoMode === 'recording' ? '#FF4D6D' : '#FFD129'}
                          strokeWidth="3"
                          strokeDasharray={2 * Math.PI * 20}
                          strokeDashoffset={2 * Math.PI * 20 * (1 - hud.echoPct)}
                        />
                      )}
                    </svg>
                    <Radio className="h-3.5 w-3.5" />
                    <span className="text-[8px] font-black leading-none uppercase">ECHO</span>
                  </button>
                )}

                {hud.hasWardens && (
                  <button
                    type="button"
                    aria-label="Drop Decoy Bell"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.dropDecoyBell();
                    }}
                    className={`relative flex h-11 w-11 touch-none flex-col items-center justify-center rounded-full border-2 active:translate-y-0.5 ${
                      hud.bellCooldownPct > 0.01
                        ? 'border-white/20 bg-[#0F132E]/80 text-white/45'
                        : 'border-[#38BDF8]/70 bg-[#0F2342]/92 text-[#7DD3FC]'
                    }`}
                    style={{ boxShadow: '0 4px 14px rgba(0,0,0,0.45)' }}
                  >
                    <Bell className="h-3.5 w-3.5" />
                    <span className="text-[8px] font-black leading-none uppercase">BELL</span>
                  </button>
                )}

                {hud.interactPrompt && hud.interactLabel && hud.interactLabel !== 'PUSH' && (
                  <button
                    type="button"
                    aria-label="Interact with switch"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      engineRef.current?.triggerInteract();
                    }}
                    className="flex h-11 animate-pulse touch-none items-center gap-1.5 rounded-full border-2 border-[#FFF5B8] bg-gradient-to-b from-[#FFD84D] to-[#F59E0B] px-4 text-xs font-black text-[#1A1530] uppercase active:translate-y-0.5"
                    style={{ boxShadow: '0 0 18px rgba(255,209,41,0.6), 0 4px 14px rgba(0,0,0,0.48)' }}
                  >
                    <Hand className="h-4 w-4" />
                    {hud.interactLabel}
                  </button>
                )}

                <button
                  type="button"
                  aria-label="Drop chalk marker"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.dropChalkMarker();
                  }}
                  className="flex h-11 touch-none items-center gap-1.5 rounded-full border border-[#FFD129]/60 bg-[#0F132E]/92 px-3.5 text-[11px] font-black text-[#FFF8EB] uppercase active:translate-y-0.5"
                  style={{ boxShadow: '0 4px 14px rgba(0,0,0,0.45)' }}
                >
                  <Paintbrush className="h-3.5 w-3.5" style={{ color: hud.nextChalkCss }} />
                  MARK
                </button>
              </div>

              <div className="flex items-end gap-3">
                <button
                  type="button"
                  aria-label="Dash"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.triggerDash();
                  }}
                  className={`relative flex h-16 w-16 touch-none flex-col items-center justify-center rounded-full border-2 active:translate-y-0.5 ${
                    dashReady
                      ? 'border-[#FFD129] bg-[#0F132E]/92 text-[#FFD129]'
                      : 'border-white/25 bg-[#0F132E]/82 text-white/50'
                  }`}
                  style={{ boxShadow: '0 4px 16px rgba(0,0,0,0.48)' }}
                >
                  <svg className="pointer-events-none absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 56 56">
                    <circle
                      cx="28"
                      cy="28"
                      r="24"
                      fill="none"
                      stroke="rgba(255,255,255,0.16)"
                      strokeWidth="3.5"
                    />
                    {!dashReady && (
                      <circle
                        cx="28"
                        cy="28"
                        r="24"
                        fill="none"
                        stroke="#F59E0B"
                        strokeWidth="3.5"
                        strokeDasharray={dashRingCircumference}
                        strokeDashoffset={dashRingCircumference * (1 - hud.dashCooldownPct)}
                      />
                    )}
                  </svg>
                  <Zap className="h-5 w-5" />
                  <span className="text-[9px] font-black leading-none tracking-wider">DASH</span>
                </button>

                <button
                  type="button"
                  aria-label="Jump"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.triggerJump();
                  }}
                  className="flex h-20 w-20 touch-none flex-col items-center justify-center rounded-full border-2 border-[#FFF5B8]/80 bg-gradient-to-b from-[#34D399] to-[#059669] text-[#052E16] active:translate-y-0.5"
                  style={{ boxShadow: '0 4px 16px rgba(0,0,0,0.48)' }}
                >
                  <span
                    className="text-base font-black leading-none"
                    style={{ fontFamily: '"Lilita One", sans-serif' }}
                  >
                    JUMP
                  </span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* ================= PAUSE DRAWER ================= */}
      {hud.phase === 'paused' && (
        <MazePauseModal
          mapName={hud.mapName}
          gridSize={hud.gridSize}
          seed={hud.seed}
          elapsedSec={hud.elapsedSec}
          cameraMode={hud.cameraMode}
          headBob={hud.headBob}
          muted={hud.muted}
          sfxEnabled={hud.sfxEnabled}
          sfxVolume={hud.sfxVolume}
          qualityMode={hud.qualityMode}
          textureTheme={hud.textureTheme}
          showPbGhost={hud.showPbGhost}
          hasPbGhost={hud.hasPbGhost}
          onResume={() => engineRef.current?.setPaused(false)}
          onToggleCamera={handleToggleCamera}
          onToggleHeadBob={handleToggleHeadBob}
          onToggleMute={handleToggleMute}
          onToggleSfx={handleToggleSfx}
          onChangeSfxVolume={handleChangeSfxVolume}
          onToggleQuality={handleToggleQuality}
          onChangeTextureTheme={handleChangeTextureTheme}
          onTogglePbGhost={handleTogglePbGhost}
          onCheckpointReset={() => engineRef.current?.resetToCheckpoint()}
          onRestart={() => engineRef.current?.restartRun()}
          onNewSeed={handleNewSeedInGame}
          onMainMenu={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* ================= VICTORY MODAL ================= */}
      {hud.phase === 'victory' && victoryInfo && (
        <MazeVictoryModal
          mapName={MAZE_MAPS[victoryInfo.mapIndex].name}
          seed={victoryInfo.seed}
          elapsedSec={victoryInfo.elapsedSec}
          stars={victoryInfo.stars}
          rank={victoryInfo.rank}
          hintsUsed={victoryInfo.hintsUsed}
          bestTime={victoryInfo.bestTime}
          isNewBest={victoryInfo.isNewBest}
          isDailyRun={victoryInfo.isDailyRun}
          dailyStreak={victoryInfo.dailyStreak}
          hasNextMap={victoryInfo.mapIndex < MAZE_MAPS.length - 1}
          onNextMap={() => {
            const nextIdx = Math.min(MAZE_MAPS.length - 1, victoryInfo.mapIndex + 1);
            const nextSeed = MAZE_MAPS[nextIdx].defaultSeed;
            setSelectedMap(nextIdx);
            setCurrentSeed(nextSeed);
            setVictoryInfo(null);
            engineRef.current?.loadMap(nextIdx, nextSeed, true);
          }}
          onReplay={() => {
            setVictoryInfo(null);
            engineRef.current?.restartRun();
          }}
          onNewSeed={handleNewSeedInGame}
          onMenu={() => {
            setVictoryInfo(null);
            engineRef.current?.returnToTitle();
          }}
        />
      )}
    </div>
  );
}

export default App;
