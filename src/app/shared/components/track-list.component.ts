import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SavedStore } from '../../core/library/saved.store';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { SpotifyTrack } from '../../core/spotify/spotify.models';
import { ArtistNamesPipe, CoverPipe, DurationPipe } from '../format.pipes';
import { ToastService } from '../toast.service';
import { IconComponent } from './icon.component';
import { SaveButtonComponent } from './save-button.component';

/** Room the row menu needs below its button before it opens upward instead. */
const MENU_HEIGHT = 180;
const MENU_WIDTH = 224;

/**
 * Track table. With a `contextUri` a track plays inside its album or playlist, so playback
 * continues with the next song; without one it plays the listed tracks from the chosen one.
 */
@Component({
  selector: 'app-track-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    RouterLink,
    ArtistNamesPipe,
    CoverPipe,
    DurationPipe,
    IconComponent,
    SaveButtonComponent,
  ],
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
        <span class="flex items-center justify-end gap-4">
          <span class="flex w-10 justify-end"><app-icon name="clock" class="size-4" /></span>
          <span class="size-4"></span>
        </span>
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
          <span class="flex items-center justify-end gap-4">
            @if (canSave(track)) {
              <app-save-button
                class="size-4"
                [class]="
                  saved.isSaved(track.uri)
                    ? ''
                    : 'opacity-0 group-focus-within:opacity-100 group-hover:opacity-100'
                "
                [uri]="track.uri"
              />
            }
            <span class="w-10 text-right tabular-nums">{{ track.duration_ms | duration }}</span>
            <button
              type="button"
              class="grid size-4 place-items-center text-subdued opacity-0 group-hover:opacity-100 hover:text-white focus-visible:opacity-100"
              [attr.aria-label]="'Mais opções para ' + track.name"
              aria-haspopup="menu"
              (click)="openMenu($event, track)"
            >
              <app-icon name="more" class="size-4" />
            </button>
          </span>
        </li>
      } @empty {
        <li class="px-4 py-8 text-subdued">Esta lista não tem músicas disponíveis para tocar.</li>
      }
    </ol>

    <div #menu popover class="menu" role="menu" (toggle)="onMenuToggle($event)">
      @if (menuTrack(); as track) {
        <button
          type="button"
          class="menu-item"
          role="menuitem"
          [disabled]="!track.uri"
          (click)="addToQueue(track)"
        >
          <app-icon name="queue" class="size-4" />
          Adicionar à fila
        </button>
        @if (canSave(track)) {
          @let isSaved = saved.isSaved(track.uri);
          <button type="button" class="menu-item" role="menuitem" (click)="toggleSaved(track)">
            <app-icon
              [name]="isSaved ? 'saved' : 'add'"
              class="size-4"
              [class.text-brand]="isSaved"
            />
            {{ isSaved ? 'Remover de Músicas Curtidas' : 'Salvar em Músicas Curtidas' }}
          </button>
        }
        @if (track.album; as album) {
          <a
            class="menu-item"
            role="menuitem"
            [routerLink]="['/album', album.id]"
            (click)="closeMenu()"
          >
            <app-icon name="album" class="size-4" />
            Ir para o álbum
          </a>
        }
      }
    </div>
  `,
})
export class TrackListComponent {
  protected readonly player = inject(SpotifyPlayerService);
  protected readonly saved = inject(SavedStore);
  private readonly toast = inject(ToastService);
  private readonly menu = viewChild.required<ElementRef<HTMLElement>>('menu');
  /** The track whose "…" menu is open. */
  protected readonly menuTrack = signal<SpotifyTrack | null>(null);

  readonly tracks = input.required<SpotifyTrack[]>();
  readonly contextUri = input<string | undefined>();
  readonly showCover = input(true);
  readonly showAlbum = input(true);
  readonly showHeader = input(true);

  protected readonly currentUri = computed(() => this.player.nowPlaying()?.track.uri);

  constructor() {
    effect(
      () =>
        void this.saved.check(
          this.tracks()
            .filter(this.canSave)
            .map((t) => t.uri),
        ),
    );
  }

  /** Local files and episodes cannot be liked. */
  protected canSave(track: SpotifyTrack): boolean {
    return !!track.uri?.startsWith('spotify:track:');
  }

  /** One menu for the whole list, placed under (or above) the "…" that opened it. */
  protected openMenu(event: MouseEvent, track: SpotifyTrack): void {
    const button = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const menu = this.menu().nativeElement;
    const below = button.bottom + MENU_HEIGHT < window.innerHeight;
    Object.assign(menu.style, {
      left: `${Math.max(8, button.right - MENU_WIDTH)}px`,
      right: 'auto',
      top: below ? `${button.bottom + 4}px` : 'auto',
      bottom: below ? 'auto' : `${window.innerHeight - button.top + 4}px`,
      width: `${MENU_WIDTH}px`,
    });
    this.menuTrack.set(track);
    menu.showPopover();
  }

  protected closeMenu(): void {
    this.menu().nativeElement.hidePopover();
  }

  protected onMenuToggle(event: Event): void {
    if ((event as ToggleEvent).newState === 'closed') {
      this.menuTrack.set(null);
    }
  }

  protected async addToQueue(track: SpotifyTrack): Promise<void> {
    this.closeMenu();
    if (await this.player.addToQueue(track.uri)) {
      this.toast.show('Adicionado à fila');
    }
  }

  protected toggleSaved(track: SpotifyTrack): void {
    this.closeMenu();
    void this.saved.toggle(track.uri);
  }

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
