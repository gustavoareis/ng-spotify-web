import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  resource,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { RecentSearch, RecentSearchesStore } from '../../core/search/recent-searches.store';
import { SpotifyApiService } from '../../core/spotify/spotify-api.service';
import { SpotifyAlbum, SpotifyArtist, SpotifyPlaylist } from '../../core/spotify/spotify.models';
import { IconComponent } from '../../shared/components/icon.component';
import { MediaCardComponent } from '../../shared/components/media-card.component';
import { PlayButtonComponent } from '../../shared/components/play-button.component';
import { TrackListComponent } from '../../shared/components/track-list.component';
import { errorMessage } from '../../shared/error-message';
import { artistNames, ArtistNamesPipe, CoverPipe } from '../../shared/format.pipes';

type Filter = 'all' | 'tracks' | 'artists' | 'albums' | 'playlists';

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'Tudo' },
  { id: 'tracks', label: 'Músicas' },
  { id: 'artists', label: 'Artistas' },
  { id: 'albums', label: 'Álbuns' },
  { id: 'playlists', label: 'Playlists' },
];

/** Results for the query typed in the top bar (`/search?q=`). */
@Component({
  selector: 'app-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ArtistNamesPipe,
    CoverPipe,
    IconComponent,
    MediaCardComponent,
    PlayButtonComponent,
    TrackListComponent,
  ],
  template: `
    <div class="page-x pt-4 pb-10">
      @if (!query()) {
        <h1 class="sr-only">Buscar</h1>

        @if (recent.items().length) {
          <section class="@container pt-4" aria-labelledby="recent-searches">
            <div class="mb-1 flex items-baseline justify-between gap-4 px-3">
              <h2 id="recent-searches" class="text-2xl font-bold tracking-tight">
                Buscas recentes
              </h2>
              <button
                type="button"
                class="text-sm font-bold text-subdued hover:underline"
                (click)="recent.clear()"
              >
                Limpar buscas recentes
              </button>
            </div>
            <ul class="shelf">
              @for (item of recent.items(); track item.uri) {
                <li class="group/recent relative" (click)="recent.add(item)">
                  <app-media-card
                    [title]="item.title"
                    [subtitle]="item.subtitle"
                    [images]="item.images"
                    [link]="item.link"
                    [external]="item.round"
                    [playUri]="item.uri"
                    [round]="item.round"
                  />
                  <button
                    type="button"
                    class="absolute top-1 right-1 z-20 grid size-7 place-items-center rounded-full bg-black/70 text-subdued opacity-0 group-hover/recent:opacity-100 hover:text-white focus-visible:opacity-100"
                    [attr.aria-label]="'Remover ' + item.title + ' das buscas recentes'"
                    (click)="$event.stopPropagation(); recent.remove(item.uri)"
                  >
                    <app-icon name="close" class="size-4" />
                  </button>
                </li>
              }
            </ul>
          </section>
        }

        @if (categories.value()?.length) {
          <section class="pt-8" aria-labelledby="browse-all">
            <h2 id="browse-all" class="mb-4 text-2xl font-bold tracking-tight">Navegar por tudo</h2>
            <ul class="grid grid-cols-[repeat(auto-fill,minmax(10.5rem,1fr))] gap-4 lg:gap-6">
              @for (category of categories.value(); track category.id; let index = $index) {
                <li>
                  <a
                    class="relative block aspect-[16/10] overflow-hidden rounded-lg p-4"
                    [style.background-color]="tileColor(index)"
                    routerLink="/search"
                    [queryParams]="{ q: category.name }"
                  >
                    <span
                      class="relative z-10 line-clamp-2 text-xl font-bold tracking-tight break-words sm:text-2xl"
                      >{{ category.name }}</span
                    >
                    @if (category.icons | cover: 100; as src) {
                      <img
                        class="absolute -right-3 -bottom-1 size-[45%] rotate-25 rounded object-cover shadow-[0_2px_8px_rgb(0_0_0/0.3)]"
                        [src]="src"
                        alt=""
                        loading="lazy"
                      />
                    }
                  </a>
                </li>
              }
            </ul>
          </section>
        } @else if (!recent.items().length && !categories.isLoading()) {
          <p class="pt-6 text-2xl font-bold tracking-tight">Buscar no Spotify</p>
          <p class="mt-2 text-subdued">
            Digite na barra de busca para encontrar músicas, artistas, álbuns e playlists.
          </p>
        }
      } @else {
        <div
          class="sticky top-0 z-20 -mx-2 flex gap-2 bg-surface px-2 py-3"
          role="group"
          aria-label="Filtrar resultados"
        >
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

        @if (results.error(); as error) {
          <p class="mt-6 text-subdued" role="alert">{{ message(error) }}</p>
        } @else if (results.value(); as result) {
          @if (isEmpty()) {
            <div class="pt-16 text-center">
              <h1 class="text-2xl font-bold">Nenhum resultado encontrado para “{{ query() }}”</h1>
              <p class="mt-2 text-subdued">
                Verifique se as palavras estão escritas corretamente ou use menos palavras-chave ou
                palavras-chave diferentes.
              </p>
            </div>
          } @else {
            @switch (filter()) {
              @case ('all') {
                <div class="mt-2 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  @if (topResult(); as top) {
                    <section aria-labelledby="top-result">
                      <h2 id="top-result" class="mb-2 text-2xl font-bold tracking-tight">
                        Resultado principal
                      </h2>
                      <div
                        (click)="recent.add(top)"
                        class="group relative flex h-[calc(100%-2.75rem)] flex-col gap-5 rounded-lg bg-white/4 p-5 transition-colors hover:bg-white/10"
                      >
                        @if (top.images | cover: 160; as src) {
                          <img
                            class="size-24 object-cover shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
                            [class]="top.round ? 'rounded-full' : 'rounded-md'"
                            [src]="src"
                            alt=""
                          />
                        }
                        <div>
                          @if (top.round) {
                            <a
                              class="line-clamp-2 text-[2rem] leading-tight font-extrabold tracking-tight after:absolute after:inset-0"
                              [href]="top.link"
                              target="_blank"
                              rel="noopener"
                              >{{ top.title }}</a
                            >
                          } @else {
                            <a
                              class="line-clamp-2 text-[2rem] leading-tight font-extrabold tracking-tight after:absolute after:inset-0"
                              [routerLink]="top.link"
                              >{{ top.title }}</a
                            >
                          }
                          <p class="mt-1 text-sm text-subdued">{{ top.subtitle }}</p>
                        </div>
                        <app-play-button
                          class="absolute right-5 bottom-5 z-10 translate-y-2 opacity-0 transition group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
                          [uri]="top.uri"
                          [label]="top.title"
                        />
                      </div>
                    </section>
                  }
                  @if (result.tracks?.items?.length) {
                    <section aria-labelledby="top-songs">
                      <h2 id="top-songs" class="mb-2 text-2xl font-bold tracking-tight">Músicas</h2>
                      <app-track-list
                        [tracks]="result.tracks!.items.slice(0, 4)"
                        [showAlbum]="false"
                        [showHeader]="false"
                      />
                    </section>
                  }
                </div>

                @if (result.artists?.items?.length) {
                  <section class="@container mt-10" aria-labelledby="artists">
                    <h2 id="artists" class="mb-1 px-3 text-2xl font-bold tracking-tight">
                      Artistas
                    </h2>
                    <ul class="shelf">
                      @for (artist of result.artists!.items; track artist.id) {
                        <li (click)="recent.add(fromArtist(artist))">
                          <app-media-card
                            [title]="artist.name"
                            subtitle="Artista"
                            [images]="artist.images"
                            [link]="artistUrl(artist.id)"
                            [external]="true"
                            [playUri]="artist.uri"
                            [round]="true"
                          />
                        </li>
                      }
                    </ul>
                  </section>
                }
                @if (result.albums?.items?.length) {
                  <section class="@container mt-8" aria-labelledby="albums">
                    <h2 id="albums" class="mb-1 px-3 text-2xl font-bold tracking-tight">Álbuns</h2>
                    <ul class="shelf">
                      @for (album of result.albums!.items; track album.id) {
                        <li (click)="recent.add(fromAlbum(album))">
                          <app-media-card
                            [title]="album.name"
                            [subtitle]="
                              album.release_date.slice(0, 4) + ' • ' + (album.artists | artistNames)
                            "
                            [images]="album.images"
                            [link]="['/album', album.id]"
                            [playUri]="album.uri"
                          />
                        </li>
                      }
                    </ul>
                  </section>
                }
                @if (result.playlists?.items?.length) {
                  <section class="@container mt-8" aria-labelledby="playlists">
                    <h2 id="playlists" class="mb-1 px-3 text-2xl font-bold tracking-tight">
                      Playlists
                    </h2>
                    <ul class="shelf">
                      @for (playlist of result.playlists!.items; track playlist.id) {
                        <li (click)="recent.add(fromPlaylist(playlist))">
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
              }
              @case ('tracks') {
                <app-track-list class="mt-2 block" [tracks]="result.tracks?.items ?? []" />
              }
              @default {
                <ul class="mt-2 grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))]">
                  @for (card of cards(); track card.uri) {
                    <li (click)="recent.add(card)">
                      <app-media-card
                        [title]="card.title"
                        [subtitle]="card.subtitle"
                        [images]="card.images"
                        [link]="card.link"
                        [external]="card.round"
                        [playUri]="card.uri"
                        [round]="card.round"
                      />
                    </li>
                  } @empty {
                    <li class="col-span-full px-3 text-subdued">
                      Nada nesta categoria para “{{ query() }}”.
                    </li>
                  }
                </ul>
              }
            }
          }
        } @else {
          <p class="mt-6 text-subdued" role="status">Buscando…</p>
        }
      }
    </div>
  `,
})
export class SearchComponent {
  private readonly api = inject(SpotifyApiService);
  protected readonly recent = inject(RecentSearchesStore);

