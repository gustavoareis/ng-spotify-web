export interface SpotifyImage {
  url: string;
  height: number | null;
  width: number | null;
}

export interface SpotifyArtist {
  id: string;
  name: string;
  uri: string;
  images?: SpotifyImage[];
}

export interface SpotifyAlbumSummary {
  id: string;
  name: string;
  uri: string;
  images: SpotifyImage[];
}

export interface SpotifyAlbum extends SpotifyAlbumSummary {
  album_type: string;
  artists: SpotifyArtist[];
  release_date: string;
  total_tracks: number;
}

export interface SpotifyTrack {
  id: string | null;
  name: string;
  uri: string;
  type?: 'track';
  duration_ms: number;
  artists: SpotifyArtist[];
  album?: SpotifyAlbumSummary | null;
  is_playable?: boolean;
}

export interface SpotifyEpisode {
  id: string;
  name: string;
  uri: string;
  type: 'episode';
  duration_ms: number;
}

export interface SpotifyPlaylistItem {
  item: SpotifyTrack | SpotifyEpisode | null;
}

export interface SpotifyPlaylist {
  id: string;
  name?: string | null;
  uri?: string;
  description?: string | null;
  images?: SpotifyImage[] | null;
  owner?: { id?: string; display_name?: string | null } | null;
}

export interface SpotifyProfile {
  id: string;
  display_name: string | null;
  images: SpotifyImage[];
}

export interface SpotifyPage<T> {
  items: T[];
  next: string | null;
  offset: number;
  total: number;
}

export interface SpotifySavedTrack {
  added_at: string;
  track: SpotifyTrack;
}

export interface SpotifySavedAlbum {
  album: SpotifyAlbum;
}

export interface SpotifySearchResponse {
  albums?: SpotifyPage<SpotifyAlbum>;
  artists?: SpotifyPage<SpotifyArtist>;
  playlists?: SpotifyPage<SpotifyPlaylist>;
  tracks?: SpotifyPage<SpotifyTrack>;
}

export interface SpotifyDevice {
  id: string | null;
  is_active: boolean;
  name: string;
  type: string;
}

export type SpotifyRepeatMode = 'off' | 'context' | 'track';

export interface SpotifyCurrentPlayback {
  device: SpotifyDevice | null;
  context: { uri: string } | null;
  is_playing: boolean;
  progress_ms: number | null;
  repeat_state: SpotifyRepeatMode;
  shuffle_state: boolean;
  item: SpotifyTrack | SpotifyEpisode | null;
}

export interface SpotifyQueue {
  currently_playing: SpotifyTrack | SpotifyEpisode | null;
  queue: Array<SpotifyTrack | SpotifyEpisode>;
}
