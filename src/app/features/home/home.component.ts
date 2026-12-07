import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LibraryStore } from '../../core/library/library.store';
import { SpotifyImage } from '../../core/spotify/spotify.models';
import { IconComponent } from '../../shared/components/icon.component';
import { MediaCardComponent } from '../../shared/components/media-card.component';
import { PlayButtonComponent } from '../../shared/components/play-button.component';
import { dominantColor, FALLBACK_TINT } from '../../shared/dominant-color';
import { ArtistNamesPipe, CoverPipe } from '../../shared/format.pipes';

type HomeFilter = 'all' | 'playlists' | 'albums';

const FILTERS: Array<{ id: HomeFilter; label: string }> = [
  { id: 'all', label: 'Tudo' },
  { id: 'playlists', label: 'Playlists' },
  { id: 'albums', label: 'Álbuns' },
];

interface QuickItem {
  id: string;
  name: string;
  uri?: string;
  images?: SpotifyImage[] | null;
  link: string[];
}

@Component({
  selector: 'app-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ArtistNamesPipe,
    CoverPipe,
    IconComponent,
    MediaCardComponent,
    PlayButtonComponent,
  ],
  template: `
    <div class="page-x relative isolate pt-6 pb-10">
      <div class="home-tint" [style.background-color]="tint()" aria-hidden="true"></div>
      <h1 class="sr-only">Início</h1>
      <div class="flex gap-2" role="group" aria-label="Mostrar na página inicial">
        @for (option of filters; track option.id) {
          <button
            type="button"
            class="chip"
            [attr.aria-pressed]="filter() === option.id"
            (click)="filter.set(option.id)"
          >
            {{ option.label }}
          </button>
        }
      </div>

      @if (library.error(); as message) {
        <p class="mt-6 text-subdued" role="alert">{{ message }}</p>
      }

      <ul class="mt-6 grid grid-cols-2 gap-2 xl:grid-cols-4">
        @for (item of quickItems(); track item.id) {
          <li
            (mouseenter)="active.set(item.id)"
            (mouseleave)="active.set(null)"
            (focusin)="active.set(item.id)"
            (focusout)="active.set(null)"
            class="group relative flex h-16 items-center gap-3 overflow-hidden rounded-md bg-white/7 pr-3 transition-colors hover:bg-white/15 focus-within:bg-white/15"
          >
            @if (item.images | cover: 64; as src) {
              <img
                class="size-16 shrink-0 object-cover shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
                [attr.crossorigin]="noCors().has(item.id) ? null : 'anonymous'"
                [src]="src"
                alt=""
                (load)="sample(item.id, $event)"
                (error)="dropCors(item.id)"
              />
            } @else {
              <span class="grid size-16 shrink-0 place-items-center bg-highlight text-subdued">
                <app-icon name="music" class="size-6" />
              </span>
            }
            <a
              class="min-w-0 flex-1 truncate font-bold after:absolute after:inset-0"
              [routerLink]="item.link"
            >
              {{ item.name }}
            </a>
            @if (item.uri) {
              <app-play-button
                class="absolute right-2 z-10 scale-[0.8] opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100"
                [uri]="item.uri"
                [label]="item.name"
              />
            }
          </li>
        } @empty {
          @if (library.loading()) {
            @for (slot of skeletonTiles; track slot) {
              <li class="h-16 animate-pulse rounded-md bg-white/7" aria-hidden="true"></li>
            }
          } @else {
            <li class="col-span-full text-subdued">
              Sua biblioteca está vazia.
              <a class="font-bold text-white underline" routerLink="/search">Busque</a> algo para
              ouvir.
            </li>
          }
        }
      </ul>

      @if (library.loading() && !library.playlists().length) {
        <div class="@container mt-10" role="status">
          <span class="sr-only">Carregando sua biblioteca…</span>
          <div class="mx-3 mb-4 h-7 w-48 animate-pulse rounded-full bg-elevated"></div>
          <div class="shelf" aria-hidden="true">
            @for (slot of skeletonCards; track slot) {
              <div class="p-3">
                <div class="aspect-square w-full animate-pulse rounded-md bg-elevated"></div>
                <div class="mt-3 h-4 w-3/4 animate-pulse rounded-full bg-elevated"></div>
                <div class="mt-2 h-3 w-1/2 animate-pulse rounded-full bg-elevated"></div>
              </div>
            }
          </div>
        </div>
      }

      @if (filter() !== 'albums' && library.playlists().length) {
        <section class="@container mt-10" aria-labelledby="home-playlists">
          <div class="mb-1 flex items-baseline justify-between gap-4 px-3">
            <h2 id="home-playlists" class="text-2xl font-bold tracking-tight">Suas playlists</h2>
            <a class="text-sm font-bold text-subdued hover:underline" routerLink="/collection"
              >Mostrar tudo</a
            >
          </div>
          <ul class="shelf">
            @for (playlist of library.playlists().slice(0, 8); track playlist.id) {
              <li>
                <app-media-card
                  [title]="playlist.name || 'Playlist sem título'"
                  [subtitle]="'De ' + (playlist.owner?.display_name || 'Spotify')"
                  [images]="playlist.images"
                  [link]="['/playlist', playlist.id]"
                  [playUri]="playlist.uri"
                />
              </li>
            }
          </ul>
        </section>
      }

      @if (filter() !== 'playlists' && library.albums().length) {
        <section class="@container mt-8" aria-labelledby="home-albums">
          <div class="mb-1 flex items-baseline justify-between gap-4 px-3">
            <h2 id="home-albums" class="text-2xl font-bold tracking-tight">Seus álbuns</h2>
            <a class="text-sm font-bold text-subdued hover:underline" routerLink="/collection"
              >Mostrar tudo</a
            >
          </div>
          <ul class="shelf">
            @for (album of library.albums().slice(0, 8); track album.id) {
              <li>
                <app-media-card
                  [title]="album.name"
                  [subtitle]="album.artists | artistNames"
                  [images]="album.images"
                  [link]="['/album', album.id]"
                  [playUri]="album.uri"
                />
              </li>
            }
          </ul>
        </section>
      }
    </div>
  `,
})
export class HomeComponent {
  protected readonly library = inject(LibraryStore);
  protected readonly filters = FILTERS;
  protected readonly filter = signal<HomeFilter>('all');
  protected readonly skeletonTiles = [1, 2, 3, 4, 5, 6, 7, 8];
  protected readonly skeletonCards = [1, 2, 3, 4, 5, 6, 7];

