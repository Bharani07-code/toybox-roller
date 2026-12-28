import { useState } from 'react';
import { Check, Coins, Lock, Palette, Sparkles, X } from 'lucide-react';
import { BALL_SKINS, ROLL_TRAILS, type BallSkinId, type SaveData, type TrailId } from '../game/config';

interface CustomizeModalProps {
  save: SaveData;
  onSelectSkin: (id: BallSkinId) => void;
  onBuySkin: (id: BallSkinId, cost: number) => void;
  onSelectTrail: (id: TrailId) => void;
  onBuyTrail: (id: TrailId, cost: number) => void;
  onClose: () => void;
}

export function CustomizeModal({
  save,
  onSelectSkin,
  onBuySkin,
  onSelectTrail,
  onBuyTrail,
  onClose,
}: CustomizeModalProps) {
  const [tab, setTab] = useState<'skins' | 'trails'>('skins');

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#333847]/48 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Ball Skins and Trails"
        className="w-full max-w-[560px] max-h-[86vh] flex flex-col bg-[#FDF5E3] border-4 border-[#333847] rounded-[28px] shadow-[0_10px_0_#333847] overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#4DA8E0] border-b-4 border-[#333847]">
          <h2 className="font-display text-2xl text-white [text-shadow:2px_2px_0_#333847] flex items-center gap-2">
            <Palette className="w-6 h-6" /> SKINS & TRAILS
          </h2>
          <div className="flex items-center gap-2">
            <span className="flex items-center gap-1 bg-[#FFF3BF] border-2 border-[#333847] rounded-full px-2.5 py-0.5 font-display text-xs text-[#333847] tabular-nums">
              <Coins className="w-3.5 h-3.5 text-[#D99B00]" /> {save.coins}
            </span>
            <button
              type="button"
              aria-label="Close customize modal"
              onClick={onClose}
              className="bg-[#FF6B6B] text-white border-[3px] border-[#333847] rounded-xl p-1.5 shadow-[0_3px_0_#333847] cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 px-5 pt-4">
          <button
            type="button"
            onClick={() => setTab('skins')}
            className={`flex-1 font-display text-sm py-2 rounded-xl border-[3px] border-[#333847] cursor-pointer ${
              tab === 'skins'
                ? 'bg-[#FFD93D] text-[#333847] shadow-[0_3px_0_#333847]'
                : 'bg-white text-[#52596E]'
            }`}
          >
            BALL SKINS ({save.unlockedSkins.length}/{BALL_SKINS.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('trails')}
            className={`flex-1 font-display text-sm py-2 rounded-xl border-[3px] border-[#333847] cursor-pointer flex items-center justify-center gap-1.5 ${
              tab === 'trails'
                ? 'bg-[#9B5DE5] text-white shadow-[0_3px_0_#333847]'
                : 'bg-white text-[#52596E]'
            }`}
          >
            <Sparkles className="w-4 h-4" /> TRAILS ({save.unlockedTrails.length}/{ROLL_TRAILS.length})
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-3">
          {tab === 'skins'
            ? BALL_SKINS.map((s) => {
                const unlocked = save.unlockedSkins.includes(s.id);
                const active = save.selectedSkin === s.id;
                const affordable = save.coins >= s.coinCost;
                return (
                  <div
                    key={s.id}
                    className={`rounded-2xl border-[3px] border-[#333847] p-3 text-center flex flex-col items-center ${
                      active ? 'bg-[#FFF3BF] shadow-[0_4px_0_#333847]' : 'bg-white shadow-[0_3px_0_#333847]'
                    }`}
                  >
                    <div
                      className="w-12 h-12 rounded-full border-[3px] border-[#333847] mb-2 shadow-inner"
                      style={{
                        background:
                          s.id === 'soccer'
                            ? 'radial-gradient(circle at 30% 30%, #ffffff 35%, #2d3240 85%)'
                            : s.id === 'galaxy'
                              ? 'linear-gradient(135deg, #1e1b4b, #9b5de5, #38bdf8)'
                              : s.id === 'disco'
                                ? 'repeating-linear-gradient(45deg, #d8e2ec 0 6px, #a0aec0 6px 12px)'
                                : s.id === 'candy'
                                  ? 'repeating-linear-gradient(45deg, #ff8fbd 0 8px, #fff8fb 8px 16px)'
                                  : s.accent,
                      }}
                    />
                    <div className="font-display text-sm text-[#333847] leading-tight">{s.name}</div>
                    <p className="text-[10px] font-bold text-[#52596E] mt-0.5 mb-2 leading-tight flex-1">
                      {s.desc}
                    </p>
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectSkin(s.id)}
                        className={`w-full font-display text-xs py-1.5 rounded-xl border-2 border-[#333847] cursor-pointer flex items-center justify-center gap-1 ${
                          active ? 'bg-[#6BCB77] text-white' : 'bg-[#FDF5E3] text-[#333847]'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                        {active ? 'EQUIPPED' : 'EQUIP'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => onBuySkin(s.id, s.coinCost)}
                        className={`w-full font-display text-[11px] py-1.5 rounded-xl border-2 border-[#333847] flex items-center justify-center gap-1 ${
                          affordable
                            ? 'bg-[#FFD93D] text-[#333847] cursor-pointer'
                            : 'bg-[#E9DEC5] text-[#6B6456] cursor-not-allowed'
                        }`}
                      >
                        <Lock className="w-3 h-3" /> {s.coinCost}c · ★{s.unlockStars}
                      </button>
                    )}
                  </div>
                );
              })
            : ROLL_TRAILS.map((t) => {
                const unlocked = save.unlockedTrails.includes(t.id);
                const active = save.selectedTrail === t.id;
                const affordable = save.coins >= t.coinCost;
                return (
                  <div
                    key={t.id}
                    className={`rounded-2xl border-[3px] border-[#333847] p-3 text-center flex flex-col items-center ${
                      active ? 'bg-[#F3E8FF] shadow-[0_4px_0_#333847]' : 'bg-white shadow-[0_3px_0_#333847]'
                    }`}
                  >
                    <div
                      className="w-12 h-12 rounded-full border-[3px] border-[#333847] mb-2 flex items-center justify-center"
                      style={{ backgroundColor: t.accent }}
                    >
                      <Sparkles className="w-5 h-5 text-white" />
                    </div>
                    <div className="font-display text-sm text-[#333847] leading-tight">{t.name}</div>
                    <p className="text-[10px] font-bold text-[#52596E] mt-0.5 mb-2 leading-tight flex-1">
                      {t.desc}
                    </p>
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectTrail(t.id)}
                        className={`w-full font-display text-xs py-1.5 rounded-xl border-2 border-[#333847] cursor-pointer flex items-center justify-center gap-1 ${
                          active ? 'bg-[#9B5DE5] text-white' : 'bg-[#FDF5E3] text-[#333847]'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                        {active ? 'ACTIVE' : 'EQUIP'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!affordable}
                        onClick={() => onBuyTrail(t.id, t.coinCost)}
                        className={`w-full font-display text-[11px] py-1.5 rounded-xl border-2 border-[#333847] flex items-center justify-center gap-1 ${
                          affordable
                            ? 'bg-[#FFD93D] text-[#333847] cursor-pointer'
                            : 'bg-[#E9DEC5] text-[#6B6456] cursor-not-allowed'
                        }`}
                      >
                        <Lock className="w-3 h-3" /> {t.coinCost}c · ★{t.unlockStars}
                      </button>
                    )}
                  </div>
                );
              })}
        </div>
      </div>
    </div>
  );
}
