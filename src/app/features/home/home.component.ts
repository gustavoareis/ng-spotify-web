import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LibraryStore } from '../../core/library/library.store';
import { SpotifyImage } from '../../core/spotify/spotify.models';
import { IconComponent } from '../../shared/components/icon.component';
import { MediaCardComponent } from '../../shared/components/media-card.component';
import { PlayButtonComponent } from '../../shared/components/play-button.component';
import { ArtistNamesPipe, CoverPipe } from '../../shared/format.pipes';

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
    <div class="page-x bg-linear-to-b from-white/8 to-transparent to-[20rem] pt-6 pb-10">
      <h1 class="text-[2rem] leading-tight font-extrabold tracking-tight">{{ greeting }}</h1>

      @if (library.error(); as message) {
        <p class="mt-6 text-subdued" role="alert">{{ message }}</p>
      }

      <ul class="mt-5 grid grid-cols-2 gap-2 xl:grid-cols-4">
        @for (item of quickItems(); track item.id) {
          <li
            class="group relative flex h-16 items-center gap-3 overflow-hidden rounded-md bg-white/7 pr-3 transition-colors hover:bg-white/15 focus-within:bg-white/15"
          >
            @if (item.images | cover: 64; as src) {
              <img
                class="size-16 shrink-0 object-cover shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
                [src]="src"
                alt=""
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
          @if (!library.loading()) {
            <li class="col-span-full text-subdued">
              Your library is empty.
              <a class="font-bold text-white underline" routerLink="/search">Search</a> for
              something to play.
            </li>
          }
        }
      </ul>

      @if (library.playlists().length) {
        <section class="@container mt-10" aria-labelledby="home-playlists">
          <div class="mb-1 flex items-baseline justify-between gap-4 px-3">
            <h2 id="home-playlists" class="text-2xl font-bold tracking-tight">Your playlists</h2>
            <a class="text-sm font-bold text-subdued hover:underline" routerLink="/collection"
              >Show all</a
            >
          </div>
          <ul class="shelf">
            @for (playlist of library.playlists().slice(0, 8); track playlist.id) {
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

      @if (library.albums().length) {
        <section class="@container mt-8" aria-labelledby="home-albums">
          <div class="mb-1 flex items-baseline justify-between gap-4 px-3">
            <h2 id="home-albums" class="text-2xl font-bold tracking-tight">Your albums</h2>
            <a class="text-sm font-bold text-subdued hover:underline" routerLink="/collection"
              >Show all</a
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
  protected readonly greeting = greetingFor(new Date().getHours());

  protected readonly quickItems = computed<QuickItem[]>(() =>
    [
      ...this.library.playlists().map((playlist) => ({
        id: playlist.id,
        name: playlist.name || 'Untitled playlist',
        uri: playlist.uri,
        images: playlist.images,
        link: ['/playlist', playlist.id],
      })),
      ...this.library.albums().map((album) => ({
        id: album.id,
        name: album.name,
        uri: album.uri,
        images: album.images,
        link: ['/album', album.id],
      })),
    ].slice(0, 8),
  );

  constructor() {
    void this.library.load();
  }
}

function greetingFor(hour: number): string {
  if (hour < 5 || hour >= 18) {
    return 'Good evening';
  }
  return hour < 12 ? 'Good morning' : 'Good afternoon';
}
