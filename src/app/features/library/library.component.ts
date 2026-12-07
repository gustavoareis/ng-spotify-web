import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { LibraryStore } from '../../core/library/library.store';
import { MediaCardComponent } from '../../shared/components/media-card.component';
import { ArtistNamesPipe } from '../../shared/format.pipes';

/** Full library grid. On wide screens the sidebar shows the same list. */
@Component({
  selector: 'app-library',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ArtistNamesPipe, MediaCardComponent],
  template: `
    <div class="page-x pt-6 pb-10">
      <h1 class="text-[2rem] font-extrabold tracking-tight">Sua Biblioteca</h1>

      <div class="mt-4 flex gap-2" role="group" aria-label="Mostrar">
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="view() === 'playlists'"
          (click)="view.set('playlists')"
        >
          Playlists
        </button>
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="view() === 'albums'"
          (click)="view.set('albums')"
        >
          Álbuns
        </button>
      </div>

      @if (library.error(); as message) {
        <p class="mt-6 text-subdued" role="alert">{{ message }}</p>
      }

      <ul class="mt-4 grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))]">
        @if (view() === 'playlists') {
          @for (playlist of library.playlists(); track playlist.id) {
            <li>
              <app-media-card
                [title]="playlist.name || 'Playlist sem título'"
                [subtitle]="'De ' + (playlist.owner?.display_name || 'Spotify')"
                [images]="playlist.images"
                [link]="['/playlist', playlist.id]"
                [playUri]="playlist.uri"
              />
            </li>
          } @empty {
            @if (!library.loading()) {
              <li class="col-span-full px-3 text-subdued">
                As playlists que você cria ou segue aparecem aqui.
              </li>
            }
          }
        } @else {
          @for (album of library.albums(); track album.id) {
            <li>
              <app-media-card
                [title]="album.name"
                [subtitle]="album.artists | artistNames"
                [images]="album.images"
                [link]="['/album', album.id]"
                [playUri]="album.uri"
              />
            </li>
          } @empty {
            @if (!library.loading()) {
              <li class="col-span-full px-3 text-subdued">
                Os álbuns que você salva aparecem aqui.
              </li>
            }
          }
        }
      </ul>

      @if (view() === 'playlists' ? library.hasMorePlaylists() : library.hasMoreAlbums()) {
        <button
          type="button"
          class="btn-outline mt-6"
          [disabled]="loadingMore()"
          (click)="loadMore()"
        >
          {{ loadingMore() ? 'Carregando…' : 'Mostrar mais' }}
        </button>
      }
    </div>
  `,
})
export class LibraryComponent {
  protected readonly library = inject(LibraryStore);
  protected readonly view = signal<'playlists' | 'albums'>('playlists');
  protected readonly loadingMore = signal(false);

  constructor() {
    void this.library.load();
  }

  protected async loadMore(): Promise<void> {
    this.loadingMore.set(true);
    try {
      await (this.view() === 'playlists'
        ? this.library.loadMorePlaylists()
        : this.library.loadMoreAlbums());
    } finally {
      this.loadingMore.set(false);
    }
  }
}
