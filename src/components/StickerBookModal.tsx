import { X, Sparkles, Lock } from 'lucide-react';
import { STICKER_ENTRIES, type SaveData } from '../game/config';

interface StickerBookModalProps {
  save: SaveData;
  onClose: () => void;
}

export function StickerBookModal({ save, onClose }: StickerBookModalProps) {
  const discoveredCount = STICKER_ENTRIES.filter((e) => save.discoveredToys.includes(e.id)).length;
  const goldenCount = STICKER_ENTRIES.filter((e) => save.goldenToys.includes(e.id)).length;
  const pct = Math.round((discoveredCount / STICKER_ENTRIES.length) * 100);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#333847]/48 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Toy Sticker Book"
        className="w-full max-w-[660px] max-h-[88vh] flex flex-col bg-[#FDF5E3] border-4 border-[#333847] rounded-[28px] shadow-[0_10px_0_#333847] overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#FFD93D] border-b-4 border-[#333847]">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl text-[#333847] leading-none">
              TOY STICKER BOOK
            </h2>
            <p className="text-xs font-bold text-[#333847]/80 mt-0.5 tabular-nums">
              {discoveredCount}/{STICKER_ENTRIES.length} Collected ({pct}%) · ★ {goldenCount} Golden Variants
            </p>
          </div>
          <button
            type="button"
            aria-label="Close sticker book"
            onClick={onClose}
            className="bg-[#FF6B6B] text-white border-[3px] border-[#333847] rounded-xl p-1.5 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Completion Bar */}
        <div className="px-5 pt-3">
          <div className="w-full h-3.5 bg-[#E9DEC5] border-2 border-[#333847] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#6BCB77] transition-[width] duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* Grid */}
        <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {STICKER_ENTRIES.map((entry) => {
            const found = save.discoveredToys.includes(entry.id);
            const golden = save.goldenToys.includes(entry.id);
            return (
              <div
                key={entry.id}
                className={`relative rounded-2xl border-[3px] border-[#333847] p-2.5 text-center transition-transform ${
                  golden
                    ? 'bg-[#FFF3BF] shadow-[0_4px_0_#D99B00]'
                    : found
                      ? 'bg-white shadow-[0_3px_0_#333847]'
                      : 'bg-[#E9DEC5]/70 opacity-80'
                }`}
              >
                {golden && (
                  <span
                    className="absolute -top-2 -right-2 bg-[#FFD129] border-2 border-[#333847] rounded-full p-0.5"
                    title="Golden Variant Unlocked!"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#333847]" />
                  </span>
                )}
                <div
                  className={`w-12 h-12 mx-auto rounded-full border-[3px] border-[#333847] flex items-center justify-center mb-1.5 ${
                    found ? '' : 'bg-[#333847]'
                  }`}
                  style={found ? { backgroundColor: golden ? '#FFD129' : entry.color } : undefined}
                >
                  {found ? (
                    <span className="font-display text-white text-sm [text-shadow:1px_1px_0_#333847]">
                      T{entry.tier}
                    </span>
                  ) : (
                    <Lock className="w-5 h-5 text-[#FDF5E3]/70" />
                  )}
                </div>
                <div className="font-display text-xs sm:text-sm text-[#333847] leading-tight">
                  {found ? entry.name : '???'}
                </div>
                <div className="text-[10px] font-bold text-[#52596E] mt-0.5 leading-snug">
                  {found ? (golden ? 'Rare Golden!' : `Tier ${entry.tier}`) : entry.hint}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
