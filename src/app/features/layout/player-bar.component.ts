import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { SavedStore } from '../../core/library/saved.store';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { SpotifyApiService } from '../../core/spotify/spotify-api.service';
import { SpotifyEpisode, SpotifyTrack } from '../../core/spotify/spotify.models';
import { IconComponent } from '../../shared/components/icon.component';
import { SaveButtonComponent } from '../../shared/components/save-button.component';
import { errorMessage } from '../../shared/error-message';
import { ArtistNamesPipe, CoverPipe, DurationPipe } from '../../shared/format.pipes';

/** Now playing, transport controls, progress, device picker and volume. */
@Component({
  selector: 'app-player-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    RouterLink,
    ArtistNamesPipe,
    CoverPipe,
    DurationPipe,
    IconComponent,
    SaveButtonComponent,
  ],
  template: `
    <footer
      class="relative grid min-h-18 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)]"
    >
      <div class="flex min-w-0 items-center gap-3">
        @if (player.nowPlaying(); as state) {
          @if (state.track.album.images | cover: 64; as src) {
            <img class="size-14 shrink-0 rounded object-cover" [src]="src" alt="" />
          }
          <div class="min-w-0">
            @if (albumId(); as id) {
              <a class="block truncate text-sm hover:underline" [routerLink]="['/album', id]">{{
                state.track.name
              }}</a>
            } @else {
              <p class="truncate text-sm">{{ state.track.name }}</p>
            }
            <p class="truncate text-xs text-subdued">{{ state.track.artists | artistNames }}</p>
          </div>
          @if (state.track.uri.startsWith('spotify:track:')) {
            <app-save-button class="ml-1 size-4 shrink-0" [uri]="state.track.uri" />
          }
        } @else {
          <span
            class="grid size-14 shrink-0 place-items-center rounded bg-elevated text-subdued"
            aria-hidden="true"
          >
            <app-icon name="music" class="size-6" />
          </span>
          <div class="min-w-0">
            <p class="truncate text-sm">Nada tocando</p>
            <p class="truncate text-xs text-subdued">
              Escolha uma música, um álbum ou uma playlist
            </p>
          </div>
        }
      </div>

      <div class="flex flex-col items-center gap-1">
        <div class="flex items-center gap-2 md:gap-4">
          <button
            type="button"
            class="control dot max-md:hidden"
            [class.on]="state()?.shuffle"
            [attr.aria-label]="
              state()?.shuffle ? 'Desativar modo aleatório' : 'Ativar modo aleatório'
            "
            [attr.aria-pressed]="!!state()?.shuffle"
            [disabled]="!state()"
            (click)="player.toggleShuffle()"
          >
            <app-icon name="shuffle" class="size-4" />
          </button>
          <button
            type="button"
            class="control max-sm:hidden"
            aria-label="Voltar"
            [disabled]="!state()"
            (click)="player.previousTrack()"
          >
            <app-icon name="previous" class="size-4" />
          </button>
          <button
            type="button"
            class="grid size-8 place-items-center rounded-full bg-white text-black transition-transform hover:scale-105 disabled:opacity-50 disabled:hover:scale-100"
            [attr.aria-label]="state()?.paused === false ? 'Pausar' : 'Tocar'"
            [disabled]="!state()"
            (click)="player.togglePlayback()"
          >
            <app-icon [name]="state()?.paused === false ? 'pause' : 'play'" class="size-4" />
          </button>
          <button
            type="button"
            class="control max-sm:hidden"
            aria-label="Avançar"
            [disabled]="!state()"
            (click)="player.nextTrack()"
          >
            <app-icon name="next" class="size-4" />
          </button>
          <button
            type="button"
            class="control dot relative max-md:hidden"
            [class.on]="state()?.repeat !== 'off' && !!state()"
            [attr.aria-label]="repeatLabel()"
            [disabled]="!state()"
            (click)="player.cycleRepeatMode()"
          >
            <app-icon name="repeat" class="size-4" />
            @if (state()?.repeat === 'track') {
              <span
                class="absolute top-0 right-0 grid size-3 place-items-center rounded-full bg-brand text-[8px] font-bold text-black"
                >1</span
              >
            }
          </button>
        </div>
        <div class="flex w-full items-center gap-2 text-xs text-subdued tabular-nums max-md:hidden">
          <span class="w-10 text-right">{{ position() | duration }}</span>
          <input
            class="range flex-1"
            type="range"
            min="0"
            [max]="state()?.durationMs ?? 0"
            [value]="position()"
            [style.--fill]="progress()"
            [disabled]="!state()"
            aria-label="Posição da música"
            [attr.aria-valuetext]="
              (position() | duration) + ' de ' + (state()?.durationMs | duration)
            "
            (input)="seekPreview.set(+$any($event.target).value)"
            (change)="commitSeek(+$any($event.target).value)"
          />
          <span class="w-10">{{ state()?.durationMs | duration }}</span>
        </div>
      </div>

      @if (state()) {
        <div
          class="absolute inset-x-2 bottom-0 h-0.5 overflow-hidden rounded-full bg-white/20 md:hidden"
          aria-hidden="true"
        >
          <div class="h-full bg-white" [style.width]="progress()"></div>
        </div>
      }

      <div class="flex items-center justify-end gap-2 max-md:hidden">
        <button
          type="button"
          class="control"
          popovertarget="queue-panel"
          aria-label="Fila"
          title="Fila"
        >
          <app-icon name="queue" class="size-4" />
        </button>
        <button
          type="button"
          class="control"
          [class.text-brand!]="player.isExternal()"
          popovertarget="device-picker"
          aria-label="Conectar a um dispositivo"
        >
          <app-icon name="devices" class="size-4" />
        </button>
        <button
          type="button"
          class="control"
          [attr.aria-label]="player.volume() === 0 ? 'Com som' : 'Sem som'"
          [disabled]="!player.hasDevice()"
          (click)="toggleMute()"
        >
          <app-icon [name]="player.volume() === 0 ? 'mute' : 'volume'" class="size-4" />
        </button>
        <input
          class="range w-24"
          type="range"
          min="0"
          max="1"
          step="0.01"
          aria-label="Volume"
          [value]="player.volume()"
          [style.--fill]="player.volume() * 100 + '%'"
          [disabled]="!player.hasDevice()"
          (change)="player.setVolume(+$any($event.target).value)"
          (input)="player.volume.set(+$any($event.target).value)"
        />
      </div>
    </footer>

    @if (player.isExternal()) {
      <p
        class="mx-2 mt-1 flex h-6 items-center justify-end gap-2 rounded bg-brand px-3 text-sm font-medium text-black"
      >
        <app-icon name="devices" class="size-4" />
        Tocando em {{ player.activeDeviceName() }}
      </p>
    }

    <div
      id="queue-panel"
      popover
      class="menu top-auto right-4 bottom-24 left-auto max-h-[70vh] w-96 overflow-y-auto"
      (toggle)="$any($event).newState === 'open' && loadQueue()"
    >
      <h2 class="px-3 pt-2 pb-3 text-base font-bold">Fila</h2>
      @if (queueError(); as message) {
        <p class="px-3 pb-3 text-sm text-subdued">{{ message }}</p>
      } @else if (queue(); as queue) {
        @if (queue.current; as current) {
          <h3 class="px-3 pb-1 text-sm font-bold">Tocando agora</h3>
          <ng-container
            *ngTemplateOutlet="row; context: { $implicit: current, playing: true }"
          ></ng-container>
        }
        <h3 class="px-3 pt-4 pb-1 text-sm font-bold">A seguir</h3>
        <ul>
          @for (item of queue.next; track $index) {
            <li>
              <ng-container *ngTemplateOutlet="row; context: { $implicit: item }"></ng-container>
            </li>
          } @empty {
            <li class="px-3 pb-2 text-sm text-subdued">
              Nada na fila. Use “Adicionar à fila” no menu de uma música.
            </li>
          }
        </ul>
      } @else {
        <p class="px-3 pb-3 text-sm text-subdued" role="status">Carregando…</p>
      }
    </div>

    <ng-template #row let-item let-playing="playing">
      <div class="flex items-center gap-3 rounded p-2">
        @if (coverOf(item) | cover: 64; as src) {
          <img class="size-10 shrink-0 rounded object-cover" [src]="src" alt="" />
        } @else {
          <span class="size-10 shrink-0 rounded bg-highlight"></span>
        }
        <span class="min-w-0">
          <span class="block truncate text-sm" [class.text-brand]="playing">{{ item.name }}</span>
          <span class="block truncate text-xs text-subdued">{{ subtitleOf(item) }}</span>
        </span>
      </div>
    </ng-template>

    <div
      id="device-picker"
      popover
      class="menu right-4 bottom-24 left-auto top-auto w-80"
      (toggle)="$any($event).newState === 'open' && player.refreshDevices()"
      #picker
    >
      <h2 class="px-3 pt-2 pb-3 text-base font-bold">Conectar a um dispositivo</h2>
      <ul>
        @for (device of devices(); track device.id) {
          @let active = device.id === player.activeDeviceId();
          <li>
            <button
              type="button"
              class="menu-item"
              [class.text-brand]="active"
              [attr.aria-current]="active"
              (click)="player.transferTo(device.id!); picker.hidePopover()"
            >
              <app-icon [name]="active ? 'volume' : 'devices'" class="size-5" />
              <span class="min-w-0">
                <span class="block truncate">{{ device.name }}</span>
                <span class="block text-xs" [class]="active ? 'text-brand' : 'text-subdued'">
                  {{ active ? 'Tocando aqui' : deviceType(device.type) }}
                </span>
              </span>
            </button>
          </li>
        } @empty {
          <li class="px-3 pb-2 text-sm text-subdued">
            Nenhum dispositivo encontrado. Abra o Spotify no celular ou no computador, ou recarregue
            esta página.
          </li>
        }
      </ul>
    </div>
  `,
})
export class PlayerBarComponent {
  protected readonly player = inject(SpotifyPlayerService);
  private volumeBeforeMute = 0.5;

