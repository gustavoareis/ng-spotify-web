import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { SpotifyTrack } from '../../core/spotify/spotify.models';
import { ArtistNamesPipe, CoverPipe, DurationPipe } from '../format.pipes';
import { IconComponent } from './icon.component';

/**
 * Track table. With a `contextUri` a track plays inside its album or playlist, so playback
 * continues with the next song; without one it plays the listed tracks from the chosen one.
 */
@Component({
  selector: 'app-track-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, ArtistNamesPipe, CoverPipe, DurationPipe, IconComponent],
  template: `
    @if (showHeader()) {
      <div
        class="track-grid mb-2 border-b border-white/10 px-4 pb-2 text-sm text-subdued"
        [class.with-album]="showAlbum()"
        aria-hidden="true"
      >
        <span class="text-right">#</span>
        <span>Título</span>
        @if (showAlbum()) {
          <span class="max-lg:hidden">Álbum</span>
        }
        <app-icon name="clock" class="size-4 justify-self-end" />
      </div>
    }
    <ol>
      @for (track of tracks(); track track.uri + $index; let index = $index) {
        @let current = track.uri === currentUri();
        @let playable = track.is_playable !== false && !!track.uri;
        <li
          class="group track-grid h-14 rounded-md px-4 text-sm text-subdued hover:bg-white/10 focus-within:bg-white/10"
          [class.with-album]="showAlbum()"
          [class.opacity-50]="!playable"
          (dblclick)="playable && play(index)"
        >
          <span class="relative grid h-full place-items-end content-center">
            @if (current && !player.nowPlaying()?.paused) {
              <app-icon name="equalizer" class="size-3.5 text-brand group-hover:invisible" />
            } @else {
              <span class="tabular-nums group-hover:invisible" [class.text-brand]="current">
                {{ index + 1 }}
              </span>
            }
            <button
              type="button"
              class="absolute inset-y-0 right-0 grid place-items-center text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 disabled:hidden"
              [disabled]="!playable"
              [attr.aria-label]="'Tocar ' + track.name"
              (click)="play(index)"
            >
              <app-icon name="play" class="size-4" />
            </button>
          </span>
          <span class="flex min-w-0 items-center gap-3">
            @if (showCover()) {
              @if (track.album?.images | cover: 64; as src) {
                <img class="size-10 shrink-0 rounded" [src]="src" alt="" loading="lazy" />
              } @else {
                <span class="size-10 shrink-0 rounded bg-highlight"></span>
              }
            }
            <span class="min-w-0">
              <span
                class="block truncate text-base"
                [class]="current ? 'text-brand' : 'text-white'"
                >{{ track.name }}</span
              >
              <span class="block truncate group-hover:text-white">{{
                track.artists | artistNames
              }}</span>
            </span>
          </span>
          @if (showAlbum()) {
            <span class="truncate max-lg:hidden">
              @if (track.album; as album) {
                <a class="hover:text-white hover:underline" [routerLink]="['/album', album.id]">{{
                  album.name
                }}</a>
              }
            </span>
          }
          <span class="text-right tabular-nums">{{ track.duration_ms | duration }}</span>
        </li>
      } @empty {
        <li class="px-4 py-8 text-subdued">Esta lista não tem músicas disponíveis para tocar.</li>
      }
    </ol>
  `,
})
export class TrackListComponent {
  protected readonly player = inject(SpotifyPlayerService);

  readonly tracks = input.required<SpotifyTrack[]>();
  readonly contextUri = input<string | undefined>();
  readonly showCover = input(true);
  readonly showAlbum = input(true);
  readonly showHeader = input(true);

  protected readonly currentUri = computed(() => this.player.nowPlaying()?.track.uri);

  protected play(index: number): void {
    const contextUri = this.contextUri();
    const track = this.tracks()[index];
    void (contextUri
      ? this.player.playContext(contextUri, track.uri)
      : this.player.playTracks(
          this.tracks()
            .slice(index)
            .map((item) => item.uri),
        ));
  }
}
