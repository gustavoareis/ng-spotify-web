import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { LibraryStore } from '../../core/library/library.store';
import { SpotifyPlayerService } from '../../core/player/spotify-player.service';
import { SpotifyApiService } from '../../core/spotify/spotify-api.service';
import { TopBarComponent } from './top-bar.component';

describe('TopBarComponent', () => {
  async function setup() {
    await TestBed.configureTestingModule({
      imports: [TopBarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { logout: vi.fn() } },
        { provide: LibraryStore, useValue: { reset: vi.fn() } },
        { provide: SpotifyPlayerService, useValue: { disconnect: vi.fn() } },
        {
          provide: SpotifyApiService,
          useValue: {
            getCurrentProfile: () => of({ id: 'listener', display_name: 'Listener', images: [] }),
          },
        },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(TopBarComponent);
    await fixture.whenStable();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const input = (fixture.nativeElement as HTMLElement).querySelector(
      '#global-search',
    ) as HTMLInputElement;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    };
    return { input, navigate, type };
  }

  afterEach(() => vi.useRealTimers());

  it('routes a submitted search to the search page right away', async () => {
    const { input, navigate, type } = await setup();

    type('  serenity  ');
    const submit = new Event('submit', { cancelable: true });
    input.closest('form')!.dispatchEvent(submit);

    expect(submit.defaultPrevented).toBe(true);
    expect(navigate).toHaveBeenCalledWith(['/search'], {
      queryParams: { q: 'serenity' },
      replaceUrl: false,
    });
  });

  it('searches as the listener types, once they pause', async () => {
    const { navigate, type } = await setup();
    vi.useFakeTimers();

    type('dau');
    type('daft punk');
    vi.advanceTimersByTime(299);
    expect(navigate).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(navigate).toHaveBeenCalledOnce();
    expect(navigate).toHaveBeenCalledWith(['/search'], {
      queryParams: { q: 'daft punk' },
      replaceUrl: false,
    });
  });
});