  /** Bound from the `q` query parameter. */
  readonly q = input<string>();

  protected readonly filters = FILTERS;
  protected readonly query = computed(() => this.q()?.trim() ?? '');
  protected readonly filter = linkedSignal<string, Filter>({
    source: this.query,
    computation: () => 'all',
  });

  protected readonly results = resource({
    params: () => this.query() || undefined,
    loader: ({ params }) => firstValueFrom(this.api.search(params)),
  });

  protected readonly isEmpty = computed(() => {
    const result = this.results.value();
    return !(
      result?.tracks?.items.length ||
      result?.artists?.items.length ||
      result?.albums?.items.length ||
      result?.playlists?.items.length
    );
  });

  protected readonly topResult = computed<RecentSearch | null>(() => {
    const result = this.results.value();
    const artist = result?.artists?.items[0];
    if (artist) {
      return fromArtist(artist);
    }
    const album = result?.albums?.items[0];
    return album
      ? { ...fromAlbum(album), subtitle: `Álbum • ${artistNames(album.artists)}` }
      : null;
  });

  /** Cards for the artist, album and playlist filters. */
  protected readonly cards = computed<RecentSearch[]>(() => {
    const result = this.results.value();
    switch (this.filter()) {
      case 'artists':
        return (result?.artists?.items ?? []).map(fromArtist);
      case 'albums':
        return (result?.albums?.items ?? []).map(fromAlbum);
      case 'playlists':
        return (result?.playlists?.items ?? []).map(fromPlaylist);
      default:
        return [];
    }
  });

