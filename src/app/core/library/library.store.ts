import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom, Observable } from 'rxjs';
import { errorMessage } from '../../shared/error-message';
import { SpotifyApiService } from '../spotify/spotify-api.service';
import { SpotifyAlbum, SpotifyPage, SpotifyPlaylist } from '../spotify/spotify.models';

const PAGE_SIZE = 50;

/** The listener's saved playlists and albums, loaded once and shared by every screen. */
@Injectable({ providedIn: 'root' })
export class LibraryStore {
  private readonly api = inject(SpotifyApiService);
  private loaded = false;

  readonly playlists = signal<SpotifyPlaylist[]>([]);
  readonly albums = signal<SpotifyAlbum[]>([]);
  readonly hasMorePlaylists = signal(false);
  readonly hasMoreAlbums = signal(false);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  async load(): Promise<void> {
    if (this.loaded || this.loading()) {
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    try {
      await Promise.all([this.loadMorePlaylists(), this.loadMoreAlbums()]);
      this.loaded = true;
    } finally {
      this.loading.set(false);
    }
  }

  loadMorePlaylists(): Promise<void> {
    return this.append(this.api.getMyPlaylists(PAGE_SIZE, this.playlists().length), (page) => {
      this.playlists.update((items) => [...items, ...page.items.filter(Boolean)]);
      this.hasMorePlaylists.set(page.next !== null);
    });
  }

  loadMoreAlbums(): Promise<void> {
    return this.append(this.api.getSavedAlbums(PAGE_SIZE, this.albums().length), (page) => {
      this.albums.update((items) => [...items, ...page.items.map((saved) => saved.album)]);
      this.hasMoreAlbums.set(page.next !== null);
    });
  }

  reset(): void {
    this.loaded = false;
    this.playlists.set([]);
    this.albums.set([]);
    this.hasMorePlaylists.set(false);
    this.hasMoreAlbums.set(false);
    this.error.set(null);
  }

  private async append<T>(
    request: Observable<SpotifyPage<T>>,
    apply: (page: SpotifyPage<T>) => void,
  ): Promise<void> {
    try {
      apply(await firstValueFrom(request));
    } catch (error) {
      this.error.set(errorMessage(error, 'Could not load your library.'));
    }
  }
}
