import { Flag, Play, Star, X } from 'lucide-react';
import { CAMPAIGN_LEVELS, STAGES, type SaveData } from '../game/config';
import { formatStars, formatTime } from '../game/worldLayout';

interface CampaignModalProps {
  save: SaveData;
  onPlayLevel: (level: number) => void;
  onClose: () => void;
}

export function CampaignModal({ save, onPlayLevel, onClose }: CampaignModalProps) {
  const totalEarned = Object.values(save.campaignProgress ?? {}).reduce((s, v) => s + (v.stars || 0), 0);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#333847]/48 p-4">
      <div className="w-full max-w-[680px] max-h-[88vh] flex flex-col bg-[#FDF5E3] border-4 border-[#333847] rounded-[26px] shadow-[0_9px_0_#333847] p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Flag className="w-6 h-6 text-[#FF9F43]" />
            <div>
              <h2 className="font-display text-2xl text-[#333847] leading-none">
                STORY CAMPAIGN
              </h2>
              <span className="text-xs font-bold text-[#52596E]">
                The Great Toybox Cleanup · {totalEarned}/24 Campaign Stars
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close campaign modal"
            className="bg-[#FF6B6B] text-white border-[2.5px] border-[#333847] rounded-xl p-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1">
          {CAMPAIGN_LEVELS.map((lvl) => {
            const stageMeta = STAGES.find((s) => s.id === lvl.stage);
            const rec = save.campaignProgress?.[lvl.level];
            return (
              <div
                key={lvl.level}
                className="bg-white border-[2.5px] border-[#333847] rounded-2xl p-3 flex flex-col justify-between shadow-[0_3px_0_#333847]"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span
                      className="font-display text-[11px] text-white px-2 py-0.5 rounded-full border border-[#333847]"
                      style={{ backgroundColor: stageMeta?.accent ?? '#FF9F43' }}
                    >
                      LVL {lvl.level} · {stageMeta?.short ?? 'Playroom'}
                    </span>
                    <span className="font-display text-sm text-[#FFD129] [text-shadow:0_1px_0_#333847]">
                      {rec ? formatStars(rec.stars) : '☆☆☆'}
                    </span>
                  </div>
                  <h3 className="font-display text-base text-[#333847]">{lvl.title}</h3>
                  <p className="text-[11px] font-bold text-[#52596E] leading-snug mt-0.5">
                    {lvl.objective}
                  </p>
                </div>

                <div className="flex items-center justify-between mt-3 pt-2 border-t border-[#333847]/15">
                  <div className="flex items-center gap-1.5 text-[10px] font-bold text-[#52596E]">
                    <Star className="w-3.5 h-3.5 text-[#FFB703]" />
                    {Math.round(lvl.targetPct * 100)}%
                    {lvl.timeLimit ? ` · ${lvl.timeLimit}s` : ' · Relaxed'}
                    {rec?.bestTime ? ` · Best ${formatTime(rec.bestTime)}` : ''}
                  </div>
                  <button
                    type="button"
                    onClick={() => onPlayLevel(lvl.level)}
                    className="font-display text-xs bg-[#6BCB77] text-white border-2 border-[#333847] rounded-xl px-3 py-1 shadow-[0_2px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center gap-1"
                  >
                    <Play className="w-3 h-3" /> PLAY
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
