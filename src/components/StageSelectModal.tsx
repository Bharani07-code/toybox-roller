import { Check, Lock, Map, X } from 'lucide-react';
import { STAGES, type SaveData, type StageId } from '../game/config';

interface StageSelectModalProps {
  save: SaveData;
  onSelectStage: (stageId: StageId) => void;
  onClose: () => void;
}

export function StageSelectModal({ save, onSelectStage, onClose }: StageSelectModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#333847]/48 p-4">
      <div className="w-full max-w-[620px] bg-[#FDF5E3] border-4 border-[#333847] rounded-[26px] shadow-[0_9px_0_#333847] p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Map className="w-6 h-6 text-[#3DC7BF]" />
            <div>
              <h2 className="font-display text-2xl text-[#333847] leading-none">
                PLAYROOM STAGES
              </h2>
              <span className="text-xs font-bold text-[#52596E]">
                You have {save.totalStars} ★ · Unlock new rooms & Boss Toys!
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close stage select modal"
            className="bg-[#FF6B6B] text-white border-[2.5px] border-[#333847] rounded-xl p-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {STAGES.map((stage) => {
            const unlocked =
              stage.unlockStars <= save.totalStars ||
              (save.unlockedStages?.includes(stage.id) ?? false);
            const selected = save.selectedStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                disabled={!unlocked}
                onClick={() => onSelectStage(stage.id)}
                className={`text-left bg-white border-[3px] rounded-2xl p-3.5 transition-transform cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed ${
                  selected
                    ? 'border-[#333847] ring-3 ring-[#FFD93D] shadow-[0_4px_0_#333847] -translate-y-0.5'
                    : 'border-[#333847] shadow-[0_3px_0_#333847] hover:bg-[#FFF9EC]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className="font-display text-xs text-white px-2.5 py-0.5 rounded-full border-2 border-[#333847]"
                    style={{ backgroundColor: stage.accent }}
                  >
                    {stage.short}
                  </span>
                  {selected ? (
                    <span className="font-display text-[11px] text-[#16A34A] flex items-center gap-0.5">
                      <Check className="w-3.5 h-3.5" /> ACTIVE
                    </span>
                  ) : unlocked ? (
                    <span className="font-display text-[11px] text-[#4DA8E0]">SELECT</span>
                  ) : (
                    <span className="font-display text-[11px] text-[#52596E] flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" /> {stage.unlockStars} ★
                    </span>
                  )}
                </div>

                <h3 className="font-display text-lg text-[#333847]">{stage.name}</h3>
                <p className="text-[11px] font-bold text-[#52596E] leading-snug mt-0.5">
                  {stage.desc}
                </p>
                <div className="mt-2.5 text-[10px] font-display text-[#D99B00] bg-[#FFF3BF] border border-[#333847]/30 rounded-lg px-2 py-1 inline-block">
                  BOSS: {stage.bossName.toUpperCase()} ({stage.bossHp} HP)
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
