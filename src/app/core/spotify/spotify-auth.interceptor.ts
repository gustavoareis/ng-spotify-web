import { HttpErrorResponse, HttpInterceptorFn, HttpStatusCode } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { SPOTIFY_API_URL } from './spotify-api.service';

/** Adds the bearer token to Web API calls and retries once with a refreshed token after a 401. */
export const spotifyAuthInterceptor: HttpInterceptorFn = (request, next) => {
  if (!request.url.startsWith(`${SPOTIFY_API_URL}/`)) {
    return next(request);
  }

  const auth = inject(AuthService);
  const withToken = (token: string) =>
    request.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

  return from(auth.getValidAccessToken()).pipe(
    switchMap((token) =>
      next(withToken(token)).pipe(
        catchError((error: unknown) =>
          error instanceof HttpErrorResponse && error.status === HttpStatusCode.Unauthorized
            ? from(auth.refreshAccessToken()).pipe(switchMap((fresh) => next(withToken(fresh))))
            : throwError(() => error),
        ),
      ),
    ),
  );
};
