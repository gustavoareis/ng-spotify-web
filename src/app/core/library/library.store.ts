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
  /** How many Liked Songs there are, for the pinned row; null until known. */
  readonly likedTotal = signal<number | null>(null);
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
      await Promise.all([this.loadMorePlaylists(), this.loadMoreAlbums(), this.loadLikedTotal()]);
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

  /** Fetches the first pages again after a save or removal, without blanking the list. */
  async reload(): Promise<void> {
    try {
      const [playlists, albums] = await Promise.all([
        firstValueFrom(this.api.getMyPlaylists(PAGE_SIZE, 0)),
        firstValueFrom(this.api.getSavedAlbums(PAGE_SIZE, 0)),
      ]);
      this.playlists.set(playlists.items.filter(Boolean));
      this.hasMorePlaylists.set(playlists.next !== null);
      this.albums.set(albums.items.map((saved) => saved.album));
      this.hasMoreAlbums.set(albums.next !== null);
    } catch (error) {
      this.error.set(errorMessage(error, 'Não foi possível carregar sua biblioteca.'));
    }
  }

  private loadLikedTotal(): Promise<void> {
    return this.append(this.api.getSavedTracks(1, 0), (page) => this.likedTotal.set(page.total));
  }

  reset(): void {
    this.loaded = false;
    this.likedTotal.set(null);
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
      this.error.set(errorMessage(error, 'Não foi possível carregar sua biblioteca.'));
    }
  }
}
