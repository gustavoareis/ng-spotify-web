import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { debounceTime, distinctUntilChanged, filter, firstValueFrom, Subject } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { LibraryStore } from '../../core/library/library.store';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { RecentSearchesStore } from '../../core/search/recent-searches.store';
import { SpotifyApiService } from '../../core/spotify/spotify-api.service';
import { SpotifyProfile } from '../../core/spotify/spotify.models';
import { IconComponent } from '../../shared/components/icon.component';
import { SpotifyLogoComponent } from '../../shared/components/spotify-logo.component';
import { CoverPipe } from '../../shared/format.pipes';

const SEARCH_DEBOUNCE_MS = 300;

/** Logo, home, search-as-you-type and the profile menu. */
@Component({
  selector: 'app-top-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, RouterLinkActive, CoverPipe, IconComponent, SpotifyLogoComponent],
  template: `
    <header class="flex h-12 items-center gap-2">
      <a
        class="grid size-12 shrink-0 place-items-center text-white max-sm:hidden"
        routerLink="/"
        aria-label="Início"
      >
        <app-spotify-logo class="size-8" />
      </a>

      <div class="flex min-w-0 flex-1 items-center justify-center gap-2">
        <a
          class="grid size-12 shrink-0 place-items-center rounded-full bg-elevated text-subdued transition hover:scale-105 hover:text-white"
          routerLink="/"
          routerLinkActive="text-white!"
          [routerLinkActiveOptions]="{ exact: true }"
          aria-label="Início"
        >
          <app-icon name="home" class="size-6" />
        </a>
        <form
          role="search"
          class="group flex h-12 w-full max-w-[29rem] min-w-0 items-center gap-3 rounded-full bg-elevated px-3 ring-white transition-colors hover:bg-highlight hover:ring-1 focus-within:ring-2"
          (submit)="submit($event)"
        >
          <app-icon name="search" class="size-6 text-subdued group-focus-within:text-white" />
          <label class="sr-only" for="global-search">Buscar</label>
          <input
            id="global-search"
            class="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-subdued"
            type="search"
            autocomplete="off"
            placeholder="O que você quer ouvir?"
            [value]="query()"
            (input)="type($event)"
          />
          <span class="h-6 w-px shrink-0 bg-subdued/50 max-sm:hidden" aria-hidden="true"></span>
          <a
            class="grid size-8 shrink-0 place-items-center text-subdued transition-colors hover:scale-105 hover:text-white max-sm:hidden"
            routerLink="/search"
            title="Navegar por tudo"
            aria-label="Navegar por tudo"
          >
            <app-icon name="browse" class="size-6" />
          </a>
        </form>
        <a
          class="grid size-12 shrink-0 place-items-center rounded-full bg-elevated text-subdued hover:text-white md:hidden"
          routerLink="/collection"
          routerLinkActive="text-white!"
          aria-label="Sua Biblioteca"
        >
          <app-icon name="library" class="size-5" />
        </a>
      </div>

      <button
        type="button"
        class="grid size-12 shrink-0 place-items-center rounded-full bg-elevated transition hover:scale-105"
        popovertarget="profile-menu"
        [attr.aria-label]="'Perfil: ' + displayName()"
      >
        @if (profile()?.images | cover: 64; as src) {
          <img class="size-8 rounded-full object-cover" [src]="src" alt="" />
        } @else {
          <span
            class="grid size-8 place-items-center rounded-full bg-[#ff6437] font-bold text-black"
          >
            {{ displayName().charAt(0).toUpperCase() }}
          </span>
        }
      </button>
      <div id="profile-menu" popover class="menu top-16 right-2 bottom-auto left-auto">
        <p class="truncate px-3 py-2 text-sm text-subdued">{{ displayName() }}</p>
        <button type="button" class="menu-item" (click)="logout()">
          <app-icon name="logout" class="size-4" />
          Sair
        </button>
      </div>
    </header>
  `,
})
export class TopBarComponent {
  private readonly api = inject(SpotifyApiService);
  private readonly auth = inject(AuthService);
  private readonly library = inject(LibraryStore);
  private readonly player = inject(SpotifyPlayerService);
  private readonly recentSearches = inject(RecentSearchesStore);
  private readonly router = inject(Router);
  private readonly typed = new Subject<string>();

  protected readonly query = signal('');
  protected readonly profile = signal<SpotifyProfile | null>(null);
  protected readonly displayName = computed(
    () => this.profile()?.display_name || this.profile()?.id || 'Você',
  );

  constructor() {
    const destroyRef = inject(DestroyRef);

    this.typed
      .pipe(
        debounceTime(SEARCH_DEBOUNCE_MS),
        distinctUntilChanged(),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe((query) => this.search(query));

    // Keep the box in step with /search?q= (back/forward, shared links).
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe(() => {
        const tree = this.router.parseUrl(this.router.url);
        if (tree.root.children['primary']?.segments[0]?.path === 'search') {
          this.query.set(tree.queryParams['q'] ?? '');
        }
      });

    firstValueFrom(this.api.getCurrentProfile())
      .then((profile) => this.profile.set(profile))
      .catch(() => this.profile.set(null));
  }

  protected type(event: Event): void {
    const value = (event.target as HTMLInputElement).value;
    this.query.set(value);
    this.typed.next(value);
  }

  protected submit(event: SubmitEvent): void {
    event.preventDefault();
    this.search(this.query());
  }

  protected logout(): void {
    this.player.disconnect();
    this.library.reset();
    this.recentSearches.clear();
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }

  private search(raw: string): void {
    const q = raw.trim();
    const onSearch = this.router.url.startsWith('/search');
    if (!q && !onSearch) {
      return;
    }
    void this.router.navigate(['/search'], {
      queryParams: q ? { q } : {},
      replaceUrl: onSearch,
    });
  }
}
