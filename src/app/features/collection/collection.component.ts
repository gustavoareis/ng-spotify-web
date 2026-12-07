import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  linkedSignal,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { SpotifyApiService } from '../../core/spotify/spotify-api.service';
import { SpotifyImage, SpotifyPlaylistItem, SpotifyTrack } from '../../core/spotify/spotify.models';
import { LikedCoverComponent } from '../../shared/components/liked-cover.component';
import { PlayButtonComponent } from '../../shared/components/play-button.component';
import { SaveButtonComponent } from '../../shared/components/save-button.component';
import { SavedStore } from '../../core/library/saved.store';
import { TrackListComponent } from '../../shared/components/track-list.component';
import { dominantColor, FALLBACK_TINT } from '../../shared/dominant-color';
import { errorMessage } from '../../shared/error-message';
import { artistNames, CoverPipe, songCount, totalDuration } from '../../shared/format.pipes';

export type CollectionKind = 'album' | 'playlist' | 'liked';

/** The violet of the Liked Songs cover, for its page header. */
const LIKED_TINT = 'rgb(80 56 160)';

const ALBUM_TYPES: Record<string, string> = {
  album: 'Álbum',
  single: 'Single',
  compilation: 'Compilação',
};

interface Collection {
  uri?: string;
  /** Set when the "+" can save it: albums, and playlists the listener does not own. */
  saveUri?: string;
  type: string;
  title: string;
  description?: string | null;
  images?: SpotifyImage[] | null;
  byline: string;
  details: string[];
  tracks: SpotifyTrack[];
  nextOffset: number | null;
  tracksError: string | null;
}

const PAGE_SIZE = 50;

/** Album and playlist pages: tinted header, big play button and the track table. */
@Component({
  selector: 'app-collection',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CoverPipe,
    LikedCoverComponent,
    PlayButtonComponent,
    SaveButtonComponent,
    TrackListComponent,
  ],
  template: `
    @if (collection.error(); as error) {
      <p class="page-x pt-10 text-subdued" role="alert">{{ message(error) }}</p>
    } @else if (collection.value(); as item) {
      <div [style.--tint]="tint()">
        <!-- Takes no room (-mb-16): it only shows once the big play button scrolls away. -->
        <div
          class="collection-bar page-x sticky top-0 z-30 -mb-16 flex h-16 items-center gap-3 transition-[opacity,visibility] duration-300"
          [class]="pinned() ? 'visible opacity-100' : 'invisible opacity-0'"
        >
          @if (item.uri) {
            <app-play-button class="scale-[0.85]" [uri]="item.uri" [label]="item.title" />
          }
          <p class="truncate text-2xl font-bold tracking-tight" aria-hidden="true">
            {{ item.title }}
          </p>
        </div>
        <header
          class="collection-header page-x flex flex-col gap-6 pt-16 pb-6 sm:flex-row sm:items-end"
        >
          @if (kind() === 'liked') {
            <app-liked-cover
              class="size-48 shrink-0 self-center rounded-md shadow-[0_4px_60px_rgb(0_0_0/0.5)] sm:size-58 sm:self-end"
            />
          } @else if (item.images | cover: 300; as src) {
            <img
              class="size-48 self-center rounded-md object-cover shadow-[0_4px_60px_rgb(0_0_0/0.5)] sm:size-58 sm:self-end"
              [attr.crossorigin]="corsCover() ? 'anonymous' : null"
              [src]="src"
              alt=""
              (load)="tint.set(sample($event))"
              (error)="corsCover.set(false)"
            />
          } @else {
            <div class="size-48 shrink-0 self-center rounded-md bg-highlight sm:size-58"></div>
          }
          <div class="min-w-0">
            <p class="text-sm font-medium">{{ item.type }}</p>
            <h1
              class="mt-1 mb-3 font-extrabold tracking-tighter text-balance"
              [class]="
                item.title.length > 32
                  ? 'text-[clamp(2rem,4vw,3.5rem)] leading-tight'
                  : 'text-[clamp(2.5rem,7vw,6rem)] leading-none'
              "
            >
              {{ item.title }}
            </h1>
            @if (item.description) {
              <p
                class="description mb-2 line-clamp-2 text-sm text-white/70"
                [innerHTML]="item.description"
              ></p>
            }
            <p class="flex flex-wrap items-center text-sm">
              <span class="font-bold">{{ item.byline }}</span>
              @for (detail of item.details; track detail) {
                <span class="text-white/70 before:mx-1 before:content-['•']">{{ detail }}</span>
              }
            </p>
          </div>
        </header>

        <section class="collection-body page-x pt-6 pb-10">
          <div #hero class="flex min-h-14 items-center gap-6">
            @if (item.uri) {
              <app-play-button size="lg" [uri]="item.uri" [label]="item.title" />
            }
            @if (item.saveUri; as uri) {
              <app-save-button class="size-8" [uri]="uri" />
            }
          </div>
          <div class="mt-6">
            @if (item.tracksError) {
              <p class="text-subdued" role="status">{{ item.tracksError }}</p>
            } @else {
              <app-track-list
                [tracks]="tracks()"
                [contextUri]="item.uri"
                [showCover]="kind() !== 'album'"
                [showAlbum]="kind() !== 'album'"
              />
              @if (nextOffset() !== null) {
                <button
                  type="button"
                  class="btn-outline mt-6"
                  [disabled]="loadingMore()"
                  (click)="loadMore()"
                >
                  {{ loadingMore() ? 'Carregando…' : 'Mostrar mais músicas' }}
                </button>
              }
            }
          </div>
        </section>
      </div>
    } @else {
      <div class="page-x pt-16" role="status">
        <span class="sr-only">Carregando…</span>
        <div class="flex items-end gap-6">
          <div class="size-48 animate-pulse rounded-md bg-elevated sm:size-58"></div>
          <div class="h-16 w-1/2 animate-pulse rounded bg-elevated"></div>
        </div>
      </div>
    }
  `,
})
export class CollectionComponent {
  private readonly api = inject(SpotifyApiService);
  private readonly saved = inject(SavedStore);

