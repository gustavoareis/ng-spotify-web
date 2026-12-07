import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LibraryStore } from '../../core/library/library.store';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { SpotifyImage } from '../../core/spotify/spotify.models';
import { IconComponent } from '../../shared/components/icon.component';
import { LikedCoverComponent } from '../../shared/components/liked-cover.component';
import { artistNames, CoverPipe, songCount } from '../../shared/format.pipes';

interface LibraryRow {
  id: string;
  name: string;
  detail: string;
  uri?: string;
  images?: SpotifyImage[] | null;
  link: string[];
}

type Sort = 'recent' | 'alphabetical';

/** "Sua Biblioteca": covers only on medium screens, full rows from `lg`. */
@Component({
  selector: 'app-library-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, CoverPipe, IconComponent, LikedCoverComponent],
  host: { class: 'flex min-h-0 flex-col rounded-lg bg-surface md:w-[4.5rem] lg:w-72 xl:w-80' },
  template: `
    <div class="px-3 pt-3 lg:px-4">
      <a
        class="flex h-10 items-center gap-3 font-bold text-subdued transition-colors hover:text-white max-lg:justify-center"
        routerLink="/collection"
      >
        <app-icon name="library" class="size-6" />
        <span class="max-lg:sr-only">Sua Biblioteca</span>
      </a>
      <div class="mt-2 flex gap-2 max-lg:hidden" role="group" aria-label="Mostrar na biblioteca">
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
          Álbuns
        </button>
      </div>
    </div>

    <div class="mt-2 flex h-9 items-center justify-between gap-2 px-2 max-lg:hidden">
      @if (searching()) {
        <label
          class="flex h-8 min-w-0 flex-1 items-center gap-2 rounded bg-highlight px-2 text-subdued"
        >
          <app-icon name="search" class="size-4" />
          <span class="sr-only">Buscar em Sua Biblioteca</span>
          <input
            #filter
            class="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-subdued"
            type="search"
            placeholder="Buscar em Sua Biblioteca"
            [value]="query()"
            (input)="query.set(filter.value)"
            (keydown.escape)="closeSearch()"
            (blur)="!query() && closeSearch()"
          />
        </label>
      } @else {
        <button
          type="button"
          class="grid size-8 place-items-center rounded-full text-subdued transition-colors hover:bg-white/7 hover:text-white"
          aria-label="Buscar em Sua Biblioteca"
          (click)="openSearch()"
        >
          <app-icon name="search" class="size-4" />
        </button>
      }
      <button
        type="button"
        class="flex h-8 shrink-0 items-center gap-2 px-1 text-sm text-subdued transition-colors hover:text-white hover:scale-[1.04]"
        [attr.aria-label]="'Ordenar por: ' + sortLabel() + '. Selecione para mudar'"
        (click)="sort.set(sort() === 'recent' ? 'alphabetical' : 'recent')"
      >
        {{ sortLabel() }}
        <app-icon name="list" class="size-4" />
      </button>
    </div>

    <nav class="min-h-0 flex-1 overflow-y-auto px-2 pb-2" aria-label="Sua Biblioteca">
      <ul>
        @if (showLiked()) {
          <li>
            <a
              class="flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-white/7 max-lg:justify-center"
              routerLinkActive="bg-white/10!"
              routerLink="/collection/tracks"
              title="Músicas Curtidas"
            >
              <app-liked-cover class="size-12 shrink-0 rounded" iconClass="size-4" />
              <span class="min-w-0 flex-1 max-lg:sr-only">
                <span class="block truncate" [class.text-brand]="likedPlaying()"
                  >Músicas Curtidas</span
                >
                <span class="flex items-center gap-1 truncate text-sm text-subdued">
                  <app-icon name="pin" class="size-3 text-brand" />
                  <span class="sr-only">Fixada,</span>
                  Playlist
                  @if (library.likedTotal(); as total) {
                    • {{ songCount(total) }}
                  }
                </span>
              </span>
              @if (likedPlaying()) {
                <app-icon name="volume" class="size-4 text-brand max-lg:hidden" />
              }
            </a>
          </li>
        }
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
          } @else if (query()) {
            <li class="p-2 text-sm text-subdued max-lg:hidden">
              Nada na sua biblioteca corresponde a “{{ query() }}”.
            </li>
          } @else if (!showLiked()) {
            <li class="p-2 text-sm text-subdued max-lg:hidden">
              As playlists e os álbuns que você salvar vão aparecer aqui.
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
  protected readonly sort = signal<Sort>('recent');
  protected readonly searching = signal(false);
  protected readonly query = signal('');
  protected readonly skeletonRows = [1, 2, 3, 4, 5, 6];
  protected readonly songCount = songCount;
  private readonly filterInput = viewChild<ElementRef<HTMLInputElement>>('filter');

  protected readonly sortLabel = computed(() =>
    this.sort() === 'recent' ? 'Recentes' : 'Ordem alfabética',
  );

  /** Liked Songs is a playlist pinned on top, as in Spotify; hidden by the Albums filter. */
  protected readonly showLiked = computed(
    () =>
      this.view() !== 'albums' &&
      !!this.library.likedTotal() &&
      normalize('Músicas Curtidas').includes(normalize(this.query())),
  );

  /** Liked Songs plays as `spotify:user:<id>:collection`. */
  protected readonly likedPlaying = computed(
    () => !!this.player.nowPlaying()?.contextUri?.endsWith(':collection'),
  );

  protected readonly rows = computed<LibraryRow[]>(() => {
    const view = this.view();
    const playlists =
      view === 'albums'
        ? []
        : this.library.playlists().map((playlist) => ({
            id: playlist.id,
            name: playlist.name || 'Playlist sem título',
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
            detail: `Álbum • ${artistNames(album.artists)}`,
            uri: album.uri,
            images: album.images,
            link: ['/album', album.id],
          }));
    const query = normalize(this.query());
    const rows = [...playlists, ...albums].filter(
      (row) => !query || normalize(`${row.name} ${row.detail}`).includes(query),
    );
    return this.sort() === 'alphabetical'
      ? rows.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' }))
      : rows;
  });

  constructor() {
    void this.library.load();
  }

  /** Chips filter the list; pressing the active chip shows everything again. */
  protected toggle(view: 'playlists' | 'albums'): void {
    this.view.update((current) => (current === view ? null : view));
  }

  protected openSearch(): void {
    this.searching.set(true);
    // The input only exists after this change is rendered.
    setTimeout(() => this.filterInput()?.nativeElement.focus());
  }

  protected closeSearch(): void {
    this.query.set('');
    this.searching.set(false);
  }
}

/** Case- and accent-insensitive matching: "musica" finds "Música". */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}
