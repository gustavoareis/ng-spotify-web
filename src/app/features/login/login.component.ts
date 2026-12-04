import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { SpotifyLogoComponent } from '../../shared/components/spotify-logo.component';
import { errorMessage } from '../../shared/error-message';

@Component({
  selector: 'app-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [SpotifyLogoComponent],
  template: `
    <main
      class="grid min-h-dvh place-items-center bg-linear-to-b from-[#2a2a2a] to-black p-2 sm:p-8"
    >
      <section
        class="w-full max-w-[734px] rounded-lg bg-surface px-6 py-12 text-center sm:px-16 sm:py-16"
      >
        <app-spotify-logo class="mx-auto size-10" />
        <h1 class="mt-6 text-[2rem] leading-tight font-extrabold tracking-tight text-balance">
          Listen with your Spotify account
        </h1>
        <p class="mx-auto mt-3 max-w-sm text-subdued">
          Browse your playlists and albums, search the catalogue and play music right in this tab.
        </p>
        <button
          type="button"
          class="mt-8 rounded-full bg-brand px-8 py-3.5 font-bold text-black transition-transform hover:scale-[1.04] hover:bg-brand-bright"
          (click)="login()"
        >
          Continue with Spotify
        </button>
        @if (errorMessage() ?? auth.authError(); as message) {
          <p
            class="mx-auto mt-6 max-w-sm rounded bg-danger/15 px-4 py-3 text-sm text-danger"
            role="alert"
          >
            {{ message }}
          </p>
        }
        <p class="mt-10 text-sm text-subdued">Playback in the browser needs Spotify Premium.</p>
      </section>
    </main>
  `,
})
export class LoginComponent {
  protected readonly auth = inject(AuthService);
  protected readonly errorMessage = signal<string | null>(null);

  protected async login(): Promise<void> {
    this.errorMessage.set(null);
    try {
      await this.auth.login();
    } catch (error) {
      this.errorMessage.set(errorMessage(error, 'Could not start Spotify sign-in.'));
    }
  }
}