  /**
   * Bound from the route: `/album/:id` or `/playlist/:id`, with `kind` in the route data.
   * Liked Songs (`/collection/tracks`) has no id.
   */
  readonly id = input('');
  readonly kind = input.required<CollectionKind>();

  protected readonly collection = resource({
    params: () => ({ id: this.id(), kind: this.kind() }),
    loader: ({ params }) => {
      switch (params.kind) {
        case 'album':
          return this.loadAlbum(params.id);
        case 'liked':
          return this.loadLiked();
        default:
          return this.loadPlaylist(params.id);
      }
    },
  });

  protected readonly tracks = linkedSignal(() => this.collection.value()?.tracks ?? []);
  protected readonly nextOffset = linkedSignal(() => this.collection.value()?.nextOffset ?? null);
  protected readonly tint = linkedSignal<string>(() => {
    this.id();
    return this.kind() === 'liked' ? LIKED_TINT : FALLBACK_TINT;
  });
  protected readonly corsCover = linkedSignal({ source: this.id, computation: () => true });
  protected readonly loadingMore = signal(false);
  /** True once the big play button has scrolled out of view: shows the sticky bar. */
  protected readonly pinned = signal(false);
  private readonly hero = viewChild<ElementRef<HTMLElement>>('hero');

  protected readonly message = (error: unknown) =>
    errorMessage(error, 'Não foi possível carregar esta página.');
  protected readonly sample = (event: Event) => dominantColor(event.target as HTMLImageElement);

  constructor() {
    effect(() => void this.saved.check([this.collection.value()?.saveUri]));

    effect((onCleanup) => {
      const hero = this.hero()?.nativeElement;
      this.pinned.set(false);
      if (!hero || typeof IntersectionObserver === 'undefined') {
        return;
      }
      // Only "scrolled past" counts: the button being below the fold on a short window does not.
      const observer = new IntersectionObserver(([entry]) =>
        this.pinned.set(
          !entry.isIntersecting && entry.boundingClientRect.top < window.innerHeight / 2,
        ),
      );
      observer.observe(hero);
      onCleanup(() => observer.disconnect());
    });
  }

