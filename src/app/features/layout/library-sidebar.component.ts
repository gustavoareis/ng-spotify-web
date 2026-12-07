import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LibraryStore } from '../../core/library/library.store';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { SpotifyImage } from '../../core/spotify/spotify.models';
import { IconComponent } from '../../shared/components/icon.component';
import { artistNames, CoverPipe } from '../../shared/format.pipes';

interface LibraryRow {
  id: string;
  name: string;
  detail: string;
  uri?: string;
  images?: SpotifyImage[] | null;
  link: string[];
}

/** "Your Library" panel: covers only on medium screens, full rows from `lg`. */
@Component({
  selector: 'app-library-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, CoverPipe, IconComponent],
  host: { class: 'flex min-h-0 flex-col rounded-lg bg-surface md:w-[4.5rem] lg:w-72 xl:w-80' },
  template: `
    <div class="px-3 pt-3 lg:px-4">
      <a
        class="flex h-10 items-center gap-3 font-bold text-subdued transition-colors hover:text-white max-lg:justify-center"
        routerLink="/collection"
      >
        <app-icon name="library" class="size-6" />
        <span class="max-lg:sr-only">Your Library</span>
      </a>
      <div class="mt-2 flex gap-2 max-lg:hidden" role="group" aria-label="Show in library">
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="view() === 'playlists'"
          (click)="toggle('playlists')"
        >
          Playlists
        </button>
        <button
          type="button"
          class="chip"
          [attr.aria-pressed]="view() === 'albums'"
          (click)="toggle('albums')"
        >
          Albums
        </button>
      </div>
    </div>

    <nav class="mt-2 min-h-0 flex-1 overflow-y-auto px-2 pb-2" aria-label="Your Library">
      <ul>
        @for (row of rows(); track row.link.join('/')) {
          @let playing = player.isPlayingContext(row.uri);
          <li>
            <a
              class="flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-white/7 max-lg:justify-center"
              routerLinkActive="bg-white/10!"
              [routerLink]="row.link"
              [attr.title]="row.name"
            >
              @if (row.images | cover: 64; as src) {
                <img
                  class="size-12 shrink-0 rounded object-cover"
                  [src]="src"
                  alt=""
                  loading="lazy"
                />
              } @else {
                <span
                  class="grid size-12 shrink-0 place-items-center rounded bg-highlight text-subdued"
                >
                  <app-icon name="music" class="size-5" />
                </span>
              }
              <span class="min-w-0 flex-1 max-lg:sr-only">
                <span class="block truncate" [class.text-brand]="playing">{{ row.name }}</span>
                <span class="block truncate text-sm text-subdued">{{ row.detail }}</span>
              </span>
              @if (playing) {
                <app-icon name="volume" class="size-4 text-brand max-lg:hidden" />
              }
            </a>
          </li>
        } @empty {
          @if (library.loading()) {
            @for (slot of skeletonRows; track slot) {
              <li class="flex items-center gap-3 p-2 max-lg:justify-center" aria-hidden="true">
                <span class="size-12 shrink-0 animate-pulse rounded bg-highlight"></span>
                <span class="flex-1 space-y-2 max-lg:hidden">
                  <span class="block h-3.5 w-3/4 animate-pulse rounded-full bg-highlight"></span>
                  <span class="block h-3 w-1/2 animate-pulse rounded-full bg-highlight"></span>
                </span>
              </li>
            }
          } @else {
            <li class="p-2 text-sm text-subdued max-lg:hidden">
              Playlists and albums you save show up here.
            </li>
          }
        }
      </ul>
    </nav>
  `,
})
export class LibrarySidebarComponent {
  protected readonly library = inject(LibraryStore);
  protected readonly player = inject(SpotifyPlayerService);
  protected readonly view = signal<'playlists' | 'albums' | null>(null);
  protected readonly skeletonRows = [1, 2, 3, 4, 5, 6];

  protected readonly rows = computed<LibraryRow[]>(() => {
    const view = this.view();
    const playlists =
      view === 'albums'
        ? []
        : this.library.playlists().map((playlist) => ({
            id: playlist.id,
            name: playlist.name || 'Untitled playlist',
            detail: `Playlist • ${playlist.owner?.display_name || 'Spotify'}`,
            uri: playlist.uri,
            images: playlist.images,
            link: ['/playlist', playlist.id],
          }));
    const albums =
      view === 'playlists'
        ? []
        : this.library.albums().map((album) => ({
            id: album.id,
            name: album.name,
            detail: `Album • ${artistNames(album.artists)}`,
            uri: album.uri,
            images: album.images,
            link: ['/album', album.id],
          }));
    return [...playlists, ...albums];
  });

  constructor() {
    void this.library.load();
  }

  /** Chips filter the list; pressing the active chip shows everything again. */
  protected toggle(view: 'playlists' | 'albums'): void {
    this.view.update((current) => (current === view ? null : view));
  }
}
