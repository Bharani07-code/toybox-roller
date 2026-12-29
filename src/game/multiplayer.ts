import Peer, { type DataConnection } from 'peerjs';
import type { BallFormId, BallSkinId, EmoteId, StageId } from './config';

export type OnlineModeId = 'royale' | 'coop';

export interface RemotePlayerState {
  id: string;
  name: string;
  color: string;
  skin: BallSkinId;
  x: number;
  y: number;
  z: number;
  r: number;
  yaw: number;
  tier: number;
  collected: number;
  form: BallFormId;
  emote: EmoteId | null;
  emoteTimer: number;
  lastSeen: number;
  isHost?: boolean;
}

export interface RoomStartPayload {
  mode: OnlineModeId;
  stage: StageId;
  seed: number;
  startedAt: number;
}

export interface MultiplayerCallbacks {
  onStatusChange?: (status: 'idle' | 'connecting' | 'connected' | 'local_fallback' | 'error', detail?: string) => void;
  onPlayersChange?: (players: RemotePlayerState[]) => void;
  onMatchStart?: (payload: RoomStartPayload) => void;
  onToyCollected?: (toyKey: string, byId: string) => void;
  onBumpSteal?: (attackerId: string, victimId: string, amount: number) => void;
  onBossDamage?: (dmg: number, byId: string) => void;
  onEmote?: (playerId: string, emote: EmoteId) => void;
}

type WireMessage =
  | { type: 'state'; player: RemotePlayerState }
  | { type: 'start'; payload: RoomStartPayload }
  | { type: 'pickup'; toyKey: string; byId: string }
  | { type: 'bump'; attackerId: string; victimId: string; amount: number }
  | { type: 'boss_dmg'; dmg: number; byId: string }
  | { type: 'emote'; playerId: string; emote: EmoteId }
  | { type: 'leave'; playerId: string };

const PEER_PREFIX = 'toybox-roller-room-';

/**
 * Lightweight 4-player online room manager using PeerJS WebRTC
 * with an automatic BroadcastChannel fallback for local multi-tab testing.
 */
export class MultiplayerManager {
  public readonly selfId: string;
  public roomCode = '';
  public isHost = false;
  public onlineMode: OnlineModeId = 'royale';
  public transport: 'none' | 'peerjs' | 'local' = 'none';
  public remotes = new Map<string, RemotePlayerState>();

  private peer: Peer | null = null;
  private connections = new Map<string, DataConnection>();
  private channel: BroadcastChannel | null = null;
  private callbacks: MultiplayerCallbacks;
  private pruneInterval: number | null = null;

  constructor(callbacks: MultiplayerCallbacks = {}) {
    this.selfId = `p_${Math.random().toString(36).slice(2, 8)}`;
    this.callbacks = callbacks;
  }

  public setCallbacks(cb: MultiplayerCallbacks): void {
    this.callbacks = cb;
  }

  public get active(): boolean {
    return this.transport !== 'none' && Boolean(this.roomCode);
  }

  public get playerCount(): number {
    return 1 + this.remotes.size;
  }

  public hostRoom(code: string, mode: OnlineModeId): void {
    this.disconnect();
    this.roomCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    this.isHost = true;
    this.onlineMode = mode;
    this.callbacks.onStatusChange?.('connecting', `Hosting ${this.roomCode}...`);
    this.startPruneLoop();

    // Always open local BroadcastChannel so same-device tabs can join seamlessly
    this.openBroadcastChannel();

    try {
      const peer = new Peer(`${PEER_PREFIX}${this.roomCode}`);
      this.peer = peer;

      const fallbackTimer = window.setTimeout(() => {
        if (this.transport === 'none') {
          this.transport = 'local';
          this.callbacks.onStatusChange?.('local_fallback', `Room ${this.roomCode} ready (local tabs)`);
        }
      }, 2800);

      peer.on('open', () => {
        window.clearTimeout(fallbackTimer);
        this.transport = 'peerjs';
        this.callbacks.onStatusChange?.('connected', `Room ${this.roomCode} live`);
      });

      peer.on('connection', (conn) => {
        this.attachConnection(conn);
      });

      peer.on('error', () => {
        window.clearTimeout(fallbackTimer);
        if (this.transport !== 'peerjs') {
          this.transport = 'local';
          this.callbacks.onStatusChange?.('local_fallback', `Room ${this.roomCode} ready (local tabs)`);
        }
      });
    } catch {
      this.transport = 'local';
      this.callbacks.onStatusChange?.('local_fallback', `Room ${this.roomCode} ready (local tabs)`);
    }
  }

  public joinRoom(code: string): void {
    this.disconnect();
    this.roomCode = code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    this.isHost = false;
    this.callbacks.onStatusChange?.('connecting', `Joining ${this.roomCode}...`);
    this.startPruneLoop();

    // Open local BroadcastChannel immediately as fallback
    this.openBroadcastChannel();

    try {
      const peer = new Peer();
      this.peer = peer;

      const fallbackTimer = window.setTimeout(() => {
        if (this.transport === 'none') {
          this.transport = 'local';
          this.callbacks.onStatusChange?.('local_fallback', `Joined ${this.roomCode} (local tabs)`);
        }
      }, 2800);

      peer.on('open', () => {
        const conn = peer.connect(`${PEER_PREFIX}${this.roomCode}`, { reliable: false });
        conn.on('open', () => {
          window.clearTimeout(fallbackTimer);
          this.transport = 'peerjs';
          this.attachConnection(conn);
          this.callbacks.onStatusChange?.('connected', `Connected to ${this.roomCode}`);
        });
        conn.on('error', () => {
          window.clearTimeout(fallbackTimer);
          this.transport = 'local';
          this.callbacks.onStatusChange?.('local_fallback', `Joined ${this.roomCode} (local tabs)`);
        });
      });

      peer.on('error', () => {
        window.clearTimeout(fallbackTimer);
        this.transport = 'local';
        this.callbacks.onStatusChange?.('local_fallback', `Joined ${this.roomCode} (local tabs)`);
      });
    } catch {
      this.transport = 'local';
      this.callbacks.onStatusChange?.('local_fallback', `Joined ${this.roomCode} (local tabs)`);
    }
  }

