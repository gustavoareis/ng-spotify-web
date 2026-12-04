import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { errorMessage } from '../../shared/error-message';
import { AuthService } from './auth.service';

/** Landing page for Spotify's redirect: exchanges the code for tokens, then opens the app. */
@Component({
  selector: 'app-auth-callback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  template: `
    <main class="grid min-h-dvh place-items-center p-6 text-center">
      @if (error(); as message) {
        <div role="alert">
          <p class="font-bold">{{ message }}</p>
          <a
            class="mt-6 inline-block rounded-full bg-white px-6 py-3 font-bold text-black"
            routerLink="/login"
          >
            Try again
          </a>
        </div>
      } @else {
        <p class="text-subdued" role="status">Signing you in…</p>
      }
    </main>
  `,
})
export class AuthCallbackComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly error = signal<string | null>(null);

  constructor() {
    this.auth
      .completeLogin(window.location.search)
      .then(() => this.router.navigateByUrl('/', { replaceUrl: true }))
      .catch((error: unknown) => this.error.set(errorMessage(error, 'Spotify sign-in failed.')));
  }
}
