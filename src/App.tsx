import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Aperture,
  ArrowRight,
  BookOpen,
  Camera,
  CheckCircle2,
  Coins,
  Copy,
  Dices,
  Download,
  Flag,
  Flame,
  Gift,
  Home,
  Lightbulb,
  Magnet,
  Map as MapIcon,
  Palette,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Star,
  Users,
  Video,
  Volume2,
  VolumeX,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  BALL_FORM_META,
  DIFFICULTIES,
  EMOTES,
  GAME_MODES,
  MISSIONS_POOL,
  MUTATORS,
  SANDBOX_ITEMS,
  STAGES,
  ZONE_META,
  type GameModeId,
  type SaveData,
  type ZoneId,
} from './game/config';
import { ToyboxEngine, type HudSnapshot } from './game/engine';
import { createDefaultSave, decodeChallengeHash } from './game/progression';
import { formatStars, formatTime } from './game/worldLayout';
import { TitleEmblem } from './components/TitleEmblem';
import { KbtIntroSplash } from './components/KbtIntroSplash';
import { StickerBookModal } from './components/StickerBookModal';
import { CapsuleModal } from './components/CapsuleModal';
import { CustomizeModal } from './components/CustomizeModal';
import { PhotoModeOverlay } from './components/PhotoModeOverlay';
import { MultiplayerModal } from './components/MultiplayerModal';
import { CampaignModal } from './components/CampaignModal';
import { MutatorWheelModal } from './components/MutatorWheelModal';
import { SettingsModal } from './components/SettingsModal';
import { StageSelectModal } from './components/StageSelectModal';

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
  stageId: 'playroom',
  seasonId: 'classic',
  timeOfDay: 'morning',
  mutatorId: 'none',
  campaignLevel: null,
  bossName: 'Giant Wooden Tower',
  bossHp: 3,
  bossMaxHp: 3,
  bossActive: false,
  activeForm: 'none',
  formRemaining: 0,
  formChargeType: null,
  formChargeCount: 0,
  photoMode: false,
  recording: false,
  clipReady: false,
  brawlP1Score: 0,
  brawlP2Score: 0,
  brawlP1Tier: 1,
  brawlP2Tier: 1,
  brawlWinner: null,
  onlineActive: false,
  onlineMode: 'royale',
  onlineCode: '',
  onlineStatus: '',
  onlinePlayers: [],
  onlineLeaderboard: [],
  sandboxSelectedKind: 'spring',
  sandboxCount: 0,
  hudScale: 1,
  reducedShake: false,
  musicVolume: 0.35,
  hapticsEnabled: true,
};

type TitleModal =
  | 'none'
  | 'stickers'
  | 'capsule'
  | 'customize'
  | 'stages'
  | 'campaign'
  | 'multiplayer'
  | 'wheel'
  | 'settings';

