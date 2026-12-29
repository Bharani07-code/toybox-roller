import { LEGACY_SAVE_KEY, SAVE_KEY, V3_SAVE_KEY, type SaveData } from './config';
import { createDefaultSave, normalizeSave } from './progression';

export interface PlatformBridge {
  readonly platformName: 'standalone' | 'youtube_playables' | 'portal';
  loadSaveRaw: () => Promise<string | null>;
  saveDataRaw: (serialized: string) => void;
  loadSave: () => SaveData;
  saveSave: (save: SaveData) => void;
  submitScore: (score: number, mode: string) => void;
  setPauseState: (paused: boolean) => void;
  onAudioChange?: (cb: (muted: boolean) => void) => void;
  onPauseChange?: (cb: (paused: boolean) => void) => void;
  triggerHaptics: (pattern: number | number[]) => void;
  haptic: (pattern: number | number[]) => void;
  shareText: (text: string, hash?: string) => Promise<boolean>;
}

interface YTGameAPI {
  engagement?: {
    sendScore?: (opts: { value: number }) => void;
  };
  system?: {
    isAudioEnabled?: () => boolean;
    onAudioEnabledChange?: (cb: (enabled: boolean) => void) => void;
    onPause?: (cb: () => void) => void;
    onResume?: (cb: () => void) => void;
  };
  game?: {
    loadData?: () => Promise<string>;
    saveData?: (data: string) => Promise<void>;
    firstFrameReady?: () => void;
    gameReady?: () => void;
  };
}

function getYTGame(): YTGameAPI | null {
  try {
    const w = window as unknown as { ytgame?: YTGameAPI };
    return w.ytgame ?? null;
  } catch {
    return null;
  }
}

/**
 * Default platform bridge that seamlessly runs standalone (localStorage / Web APIs)
 * and automatically integrates with YouTube Playables (`window.ytgame`) when present.
 */
export class DefaultPlatformBridge implements PlatformBridge {
  public readonly platformName: PlatformBridge['platformName'];
  private yt: YTGameAPI | null;
  public hapticsEnabled = true;

  constructor() {
    this.yt = getYTGame();
    this.platformName = this.yt ? 'youtube_playables' : 'standalone';
    try {
      this.yt?.game?.firstFrameReady?.();
    } catch {
      // Ignore portal stub errors
    }
  }

  public notifyGameReady(): void {
    try {
      this.yt?.game?.gameReady?.();
    } catch {
      // Ignore
    }
  }

  public loadSaveSync(): { v4: string | null; v3: string | null; v1: string | null } {
    try {
      return {
        v4: localStorage.getItem(SAVE_KEY),
        v3: localStorage.getItem(V3_SAVE_KEY),
        v1: localStorage.getItem(LEGACY_SAVE_KEY),
      };
    } catch {
      return { v4: null, v3: null, v1: null };
    }
  }

  public async loadSaveRaw(): Promise<string | null> {
    if (this.yt?.game?.loadData) {
      try {
        const d = await this.yt.game.loadData();
        if (d) return d;
      } catch {
        // Fallback to localStorage
      }
    }
    const local = this.loadSaveSync();
    return local.v4 ?? local.v3 ?? local.v1;
  }

  public saveDataRaw(serialized: string): void {
    try {
      localStorage.setItem(SAVE_KEY, serialized);
    } catch {
      // Ignore quota / privacy mode errors
    }
    if (this.yt?.game?.saveData) {
      void this.yt.game.saveData(serialized).catch(() => {});
    }
  }

  public submitScore(score: number, _mode: string): void {
    if (this.yt?.engagement?.sendScore) {
      try {
        this.yt.engagement.sendScore({ value: Math.max(0, Math.round(score)) });
      } catch {
        // Ignore
      }
    }
  }

  public setPauseState(_paused: boolean): void {
    // Hookable by portals if needed
  }

  public onAudioChange(cb: (muted: boolean) => void): void {
    if (this.yt?.system?.onAudioEnabledChange) {
      try {
        this.yt.system.onAudioEnabledChange((enabled) => cb(!enabled));
      } catch {
        // Ignore
      }
    }
  }

  public loadSave(): SaveData {
    try {
      const local = this.loadSaveSync();
      const raw = local.v4 ?? local.v3 ?? local.v1;
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return normalizeSave(parsed);
    } catch {
      return createDefaultSave();
    }
  }

  public saveSave(save: SaveData): void {
    this.saveDataRaw(JSON.stringify(save));
  }

  public onPauseChange(cb: (paused: boolean) => void): void {
    if (this.yt?.system?.onPause) {
      try {
        this.yt.system.onPause(() => cb(true));
      } catch {
        // Ignore
      }
    }
    if (this.yt?.system?.onResume) {
      try {
        this.yt.system.onResume(() => cb(false));
      } catch {
        // Ignore
      }
    }
  }

  public triggerHaptics(pattern: number | number[]): void {
    if (!this.hapticsEnabled) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Ignore unsupported devices
    }
  }

  public haptic(pattern: number | number[]): void {
    this.triggerHaptics(pattern);
  }

  public async shareText(text: string, hash?: string): Promise<boolean> {
    if (hash) {
      try {
        window.history.replaceState(null, '', hash);
      } catch {
        // Ignore iframe history restrictions
      }
    }
    const full = hash ? `${window.location.origin}${window.location.pathname}${hash}` : text;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(full);
        return true;
      }
    } catch {
      // Fallback below
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = full;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  public serializeSave(save: SaveData): string {
    return JSON.stringify(save);
  }
}
