import { computed, inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { errorMessage } from '../../shared/error-message';
import { AuthService } from '../auth/auth.service';
import { PlayRequest, SpotifyApiService } from '../spotify/spotify-api.service';
import {
  SpotifyCurrentPlayback,
  SpotifyDevice,
  SpotifyImage,
  SpotifyRepeatMode,
} from '../spotify/spotify.models';

/** What the player bar shows, whether playback runs in this tab or on another device. */
export interface NowPlaying {
  paused: boolean;
  positionMs: number;
  durationMs: number;
  shuffle: boolean;
  repeat: SpotifyRepeatMode;
  contextUri: string | null;
  track: {
    name: string;
    uri: string;
    artists: Array<{ name: string }>;
    album: { name: string; uri: string; images: SpotifyImage[] };
  };
}

interface SdkState {
  paused: boolean;
  position: number;
  duration: number;
  shuffle: boolean;
  repeat_mode: 0 | 1 | 2;
  context: { uri: string | null } | null;
  track_window: { current_track: NowPlaying['track'] };
}

interface SdkPlayer {
  addListener(event: 'ready' | 'not_ready', callback: (event: { device_id: string }) => void): void;
  addListener(event: 'player_state_changed', callback: (state: SdkState | null) => void): void;
  addListener(event: SdkErrorEvent, callback: (event: { message: string }) => void): void;
  activateElement(): Promise<void>;
  connect(): Promise<boolean>;
  disconnect(): void;
  togglePlay(): Promise<void>;
  nextTrack(): Promise<void>;
  previousTrack(): Promise<void>;
  seek(positionMs: number): Promise<void>;
  setVolume(volume: number): Promise<void>;
}

type SdkErrorEvent =
  'initialization_error' | 'authentication_error' | 'account_error' | 'playback_error';

interface SpotifySdk {
  Player: new (options: {
    name: string;
    volume: number;
    getOAuthToken: (callback: (token: string) => void) => void;
  }) => SdkPlayer;
}

declare global {
  interface Window {
    Spotify?: SpotifySdk;
    onSpotifyWebPlaybackSDKReady?: () => void;
  }
}

const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';
const PLAYER_NAME = 'Spotify Web (Angular)';
const SDK_TIMEOUT_MS = 15_000;
const EXTERNAL_POLL_MS = 3_000;
const REPEAT_MODES: SpotifyRepeatMode[] = ['off', 'context', 'track'];

/**
 * Wraps the Web Playback SDK (this tab as a device) and the Web API (any other device).
 * Public actions never reject: failures land in `error` for the shell to show.
 */
@Injectable({ providedIn: 'root' })
export class SpotifyPlayerService {
  private readonly auth = inject(AuthService);
  private readonly api = inject(SpotifyApiService);
  private player: SdkPlayer | null = null;
  private connection: Promise<void> | null = null;
  private progressFrame = 0;
  private pollTimer: number | undefined;

  /** This browser tab's device id once the SDK is ready. */
  readonly browserDeviceId = signal<string | null>(null);
  readonly activeDeviceId = signal<string | null>(null);
  readonly devices = signal<SpotifyDevice[]>([]);
  readonly nowPlaying = signal<NowPlaying | null>(null);
  readonly positionMs = signal(0);
  readonly volume = signal(0.5);
  readonly error = signal<string | null>(null);

  readonly hasDevice = computed(() => this.activeDeviceId() !== null);
  readonly isExternal = computed(
    () => this.hasDevice() && this.activeDeviceId() !== this.browserDeviceId(),
  );
  readonly activeDeviceName = computed(
    () => this.devices().find((device) => device.id === this.activeDeviceId())?.name ?? PLAYER_NAME,
  );

  connect(): Promise<void> {
    this.connection ??= this.run(() => this.initializePlayer()).finally(() => {
      if (!this.player) {
        this.connection = null;
      }
    });
    return this.connection;
  }

  disconnect(): void {
    this.player?.disconnect();
    this.player = null;
    this.connection = null;
    this.browserDeviceId.set(null);
    this.activeDeviceId.set(null);
    this.devices.set([]);
    this.setNowPlaying(null);
    this.stopPolling();
  }

  refreshDevices(): Promise<void> {
    return this.run(async () => {
      const devices = await firstValueFrom(this.api.getAvailableDevices());
      const browserId = this.browserDeviceId();
      if (browserId && !devices.some((device) => device.id === browserId)) {
        devices.unshift({ id: browserId, name: PLAYER_NAME, type: 'Computer', is_active: false });
      }
      this.devices.set(devices);
    });
  }

  transferTo(deviceId: string): Promise<void> {
    return this.run(async () => {
      await this.call(this.api.transferPlayback(deviceId));
      this.activeDeviceId.set(deviceId);
      if (this.isExternal()) {
        this.startPolling();
      } else {
        this.stopPolling();
      }
    });
  }

  /** Plays a context, optionally starting at one of its tracks so playback continues afterwards. */
  playContext(contextUri: string, trackUri?: string): Promise<void> {
    return this.play({ context_uri: contextUri, ...(trackUri && { offset: { uri: trackUri } }) });
  }

  playTracks(uris: string[]): Promise<void> {
    return this.play({ uris });
  }

  /** The big green button: pauses/resumes the context that is already playing, otherwise starts it. */
  playOrToggle(contextUri: string): Promise<void> {
    return this.nowPlaying()?.contextUri === contextUri
      ? this.togglePlayback()
      : this.playContext(contextUri);
  }

  isPlayingContext(contextUri: string | null | undefined): boolean {
    const state = this.nowPlaying();
    return !!contextUri && state?.contextUri === contextUri && !state.paused;
  }

  togglePlayback(): Promise<void> {
    return this.withDevice((deviceId, sdk) => {
      if (sdk) {
        return sdk.togglePlay();
      }
      return this.call(
        this.nowPlaying()?.paused === false ? this.api.pause(deviceId) : this.api.play(deviceId),
      );
    });
  }

  nextTrack(): Promise<void> {
    return this.withDevice(
      (deviceId, sdk) => sdk?.nextTrack() ?? this.call(this.api.next(deviceId)),
    );
  }

  previousTrack(): Promise<void> {
    return this.withDevice(
      (deviceId, sdk) => sdk?.previousTrack() ?? this.call(this.api.previous(deviceId)),
    );
  }

  /** Resolves true once Spotify accepted the song, so the caller can confirm it. */
  async addToQueue(uri: string): Promise<boolean> {
    let added = false;
    await this.withDevice(async (deviceId) => {
      await this.call(this.api.addToQueue(uri, deviceId));
      added = true;
    });
    return added;
  }

  seek(positionMs: number): Promise<void> {
    const position = Math.max(0, Math.min(positionMs, this.nowPlaying()?.durationMs ?? 0));
    return this.withDevice(async (deviceId, sdk) => {
      await (sdk?.seek(position) ?? this.call(this.api.seek(position, deviceId)));
      this.trackProgress(position);
    });
  }

  setVolume(volume: number): Promise<void> {
    const normalized = Math.max(0, Math.min(1, volume));
    this.volume.set(normalized);
    return this.withDevice(
      (deviceId, sdk) =>
        sdk?.setVolume(normalized) ?? this.call(this.api.setVolume(normalized * 100, deviceId)),
    );
  }

  toggleShuffle(): Promise<void> {
    const enabled = !this.nowPlaying()?.shuffle;
    return this.withDevice(async (deviceId) => {
      await this.call(this.api.setShuffle(enabled, deviceId));
      this.patchNowPlaying({ shuffle: enabled });
    });
  }

  cycleRepeatMode(): Promise<void> {
    const current = this.nowPlaying()?.repeat ?? 'off';
    const next = REPEAT_MODES[(REPEAT_MODES.indexOf(current) + 1) % REPEAT_MODES.length];
    return this.withDevice(async (deviceId) => {
      await this.call(this.api.setRepeatMode(next, deviceId));
      this.patchNowPlaying({ repeat: next });
    });
  }

  private play(request: PlayRequest): Promise<void> {
    return this.withDevice(async (deviceId, sdk) => {
      // Browsers block audio until a user gesture activates the SDK's media element.
      await sdk?.activateElement();
      await this.call(this.api.play(deviceId, request));
    });
  }

  /** Reports a failed action in `error` instead of rejecting. */
  private async run(action: () => Promise<void>): Promise<void> {
    this.error.set(null);
    try {
      await action();
    } catch (error) {
      this.error.set(errorMessage(error, 'Não foi possível tocar no Spotify.'));
    }
  }

  /** Runs an action on the active device; `sdk` is set only when this tab is that device. */
  private withDevice(
    action: (deviceId: string, sdk: SdkPlayer | null) => Promise<void>,
  ): Promise<void> {
    return this.run(() => {
      const deviceId = this.activeDeviceId();
      if (!deviceId) {
        throw new Error('Primeiro escolha um dispositivo para tocar.');
      }
      return action(deviceId, this.isExternal() ? null : this.player);
    });
  }

  private call(request: Observable<void>): Promise<void> {
    return firstValueFrom(request, { defaultValue: undefined });
  }

  private async initializePlayer(): Promise<void> {
    await this.auth.getValidAccessToken();
    const sdk = await loadSdk();
    const player = new sdk.Player({
      name: PLAYER_NAME,
      volume: this.volume(),
      getOAuthToken: (callback) => {
        this.auth
          .getValidAccessToken()
          .then(callback)
          .catch((error: unknown) => this.error.set(errorMessage(error, 'Entre novamente.')));
      },
    });

    const ready = new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(
        () => reject(new Error('O player do Spotify demorou demais para responder.')),
        SDK_TIMEOUT_MS,
      );
      player.addListener('ready', ({ device_id }) => {
        window.clearTimeout(timeout);
        this.browserDeviceId.set(device_id);
        this.activeDeviceId.update((current) => current ?? device_id);
        resolve();
      });
    });

    player.addListener('not_ready', ({ device_id }) => {
      if (this.activeDeviceId() === device_id) {
        this.activeDeviceId.set(null);
      }
      this.browserDeviceId.set(null);
    });
    player.addListener('player_state_changed', (state) => {
      if (!this.isExternal()) {
        this.setNowPlaying(state && fromSdkState(state));
      }
    });
    const reportError = ({ message }: { message: string }) => this.error.set(message);
    for (const event of [
      'initialization_error',
      'authentication_error',
      'account_error',
      'playback_error',
    ] as const) {
      player.addListener(event, reportError);
    }

    try {
      if (!(await player.connect())) {
        throw new Error(
          'O player do Spotify não conseguiu se conectar. Recarregue a página para tentar de novo.',
        );
      }
      await ready;
      this.player = player;
    } catch (error) {
      player.disconnect();
      throw error;
    }
    await this.refreshDevices();
  }

  private async syncExternalPlayback(): Promise<void> {
    const state = await firstValueFrom(this.api.getCurrentPlayback());
    this.setNowPlaying(state && fromApiState(state));
  }

  private setNowPlaying(state: NowPlaying | null): void {
    this.nowPlaying.set(state);
    this.trackProgress(state?.positionMs ?? 0);
  }

  /**
   * Moves `positionMs` on every animation frame while a song plays, so the progress bar glides
   * like Spotify's instead of jumping once a second. Time is measured from the last known
   * position, so a slow frame never makes the bar drift.
   */
  private trackProgress(positionMs: number): void {
    cancelAnimationFrame(this.progressFrame);
    this.positionMs.set(positionMs);
    const state = this.nowPlaying();
    if (!state || state.paused) {
      return;
    }
    const startedAt = performance.now() - positionMs;
    const tick = (now: number) => {
      const position = Math.min(now - startedAt, state.durationMs);
      this.positionMs.set(position);
      if (position < state.durationMs) {
        this.progressFrame = requestAnimationFrame(tick);
      }
    };
    this.progressFrame = requestAnimationFrame(tick);
  }

  private patchNowPlaying(patch: Partial<NowPlaying>): void {
    this.nowPlaying.update((state) => state && { ...state, ...patch });
  }

  private startPolling(): void {
    this.stopPolling();
    const poll = () =>
      this.syncExternalPlayback().catch((error: unknown) =>
        this.error.set(
          errorMessage(error, 'Não foi possível ler o que está tocando no outro dispositivo.'),
        ),
      );
    void poll();
    this.pollTimer = window.setInterval(poll, EXTERNAL_POLL_MS);
  }

  private stopPolling(): void {
    window.clearInterval(this.pollTimer);
    this.pollTimer = undefined;
  }
}