  protected async loadMore(): Promise<void> {
    const offset = this.nextOffset();
    const id = this.id();
    if (offset === null || this.loadingMore()) {
      return;
    }
    this.loadingMore.set(true);
    try {
      const kind = this.kind();
      const page =
        kind === 'album'
          ? await this.albumTracks(id, offset)
          : kind === 'liked'
            ? await this.likedTracks(offset)
            : await this.playlistTracks(id, offset);
      if (id === this.id() && kind === this.kind()) {
        this.tracks.update((tracks) => [...tracks, ...page.tracks]);
        this.nextOffset.set(page.nextOffset);
      }
    } finally {
      this.loadingMore.set(false);
    }
  }

  private async loadAlbum(id: string): Promise<Collection> {
    const [album, page] = await Promise.all([
      firstValueFrom(this.api.getAlbum(id)),
      this.albumTracks(id, 0),
    ]);
    // Spotify adds the album's length once every song is known: "12 músicas, 45 min 3 s".
    const length =
      page.nextOffset === null
        ? `, ${totalDuration(page.tracks.reduce((sum, track) => sum + track.duration_ms, 0))}`
        : '';
    return {
      uri: album.uri,
      saveUri: album.uri,
      type: ALBUM_TYPES[album.album_type] ?? 'Álbum',
      title: album.name,
      images: album.images,
      byline: artistNames(album.artists),
      details: [album.release_date.slice(0, 4), songCount(album.total_tracks) + length],
      tracksError: null,
      ...page,
    };
  }

  private async loadPlaylist(id: string): Promise<Collection> {
    const [playlist, profile] = await Promise.all([
      firstValueFrom(this.api.getPlaylist(id)),
      firstValueFrom(this.api.getCurrentProfile()),
    ]);
    const header = {
      uri: playlist.uri,
      saveUri: playlist.owner?.id === profile.id ? undefined : playlist.uri,
      type: 'Playlist',
      title: playlist.name || 'Playlist sem título',
      description: playlist.description,
      images: playlist.images,
      byline: playlist.owner?.display_name || 'Spotify',
    };
    try {
      const page = await this.playlistTracks(id, 0);
      return { ...header, details: [songCount(page.total)], tracksError: null, ...page };
    } catch (error) {
      const forbidden =
        error instanceof HttpErrorResponse && error.status === HttpStatusCode.Forbidden;
      return {
        ...header,
        details: [],
        tracks: [],
        nextOffset: null,
        tracksError: forbidden
          ? 'O Spotify só mostra as músicas de playlists que você criou ou em que colabora. Você ainda pode tocá-la.'
          : errorMessage(error, 'Não foi possível carregar as músicas.'),
      };
    }
  }

  private async loadLiked(): Promise<Collection> {
    const [profile, page] = await Promise.all([
      firstValueFrom(this.api.getCurrentProfile()),
      this.likedTracks(0),
    ]);
    return {
      uri: `spotify:user:${profile.id}:collection`,
      type: 'Playlist',
      title: 'Músicas Curtidas',
      byline: profile.display_name || profile.id,
      details: [songCount(page.total)],
      tracksError: null,
      ...page,
    };
  }

  private async likedTracks(offset: number) {
    const page = await firstValueFrom(this.api.getSavedTracks(PAGE_SIZE, offset));
    return {
      tracks: page.items.map((saved) => saved.track).filter(Boolean),
      nextOffset: nextOffset(page.next, offset),
      total: page.total,
    };
  }

  private async albumTracks(id: string, offset: number) {
    const page = await firstValueFrom(this.api.getAlbumTracks(id, PAGE_SIZE, offset));
    return { tracks: page.items, nextOffset: nextOffset(page.next, offset), total: page.total };
  }

  private async playlistTracks(id: string, offset: number) {
    const page = await firstValueFrom(this.api.getPlaylistItems(id, PAGE_SIZE, offset));
    return {
      tracks: page.items.flatMap(toTrack),
      nextOffset: nextOffset(page.next, offset),
      total: page.total,
    };
  }
}

function toTrack({ item }: SpotifyPlaylistItem): SpotifyTrack[] {
  return item && item.type !== 'episode' ? [item] : [];
}

function nextOffset(next: string | null, offset: number): number | null {
  return next ? offset + PAGE_SIZE : null;
}
