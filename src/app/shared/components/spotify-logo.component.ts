import { ChangeDetectionStrategy, Component } from '@angular/core';

/** Spotify mark, shown as API attribution. */
@Component({
  selector: 'app-spotify-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 24 24" class="size-full">
      <path
        fill="currentColor"
        d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21Zm4.82 15.14a.8.8 0 0 1-1.1.26c-2.99-1.83-6.75-2.24-11.18-1.22a.8.8 0 1 1-.36-1.56c4.85-1.11 9.02-.63 12.38 1.42.38.23.5.72.26 1.1Zm1.46-3.25a1 1 0 0 1-1.37.33c-3.42-2.1-8.64-2.7-12.69-1.48a1 1 0 0 1-.58-1.91c4.63-1.4 10.39-.73 14.3 1.67.47.28.62.9.34 1.38Zm.12-3.38C14.3 7.5 8.04 7.3 4.42 8.4a1.2 1.2 0 1 1-.7-2.3c4.15-1.26 11.05-1.02 15.4 1.56a1.2 1.2 0 0 1-1.22 2.07Z"
      />
    </svg>
  `,
})
export class SpotifyLogoComponent {}
