import { HttpClient, HttpHeaders } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { errorMessage } from '../../shared/error-message';

interface SpotifyTokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
}

const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_REFRESH_MARGIN_MS = 60_000;

const StorageKey = {
  token: 'spotify_access_token',
  expiry: 'spotify_token_expiry',
  refreshToken: 'spotify_refresh_token',
  verifier: 'spotify_pkce_verifier',
  state: 'spotify_auth_state',
  scope: 'spotify_granted_scope',
} as const;

const SCOPES = [
  'streaming',
  'user-read-private',
  'user-read-email',
  'user-read-playback-state',
  'user-modify-playback-state',
  'playlist-read-private',
  'playlist-read-collaborative',
  'user-library-read',
  'user-library-modify',
  'playlist-modify-public',
  'user-read-currently-playing',
].join(' ');

/** Authorization Code with PKCE. Tokens live in sessionStorage and refresh automatically. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private refreshInFlight: Promise<string> | null = null;

  readonly accessToken = signal<string | null>(sessionStorage.getItem(StorageKey.token));
  readonly authError = signal<string | null>(null);

  async login(): Promise<void> {
    assertClientId();

    const verifier = base64Url(crypto.getRandomValues(new Uint8Array(64)));
    const state = base64Url(crypto.getRandomValues(new Uint8Array(32)));
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));

    sessionStorage.setItem(StorageKey.verifier, verifier);
    sessionStorage.setItem(StorageKey.state, state);

    const params = new URLSearchParams({
      client_id: environment.spotifyClientId,
      response_type: 'code',
      redirect_uri: environment.spotifyRedirectUri,
      scope: SCOPES,
      code_challenge_method: 'S256',
      code_challenge: base64Url(new Uint8Array(digest)),
      state,
    });

    window.location.assign(`${AUTHORIZE_URL}?${params}`);
  }

  async completeLogin(search: string): Promise<void> {
    assertClientId();

    const params = new URLSearchParams(search);
    const spotifyError = params.get('error');
    if (spotifyError) {
      throw new Error(`O login no Spotify falhou: ${spotifyError}`);
    }

    const code = params.get('code');
    const returnedState = params.get('state');
    const verifier = sessionStorage.getItem(StorageKey.verifier);
    if (
      !code ||
      !verifier ||
      !returnedState ||
      returnedState !== sessionStorage.getItem(StorageKey.state)
    ) {
      throw new Error('O retorno do login do Spotify veio inválido ou incompleto.');
    }

    await this.requestToken({
      grant_type: 'authorization_code',
      code,
      redirect_uri: environment.spotifyRedirectUri,
      code_verifier: verifier,
    });
    sessionStorage.removeItem(StorageKey.verifier);
    sessionStorage.removeItem(StorageKey.state);
  }

  /** Resolves true when a usable token exists or can be refreshed. */
  async ensureAuthenticated(): Promise<boolean> {
    if (!this.accessToken() && !sessionStorage.getItem(StorageKey.refreshToken)) {
      return false;
    }
    // A session from before the app asked for more permissions must sign in again to grant them.
    if (!hasAllScopes(sessionStorage.getItem(StorageKey.scope))) {
      this.logout();
      this.authError.set('O app ganhou novas funções. Entre de novo para liberá-las.');
      return false;
    }
    try {
      await this.getValidAccessToken();
      return true;
    } catch (error) {
      this.authError.set(errorMessage(error, 'A autenticação no Spotify falhou.'));
      return false;
    }
  }

  getValidAccessToken(): Promise<string> {
    const token = this.accessToken();
    const expiry = Number(sessionStorage.getItem(StorageKey.expiry));
    if (token && expiry > Date.now() + TOKEN_REFRESH_MARGIN_MS) {
      return Promise.resolve(token);
    }
    return this.refreshAccessToken();
  }

  /** Concurrent callers share one refresh request. */
  refreshAccessToken(): Promise<string> {
    if (this.refreshInFlight) {
      return this.refreshInFlight;
    }

    const refreshToken = sessionStorage.getItem(StorageKey.refreshToken);
    if (!refreshToken) {
      this.logout();
      return Promise.reject(new Error('Sua sessão do Spotify expirou. Entre novamente.'));
    }

    this.refreshInFlight = this.requestToken({
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    })
      .catch((error: unknown) => {
        this.logout();
        throw error;
      })
      .finally(() => (this.refreshInFlight = null));

    return this.refreshInFlight;
  }

  logout(): void {
    Object.values(StorageKey).forEach((key) => sessionStorage.removeItem(key));
    this.accessToken.set(null);
  }

  private async requestToken(grant: Record<string, string>): Promise<string> {
    const body = new URLSearchParams({ client_id: environment.spotifyClientId, ...grant });
    const token = await firstValueFrom(
      this.http.post<SpotifyTokenResponse>(TOKEN_URL, body.toString(), {
        headers: new HttpHeaders({ 'Content-Type': 'application/x-www-form-urlencoded' }),
      }),
    );

    sessionStorage.setItem(StorageKey.token, token.access_token);
    sessionStorage.setItem(StorageKey.expiry, String(Date.now() + token.expires_in * 1000));
    if (token.refresh_token) {
      sessionStorage.setItem(StorageKey.refreshToken, token.refresh_token);
    }
    if (token.scope !== undefined) {
      sessionStorage.setItem(StorageKey.scope, token.scope);
    }
    this.accessToken.set(token.access_token);
    this.authError.set(null);
    return token.access_token;
  }
}

function hasAllScopes(granted: string | null): boolean {
  const scopes = new Set(granted?.split(' '));
  return SCOPES.split(' ').every((scope) => scopes.has(scope));
}

function assertClientId(): void {
  if (!environment.spotifyClientId || environment.spotifyClientId === 'YOUR_SPOTIFY_CLIENT_ID') {
    throw new Error('Defina spotifyClientId em src/environments/environment.ts.');
  }
}

function base64Url(bytes: Uint8Array): string {
  const binary = String.fromCharCode(...bytes);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
