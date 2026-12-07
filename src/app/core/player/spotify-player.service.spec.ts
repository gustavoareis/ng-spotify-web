import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { SpotifyApiService } from '../spotify/spotify-api.service';
import { NowPlaying, SpotifyPlayerService } from './spotify-player.service';

describe('SpotifyPlayerService', () => {
  function setup() {
    const api = {
      play: vi.fn(() => of(undefined)),
      pause: vi.fn(() => of(undefined)),
      transferPlayback: vi.fn(() => of(undefined)),
      getCurrentPlayback: vi.fn(() => of(null)),
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: SpotifyApiService, useValue: api },
        { provide: AuthService, useValue: {} },
      ],
    });
    return { api, player: TestBed.inject(SpotifyPlayerService) };
  }

  const playing = (contextUri: string): NowPlaying => ({
    paused: false,
    positionMs: 0,
    durationMs: 1000,
    shuffle: false,
    repeat: 'off',
    contextUri,
    track: {
      name: 'Song',
      uri: 'spotify:track:1',
      artists: [],
      album: { name: '', uri: '', images: [] },
    },
  });

  afterEach(() => TestBed.inject(SpotifyPlayerService).disconnect());

  it('reports an action without a device instead of throwing', async () => {
    const { api, player } = setup();

    await expect(player.playContext('spotify:album:1')).resolves.toBeUndefined();

    expect(api.play).not.toHaveBeenCalled();
    expect(player.error()).toBe('Primeiro escolha um dispositivo para tocar.');
  });

  it('starts a track inside its context so playback continues afterwards', async () => {
    const { api, player } = setup();
    player.activeDeviceId.set('phone');

    await player.playContext('spotify:album:1', 'spotify:track:2');

    expect(api.play).toHaveBeenCalledWith('phone', {
      context_uri: 'spotify:album:1',
      offset: { uri: 'spotify:track:2' },
    });
  });

  it('pauses the context that is already playing instead of restarting it', async () => {
    const { api, player } = setup();
    player.activeDeviceId.set('phone');
    player.nowPlaying.set(playing('spotify:playlist:1'));

    await player.playOrToggle('spotify:playlist:1');
    expect(api.pause).toHaveBeenCalledWith('phone');

    await player.playOrToggle('spotify:playlist:2');
    expect(api.play).toHaveBeenCalledWith('phone', { context_uri: 'spotify:playlist:2' });
  });
});
