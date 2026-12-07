import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ToastService } from '../../shared/toast.service';
import { SpotifyApiService } from '../spotify/spotify-api.service';
import { LibraryStore } from './library.store';
import { SavedStore } from './saved.store';

describe('SavedStore', () => {
  function setup(api: Partial<Record<keyof SpotifyApiService, unknown>>) {
    const library = { likedTotal: { update: vi.fn() }, reload: vi.fn() };
    const toast = { show: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: SpotifyApiService, useValue: api },
        { provide: LibraryStore, useValue: library },
        { provide: ToastService, useValue: toast },
      ],
    });
    return { store: TestBed.inject(SavedStore), library, toast };
  }

  afterEach(() => TestBed.resetTestingModule());

  it('checks unknown URIs in batches of 40 and only once', async () => {
    const checkLibrary = vi.fn((uris: string[]) => of(uris.map((uri) => uri.endsWith(':0'))));
    const { store } = setup({ checkLibrary });
    const uris = Array.from({ length: 45 }, (_, index) => `spotify:track:${index}`);

    await store.check([...uris, null, 'spotify:local:file']);
    await store.check(uris);

    expect(checkLibrary).toHaveBeenCalledTimes(2);
    expect(checkLibrary.mock.calls[0][0]).toHaveLength(40);
    expect(checkLibrary.mock.calls[1][0]).toHaveLength(5);
    expect(store.isSaved('spotify:track:0')).toBe(true);
    expect(store.isSaved('spotify:track:1')).toBe(false);
  });

  it('saves a track and counts it in Liked Songs', async () => {
    const saveToLibrary = vi.fn(() => of(undefined));
    const { store, library, toast } = setup({ saveToLibrary });

    await store.toggle('spotify:track:a');

    expect(saveToLibrary).toHaveBeenCalledWith(['spotify:track:a']);
    expect(store.isSaved('spotify:track:a')).toBe(true);
    expect(library.likedTotal.update).toHaveBeenCalled();
    expect(toast.show).toHaveBeenCalledWith('Adicionado a Músicas Curtidas');
  });

  it('undoes the change when Spotify refuses it', async () => {
    const { store, library, toast } = setup({
      saveToLibrary: () => throwError(() => new Error('Proibido')),
    });

    await store.toggle('spotify:album:a');

    expect(store.isSaved('spotify:album:a')).toBe(false);
    expect(library.reload).not.toHaveBeenCalled();
    expect(toast.show).toHaveBeenCalledWith('Proibido');
  });
});
