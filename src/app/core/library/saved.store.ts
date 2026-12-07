import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { errorMessage } from '../../shared/error-message';
import { ToastService } from '../../shared/toast.service';
import { SpotifyApiService } from '../spotify/spotify-api.service';
import { LibraryStore } from './library.store';

/** Spotify checks and saves at most 40 URIs per request. */
const BATCH_SIZE = 40;

/**
 * Whether tracks, albums and playlists are in the listener's library, shared by every heart and
 * "+" button so they all agree. Unknown URIs read as `undefined` until `check` asks Spotify.
 */
@Injectable({ providedIn: 'root' })
export class SavedStore {
  private readonly api = inject(SpotifyApiService);
  private readonly library = inject(LibraryStore);
  private readonly toast = inject(ToastService);
  private readonly pending = new Set<string>();
  private readonly saved = signal<ReadonlyMap<string, boolean>>(new Map());

  isSaved(uri: string | null | undefined): boolean | undefined {
    return uri ? this.saved().get(uri) : undefined;
  }

  /** Asks Spotify about the URIs not known yet; failures leave them unknown. */
  async check(uris: ReadonlyArray<string | null | undefined>): Promise<void> {
    const unknown = [
      ...new Set(uris.filter((uri): uri is string => !!uri && !uri.startsWith('spotify:local:'))),
    ].filter((uri) => !this.saved().has(uri) && !this.pending.has(uri));
    unknown.forEach((uri) => this.pending.add(uri));
    try {
      for (let start = 0; start < unknown.length; start += BATCH_SIZE) {
        const batch = unknown.slice(start, start + BATCH_SIZE);
        const answers = await firstValueFrom(this.api.checkLibrary(batch));
        this.update(batch.map((uri, index) => [uri, !!answers[index]]));
      }
    } catch {
      // The buttons simply show "not saved"; saving still works.
    } finally {
      unknown.forEach((uri) => this.pending.delete(uri));
    }
  }

  /** Saves or removes, updating every button at once and undoing it if Spotify refuses. */
  async toggle(uri: string): Promise<void> {
    const wasSaved = !!this.isSaved(uri);
    const isTrack = uri.startsWith('spotify:track:');
    this.update([[uri, !wasSaved]]);
    try {
      await firstValueFrom(
        wasSaved ? this.api.removeFromLibrary([uri]) : this.api.saveToLibrary([uri]),
        { defaultValue: undefined },
      );
    } catch (error) {
      this.update([[uri, wasSaved]]);
      this.toast.show(errorMessage(error, 'Não foi possível atualizar sua biblioteca.'));
      return;
    }
    if (isTrack) {
      this.library.likedTotal.update((total) => (total ?? 0) + (wasSaved ? -1 : 1));
      this.toast.show(wasSaved ? 'Removido de Músicas Curtidas' : 'Adicionado a Músicas Curtidas');
    } else {
      void this.library.reload();
      this.toast.show(wasSaved ? 'Removido de Sua Biblioteca' : 'Adicionado a Sua Biblioteca');
    }
  }

  reset(): void {
    this.saved.set(new Map());
  }

  private update(entries: Array<[string, boolean]>): void {
    this.saved.update((current) => new Map([...current, ...entries]));
  }
}
