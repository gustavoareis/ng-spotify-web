import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IconComponent } from './icon.component';

/** The Liked Songs cover: a white heart on Spotify's violet-to-mint gradient. */
@Component({
  selector: 'app-liked-cover',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: {
    class: 'grid place-items-center bg-linear-135 from-[#450af5] to-[#c4efd9] text-white',
    'aria-hidden': 'true',
  },
  template: `<app-icon name="heart" [class]="iconClass()" />`,
})
export class LikedCoverComponent {
  readonly iconClass = input('size-1/3');
}