function shouldSkipIntroOnLoad(): boolean {
  try {
    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash;
    if (params.get('autostart') === '1' || params.get('skipintro') === '1') return true;
    if (hash.includes('seed=') || hash.startsWith('#room=')) return true;
  } catch {
    // Ignore
  }
  return false;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const minimapRef = useRef<HTMLCanvasElement | null>(null);
  const popupCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ToyboxEngine | null>(null);

  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyKnobRef = useRef<HTMLDivElement | null>(null);
  const joyPtrIdRef = useRef<number | null>(null);

  const [showIntro, setShowIntro] = useState<boolean>(() => !shouldSkipIntroOnLoad());
  const [selectedMode, setSelectedMode] = useState<GameModeId>('classic');
  const [selectedDiffIdx, setSelectedDiffIdx] = useState(1);
  const [save, setSave] = useState<SaveData>(() => createDefaultSave());
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [toast, setToast] = useState<{ msg: string; seq: number } | null>(null);
  const [zoneBanner, setZoneBanner] = useState<{ id: ZoneId; seq: number } | null>(null);
  const [victorySnap, setVictorySnap] = useState<HudSnapshot | null>(null);
  const [activeModal, setActiveModal] = useState<TitleModal>('none');
  const [copiedRoom, setCopiedRoom] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(0);
  const zoneTimerRef = useRef<number | null>(null);
  const zoneSeqRef = useRef(0);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
    engineRef.current?.setIntroActive(false);
  }, []);

  const handleIntroUnlockAudio = useCallback(() => {
    engineRef.current?.unlockAudio();
    engineRef.current?.sfx.playIntroChime();
  }, []);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const engine = new ToyboxEngine(mount, {
      onHudUpdate: (snap) => setHud(snap),
      onToast: (msg, durationMs = 2200) => {
        toastSeqRef.current += 1;
        setToast({ msg, seq: toastSeqRef.current });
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
    engine.setIntroActive(!shouldSkipIntroOnLoad());
    if (minimapRef.current) engine.setMinimapCanvas(minimapRef.current);
    if (popupCanvasRef.current) engine.setPopupCanvas(popupCanvasRef.current);

    const params = new URLSearchParams(window.location.search);
    const hash = window.location.hash;
    const challenge = decodeChallengeHash(hash);
    if (challenge) {
      if (challenge.stage) engine.selectStage(challenge.stage);
      if (challenge.mutator) engine.setMutator(challenge.mutator);
      if (challenge.diffIdx !== undefined) setSelectedDiffIdx(challenge.diffIdx);
      engine.startChallengeSeed(challenge.seed);
    } else if (hash.startsWith('#room=') && hash.length >= 10) {
      const code = hash.replace('#room=', '').slice(0, 4).toUpperCase();
      setSelectedMode('multiplayer');
      engine.joinOnlineRoom(code);
      setActiveModal('multiplayer');
    } else if (params.get('autostart') === '1') {
      const diffParam = params.get('diff');
      const dIdx = diffParam ? DIFFICULTIES.findIndex((d) => d.id === diffParam.toLowerCase()) : 1;
      const safeIdx = dIdx >= 0 ? dIdx : 1;
      setSelectedDiffIdx(safeIdx);
      engine.startGame(safeIdx, 'classic');
    }

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (zoneTimerRef.current) window.clearTimeout(zoneTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    engineRef.current?.setIntroActive(showIntro);
  }, [showIntro]);

  useEffect(() => {
    engineRef.current?.setMinimapCanvas(minimapRef.current);
    engineRef.current?.setPopupCanvas(popupCanvasRef.current);
  }, [hud.phase]);

  const handleSelectMode = (mode: GameModeId) => {
    engineRef.current?.unlockAudio();
    engineRef.current?.sfx.playClick();
    setSelectedMode(mode);
    engineRef.current?.selectMode(mode);
    if (mode === 'campaign') setActiveModal('campaign');
    else if (mode === 'multiplayer') setActiveModal('multiplayer');
  };

  const handleSelectDifficulty = (idx: number) => {
    engineRef.current?.unlockAudio();
    engineRef.current?.sfx.playClick();
    setSelectedDiffIdx(idx);
    engineRef.current?.selectDifficulty(idx);
  };

  const handleStart = () => {
    engineRef.current?.unlockAudio();
    if (selectedMode === 'campaign') {
      engineRef.current?.sfx.playClick();
      setActiveModal('campaign');
      return;
    }
    if (selectedMode === 'multiplayer') {
      engineRef.current?.sfx.playClick();
      setActiveModal('multiplayer');
      return;
    }
    setVictorySnap(null);
    setActiveModal('none');
    engineRef.current?.sfx.playClick();
    engineRef.current?.startGame(selectedDiffIdx, selectedMode);
  };

  const handleNextChallenge = () => {
    engineRef.current?.unlockAudio();
    if (hud.mode === 'campaign' && hud.campaignLevel && hud.campaignLevel < 8) {
      setVictorySnap(null);
      engineRef.current?.sfx.playClick();
      engineRef.current?.startCampaignLevel(hud.campaignLevel + 1);
      return;
    }
    const modeIdx = GAME_MODES.findIndex((m) => m.id === selectedMode);
    const nextMode = GAME_MODES[(modeIdx + 1) % GAME_MODES.length].id;
    const nextDiff =
      selectedMode === 'classic' ? (selectedDiffIdx + 1) % DIFFICULTIES.length : selectedDiffIdx;
    const chosenMode =
      selectedMode === 'classic' && nextDiff !== 0
        ? 'classic'
        : nextMode === 'campaign' || nextMode === 'multiplayer'
          ? 'classic'
          : nextMode;
    setSelectedMode(chosenMode);
    setSelectedDiffIdx(nextDiff);
    setVictorySnap(null);
    engineRef.current?.sfx.playClick();
    engineRef.current?.startGame(nextDiff, chosenMode);
  };

  const handleReturnToTitle = () => {
    engineRef.current?.unlockAudio();
    setVictorySnap(null);
    setZoneBanner(null);
    setActiveModal('none');
    engineRef.current?.sfx.playClick();
    engineRef.current?.returnToTitle();
  };

  const handleCopySandboxCode = () => {
    const code = engineRef.current?.getSandboxShareCode() ?? '';
    if (!code) return;
    const url = `${window.location.origin}${window.location.pathname}#sandbox=${code}`;
    void navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedRoom(true);
    window.setTimeout(() => setCopiedRoom(false), 1600);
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
  const activeStageMeta = STAGES.find((s) => s.id === (save.selectedStage || 'playroom')) ?? STAGES[0];
  const activeMutatorMeta =
    MUTATORS.find((m) => m.id === (save.activeMutator || 'none')) ?? MUTATORS[0];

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

  const tierShortLabel =
    hud.tier >= 4 ? 'MEGA' : hud.tier === 3 ? 'JUMBO' : hud.tier === 2 ? 'MED' : 'SMALL';

  const showVictoryModal = hud.phase === 'victory' && victorySnap !== null;
  const showDiffRow =
    selectedMode === 'classic' ||
    selectedMode === 'timetrial' ||
    selectedMode === 'endless' ||
    selectedMode === 'zen';

  const rankColors: Record<string, string> = {
    'S+': '#FFD129',
    S: '#FF9F43',
    A: '#6BCB77',
    B: '#4DA8E0',
  };

  const activeFormMeta = hud.activeForm !== 'none' ? BALL_FORM_META[hud.activeForm] : null;
  const chargeFormMeta = hud.formChargeType ? BALL_FORM_META[hud.formChargeType] : null;
  const hasGoalBar =
    hud.mode !== 'endless' &&
    hud.mode !== 'zen' &&
    hud.mode !== 'brawl' &&
    hud.mode !== 'sandbox';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#151736]">
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Lightweight 2D Canvas Overlay for World-Space Floating Popups & Online Tags */}
      {hud.phase === 'playing' && !hud.photoMode && (
        <canvas
          ref={popupCanvasRef}
          className="fixed inset-0 w-full h-full pointer-events-none z-[15]"
        />
      )}

      {/* 2P Split-Screen Divider */}
      {hud.phase === 'playing' && hud.mode === 'brawl' && !hud.photoMode && (
        <div className="fixed top-0 bottom-0 left-1/2 -translate-x-1/2 w-[5px] bg-[#333847] z-[12] pointer-events-none" />
      )}

      {/* ================= TITLE SCREEN ================= */}
      {hud.phase === 'title' && (
        <div className="fixed inset-0 z-20 flex flex-col items-center justify-between p-3 sm:p-4 pointer-events-none">
          {/* Top Bar: Compact Glass-Toybox Currencies & Feature Pills */}
          <div className="w-full max-w-[1220px] flex flex-wrap items-start justify-between gap-2 pointer-events-auto">
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex items-center gap-1.5 bg-[#FDF5E3]/90 border-[2.5px] border-[#333847] rounded-full px-3 py-1 shadow-[0_3px_0_rgba(51,56,71,0.9)] font-display text-xs sm:text-sm text-[#333847] tabular-nums">
                <Star className="w-4 h-4 text-[#FFB703] fill-[#FFD129]" />
                {save.totalStars}
              </div>
              <div className="flex items-center gap-1.5 bg-[#FDF5E3]/90 border-[2.5px] border-[#333847] rounded-full px-3 py-1 shadow-[0_3px_0_rgba(51,56,71,0.9)] font-display text-xs sm:text-sm text-[#333847] tabular-nums">
                <Coins className="w-4 h-4 text-[#D99B00]" />
                {save.coins}
              </div>
              {activeMutatorMeta.id !== 'none' && (
                <div
                  className="font-display text-[11px] text-white border-2 border-[#333847] rounded-full px-2.5 py-0.5 shadow-[0_2px_0_rgba(51,56,71,0.9)]"
                  style={{ backgroundColor: activeMutatorMeta.color }}
                >
                  {activeMutatorMeta.short} · {activeMutatorMeta.coinMult.toFixed(1)}×
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-1.5">
              <button
                type="button"
                aria-label="Open playroom stages"
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  engineRef.current?.sfx.playClick();
                  setActiveModal('stages');
                }}
                className="font-display text-[11px] sm:text-xs bg-[#3DC7BF] hover:brightness-105 hover:-translate-y-0.5 text-white border-[2.5px] border-[#333847] rounded-full px-2.5 py-1.5 shadow-[0_3px_0_rgba(51,56,71,0.9)] active:translate-y-0.5 transition-all cursor-pointer flex items-center gap-1"
              >
                <MapIcon className="w-4 h-4" />
                <span className="hidden md:inline">{activeStageMeta.short.toUpperCase()}</span>
              </button>
              <button
                type="button"
                aria-label="Open story campaign"
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  engineRef.current?.sfx.playClick();
                  setActiveModal('campaign');
                }}
                className="font-display text-[11px] sm:text-xs bg-[#FF9F43] hover:brightness-105 hover:-translate-y-0.5 text-white border-[2.5px] border-[#333847] rounded-full px-2.5 py-1.5 shadow-[0_3px_0_rgba(51,56,71,0.9)] active:translate-y-0.5 transition-all cursor-pointer flex items-center gap-1"
              >
                <Flag className="w-4 h-4" />
                <span className="hidden md:inline">STORY</span>
              </button>
              <button
                type="button"
                aria-label="Open online multiplayer room"
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  engineRef.current?.sfx.playClick();
                  setActiveModal('multiplayer');
                }}
                className="font-display text-[11px] sm:text-xs bg-[#4DA8E0] hover:brightness-105 hover:-translate-y-0.5 text-white border-[2.5px] border-[#333847] rounded-full px-2.5 py-1.5 shadow-[0_3px_0_rgba(51,56,71,0.9)] active:translate-y-0.5 transition-all cursor-pointer flex items-center gap-1"
              >
                <Users className="w-4 h-4" />
                <span className="hidden md:inline">ONLINE</span>
              </button>
              <button
                type="button"
                aria-label="Open mutator wheel"
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  engineRef.current?.sfx.playClick();
                  setActiveModal('wheel');
                }}
                className="font-display text-[11px] sm:text-xs bg-[#9B5DE5] hover:brightness-105 hover:-translate-y-0.5 text-white border-[2.5px] border-[#333847] rounded-full px-2.5 py-1.5 shadow-[0_3px_0_rgba(51,56,71,0.9)] active:translate-y-0.5 transition-all cursor-pointer flex items-center gap-1"
              >
                <Dices className="w-4 h-4" />
                <span className="hidden lg:inline">WHEEL</span>
              </button>
              <button
                type="button"
                aria-label="Open ball skins and trails"
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  engineRef.current?.sfx.playClick();
                  setActiveModal('customize');
                }}
                className="font-display text-[11px] sm:text-xs bg-[#FF6B6B] hover:brightness-105 hover:-translate-y-0.5 text-white border-[2.5px] border-[#333847] rounded-full px-2.5 py-1.5 shadow-[0_3px_0_rgba(51,56,71,0.9)] active:translate-y-0.5 transition-all cursor-pointer flex items-center gap-1"
              >
                <Palette className="w-4 h-4" />
                <span className="hidden lg:inline">SKINS</span>
              </button>
              <button
                type="button"
                aria-label="Open sticker book"
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  engineRef.current?.sfx.playClick();
                  setActiveModal('stickers');
                }}
                className="font-display text-[11px] sm:text-xs bg-[#FFD93D] hover:brightness-105 hover:-translate-y-0.5 text-[#333847] border-[2.5px] border-[#333847] rounded-full px-2.5 py-1.5 shadow-[0_3px_0_rgba(51,56,71,0.9)] active:translate-y-0.5 transition-all cursor-pointer flex items-center gap-1"
              >
                <BookOpen className="w-4 h-4" />
                <span className="hidden lg:inline">STICKERS</span>
              </button>
              <button
                type="button"
                aria-label="Open prize capsule"
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  engineRef.current?.sfx.playClick();
                  setActiveModal('capsule');
                }}
                className="font-display text-[11px] sm:text-xs bg-[#FF8FBD] hover:brightness-105 hover:-translate-y-0.5 text-white border-[2.5px] border-[#333847] rounded-full px-2.5 py-1.5 shadow-[0_3px_0_rgba(51,56,71,0.9)] active:translate-y-0.5 transition-all cursor-pointer flex items-center gap-1"
              >
                <Gift className="w-4 h-4" />
                <span className="hidden lg:inline">CAPSULE</span>
              </button>
              <button
                type="button"
                aria-label="Open settings"
                onClick={() => {
                  engineRef.current?.unlockAudio();
                  engineRef.current?.sfx.playClick();
                  setActiveModal('settings');
                }}
                className="bg-[#FDF5E3]/92 hover:bg-white hover:-translate-y-0.5 text-[#333847] border-[2.5px] border-[#333847] rounded-full p-1.5 shadow-[0_3px_0_rgba(51,56,71,0.9)] active:translate-y-0.5 transition-all cursor-pointer"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Center-Upper SVG Emblem Lockup */}
          <div className="flex flex-col items-center -mt-3 sm:-mt-4">
            <TitleEmblem />
          </div>

          {/* Bottom Dock: Floating Glass-Cream Arcade Card */}
          <div className="w-full max-w-[1220px] flex items-end justify-center lg:justify-between gap-3">
            {/* 3 Quick Missions (desktop left card) */}
            <div className="hidden lg:block w-[235px] bg-[#FDF5E3]/88 border-[2.5px] border-[#333847] rounded-[22px] shadow-[0_5px_0_rgba(51,56,71,0.85)] p-3 pointer-events-auto">
              <div className="font-display text-[11px] tracking-wider text-[#FF6B6B] mb-2">
                TODAY&apos;S MISSIONS
              </div>
              <div className="flex flex-col gap-1.5">
                {save.missions.map((m) => {
                  const def = MISSIONS_POOL.find((d) => d.id === m.id);
                  if (!def) return null;
                  return (
                    <div
                      key={m.id}
                      className={`text-[11px] font-bold flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-xl border border-[#333847]/20 ${
                        m.completed ? 'bg-[#DCFCE7] text-[#166534]' : 'bg-white/92 text-[#333847]'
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

            {/* Central Floating Glass-Cream Play Card */}
            <div className="w-full max-w-[650px] flex flex-col items-center gap-1.5 pointer-events-auto">
              <div className="w-full bg-[#FDF5E3]/90 border-[3px] border-[#333847] rounded-[26px] shadow-[0_7px_0_rgba(51,56,71,0.9),0_16px_32px_rgba(30,36,56,0.18)] p-3 sm:p-4 text-center">
                {/* 10 Mode Pills (2 clean rows of 5) */}
                <div className="grid grid-cols-5 gap-1 sm:gap-1.5 mb-2">
                  {GAME_MODES.map((m) => {
                    const isActive = m.id === selectedMode;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => handleSelectMode(m.id)}
                        style={isActive ? { backgroundColor: m.color } : undefined}
                        className={`font-display text-[9.5px] sm:text-[11px] py-1.5 px-0.5 sm:px-1 rounded-full border-[2px] border-[#333847] cursor-pointer transition-all hover:-translate-y-0.5 active:translate-y-0.5 ${
                          isActive
                            ? 'text-white shadow-[0_3px_0_#333847] -translate-y-0.5'
                            : 'bg-white/90 text-[#333847] shadow-[0_2px_0_rgba(51,56,71,0.65)] hover:bg-white'
                        }`}
                      >
                        <span className="block truncate">{m.short}</span>
                        <span className="block text-[8px] font-body font-bold opacity-85 leading-none mt-0.5">
                          {m.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Difficulty Pills */}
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
                          className={`font-display text-[10.5px] sm:text-xs py-1 px-1 rounded-full border-[2px] border-[#333847] cursor-pointer transition-all hover:-translate-y-0.5 active:translate-y-0.5 ${
                            isActive
                              ? 'text-white shadow-[0_3px_0_#333847] -translate-y-0.5'
                              : 'bg-white/90 text-[#333847] shadow-[0_2px_0_rgba(51,56,71,0.65)]'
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

                {/* Difficulty Warning Badge + Live Hazard Counter */}
                {showDiffRow && (
                  <div className="flex flex-wrap items-center justify-center gap-1.5 mb-2">
                    <span
                      className="font-display text-[10px] tracking-wider text-white border-2 border-[#333847] rounded-full px-2.5 py-0.5 shadow-[0_2px_0_#333847]"
                      style={{ backgroundColor: activePreset.color }}
                    >
                      {activePreset.warningLabel} · {activePreset.arenaSize}×{activePreset.arenaSize}
                    </span>
                    <span className="font-display text-[10px] text-[#333847] bg-white/92 border-2 border-[#333847]/70 rounded-full px-2.5 py-0.5 tabular-nums">
                      {activePreset.bumperCount} Bumpers · {activePreset.robotCount + activePreset.rcCount} Patrols · {activePreset.roombaCount} Roombas
                    </span>
                    {activePreset.bossRequired && (
                      <span className="font-display text-[10px] text-white bg-[#E63946] border-2 border-[#333847] rounded-full px-2.5 py-0.5 shadow-[0_2px_0_#333847]">
                        BOSS REQUIRED
                      </span>
                    )}
                  </div>
                )}

                <p className="text-xs font-bold text-[#4A5065] mb-2.5 leading-snug min-h-[1.35rem] flex items-center justify-center">
                  {selectedMode === 'classic' ? activePreset.desc : activeModeMeta.desc}
                  {selectedMode === 'daily' &&
                    save.dailyBestTime &&
                    ` · Best: ${formatTime(save.dailyBestTime)}`}
                  {selectedMode === 'tinygiant' &&
                    save.tinyGiantBestTime &&
                    ` · Best: ${formatTime(save.tinyGiantBestTime)}`}
                </p>

                <button
                  type="button"
                  data-start="true"
                  onClick={handleStart}
                  className="font-display text-xl sm:text-2xl tracking-wide bg-gradient-to-b from-[#77D982] to-[#56BD63] hover:brightness-105 hover:-translate-y-0.5 text-white [text-shadow:2px_2px_0_#2F3545] border-[3.5px] border-[#333847] rounded-full px-11 py-2 shadow-[0_5px_0_#333847] active:translate-y-1 active:shadow-[0_2px_0_#333847] cursor-pointer transition-all"
                >
                  {selectedMode === 'campaign'
                    ? 'PICK LEVEL'
                    : selectedMode === 'multiplayer'
                      ? 'OPEN LOBBY'
                      : 'ROLL OUT!'}
                </button>
              </div>

              {/* Minimal Control Hint + Sleek BY KBT Studio Badge */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="hidden sm:inline-block text-[10.5px] font-bold text-[#333847]/90 bg-[#FDF5E3]/82 border border-[#333847]/25 px-3 py-0.5 rounded-full">
                  WASD/Arrows: Move · Shift: Spin-Dash · Space: Jump · P: Photo · R: Restart
                </span>
                <span className="font-display text-[10px] tracking-[0.22em] text-[#FDF5E3] bg-[#1F2347]/90 border border-[#FFD129]/60 px-3 py-0.5 rounded-full shadow-[0_2px_0_rgba(21,23,54,0.85)]">
                  BY <span className="text-[#FFD129]">KBT</span>
                </span>
              </div>
            </div>

            {/* Balance spacer */}
            <div className="hidden lg:block w-[235px]" />
          </div>
        </div>
      )}

      {/* ================= SLEEK MODERN ARCADE HUD ================= */}
      {(hud.phase === 'playing' || hud.phase === 'paused' || hud.phase === 'victory') &&
        !hud.photoMode && (
          <div
            className="fixed inset-0 z-10 flex flex-col justify-between p-2.5 sm:p-3.5 pointer-events-none"
            style={{ fontSize: `${Math.round(hud.hudScale * 100)}%` }}
          >
            {/* Top Row: Left Tier/Size Pill · Center Progress/Timer/Boss · Right Icon Pills */}
            <div className="grid grid-cols-[auto_1fr_auto] items-start gap-2 sm:gap-3">
              {/* LEFT: Tier Badge + Live Ball Diameter */}
              <div className="flex flex-col gap-1.5 pointer-events-auto">
                <div className="flex items-center gap-2 bg-[#FDF5E3]/88 border-[2.5px] border-[#333847] rounded-full shadow-[0_3px_0_rgba(51,56,71,0.88)] pl-1.5 pr-3 py-1">
                  <span
                    className={`font-display text-[10px] sm:text-xs px-2.5 py-0.5 rounded-full border-2 border-[#333847] whitespace-nowrap ${tierBg}`}
                  >
                    T{hud.tier} · {tierShortLabel}
                  </span>
                  <span className="font-display text-xs sm:text-sm text-[#333847] tabular-nums whitespace-nowrap">
                    {hud.radiusMeters.toFixed(2)}m
                  </span>
                </div>

                {/* Golden Pulsing Fever Bar + Active Power-Up / Form Chips */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <div
                    className={`flex items-center gap-1.5 bg-[#FDF5E3]/86 border-2 border-[#333847] rounded-full px-2.5 py-0.5 ${
                      hud.feverActive
                        ? 'animate-fever-pulse border-[#FFB703]'
                        : 'shadow-[0_2px_0_rgba(51,56,71,0.75)]'
                    }`}
                  >
                    <Flame
                      className={`w-3.5 h-3.5 ${hud.feverActive ? 'text-[#FF5E5B]' : 'text-[#FF9F43]'}`}
                    />
                    <div className="w-14 sm:w-20 h-2 bg-[#E6DAC0] border border-[#333847]/70 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-[width] duration-100 ${
                          hud.feverActive
                            ? 'bg-gradient-to-r from-[#FF6B6B] via-[#FFD129] to-[#FFF3B0]'
                            : 'bg-[#FF9F43]'
                        }`}
                        style={{ width: `${Math.min(100, Math.round(hud.feverPct))}%` }}
                      />
                    </div>
                    <span className="font-display text-[9.5px] text-[#333847] whitespace-nowrap">
                      {hud.feverActive ? 'FEVER!' : 'FEVER'}
                    </span>
                  </div>

                  {hud.magnetRemaining > 0 && (
                    <div className="flex items-center gap-1 bg-[#E63946] text-white border-2 border-[#333847] rounded-full px-2 py-0.5 font-display text-[10px] tabular-nums shadow-[0_2px_0_#333847]">
                      <Magnet className="w-3 h-3" /> {hud.magnetRemaining.toFixed(1)}s
                    </div>
                  )}

                  {activeFormMeta && (
                    <div
                      className="flex items-center gap-1 text-white border-2 border-[#333847] rounded-full px-2.5 py-0.5 font-display text-[10px] tabular-nums shadow-[0_2px_0_#333847]"
                      style={{ backgroundColor: activeFormMeta.color }}
                    >
                      {activeFormMeta.short.toUpperCase()} {hud.formRemaining.toFixed(1)}s
                    </div>
                  )}

                  {!activeFormMeta && chargeFormMeta && hud.formChargeCount > 0 && (
                    <div
                      className="bg-[#FDF5E3]/92 border-2 border-[#333847] rounded-full px-2 py-0.5 font-display text-[10px]"
                      style={{ color: chargeFormMeta.color }}
                    >
                      {chargeFormMeta.short} {hud.formChargeCount}/2
                    </div>
                  )}

                  {hud.overflowActive && (
                    <div className="bg-[#FFD93D] text-[#333847] border-2 border-[#333847] rounded-full px-2 py-0.5 font-display text-[9.5px] whitespace-nowrap">
                      OVERFLOW!
                    </div>
                  )}
                </div>

                {/* Online Mini-Leaderboard */}
                {(hud.onlineActive || hud.mode === 'multiplayer') &&
                  hud.onlineLeaderboard.length > 0 && (
                    <div className="bg-[#FDF5E3]/88 border-2 border-[#333847] rounded-2xl p-2 shadow-[0_3px_0_rgba(51,56,71,0.8)] max-w-[175px]">
                      <div className="font-display text-[9.5px] text-[#4DA8E0] mb-1">
                        {hud.onlineMode === 'royale' ? 'ROYALE STANDINGS' : 'CO-OP CREW'}
                      </div>
                      {hud.onlineLeaderboard.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#333847]"
                        >
                          <span className="truncate">
                            {entry.isLeader ? '👑 ' : ''}
                            {entry.name}
                          </span>
                          <span className="font-display tabular-nums" style={{ color: entry.color }}>
                            {entry.score}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
              </div>

              {/* CENTER: Animated Progress Bar with Milestone Ticks + % + Timer (+ Boss strip) */}
              <div className="flex flex-col items-center gap-1.5 min-w-0">
                <div className="flex items-center gap-2 sm:gap-3 bg-[#FDF5E3]/88 border-[2.5px] border-[#333847] rounded-full shadow-[0_3px_0_rgba(51,56,71,0.88)] px-3 sm:px-4 py-1 max-w-full">
                  <span
                    className="font-display text-xs sm:text-sm text-[#333847] tabular-nums whitespace-nowrap"
                    data-testid="hud-progress"
                  >
                    {hud.mode === 'brawl'
                      ? `P1 ${hud.brawlP1Score} : ${hud.brawlP2Score} P2`
                      : hud.mode === 'endless' || hud.mode === 'zen' || hud.mode === 'sandbox'
                        ? `${hud.totalRolled} toys`
                        : `${hud.collectedGoal}/${hud.totalGoal}`}
                  </span>

                  {hasGoalBar && (
                    <div className="hidden sm:flex items-center gap-2">
                      <div className="relative w-28 md:w-44 h-3 bg-[#E6DAC0] border-2 border-[#333847] rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#56BD63] via-[#7AD881] to-[#FFD129] transition-[width] duration-200 rounded-full"
                          style={{ width: `${fillWidth}%` }}
                        />
                        {/* Milestone Tick Marks (25%, 50%, 75%) */}
                        <span className="absolute top-0 bottom-0 left-[25%] w-[1.5px] bg-[#333847]/35" />
                        <span className="absolute top-0 bottom-0 left-[50%] w-[1.5px] bg-[#333847]/35" />
                        <span className="absolute top-0 bottom-0 left-[75%] w-[1.5px] bg-[#333847]/35" />
                      </div>
                      <span className="font-display text-xs text-[#3F9D4F] tabular-nums whitespace-nowrap">
                        {pctDisplay}%<span className="hidden md:inline text-[#333847]/55">/{targetDisplay}%</span>
                      </span>
                    </div>
                  )}

                  <span
                    className={`pl-2 border-l-2 border-[#D8CBB0] font-display text-xs sm:text-sm tabular-nums whitespace-nowrap ${
                      hud.timeRemaining !== null && hud.timeRemaining <= 15
                        ? 'text-[#FF5E5B]'
                        : 'text-[#333847]'
                    }`}
                  >
                    {formatTime(hud.timeRemaining !== null ? hud.timeRemaining : hud.elapsed)}
                  </span>
                </div>

                {/* Compact Boss HP Pill */}
                {hud.bossActive && hud.phase === 'playing' && (
                  <div className="hidden md:flex items-center gap-2.5 bg-[#FDF5E3]/90 border-2 border-[#333847] rounded-full px-3 py-0.5 shadow-[0_2px_0_rgba(51,56,71,0.85)]">
                    <span className="font-display text-[10px] text-[#E63946] tracking-wide whitespace-nowrap">
                      BOSS · {hud.bossName.toUpperCase()}
                    </span>
                    <div className="w-28 h-2.5 bg-[#E6DAC0] border border-[#333847] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#E63946] to-[#FF8A4C] transition-[width] duration-200"
                        style={{
                          width: `${hud.bossMaxHp > 0 ? Math.max(0, (hud.bossHp / hud.bossMaxHp) * 100) : 0}%`,
                        }}
                      />
                    </div>
                    <span className="font-display text-[10px] text-[#333847] tabular-nums">
                      {hud.bossHp}/{hud.bossMaxHp}
                    </span>
                  </div>
                )}
              </div>

              {/* RIGHT: Clean Glass-Toybox Icon Buttons */}
              <div className="flex items-center gap-1.5 pointer-events-auto">
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Toggle photo mode"
                  title="Photo Mode (P)"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.togglePhotoMode();
                  }}
                  className="hidden sm:flex bg-[#9B5DE5] hover:brightness-105 text-white border-[2.5px] border-[#333847] rounded-full p-2 shadow-[0_3px_0_rgba(51,56,71,0.88)] active:translate-y-0.5 cursor-pointer"
                >
                  <Aperture className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={hud.recording ? 'Stop recording clip' : 'Record highlight clip'}
                  title={hud.recording ? 'Stop Clip' : 'Record Clip'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.toggleClipRecording();
                  }}
                  className={`hidden sm:flex border-[2.5px] border-[#333847] rounded-full p-2 shadow-[0_3px_0_rgba(51,56,71,0.88)] active:translate-y-0.5 cursor-pointer ${
                    hud.recording ? 'bg-[#E63946] text-white' : 'bg-[#FDF5E3]/90 text-[#333847]'
                  }`}
                >
                  <Video className="w-4 h-4" />
                </button>

                {hud.clipReady && (
                  <button
                    type="button"
                    tabIndex={-1}
                    aria-label="Download highlight clip"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      engineRef.current?.downloadLatestClip();
                    }}
                    className="bg-[#6BCB77] text-white border-[2.5px] border-[#333847] rounded-full p-2 shadow-[0_3px_0_rgba(51,56,71,0.88)] active:translate-y-0.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Use hint beacon"
                  title="Hint (H)"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.triggerHint();
                  }}
                  className="relative bg-[#FFD93D] hover:brightness-105 text-[#333847] border-[2.5px] border-[#333847] rounded-full p-2 shadow-[0_3px_0_rgba(51,56,71,0.88)] active:translate-y-0.5 cursor-pointer"
                >
                  <Lightbulb className="w-4 h-4" />
                  <span className="absolute -bottom-1 -right-1 bg-[#333847] text-[#FFD93D] font-display text-[9px] leading-none px-1.5 py-0.5 rounded-full tabular-nums">
                    {hud.mode === 'zen' ? '∞' : hud.hintsLeft}
                  </span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label="Switch camera mode"
                  title="Camera Mode (C)"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.cycleCamera();
                  }}
                  className="bg-[#4DA8E0] hover:brightness-105 text-white border-[2.5px] border-[#333847] rounded-full px-2.5 py-2 shadow-[0_3px_0_rgba(51,56,71,0.88)] active:translate-y-0.5 cursor-pointer flex items-center gap-1"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  <span className="hidden lg:inline font-display text-[11px]">{hud.camShort}</span>
                </button>

                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    engineRef.current?.toggleMute();
                  }}
                  className="bg-[#FDF5E3]/90 hover:bg-white text-[#333847] border-[2.5px] border-[#333847] rounded-full p-2 shadow-[0_3px_0_rgba(51,56,71,0.88)] active:translate-y-0.5 cursor-pointer"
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
                  className="bg-[#FF6B6B] hover:brightness-105 text-white border-[2.5px] border-[#333847] rounded-full p-2 shadow-[0_3px_0_rgba(51,56,71,0.88)] active:translate-y-0.5 cursor-pointer"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Zone Entry Banner */}
            {zoneBanner && hud.phase === 'playing' && (
              <div
                key={`zone-${zoneBanner.seq}`}
                className="fixed top-[88px] sm:top-[92px] left-1/2 z-20 animate-zone-banner pointer-events-none"
              >
                <div className="bg-[#FDF5E3]/92 border-[2.5px] border-[#333847] rounded-full shadow-[0_4px_0_rgba(51,56,71,0.85)] px-5 py-1 text-center">
                  <div
                    className="font-display text-xs sm:text-sm tracking-wider whitespace-nowrap"
                    style={{ color: ZONE_META[zoneBanner.id].accentHex }}
                  >
                    {ZONE_META[zoneBanner.id].name}
                  </div>
                </div>
              </div>
            )}

            {/* Clean Non-Overlapping Event Toast */}
            {toast && hud.phase === 'playing' && (
              <div
                key={`toast-${toast.seq}`}
                className="fixed top-[130px] left-1/2 z-20 pointer-events-none animate-toast-in"
              >
                <div className="bg-[#1F2347]/92 text-[#FDF5E3] font-display text-xs sm:text-sm px-4 py-1.5 rounded-full border-2 border-[#FFD129] shadow-[0_4px_12px_rgba(21,23,54,0.35)] whitespace-nowrap">
                  {toast.msg}
                </div>
              </div>
            )}

            {/* Combo Badge */}
            {hud.combo >= 3 && hud.phase === 'playing' && (
              <div
                key={`combo-${hud.combo}`}
                className="fixed top-[174px] left-1/2 z-20 animate-combo-pop pointer-events-none"
              >
                <div className="font-display text-2xl sm:text-3xl text-[#FFD129] [text-shadow:2.5px_2.5px_0_#333847] tabular-nums whitespace-nowrap">
                  {hud.combo}× COMBO!
                </div>
              </div>
            )}

            {/* Bottom Row */}
            <div className="flex items-end justify-between gap-2.5 sm:gap-3">
              <div className="flex flex-col gap-2">
                {/* Sandbox Builder Toolbar */}
                {hud.mode === 'sandbox' && hud.phase === 'playing' && (
                  <div className="bg-[#FDF5E3]/92 border-[2.5px] border-[#333847] rounded-2xl p-2 shadow-[0_4px_0_rgba(51,56,71,0.85)] flex flex-wrap items-center gap-1.5 pointer-events-auto">
                    <span className="font-display text-[10px] text-[#3DC7BF] flex items-center gap-1 px-1">
                      <Wrench className="w-3.5 h-3.5" /> SHIFT+CLICK:
                    </span>
                    {SANDBOX_ITEMS.map((item) => (
                      <button
                        key={item.kind}
                        type="button"
                        onClick={() => engineRef.current?.setSandboxItemKind(item.kind)}
                        style={
                          hud.sandboxSelectedKind === item.kind
                            ? { backgroundColor: item.color }
                            : undefined
                        }
                        className={`font-display text-[11px] px-2.5 py-1 rounded-full border-2 border-[#333847] cursor-pointer ${
                          hud.sandboxSelectedKind === item.kind
                            ? 'text-white shadow-[0_2px_0_#333847]'
                            : 'bg-white text-[#333847]'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => engineRef.current?.resetSandboxRoom()}
                      className="font-display text-[11px] bg-[#FF6B6B] text-white px-2.5 py-1 rounded-full border-2 border-[#333847] cursor-pointer"
                    >
                      RESET
                    </button>
                    <button
                      type="button"
                      onClick={handleCopySandboxCode}
                      className="font-display text-[11px] bg-[#4DA8E0] text-white px-2.5 py-1 rounded-full border-2 border-[#333847] cursor-pointer flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" /> {copiedRoom ? 'COPIED!' : 'SHARE'}
                    </button>
                  </div>
                )}

                {/* Emote Quick Bar (Online) */}
                {(hud.onlineActive || hud.mode === 'multiplayer') && hud.phase === 'playing' && (
                  <div className="flex items-center gap-1.5 pointer-events-auto">
                    {EMOTES.map((em) => (
                      <button
                        key={em.id}
                        type="button"
                        aria-label={`Send emote ${em.label}`}
                        onClick={() => engineRef.current?.triggerEmote(em.id)}
                        className="bg-[#FDF5E3]/92 hover:bg-white border-2 border-[#333847] rounded-full px-2.5 py-1 shadow-[0_2px_0_#333847] text-sm cursor-pointer flex items-center gap-1"
                      >
                        <span>{em.symbol}</span>
                        <span className="font-display text-[10px] text-[#333847]">{em.key}</span>
                      </button>
                    ))}
                  </div>
                )}

                {/* Desktop Flat Hint */}
                {hud.mode !== 'sandbox' && (
                  <div className="hidden md:block bg-[#FDF5E3]/82 border border-[#333847]/35 rounded-full px-3.5 py-1 text-[11px] font-bold text-[#333847]">
                    {hud.mode === 'brawl'
                      ? 'P1: WASD+LShift · P2: Arrows+RShift · Bump bigger to steal!'
                      : 'WASD/Arrows: Move · Shift: Dash · Space: Jump · P: Photo · 1–4: Emote · R: Restart'}
                  </div>
                )}

                {/* Mobile Virtual Joystick (isolated touch capture) */}
                <div
                  ref={joyBaseRef}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.unlockAudio();
                    joyPtrIdRef.current = e.pointerId;
                    e.currentTarget.setPointerCapture(e.pointerId);
                    updateJoystick(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    e.stopPropagation();
                    if (e.pointerId === joyPtrIdRef.current) updateJoystick(e.clientX, e.clientY);
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    if (e.pointerId === joyPtrIdRef.current) resetJoystick();
                  }}
                  onPointerCancel={resetJoystick}
                  className="md:hidden w-[104px] h-[104px] rounded-full bg-[#1F2347]/25 border-[3px] border-white/60 relative pointer-events-auto touch-none"
                  aria-label="Movement joystick"
                >
                  <div
                    ref={joyKnobRef}
                    className="w-10 h-10 rounded-full bg-[#FF6B6B] border-[3px] border-[#333847] shadow-[0_3px_0_#333847] absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                  />
                </div>
              </div>

              {/* Right Corner: Minimap Radar + Mobile Jump & Dash */}
              <div className="flex items-end gap-2">
                <div className="flex flex-col items-end gap-1 pointer-events-none">
                  <div className="text-[8.5px] sm:text-[9.5px] font-display text-[#333847] bg-[#FDF5E3]/90 border-2 border-[#333847] rounded-full px-2 py-0.5 leading-none tracking-wide whitespace-nowrap">
                    {hud.topActive ? '★ TOP ACTIVE' : ZONE_META[hud.zoneId].name}
                  </div>
                  <canvas
                    ref={minimapRef}
                    width={176}
                    height={132}
                    data-testid="minimap-canvas"
                    className="hidden sm:block w-[176px] h-[132px] shadow-[0_4px_0_rgba(51,56,71,0.88)] rounded-[14px]"
                  />
                </div>

                {/* Mobile Dash Charge Button */}
                <button
                  type="button"
                  aria-label="Dash charge"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.unlockAudio();
                    engineRef.current?.startDashCharge();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    engineRef.current?.releaseDashCharge();
                  }}
                  onPointerCancel={() => engineRef.current?.releaseDashCharge()}
                  className="md:hidden w-[58px] h-[58px] rounded-full bg-[#FF9F43] border-[3px] border-[#333847] shadow-[0_3px_0_#333847] active:translate-y-0.5 font-display text-[11px] text-white flex flex-col items-center justify-center pointer-events-auto touch-none"
                >
                  <Zap className="w-4 h-4" />
                  DASH
                </button>

                {/* Mobile Jump Button */}
                <button
                  type="button"
                  aria-label="Jump"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    engineRef.current?.unlockAudio();
                    engineRef.current?.triggerTouchJump();
                  }}
                  onPointerUp={(e) => {
                    e.stopPropagation();
                    engineRef.current?.releaseTouchJump();
                  }}
                  onPointerCancel={() => engineRef.current?.releaseTouchJump()}
                  className="md:hidden w-[70px] h-[70px] rounded-full bg-[#FFD93D] border-[3.5px] border-[#333847] shadow-[0_4px_0_#333847] active:translate-y-0.5 font-display text-sm text-[#333847] pointer-events-auto touch-none"
                >
                  JUMP
                </button>
              </div>
            </div>
          </div>
        )}

      {/* ================= PHOTO MODE OVERLAY ================= */}
      {hud.photoMode && (
        <PhotoModeOverlay
          onZoom={(delta) => engineRef.current?.adjustPhotoZoom(delta)}
          onSnapshot={(opts) => engineRef.current?.takePhotoSnapshot(opts)}
          onExit={() => engineRef.current?.togglePhotoMode()}
        />
      )}

      {/* ================= PAUSE MODAL ================= */}
      {hud.phase === 'paused' && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#151736]/45 p-4">
          <div className="w-full max-w-[390px] bg-[#FDF5E3]/96 border-[3.5px] border-[#333847] rounded-[28px] shadow-[0_9px_0_#333847] p-6 text-center">
            <h2 className="font-display text-3xl text-[#FF6B6B] [text-shadow:2px_2px_0_#333847] mb-1">
              PAUSED
            </h2>
            <p className="text-xs font-bold text-[#52596E] mb-3 tabular-nums">
              {hud.collectedGoal}/{hud.totalGoal} toys · {hud.radiusMeters.toFixed(2)}m ·{' '}
              {formatTime(hud.elapsed)}
            </p>

            {/* Quick Missions */}
            <div className="text-left bg-white/88 border-2 border-[#333847]/20 rounded-2xl p-3 mb-4">
              <div className="font-display text-[11px] text-[#FF6B6B] mb-1.5">
                TODAY&apos;S MISSIONS
              </div>
              {save.missions.map((m) => {
                const def = MISSIONS_POOL.find((d) => d.id === m.id);
                if (!def) return null;
                return (
                  <div
                    key={m.id}
                    className="text-[11px] font-bold flex items-center justify-between py-0.5"
                  >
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
                className="font-display text-lg bg-[#6BCB77] hover:brightness-105 text-white [text-shadow:1.5px_1.5px_0_#333847] border-[3px] border-[#333847] rounded-full py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5" /> RESUME
              </button>
              <button
                type="button"
                onClick={handleStart}
                className="font-display text-base bg-[#FFD93D] hover:brightness-105 text-[#333847] border-[3px] border-[#333847] rounded-full py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" /> RESTART (R)
              </button>
              <button
                type="button"
                onClick={handleReturnToTitle}
                className="font-display text-base bg-[#4DA8E0] hover:brightness-105 text-white border-[3px] border-[#333847] rounded-full py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2"
              >
                <Home className="w-4 h-4" /> MENU
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ================= POLISHED VICTORY / RESULTS CARD ================= */}
      {showVictoryModal && victorySnap && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-between p-5 pointer-events-none">
          <div className="flex flex-col items-center text-center pointer-events-auto">
            <h2 className="font-display text-3xl sm:text-5xl text-[#6BCB77] [text-shadow:3px_3px_0_#333847] leading-none">
              {victorySnap.mode === 'brawl'
                ? victorySnap.brawlWinner === 'p1'
                  ? 'PLAYER 1 WINS!'
                  : victorySnap.brawlWinner === 'p2'
                    ? 'PLAYER 2 WINS!'
                    : 'IT’S A TIE!'
                : victorySnap.failedTimeout
                  ? 'TIME UP!'
                  : 'STAGE CLEARED!'}
            </h2>
            {!victorySnap.failedTimeout && victorySnap.mode !== 'brawl' && (
              <div className="flex items-center gap-3 mt-2.5">
                <div
                  className="font-display text-3xl sm:text-4xl text-white [text-shadow:2px_2px_0_#333847] border-[3.5px] border-[#333847] rounded-2xl px-4 py-1 shadow-[0_5px_0_#333847]"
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

          <div className="w-full max-w-[540px] bg-[#FDF5E3]/92 border-[3.5px] border-[#333847] rounded-[28px] shadow-[0_8px_0_#333847,0_20px_40px_rgba(21,23,54,0.28)] p-4 sm:p-5 text-center pointer-events-auto">
            <div className="grid grid-cols-4 gap-2 mb-4">
              <div className="bg-white/92 border-2 border-[#333847]/80 rounded-2xl p-2">
                <span className="block text-[9.5px] font-bold uppercase opacity-65">
                  {victorySnap.mode === 'brawl' ? 'P1 Score' : 'Size'}
                </span>
                <strong className="font-display text-base sm:text-lg tabular-nums">
                  {victorySnap.mode === 'brawl'
                    ? victorySnap.brawlP1Score
                    : `${victorySnap.radiusMeters.toFixed(2)}m`}
                </strong>
              </div>
              <div className="bg-white/92 border-2 border-[#333847]/80 rounded-2xl p-2">
                <span className="block text-[9.5px] font-bold uppercase opacity-65">
                  {victorySnap.mode === 'brawl' ? 'P2 Score' : 'Rolled'}
                </span>
                <strong className="font-display text-base sm:text-lg tabular-nums">
                  {victorySnap.mode === 'brawl'
                    ? victorySnap.brawlP2Score
                    : victorySnap.totalRolled}
                </strong>
              </div>
              <div className="bg-white/92 border-2 border-[#333847]/80 rounded-2xl p-2">
                <span className="block text-[9.5px] font-bold uppercase opacity-65">Combo</span>
                <strong className="font-display text-base sm:text-lg tabular-nums text-[#FF9F43]">
                  {victorySnap.maxCombo}×
                </strong>
              </div>
              <div className="bg-[#FFF3BF] border-2 border-[#333847]/80 rounded-2xl p-2">
                <span className="block text-[9.5px] font-bold uppercase opacity-65">Coins</span>
                <strong className="font-display text-base sm:text-lg text-[#B47800] tabular-nums">
                  +{victorySnap.coinsEarned}
                </strong>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                data-start="true"
                onClick={handleStart}
                className="font-display text-lg bg-gradient-to-b from-[#77D982] to-[#56BD63] hover:brightness-105 text-white [text-shadow:2px_2px_0_#333847] border-[3px] border-[#333847] rounded-full px-6 py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1.5"
              >
                <RotateCcw className="w-4 h-4" /> PLAY AGAIN
              </button>
              <button
                type="button"
                onClick={handleNextChallenge}
                className="font-display text-base bg-[#FFD93D] hover:brightness-105 text-[#333847] border-[3px] border-[#333847] rounded-full px-5 py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1.5"
              >
                {victorySnap.mode === 'campaign' &&
                victorySnap.campaignLevel &&
                victorySnap.campaignLevel < 8
                  ? 'NEXT LEVEL'
                  : 'NEXT'}{' '}
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleReturnToTitle}
                className="font-display text-base bg-[#4DA8E0] hover:brightness-105 text-white border-[3px] border-[#333847] rounded-full px-5 py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer"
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
      {activeModal === 'stages' && (
        <StageSelectModal
          save={save}
          onSelectStage={(stageId) => {
            engineRef.current?.sfx.playClick();
            engineRef.current?.selectStage(stageId);
            setActiveModal('none');
          }}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'campaign' && (
        <CampaignModal
          save={save}
          onPlayLevel={(lvl) => {
            engineRef.current?.sfx.playClick();
            setVictorySnap(null);
            setSelectedMode('campaign');
            setActiveModal('none');
            engineRef.current?.startCampaignLevel(lvl);
          }}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'multiplayer' && (
        <MultiplayerModal
          save={save}
          roomCode={hud.onlineCode}
          onlineMode={hud.onlineMode}
          status={hud.onlineStatus}
          players={hud.onlinePlayers}
          active={hud.onlineActive}
          onUpdateProfile={(patch) => engineRef.current?.updateSettings(patch)}
          onHost={(code, mode) => {
            engineRef.current?.sfx.playClick();
            engineRef.current?.hostOnlineRoom(code, mode);
          }}
          onJoin={(code) => {
            engineRef.current?.sfx.playClick();
            engineRef.current?.joinOnlineRoom(code);
          }}
          onStartMatch={() => {
            engineRef.current?.sfx.playClick();
            setVictorySnap(null);
            setSelectedMode('multiplayer');
            setActiveModal('none');
            engineRef.current?.launchOnlineMatch();
          }}
          onLeave={() => {
            engineRef.current?.sfx.playClick();
            engineRef.current?.leaveOnlineRoom();
          }}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'wheel' && (
        <MutatorWheelModal
          save={save}
          onSelectMutator={(mut) => {
            engineRef.current?.sfx.playClick();
            engineRef.current?.setMutator(mut);
          }}
          onClose={() => setActiveModal('none')}
        />
      )}
      {activeModal === 'settings' && (
        <SettingsModal
          save={save}
          onTimeOfDayChange={(pref) => {
            engineRef.current?.sfx.playClick();
            engineRef.current?.setTimeOfDayPref(pref);
          }}
          onSeasonChange={(season) => {
            engineRef.current?.sfx.playClick();
            engineRef.current?.setSeasonTheme(season);
          }}
          onUpdateSettings={(patch) => engineRef.current?.updateSettings(patch)}
          onStartChallengeSeed={(seed) => {
            engineRef.current?.sfx.playClick();
            setVictorySnap(null);
            setActiveModal('none');
            engineRef.current?.startChallengeSeed(seed);
          }}
          onClose={() => setActiveModal('none')}
        />
      )}

      {/* ================= STYLIZED KBT DEVELOPER INTRO SPLASH ================= */}
      {showIntro && (
        <KbtIntroSplash
          onComplete={handleIntroComplete}
          onUnlockAudio={handleIntroUnlockAudio}
        />
      )}
    </div>
  );
}
