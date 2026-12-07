import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import {
  SpotifyAlbum,
  SpotifyCurrentPlayback,
  SpotifyDevice,
  SpotifyPage,
  SpotifyPlaylist,
  SpotifyPlaylistItem,
  SpotifyProfile,
  SpotifyQueue,
  SpotifyRepeatMode,
  SpotifySavedAlbum,
  SpotifySavedTrack,
  SpotifySearchResponse,
  SpotifyTrack,
} from './spotify.models';

export const SPOTIFY_API_URL = 'https://api.spotify.com/v1';

/** Body of `PUT /me/player/play`: a context (optionally starting at a track) or a list of tracks. */
export type PlayRequest = { context_uri: string; offset?: { uri: string } } | { uris: string[] };

@Injectable({ providedIn: 'root' })
export class SpotifyApiService {
  private readonly http = inject(HttpClient);

  getCurrentProfile(): Observable<SpotifyProfile> {
    return this.http.get<SpotifyProfile>(`${SPOTIFY_API_URL}/me`);
  }

  getMyPlaylists(limit = 50, offset = 0): Observable<SpotifyPage<SpotifyPlaylist>> {
    return this.getPage<SpotifyPlaylist>('/me/playlists', limit, offset);
  }

  getSavedAlbums(limit = 20, offset = 0): Observable<SpotifyPage<SpotifySavedAlbum>> {
    return this.getPage<SpotifySavedAlbum>('/me/albums', limit, offset);
  }

  /** The listener's Liked Songs, newest first. */
  getSavedTracks(limit = 50, offset = 0): Observable<SpotifyPage<SpotifySavedTrack>> {
    return this.getPage<SpotifySavedTrack>('/me/tracks', limit, offset);
  }

  getPlaylist(id: string): Observable<SpotifyPlaylist> {
    return this.http.get<SpotifyPlaylist>(`${SPOTIFY_API_URL}/playlists/${encodeURIComponent(id)}`);
  }

  getPlaylistItems(
    id: string,
    limit = 50,
    offset = 0,
  ): Observable<SpotifyPage<SpotifyPlaylistItem>> {
    return this.getPage<SpotifyPlaylistItem>(
      `/playlists/${encodeURIComponent(id)}/items`,
      limit,
      offset,
    );
  }

  getAlbum(id: string): Observable<SpotifyAlbum> {
    return this.http.get<SpotifyAlbum>(`${SPOTIFY_API_URL}/albums/${encodeURIComponent(id)}`);
  }

  getAlbumTracks(id: string, limit = 50, offset = 0): Observable<SpotifyPage<SpotifyTrack>> {
    return this.getPage<SpotifyTrack>(`/albums/${encodeURIComponent(id)}/tracks`, limit, offset);
  }

  search(query: string, limit = 10): Observable<SpotifySearchResponse> {
    const params = new HttpParams()
      .set('q', query)
      .set('type', 'album,artist,playlist,track')
      .set('limit', limit)
      .set('offset', 0);
    return this.http
      .get<SpotifySearchResponse>(`${SPOTIFY_API_URL}/search`, { params })
      .pipe(map(dropNullSearchItems));
  }

  /** Saves tracks (to Liked Songs), albums or playlists. At most 40 URIs per call. */
  saveToLibrary(uris: string[]): Observable<void> {
    return this.http.put<void>(`${SPOTIFY_API_URL}/me/library`, null, {
      params: { uris: uris.join(',') },
    });
  }

  removeFromLibrary(uris: string[]): Observable<void> {
    return this.http.delete<void>(`${SPOTIFY_API_URL}/me/library`, {
      params: { uris: uris.join(',') },
    });
  }

  /** One boolean per URI, in order. At most 40 URIs per call. */
  checkLibrary(uris: string[]): Observable<boolean[]> {
    return this.http.get<boolean[]>(`${SPOTIFY_API_URL}/me/library/contains`, {
      params: { uris: uris.join(',') },
    });
  }

  getQueue(): Observable<SpotifyQueue> {
    return this.http.get<SpotifyQueue>(`${SPOTIFY_API_URL}/me/player/queue`);
  }

  addToQueue(uri: string, deviceId: string): Observable<void> {
    return this.playerCommand('post', 'queue', { uri, device_id: deviceId });
  }

  getAvailableDevices(): Observable<SpotifyDevice[]> {
    return this.http
      .get<{ devices: SpotifyDevice[] }>(`${SPOTIFY_API_URL}/me/player/devices`)
      .pipe(map((response) => response.devices));
  }

  getCurrentPlayback(): Observable<SpotifyCurrentPlayback | null> {
    return this.http.get<SpotifyCurrentPlayback | null>(`${SPOTIFY_API_URL}/me/player`);
  }

  transferPlayback(deviceId: string): Observable<void> {
    return this.http.put<void>(`${SPOTIFY_API_URL}/me/player`, { device_ids: [deviceId] });
  }

  play(deviceId: string, request?: PlayRequest): Observable<void> {
    return this.http.put<void>(`${SPOTIFY_API_URL}/me/player/play`, request ?? null, {
      params: { device_id: deviceId },
    });
  }

  pause(deviceId: string): Observable<void> {
    return this.playerCommand('put', 'pause', { device_id: deviceId });
  }

  next(deviceId: string): Observable<void> {
    return this.playerCommand('post', 'next', { device_id: deviceId });
  }

  previous(deviceId: string): Observable<void> {
    return this.playerCommand('post', 'previous', { device_id: deviceId });
  }

  seek(positionMs: number, deviceId: string): Observable<void> {
    return this.playerCommand('put', 'seek', {
      position_ms: Math.max(0, Math.round(positionMs)),
      device_id: deviceId,
    });
  }

  setVolume(volumePercent: number, deviceId: string): Observable<void> {
    return this.playerCommand('put', 'volume', {
      volume_percent: Math.max(0, Math.min(100, Math.round(volumePercent))),
      device_id: deviceId,
    });
  }

  setShuffle(enabled: boolean, deviceId: string): Observable<void> {
    return this.playerCommand('put', 'shuffle', { state: enabled, device_id: deviceId });
  }

  setRepeatMode(mode: SpotifyRepeatMode, deviceId: string): Observable<void> {
    return this.playerCommand('put', 'repeat', { state: mode, device_id: deviceId });
  }

  private getPage<T>(path: string, limit: number, offset: number): Observable<SpotifyPage<T>> {
    return this.http.get<SpotifyPage<T>>(`${SPOTIFY_API_URL}${path}`, {
      params: { limit, offset },
    });
  }

  private playerCommand(
    method: 'put' | 'post',
    command: string,
    params: Record<string, string | number | boolean>,
  ): Observable<void> {
    return this.http[method]<void>(`${SPOTIFY_API_URL}/me/player/${command}`, null, { params });
  }
}

/** Spotify search can return `null` entries (removed or restricted items). */
function dropNullSearchItems(response: SpotifySearchResponse): SpotifySearchResponse {
  const clean = <T>(page?: SpotifyPage<T>) =>
    page && { ...page, items: page.items.filter((item): item is T => item != null) };
  return {
    albums: clean(response.albums),
    artists: clean(response.artists),
    playlists: clean(response.playlists),
    tracks: clean(response.tracks),
  };
}