  protected readonly message = (error: unknown) => errorMessage(error, 'A busca falhou.');
  protected readonly artistUrl = artistUrl;
  protected readonly fromArtist = fromArtist;
  protected readonly fromAlbum = fromAlbum;
  protected readonly fromPlaylist = fromPlaylist;

  /** Loaded once; if Spotify does not serve categories to this app, the section stays hidden. */
  protected readonly categories = resource({
    loader: () => firstValueFrom(this.api.getCategories()),
  });

  protected tileColor(index: number): string {
    return TILE_COLORS[index % TILE_COLORS.length];
  }
}

/** Saturated tile colours that keep white text readable, cycled across the categories. */
const TILE_COLORS = [
  '#dc148c',
  '#006450',
  '#8400e7',
  '#1e3264',
  '#e8115b',
  '#477d95',
  '#bc5900',
  '#148a08',
  '#503750',
  '#e91429',
  '#0d73ec',
  '#8d67ab',
];

/** Artist pages are not part of this app, so artists open on open.spotify.com. */
function artistUrl(id: string): string {
  return `https://open.spotify.com/artist/${encodeURIComponent(id)}`;
}

function fromArtist(artist: SpotifyArtist): RecentSearch {
  return {
    uri: artist.uri,
    title: artist.name,
    subtitle: 'Artista',
    images: artist.images ?? [],
    link: artistUrl(artist.id),
    round: true,
  };
}

function fromAlbum(album: SpotifyAlbum): RecentSearch {
  return {
    uri: album.uri,
    title: album.name,
    subtitle: `${album.release_date.slice(0, 4)} • ${artistNames(album.artists)}`,
    images: album.images ?? [],
    link: ['/album', album.id],
    round: false,
  };
}

function fromPlaylist(playlist: SpotifyPlaylist): RecentSearch {
  return {
    uri: playlist.uri ?? playlist.id,
    title: playlist.name || 'Playlist sem título',
    subtitle: `De ${playlist.owner?.display_name || 'Spotify'}`,
    images: playlist.images ?? [],
    link: ['/playlist', playlist.id],
    round: false,
  };
}