  private readonly api = inject(SpotifyApiService);
  private readonly saved = inject(SavedStore);

  protected readonly state = this.player.nowPlaying;
  protected readonly queue = signal<{ current: QueueItem | null; next: QueueItem[] } | null>(null);
  protected readonly queueError = signal<string | null>(null);

  constructor() {
    effect(() => void this.saved.check([this.state()?.track.uri]));
  }

  protected async loadQueue(): Promise<void> {
    this.queueError.set(null);
    try {
      const queue = await firstValueFrom(this.api.getQueue());
      this.queue.set({ current: queue.currently_playing, next: queue.queue ?? [] });
    } catch (error) {
      this.queue.set(null);
      this.queueError.set(errorMessage(error, 'Não foi possível carregar a fila.'));
    }
  }

  protected coverOf(item: QueueItem) {
    return 'album' in item ? item.album?.images : null;
  }

  protected subtitleOf(item: QueueItem): string {
    return 'artists' in item ? item.artists.map((artist) => artist.name).join(', ') : 'Episódio';
  }
  protected readonly seekPreview = signal<number | null>(null);
  protected readonly position = computed(() => this.seekPreview() ?? this.player.positionMs());
  protected readonly progress = computed(() => {
    const duration = this.state()?.durationMs;
    return duration ? `${(this.position() / duration) * 100}%` : '0%';
  });
  protected readonly devices = computed(() => this.player.devices().filter((device) => device.id));
  protected readonly albumId = computed(() => this.state()?.track.album.uri.split(':')[2]);
  protected readonly repeatLabel = computed(() => {
    switch (this.state()?.repeat) {
      case 'context':
        return 'Ativar repetição de uma música';
      case 'track':
        return 'Desativar repetição';
      default:
        return 'Ativar repetição';
    }
  });

  protected deviceType(type: string): string {
    return DEVICE_TYPES[type.toLowerCase()] ?? type;
  }

  protected async commitSeek(position: number): Promise<void> {
    await this.player.seek(position);
    this.seekPreview.set(null);
  }

  protected toggleMute(): void {
    const volume = this.player.volume();
    if (volume > 0) {
      this.volumeBeforeMute = volume;
    }
    void this.player.setVolume(volume > 0 ? 0 : this.volumeBeforeMute);
  }
}

type QueueItem = SpotifyTrack | SpotifyEpisode;

/** Spotify's device types, as the Portuguese app names them. */
const DEVICE_TYPES: Record<string, string> = {
  computer: 'Computador',
  smartphone: 'Celular',
  tablet: 'Tablet',
  speaker: 'Alto-falante',
  tv: 'TV',
  castvideo: 'Chromecast',
  castaudio: 'Chromecast',
  automobile: 'Carro',
  gameconsole: 'Console',
};
