import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SpotifyImage } from '../../core/spotify/spotify.models';
import { CoverPipe } from '../format.pipes';
import { IconComponent } from './icon.component';
import { PlayButtonComponent } from './play-button.component';

/** Cover + title + subtitle tile used in every shelf and grid. */
@Component({
  selector: 'app-media-card',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, CoverPipe, IconComponent, PlayButtonComponent],
  template: `
    <div class="group relative rounded-md p-3 transition-colors hover:bg-elevated">
      <div class="relative">
        @if (images() | cover: 300; as src) {
          <img
            class="aspect-square w-full object-cover shadow-[0_8px_24px_rgb(0_0_0/0.5)]"
            [class]="round() ? 'rounded-full' : 'rounded-md'"
            [src]="src"
            alt=""
            loading="lazy"
          />
        } @else {
          <div
            class="grid aspect-square w-full place-items-center bg-highlight text-subdued"
            [class]="round() ? 'rounded-full' : 'rounded-md'"
          >
            <app-icon name="music" class="size-1/3" />
          </div>
        }
        @if (playUri(); as uri) {
          <app-play-button
            class="absolute right-2 bottom-2 z-10 translate-y-2 opacity-0 transition group-focus-within:translate-y-0 group-focus-within:opacity-100 group-hover:translate-y-0 group-hover:opacity-100"
            [uri]="uri"
            [label]="title()"
          />
        }
      </div>
      <h3 class="mt-2 truncate text-base font-bold">
        @if (external()) {
          <a
            class="after:absolute after:inset-0 after:rounded-md"
            [href]="link()"
            target="_blank"
            rel="noopener"
          >
            {{ title() }}
          </a>
        } @else {
          <a class="after:absolute after:inset-0 after:rounded-md" [routerLink]="link()">
            {{ title() }}
          </a>
        }
      </h3>
      <p class="mt-0.5 line-clamp-2 text-sm text-subdued">{{ subtitle() }}</p>
    </div>
  `,
})
export class MediaCardComponent {
  readonly title = input.required<string>();
  readonly subtitle = input('');
  readonly images = input<SpotifyImage[] | null | undefined>([]);
  /** Router commands, or an absolute URL when `external` is set. */
  readonly link = input.required<string | unknown[]>();
  readonly external = input(false);
  readonly playUri = input<string | undefined>();
  readonly round = input(false);
}
