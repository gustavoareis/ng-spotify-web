import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { SpotifyApiService } from '../spotify/spotify-api.service';
import { LibraryStore } from './library.store';

describe('LibraryStore', () => {
  it('loads the library once and pages from the number of items already loaded', async () => {
    const api = {
      getMyPlaylists: vi.fn((_limit: number, offset: number) =>
        of({
          items: [{ id: `playlist-${offset}` }],
          next: offset === 0 ? 'next-page' : null,
          offset,
          total: 2,
        }),
      ),
      getSavedAlbums: vi.fn(() =>
        of({ items: [{ album: { id: 'album' } }], next: null, offset: 0, total: 1 }),
      ),
      getSavedTracks: vi.fn(() => of({ items: [], next: null, offset: 0, total: 42 })),
    };
    TestBed.configureTestingModule({ providers: [{ provide: SpotifyApiService, useValue: api }] });
    const store = TestBed.inject(LibraryStore);

    await Promise.all([store.load(), store.load()]);
    await store.load();

    expect(api.getMyPlaylists).toHaveBeenCalledOnce();
    expect(store.albums()).toEqual([{ id: 'album' }]);
    expect(store.hasMorePlaylists()).toBe(true);
    expect(store.likedTotal()).toBe(42);

    await store.loadMorePlaylists();

    expect(api.getMyPlaylists).toHaveBeenLastCalledWith(50, 1);
    expect(store.playlists().map((playlist) => playlist.id)).toEqual(['playlist-0', 'playlist-1']);
    expect(store.hasMorePlaylists()).toBe(false);
  });
});
