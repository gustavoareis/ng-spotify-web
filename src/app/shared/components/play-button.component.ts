import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { IconComponent } from './icon.component';

/** The green round button that plays a context, or pauses it when it is already playing. */
@Component({
  selector: 'app-play-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  template: `
    <button
      type="button"
      class="grid place-items-center rounded-full bg-brand text-black shadow-[0_8px_16px_rgb(0_0_0/0.3)] transition-transform hover:scale-105 hover:bg-brand-bright active:scale-100"
      [class]="size() === 'lg' ? 'size-14' : 'size-12'"
      [attr.aria-label]="(playing() ? 'Pausar ' : 'Tocar ') + label()"
      (click)="$event.preventDefault(); $event.stopPropagation(); player.playOrToggle(uri())"
    >
      <app-icon
        [name]="playing() ? 'pause' : 'play'"
        [class]="size() === 'lg' ? 'size-6' : 'size-5'"
      />
    </button>
  `,
})
export class PlayButtonComponent {
  protected readonly player = inject(SpotifyPlayerService);

  readonly uri = input.required<string>();
  readonly label = input.required<string>();
  readonly size = input<'md' | 'lg'>('md');

  protected readonly playing = computed(() => this.player.isPlayingContext(this.uri()));
}
