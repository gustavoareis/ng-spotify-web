import { ChangeDetectionStrategy, Component, ElementRef, inject, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { ToastService } from '../../shared/toast.service';
import { LibrarySidebarComponent } from './library-sidebar.component';
import { PlayerBarComponent } from './player-bar.component';
import { TopBarComponent } from './top-bar.component';

/** Signed-in shell: top bar, library, page panel and player. */
@Component({
  selector: 'app-main-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, LibrarySidebarComponent, PlayerBarComponent, TopBarComponent],
  template: `
    <div class="grid h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_auto] gap-2 p-2">
      <app-top-bar />
      <div class="grid min-h-0 gap-2 md:grid-cols-[auto_minmax(0,1fr)]">
        <app-library-sidebar class="max-md:hidden!" />
        <main #page class="min-h-0 overflow-y-auto rounded-lg bg-surface" tabindex="-1">
          <router-outlet />
        </main>
      </div>
      <app-player-bar />
    </div>

    @if (player.error(); as message) {
      <div
        class="fixed bottom-28 left-1/2 z-50 flex w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 rounded-lg bg-white py-3 pr-3 pl-4 text-sm font-medium text-black shadow-2xl"
        role="alert"
      >
        <span>{{ message }}</span>
        <button
          type="button"
          class="rounded-full px-3 py-1 font-bold hover:bg-black/10"
          (click)="player.error.set(null)"
        >
          Fechar
        </button>
      </div>
    } @else if (toast.message(); as message) {
      <div
        class="fixed bottom-28 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-lg bg-white px-4 py-3 text-sm font-medium text-black shadow-2xl"
        role="status"
      >
        {{ message }}
      </div>
    }
  `,
})
export class MainLayoutComponent {
  protected readonly player = inject(SpotifyPlayerService);
  protected readonly toast = inject(ToastService);
  private readonly page = viewChild<ElementRef<HTMLElement>>('page');

  constructor() {
    void this.player.connect();

    // The page panel, not the window, scrolls, so the router cannot reset it.
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.page()?.nativeElement.scrollTo({ top: 0 }));
  }
}