function fromSdkState(state: SdkState): NowPlaying {
  return {
    paused: state.paused,
    positionMs: state.position,
    durationMs: state.duration,
    shuffle: state.shuffle,
    repeat: REPEAT_MODES[state.repeat_mode] ?? 'off',
    contextUri: state.context?.uri || null,
    track: state.track_window.current_track,
  };
}

function fromApiState(state: SpotifyCurrentPlayback): NowPlaying | null {
  const track = state.item;
  if (!track || track.type === 'episode') {
    return null;
  }
  return {
    paused: !state.is_playing,
    positionMs: state.progress_ms ?? 0,
    durationMs: track.duration_ms,
    shuffle: state.shuffle_state,
    repeat: state.repeat_state,
    contextUri: state.context?.uri ?? null,
    track: {
      name: track.name,
      uri: track.uri,
      artists: track.artists,
      album: track.album ?? { name: '', uri: '', images: [] },
    },
  };
}

let sdkLoad: Promise<SpotifySdk> | null = null;

function loadSdk(): Promise<SpotifySdk> {
  if (window.Spotify) {
    return Promise.resolve(window.Spotify);
  }
  sdkLoad ??= new Promise<SpotifySdk>((resolve, reject) => {
    const timeout = window.setTimeout(
      () => reject(new Error('O player do Spotify demorou demais para carregar.')),
      SDK_TIMEOUT_MS,
    );
    window.onSpotifyWebPlaybackSDKReady = () => {
      window.clearTimeout(timeout);
      if (window.Spotify) {
        resolve(window.Spotify);
      } else {
        reject(new Error('O player do Spotify não foi iniciado.'));
      }
    };
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error('Não foi possível carregar o player do Spotify. Verifique sua conexão.'));
    };
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    sdkLoad = null;
    throw error;
  });
  return sdkLoad;
}
