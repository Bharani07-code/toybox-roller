import { useState } from 'react';
import { Copy, SlidersHorizontal, Sun, X } from 'lucide-react';
import {
  SEASON_META,
  type SaveData,
  type SeasonId,
  type TimeOfDayPref,
} from '../game/config';
import { encodeChallengeHash, generateRoomCode } from '../game/progression';

interface SettingsModalProps {
  save: SaveData;
  onTimeOfDayChange: (pref: TimeOfDayPref) => void;
  onSeasonChange: (season: SeasonId) => void;
  onUpdateSettings: (
    patch: Partial<Pick<SaveData, 'reducedShake' | 'hapticsEnabled' | 'hudScale' | 'musicVolume'>>
  ) => void;
  onStartChallengeSeed: (seed: string) => void;
  onClose: () => void;
}

const TOD_OPTIONS: Array<{ id: TimeOfDayPref; label: string }> = [
  { id: 'auto', label: 'Auto Cycle' },
  { id: 'morning', label: 'Morning' },
  { id: 'golden', label: 'Golden Hr' },
  { id: 'rainy', label: 'Rainy' },
  { id: 'starlight', label: 'Starlight' },
];

export function SettingsModal({
  save,
  onTimeOfDayChange,
  onSeasonChange,
  onUpdateSettings,
  onStartChallengeSeed,
  onClose,
}: SettingsModalProps) {
  const [seedInput, setSeedInput] = useState('PLAY42');
  const [copied, setCopied] = useState(false);

  const handleCopySeed = () => {
    const clean = seedInput.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10) || generateRoomCode();
    const hash = encodeChallengeHash({
      seed: clean,
      stage: save.selectedStage || 'playroom',
      diffIdx: 1,
      mutator: save.activeMutator || 'none',
    });
    const url = `${window.location.origin}${window.location.pathname}${hash}`;
    void navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#333847]/48 p-4">
      <div className="w-full max-w-[480px] max-h-[88vh] overflow-y-auto bg-[#FDF5E3] border-4 border-[#333847] rounded-[26px] shadow-[0_9px_0_#333847] p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-6 h-6 text-[#FF6B6B]" />
            <h2 className="font-display text-2xl text-[#333847]">SETTINGS & SHARE</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="bg-[#FF6B6B] text-white border-[2.5px] border-[#333847] rounded-xl p-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Time of Day */}
        <div className="bg-white border-2 border-[#333847]/25 rounded-2xl p-3 mb-3">
          <div className="font-display text-xs text-[#333847] flex items-center gap-1.5 mb-2">
            <Sun className="w-4 h-4 text-[#FFB703]" /> TIME OF DAY LIGHTING
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
            {TOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onTimeOfDayChange(opt.id)}
                className={`font-display text-[11px] py-1.5 rounded-xl border-2 border-[#333847] cursor-pointer ${
                  save.timeOfDayPref === opt.id
                    ? 'bg-[#FFD93D] text-[#333847] shadow-[0_2px_0_#333847]'
                    : 'bg-[#FFF9EC] text-[#333847]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Seasonal Room Skin */}
        <div className="bg-white border-2 border-[#333847]/25 rounded-2xl p-3 mb-3">
          <div className="font-display text-xs text-[#333847] mb-2">SEASONAL ROOM SKIN</div>
          <div className="grid grid-cols-2 gap-1.5">
            {SEASON_META.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onSeasonChange(s.id)}
                style={save.seasonTheme === s.id ? { backgroundColor: s.accent } : undefined}
                className={`text-left px-2.5 py-2 rounded-xl border-2 border-[#333847] cursor-pointer ${
                  save.seasonTheme === s.id
                    ? 'text-white shadow-[0_2px_0_#333847]'
                    : 'bg-[#FFF9EC] text-[#333847]'
                }`}
              >
                <div className="font-display text-xs">{s.name}</div>
                <div className="text-[10px] font-bold opacity-85">{s.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Audio, HUD Scale & Comfort */}
        <div className="bg-white border-2 border-[#333847]/25 rounded-2xl p-3 mb-3 space-y-3">
          <div>
            <div className="flex justify-between text-xs font-bold text-[#333847] mb-1">
              <span>Music Volume</span>
              <span className="tabular-nums">{Math.round((save.musicVolume ?? 0.35) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={save.musicVolume ?? 0.35}
              onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
              className="w-full accent-[#4DA8E0]"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-bold text-[#333847] mb-1">
              <span>HUD Scale</span>
              <span className="tabular-nums">{Math.round((save.hudScale ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.85}
              max={1.2}
              step={0.05}
              value={save.hudScale ?? 1}
              onChange={(e) => onUpdateSettings({ hudScale: Number(e.target.value) })}
              className="w-full accent-[#6BCB77]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onUpdateSettings({ reducedShake: !save.reducedShake })}
              className={`font-display text-xs py-2 rounded-xl border-2 border-[#333847] cursor-pointer ${
                save.reducedShake ? 'bg-[#6BCB77] text-white' : 'bg-[#FFF9EC] text-[#333847]'
              }`}
            >
              Reduced Shake: {save.reducedShake ? 'ON' : 'OFF'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateSettings({ hapticsEnabled: !save.hapticsEnabled })}
              className={`font-display text-xs py-2 rounded-xl border-2 border-[#333847] cursor-pointer ${
                save.hapticsEnabled ? 'bg-[#4DA8E0] text-white' : 'bg-[#FFF9EC] text-[#333847]'
              }`}
            >
              Haptics: {save.hapticsEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Shareable Challenge Seed */}
        <div className="bg-white border-2 border-[#333847]/25 rounded-2xl p-3">
          <div className="font-display text-xs text-[#333847] mb-2">SHAREABLE CHALLENGE SEED</div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={seedInput}
              maxLength={10}
              onChange={(e) => setSeedInput(e.target.value.toUpperCase())}
              className="flex-1 bg-[#FFF9EC] border-2 border-[#333847] rounded-xl px-3 py-1.5 font-display text-sm text-[#333847]"
            />
            <button
              type="button"
              onClick={handleCopySeed}
              className="font-display text-xs bg-[#4DA8E0] text-white border-2 border-[#333847] rounded-xl px-3 py-2 cursor-pointer flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" /> {copied ? 'COPIED!' : 'COPY'}
            </button>
            <button
              type="button"
              onClick={() => onStartChallengeSeed(seedInput || 'PLAY42')}
              className="font-display text-xs bg-[#6BCB77] text-white border-2 border-[#333847] rounded-xl px-3 py-2 cursor-pointer"
            >
              PLAY
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