  private openBroadcastChannel(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    try {
      this.channel = new BroadcastChannel(`toybox_roller_${this.roomCode}`);
      this.channel.onmessage = (ev: MessageEvent<WireMessage>) => {
        this.handleMessage(ev.data);
      };
    } catch {
      this.channel = null;
    }
  }

  private attachConnection(conn: DataConnection): void {
    this.connections.set(conn.peer, conn);
    conn.on('data', (raw) => {
      const msg = raw as WireMessage;
      this.handleMessage(msg);
      // Host relays messages to other connected guests
      if (this.isHost) {
        this.connections.forEach((other, id) => {
          if (id !== conn.peer && other.open) {
            try {
              other.send(msg);
            } catch {
              /* ignore dropped packet */
            }
          }
        });
      }
    });
    conn.on('close', () => {
      this.connections.delete(conn.peer);
    });
    conn.on('error', () => {
      this.connections.delete(conn.peer);
    });
  }

  private handleMessage(msg: WireMessage): void {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.type) {
      case 'state': {
        if (msg.player.id === this.selfId) return;
        this.remotes.set(msg.player.id, {
          ...msg.player,
          lastSeen: performance.now(),
        });
        this.callbacks.onPlayersChange?.(Array.from(this.remotes.values()));
        break;
      }
      case 'start': {
        this.onlineMode = msg.payload.mode;
        this.callbacks.onMatchStart?.(msg.payload);
        break;
      }
      case 'pickup': {
        if (msg.byId !== this.selfId) {
          this.callbacks.onToyCollected?.(msg.toyKey, msg.byId);
        }
        break;
      }
      case 'bump': {
        this.callbacks.onBumpSteal?.(msg.attackerId, msg.victimId, msg.amount);
        break;
      }
      case 'boss_dmg': {
        if (msg.byId !== this.selfId) {
          this.callbacks.onBossDamage?.(msg.dmg, msg.byId);
        }
        break;
      }
      case 'emote': {
        if (msg.playerId !== this.selfId) {
          const existing = this.remotes.get(msg.playerId);
          if (existing) {
            existing.emote = msg.emote;
            existing.emoteTimer = 2.6;
          }
          this.callbacks.onEmote?.(msg.playerId, msg.emote);
        }
        break;
      }
      case 'leave': {
        this.remotes.delete(msg.playerId);
        this.callbacks.onPlayersChange?.(Array.from(this.remotes.values()));
        break;
      }
    }
  }

  private broadcast(msg: WireMessage): void {
    this.connections.forEach((conn) => {
      if (conn.open) {
        try {
          conn.send(msg);
        } catch {
          /* ignore dropped frame */
        }
      }
    });
    if (this.channel) {
      try {
        this.channel.postMessage(msg);
      } catch {
        /* ignore closed channel */
      }
    }
  }

  public sendState(player: RemotePlayerState): void {
    if (!this.active) return;
    this.broadcast({ type: 'state', player });
  }

  public sendStartMatch(payload: RoomStartPayload): void {
    this.onlineMode = payload.mode;
    this.broadcast({ type: 'start', payload });
  }

  public sendPickup(toyKey: string): void {
    if (!this.active) return;
    this.broadcast({ type: 'pickup', toyKey, byId: this.selfId });
  }

  public sendBumpSteal(attackerId: string, victimId: string, amount: number): void {
    if (!this.active) return;
    this.broadcast({ type: 'bump', attackerId, victimId, amount });
  }

  public sendBossDamage(dmg: number): void {
    if (!this.active) return;
    this.broadcast({ type: 'boss_dmg', dmg, byId: this.selfId });
  }

  public sendEmote(emote: EmoteId): void {
    if (!this.active) return;
    this.broadcast({ type: 'emote', playerId: this.selfId, emote });
  }

  private startPruneLoop(): void {
    if (this.pruneInterval !== null) return;
    this.pruneInterval = window.setInterval(() => {
      const now = performance.now();
      let changed = false;
      this.remotes.forEach((p, id) => {
        if (now - p.lastSeen > 10000) {
          this.remotes.delete(id);
          changed = true;
        }
      });
      if (changed) {
        this.callbacks.onPlayersChange?.(Array.from(this.remotes.values()));
      }
    }, 2500);
  }

  public disconnect(): void {
    if (this.roomCode) {
      this.broadcast({ type: 'leave', playerId: this.selfId });
    }
    if (this.pruneInterval !== null) {
      window.clearInterval(this.pruneInterval);
      this.pruneInterval = null;
    }
    this.connections.forEach((c) => {
      try {
        c.close();
      } catch {
        /* ignore */
      }
    });
    this.connections.clear();
    if (this.peer) {
      try {
        this.peer.destroy();
      } catch {
        /* ignore */
      }
      this.peer = null;
    }
    if (this.channel) {
      try {
        this.channel.close();
      } catch {
        /* ignore */
      }
      this.channel = null;
    }
    this.remotes.clear();
    this.transport = 'none';
    this.roomCode = '';
    this.callbacks.onStatusChange?.('idle');
    this.callbacks.onPlayersChange?.([]);
  }

  public dispose(): void {
    this.disconnect();
  }
}