  /** The shortcut under the pointer or focus; the header takes its cover colour. */
  protected readonly active = signal<string | null>(null);
  /** Covers whose host refused CORS: shown without `crossorigin`, so they cannot be sampled. */
  protected readonly noCors = signal<ReadonlySet<string>>(new Set());
  private readonly colors = signal<Readonly<Record<string, string>>>({});

  protected readonly quickItems = computed<QuickItem[]>(() =>
    [
      ...(this.filter() === 'albums' ? [] : this.library.playlists()).map((playlist) => ({
        id: playlist.id,
        name: playlist.name || 'Playlist sem título',
        uri: playlist.uri,
        images: playlist.images,
        link: ['/playlist', playlist.id],
      })),
      ...(this.filter() === 'playlists' ? [] : this.library.albums()).map((album) => ({
        id: album.id,
        name: album.name,
        uri: album.uri,
        images: album.images,
        link: ['/album', album.id],
      })),
    ].slice(0, 8),
  );

  /** At rest the header uses the first shortcut's colour, like Spotify's home. */
  protected readonly tint = computed(() => {
    const id = this.active() ?? this.quickItems()[0]?.id;
    return (id && this.colors()[id]) || FALLBACK_TINT;
  });

  constructor() {
    void this.library.load();
  }

  protected sample(id: string, event: Event): void {
    if (this.noCors().has(id)) {
      return;
    }
    const color = dominantColor(event.target as HTMLImageElement);
    this.colors.update((colors) => ({ ...colors, [id]: color }));
  }

  protected dropCors(id: string): void {
    if (!this.noCors().has(id)) {
      this.noCors.update((ids) => new Set(ids).add(id));
    }
  }
}
