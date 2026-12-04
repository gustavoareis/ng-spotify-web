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
import { SpotifyApiService } from '../../core/spotify/spotify-api.service';
import { SpotifyImage } from '../../core/spotify/spotify.models';
import { MediaCardComponent } from '../../shared/components/media-card.component';
import { PlayButtonComponent } from '../../shared/components/play-button.component';
import { TrackListComponent } from '../../shared/components/track-list.component';
import { errorMessage } from '../../shared/error-message';
import { artistNames, ArtistNamesPipe, CoverPipe } from '../../shared/format.pipes';

type Filter = 'all' | 'tracks' | 'artists' | 'albums' | 'playlists';

const FILTERS: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'tracks', label: 'Songs' },
  { id: 'artists', label: 'Artists' },
  { id: 'albums', label: 'Albums' },
  { id: 'playlists', label: 'Playlists' },
];

interface TopResult {
  name: string;
  type: string;
  uri: string;
  images?: SpotifyImage[];
  link: string | string[];
  round: boolean;
}

/** Results for the query typed in the top bar (`/search?q=`). */
@Component({
  selector: 'app-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ArtistNamesPipe,
    CoverPipe,
    MediaCardComponent,
    PlayButtonComponent,
    TrackListComponent,
  ],
  template: `
    <div class="page-x pt-4 pb-10">
      @if (!query()) {
        <h1 class="pt-6 text-2xl font-bold tracking-tight">Search Spotify</h1>
        <p class="mt-2 text-subdued">
          Type in the search bar to find songs, artists, albums and playlists.
        </p>
      } @else {
        <div
          class="sticky top-0 z-20 -mx-2 flex gap-2 bg-surface px-2 py-3"
          role="group"
          aria-label="Filter results"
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
              <h1 class="text-2xl font-bold">No results found for “{{ query() }}”</h1>
              <p class="mt-2 text-subdued">Check the spelling, or try fewer or different words.</p>
            </div>
          } @else {
            @switch (filter()) {
              @case ('all') {
                <div class="mt-2 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
                  @if (topResult(); as top) {
                    <section aria-labelledby="top-result">
                      <h2 id="top-result" class="mb-2 text-2xl font-bold tracking-tight">
                        Top result
                      </h2>
                      <div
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
                              >{{ top.name }}</a
                            >
                          } @else {
                            <a
                              class="line-clamp-2 text-[2rem] leading-tight font-extrabold tracking-tight after:absolute after:inset-0"
                              [routerLink]="top.link"
                              >{{ top.name }}</a
                            >
                          }
                          <p class="mt-1 text-sm text-subdued">{{ top.type }}</p>
                        </div>
                        <app-play-button
                          class="absolute right-5 bottom-5 z-10 translate-y-2 opacity-0 transition group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
                          [uri]="top.uri"
                          [label]="top.name"
                        />
                      </div>
                    </section>
                  }
                  @if (result.tracks?.items?.length) {
                    <section aria-labelledby="top-songs">
                      <h2 id="top-songs" class="mb-2 text-2xl font-bold tracking-tight">Songs</h2>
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
                      Artists
                    </h2>
                    <ul class="shelf">
                      @for (artist of result.artists!.items; track artist.id) {
                        <li>
                          <app-media-card
                            [title]="artist.name"
                            subtitle="Artist"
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
                    <h2 id="albums" class="mb-1 px-3 text-2xl font-bold tracking-tight">Albums</h2>
                    <ul class="shelf">
                      @for (album of result.albums!.items; track album.id) {
                        <li>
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
                        <li>
                          <app-media-card
                            [title]="playlist.name || 'Untitled playlist'"
                            [subtitle]="'By ' + (playlist.owner?.display_name || 'Spotify')"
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
                    <li>
                      <app-media-card
                        [title]="card.title"
                        [subtitle]="card.subtitle"
                        [images]="card.images"
                        [link]="card.link"
                        [external]="card.external"
                        [playUri]="card.uri"
                        [round]="card.external"
                      />
                    </li>
                  } @empty {
                    <li class="col-span-full px-3 text-subdued">
                      Nothing in this category for “{{ query() }}”.
                    </li>
                  }
                </ul>
              }
            }
          }
        } @else {
          <p class="mt-6 text-subdued" role="status">Searching…</p>
        }
      }
    </div>
  `,
})
export class SearchComponent {
  private readonly api = inject(SpotifyApiService);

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

  protected readonly topResult = computed<TopResult | null>(() => {
    const result = this.results.value();
    const artist = result?.artists?.items[0];
    if (artist) {
      return {
        name: artist.name,
        type: 'Artist',
        uri: artist.uri,
        images: artist.images,
        link: this.artistUrl(artist.id),
        round: true,
      };
    }
    const album = result?.albums?.items[0];
    return album
      ? {
          name: album.name,
          type: `Album • ${artistNames(album.artists)}`,
          uri: album.uri,
          images: album.images,
          link: ['/album', album.id],
          round: false,
        }
      : null;
  });

  /** Cards for the artist, album and playlist filters. */
  protected readonly cards = computed(() => {
    const result = this.results.value();
    switch (this.filter()) {
      case 'artists':
        return (result?.artists?.items ?? []).map((artist) => ({
          title: artist.name,
          subtitle: 'Artist',
          images: artist.images,
          link: this.artistUrl(artist.id),
          external: true,
          uri: artist.uri,
        }));
      case 'albums':
        return (result?.albums?.items ?? []).map((album) => ({
          title: album.name,
          subtitle: `${album.release_date.slice(0, 4)} • ${artistNames(album.artists)}`,
          images: album.images,
          link: ['/album', album.id],
          external: false,
          uri: album.uri,
        }));
      case 'playlists':
        return (result?.playlists?.items ?? []).map((playlist) => ({
          title: playlist.name || 'Untitled playlist',
          subtitle: `By ${playlist.owner?.display_name || 'Spotify'}`,
          images: playlist.images,
          link: ['/playlist', playlist.id],
          external: false,
          uri: playlist.uri ?? playlist.id,
        }));
      default:
        return [];
    }
  });

  protected readonly message = (error: unknown) => errorMessage(error, 'Search failed.');

  /** Artist pages are not part of this app, so artists open on open.spotify.com. */
  protected artistUrl(id: string): string {
    return `https://open.spotify.com/artist/${encodeURIComponent(id)}`;
  }
}
