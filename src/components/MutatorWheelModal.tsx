import { useState } from 'react';
import { Dices, RotateCcw, X } from 'lucide-react';
import { MUTATORS, type MutatorId, type SaveData } from '../game/config';
import { spinMutatorWheel } from '../game/progression';

interface MutatorWheelModalProps {
  save: SaveData;
  onSelectMutator: (mutator: MutatorId) => void;
  onClose: () => void;
}

export function MutatorWheelModal({ save, onSelectMutator, onClose }: MutatorWheelModalProps) {
  const wheelItems = MUTATORS.filter((m) => m.id !== 'none');
  const sliceDeg = 360 / wheelItems.length;
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [landedId, setLandedId] = useState<MutatorId>(save.activeMutator || 'none');

  const conicGradient = wheelItems
    .map((m, idx) => `${m.color} ${idx * sliceDeg}deg ${(idx + 1) * sliceDeg}deg`)
    .join(', ');

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    const pickedId = spinMutatorWheel();
    const targetIdx = Math.max(0, wheelItems.findIndex((m) => m.id === pickedId));
    // Land pointer (top = 0deg) at center of slice
    const targetMod = (360 - (targetIdx * sliceDeg + sliceDeg / 2)) % 360;
    const nextAngle = angle + 360 * 4 + ((targetMod - (angle % 360) + 360) % 360);
    setAngle(nextAngle);
    window.setTimeout(() => {
      setSpinning(false);
      setLandedId(pickedId);
      onSelectMutator(pickedId);
    }, 1450);
  };

  const activeMeta = MUTATORS.find((m) => m.id === (spinning ? landedId : save.activeMutator)) ?? MUTATORS[0];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#333847]/48 p-4">
      <div className="w-full max-w-[440px] bg-[#FDF5E3] border-4 border-[#333847] rounded-[26px] shadow-[0_9px_0_#333847] p-5 text-center">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Dices className="w-6 h-6 text-[#9B5DE5]" />
            <h2 className="font-display text-2xl text-[#333847]">MUTATOR WHEEL</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close mutator wheel modal"
            className="bg-[#FF6B6B] text-white border-[2.5px] border-[#333847] rounded-xl p-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Wheel */}
        <div className="relative mx-auto w-[230px] h-[230px] my-3 flex items-center justify-center">
          {/* Top Pointer */}
          <div
            className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0"
            style={{
              borderLeft: '12px solid transparent',
              borderRight: '12px solid transparent',
              borderTop: '22px solid #333847',
            }}
          />
          <div
            className="w-full h-full rounded-full border-[5px] border-[#333847] shadow-[0_6px_0_#333847] relative overflow-hidden"
            style={{
              background: `conic-gradient(${conicGradient})`,
              transform: `rotate(${angle}deg)`,
              transition: spinning ? 'transform 1.4s cubic-bezier(0.18, 0.85, 0.22, 1)' : 'none',
            }}
          >
            {wheelItems.map((m, i) => {
              const rot = i * sliceDeg + sliceDeg / 2;
              return (
                <div
                  key={m.id}
                  className="absolute top-1/2 left-1/2 font-display text-[10px] text-white [text-shadow:1px_1px_0_#333847] whitespace-nowrap"
                  style={{
                    transform: `translate(-50%, -50%) rotate(${rot}deg) translateY(-74px)`,
                  }}
                >
                  {m.short}
                </div>
              );
            })}
          </div>
          <div className="absolute w-11 h-11 rounded-full bg-[#FDF5E3] border-4 border-[#333847] z-10 flex items-center justify-center font-display text-xs text-[#333847]">
            SPIN
          </div>
        </div>

        {/* Active mutator card */}
        <div className="bg-white border-[2.5px] border-[#333847] rounded-2xl p-3 mb-3">
          <div className="flex items-center justify-center gap-2 mb-1">
            <span
              className="font-display text-xs text-white px-2.5 py-0.5 rounded-full border border-[#333847]"
              style={{ backgroundColor: activeMeta.color }}
            >
              {activeMeta.name}
            </span>
            <span className="font-display text-xs text-[#D99B00]">
              {activeMeta.coinMult.toFixed(1)}× COINS
            </span>
          </div>
          <p className="text-xs font-bold text-[#52596E]">{activeMeta.desc}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={spinning}
            onClick={() => {
              setLandedId('none');
              onSelectMutator('none');
            }}
            className="font-display text-xs bg-white text-[#333847] border-[2.5px] border-[#333847] rounded-xl px-3 py-2.5 cursor-pointer flex items-center gap-1"
          >
            <RotateCcw className="w-3.5 h-3.5" /> NORMAL
          </button>
          <button
            type="button"
            disabled={spinning}
            onClick={handleSpin}
            className="flex-1 font-display text-base bg-[#9B5DE5] disabled:opacity-60 text-white border-[3px] border-[#333847] rounded-xl py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer"
          >
            {spinning ? 'SPINNING...' : 'SPIN WHEEL!'}
          </button>
        </div>
      </div>
    </div>
  );
}
