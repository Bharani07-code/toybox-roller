import { useState } from 'react';
import { Gift, Sparkles, X, Coins } from 'lucide-react';
import { CAPSULE_COST, type SaveData } from '../game/config';
import type { CapsuleReward } from '../game/progression';

interface CapsuleModalProps {
  save: SaveData;
  onRoll: () => CapsuleReward | null;
  onClose: () => void;
}

export function CapsuleModal({ save, onRoll, onClose }: CapsuleModalProps) {
  const [rolling, setRolling] = useState(false);
  const [reward, setReward] = useState<CapsuleReward | null>(null);

  const canAfford = save.coins >= CAPSULE_COST;

  const handleOpen = () => {
    if (rolling || !canAfford) return;
    setReward(null);
    setRolling(true);
    window.setTimeout(() => {
      const res = onRoll();
      setRolling(false);
      setReward(res);
    }, 680);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#333847]/48 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Prize Capsule Machine"
        className="w-full max-w-[420px] bg-[#FDF5E3] border-4 border-[#333847] rounded-[28px] shadow-[0_10px_0_#333847] overflow-hidden text-center"
      >
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#FF8FBD] border-b-4 border-[#333847]">
          <h2 className="font-display text-2xl text-white [text-shadow:2px_2px_0_#333847] flex items-center gap-2">
            <Gift className="w-6 h-6" /> PRIZE CAPSULE
          </h2>
          <button
            type="button"
            aria-label="Close prize capsule"
            onClick={onClose}
            className="bg-[#FDF5E3] text-[#333847] border-[3px] border-[#333847] rounded-xl p-1.5 shadow-[0_3px_0_#333847] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 flex flex-col items-center">
          <div className="flex items-center gap-1.5 bg-[#FFF3BF] border-[2.5px] border-[#333847] rounded-full px-3.5 py-1 mb-5 font-display text-sm text-[#333847] tabular-nums">
            <Coins className="w-4 h-4 text-[#D99B00]" /> {save.coins} Toy Coins
          </div>

          {/* 3D-styled glossy toy capsule dome */}
          <div
            className={`relative w-32 h-32 rounded-full border-4 border-[#333847] shadow-[0_8px_0_#333847] overflow-hidden mb-5 ${
              rolling ? 'animate-capsule-bounce' : ''
            }`}
            style={{
              background: reward
                ? `radial-gradient(circle at 32% 28%, #ffffff 0%, ${reward.accent} 48%, #333847 130%)`
                : 'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, #FFE4EC 48%, #FF6B6B 50%, #E64848 100%)',
            }}
          >
            <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-2.5 bg-[#333847]" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#FFD93D] border-[3px] border-[#333847] flex items-center justify-center">
              {reward ? <Sparkles className="w-4 h-4 text-[#333847]" /> : <Gift className="w-4 h-4 text-[#333847]" />}
            </div>
            {/* Glossy specular shine */}
            <div className="w-8 h-4 rounded-full bg-white/75 absolute top-3.5 left-5 -rotate-25" />
          </div>

          {reward ? (
            <div className="mb-4 bg-white border-[3px] border-[#333847] rounded-2xl px-4 py-2.5 shadow-[0_3px_0_#333847] w-full">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#6BCB77]">
                {reward.kind === 'coins' ? 'BONUS!' : 'NEW UNLOCK!'}
              </div>
              <div className="font-display text-xl text-[#333847]">{reward.label}</div>
              {reward.bonusCoins > 0 && reward.kind !== 'coins' && (
                <div className="text-xs font-bold text-[#D99B00]">+ {reward.bonusCoins} bonus coins</div>
              )}
            </div>
          ) : (
            <p className="text-xs sm:text-sm font-bold text-[#52596E] mb-4 max-w-[300px]">
              Pop open a capsule to win Ball Skins, Rolling Trails & rare Golden Toy Variants!
            </p>
          )}

          <button
            type="button"
            disabled={!canAfford || rolling}
            onClick={handleOpen}
            className={`font-display text-xl border-[3.5px] border-[#333847] rounded-[18px] px-7 py-2.5 shadow-[0_5px_0_#333847] transition-transform ${
              canAfford && !rolling
                ? 'bg-[#6BCB77] text-white [text-shadow:2px_2px_0_#333847] active:translate-y-0.5 cursor-pointer hover:brightness-105'
                : 'bg-[#D9CDB4] text-[#6B6456] cursor-not-allowed'
            }`}
          >
            {rolling ? 'POPPING...' : `OPEN · ${CAPSULE_COST} COINS`}
          </button>
          <p className="text-[11px] font-bold text-[#52596E]/80 mt-3 tabular-nums">
            Capsules Opened: {save.capsulesOpened}
          </p>
        </div>
      </div>
    </div>
  );
}
