import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LibraryStore } from '../../core/library/library.store';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { SpotifyAlbum, SpotifyPlaylist } from '../../core/spotify/spotify.models';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  it('renders playlists when Spotify omits optional metadata', async () => {
    const library = {
      playlists: signal<SpotifyPlaylist[]>([{ id: 'playlist-id', name: 'My playlist' }]),
      albums: signal<SpotifyAlbum[]>([]),
      loading: signal(false),
      error: signal<string | null>(null),
      load: vi.fn().mockResolvedValue(undefined),
    };
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        { provide: LibraryStore, useValue: library },
        {
          provide: SpotifyPlayerService,
          useValue: { isPlayingContext: () => false, playOrToggle: vi.fn() },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(HomeComponent);
    await fixture.whenStable();
    const text = (fixture.nativeElement as HTMLElement).textContent;

    expect(library.load).toHaveBeenCalledOnce();
    expect(text).toContain('My playlist');
    expect(text).toContain('By Spotify');
  });
});
