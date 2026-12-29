import { useState } from 'react';
import { Copy, Play, RefreshCw, Users, X } from 'lucide-react';
import { PLAYER_BADGE_COLORS, type SaveData } from '../game/config';
import type { OnlineModeId, RemotePlayerState } from '../game/multiplayer';
import { generateRoomCode } from '../game/progression';

interface MultiplayerModalProps {
  save: SaveData;
  roomCode: string;
  onlineMode: OnlineModeId;
  status: string;
  players: RemotePlayerState[];
  active: boolean;
  onUpdateProfile: (patch: Partial<Pick<SaveData, 'playerName' | 'playerBadgeColor'>>) => void;
  onHost: (code: string, mode: OnlineModeId) => void;
  onJoin: (code: string) => void;
  onStartMatch: () => void;
  onLeave: () => void;
  onClose: () => void;
}

export function MultiplayerModal({
  save,
  roomCode,
  onlineMode,
  status,
  players,
  active,
  onUpdateProfile,
  onHost,
  onJoin,
  onStartMatch,
  onLeave,
  onClose,
}: MultiplayerModalProps) {
  const [codeInput, setCodeInput] = useState(roomCode || generateRoomCode());
  const [selectedOnlineMode, setSelectedOnlineMode] = useState<OnlineModeId>(onlineMode);
  const [nameInput, setNameInput] = useState(save.playerName || 'Roller');
  const [copied, setCopied] = useState(false);

  const normalizedCode = codeInput.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);

  const handleSaveName = () => {
    const clean = nameInput.trim().slice(0, 12) || 'Roller';
    setNameInput(clean);
    onUpdateProfile({ playerName: clean });
  };

  const handleCopyCode = () => {
    const target = active && roomCode ? roomCode : normalizedCode;
    const url = `${window.location.origin}${window.location.pathname}#room=${target}`;
    void navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#333847]/48 p-4">
      <div className="w-full max-w-[490px] bg-[#FDF5E3] border-4 border-[#333847] rounded-[26px] shadow-[0_9px_0_#333847] p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-[#4DA8E0]" />
            <h2 className="font-display text-2xl text-[#333847]">ONLINE ROOM (4P)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close online room modal"
            className="bg-[#FF6B6B] text-white border-[2.5px] border-[#333847] rounded-xl p-1.5 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Row */}
        <div className="bg-white border-2 border-[#333847]/25 rounded-2xl p-3 mb-3">
          <label className="block font-display text-[11px] text-[#52596E] mb-1">
            PLAYER NAME & BADGE COLOR
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={nameInput}
              maxLength={12}
              onChange={(e) => setNameInput(e.target.value)}
              onBlur={handleSaveName}
              placeholder="Your name"
              className="flex-1 bg-[#FFF9EC] border-2 border-[#333847] rounded-xl px-3 py-1.5 text-sm font-bold text-[#333847]"
            />
            <div className="flex items-center gap-1">
              {PLAYER_BADGE_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select badge color ${hex}`}
                  onClick={() => onUpdateProfile({ playerBadgeColor: hex })}
                  style={{ backgroundColor: hex }}
                  className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                    save.playerBadgeColor === hex
                      ? 'border-[#333847] scale-115 shadow-[0_2px_0_#333847]'
                      : 'border-[#333847]/40'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Mode toggle */}
        <div className="grid grid-cols-2 gap-2 mb-3">
          <button
            type="button"
            onClick={() => setSelectedOnlineMode('royale')}
            className={`font-display text-xs py-2 rounded-xl border-[2.5px] border-[#333847] cursor-pointer ${
              selectedOnlineMode === 'royale'
                ? 'bg-[#FF6B6B] text-white shadow-[0_3px_0_#333847]'
                : 'bg-white text-[#333847]'
            }`}
          >
            TOYBOX ROYALE (90s FFA)
          </button>
          <button
            type="button"
            onClick={() => setSelectedOnlineMode('coop')}
            className={`font-display text-xs py-2 rounded-xl border-[2.5px] border-[#333847] cursor-pointer ${
              selectedOnlineMode === 'coop'
                ? 'bg-[#6BCB77] text-white shadow-[0_3px_0_#333847]'
                : 'bg-white text-[#333847]'
            }`}
          >
            CO-OP MEGA CLEANUP
          </button>
        </div>

        {/* Room Code Controls */}
        <div className="bg-white border-2 border-[#333847]/25 rounded-2xl p-3 mb-3">
          <label className="block font-display text-[11px] text-[#52596E] mb-1">
            4-LETTER ROOM CODE
          </label>
          <div className="flex items-center gap-2 mb-2.5">
            <input
              type="text"
              value={normalizedCode}
              maxLength={4}
              onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
              className="w-28 text-center font-display text-xl tracking-widest bg-[#FFF9EC] border-[2.5px] border-[#333847] rounded-xl px-2 py-1 text-[#333847]"
            />
            <button
              type="button"
              onClick={() => setCodeInput(generateRoomCode())}
              aria-label="Random room code"
              className="bg-[#FFD93D] text-[#333847] border-2 border-[#333847] rounded-xl p-2 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleCopyCode}
              className="font-display text-xs bg-[#4DA8E0] text-white border-2 border-[#333847] rounded-xl px-3 py-2 cursor-pointer flex items-center gap-1"
            >
              <Copy className="w-3.5 h-3.5" /> {copied ? 'COPIED!' : 'INVITE'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={normalizedCode.length < 4}
              onClick={() => {
                handleSaveName();
                onHost(normalizedCode, selectedOnlineMode);
              }}
              className="font-display text-sm bg-[#6BCB77] disabled:opacity-50 text-white border-[2.5px] border-[#333847] rounded-xl py-2 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer"
            >
              HOST ROOM
            </button>
            <button
              type="button"
              disabled={normalizedCode.length < 4}
              onClick={() => {
                handleSaveName();
                onJoin(normalizedCode);
              }}
              className="font-display text-sm bg-[#4DA8E0] disabled:opacity-50 text-white border-[2.5px] border-[#333847] rounded-xl py-2 shadow-[0_3px_0_#333847] active:translate-y-0.5 cursor-pointer"
            >
              JOIN ROOM
            </button>
          </div>
        </div>

        {/* Lobby status */}
        <div className="bg-[#F4E9D2] border-2 border-[#333847]/30 rounded-2xl p-3 mb-3">
          <div className="flex items-center justify-between mb-1.5">
            <span className="font-display text-xs text-[#333847]">
              LOBBY {active && roomCode ? `· ${roomCode}` : ''}
            </span>
            <span className="text-[11px] font-bold text-[#52596E]">
              {status || 'Ready to host or join'}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <div className="flex items-center gap-1.5 bg-white border-2 border-[#333847] rounded-full px-2.5 py-0.5 text-xs font-bold">
              <span
                className="w-3 h-3 rounded-full border border-[#333847]"
                style={{ backgroundColor: save.playerBadgeColor }}
              />
              {save.playerName || 'Roller'} (You)
            </div>
            {players.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-1.5 bg-white border-2 border-[#333847] rounded-full px-2.5 py-0.5 text-xs font-bold"
              >
                <span
                  className="w-3 h-3 rounded-full border border-[#333847]"
                  style={{ backgroundColor: p.color }}
                />
                {p.name}
              </div>
            ))}
          </div>
          <p className="text-[10px] font-bold text-[#52596E] mt-2">
            Uses WebRTC peer rooms with automatic same-browser multi-tab fallback.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {active && (
            <button
              type="button"
              onClick={onLeave}
              className="font-display text-xs bg-[#FF6B6B] text-white border-[2.5px] border-[#333847] rounded-xl px-4 py-2.5 cursor-pointer"
            >
              LEAVE
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              handleSaveName();
              onStartMatch();
            }}
            className="flex-1 font-display text-base bg-[#FFD93D] text-[#333847] border-[3px] border-[#333847] rounded-xl py-2.5 shadow-[0_4px_0_#333847] active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-1.5"
          >
            <Play className="w-4 h-4" /> START MATCH
          </button>
        </div>
      </div>
    </div>
  );
}
