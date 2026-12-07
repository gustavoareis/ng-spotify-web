import { Injectable, signal } from '@angular/core';
import { SpotifyImage } from '../spotify/spotify.models';

/** An album, playlist or artist opened from the search results. */
export interface RecentSearch {
  uri: string;
  title: string;
  subtitle: string;
  images: SpotifyImage[];
  /** Router commands, or an absolute URL for artists (they open on open.spotify.com). */
  link: string | string[];
  round: boolean;
}

const STORAGE_KEY = 'spotify_recent_searches';
const MAX_ITEMS = 10;

/** What the listener opened from search, newest first, kept in this browser between visits. */
@Injectable({ providedIn: 'root' })
export class RecentSearchesStore {
  readonly items = signal<RecentSearch[]>(read());

  add(item: RecentSearch): void {
    // Keep one cover, the one a card would pick, so storage stays small.
    const sorted = [...item.images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
    const cover = sorted.find((image) => (image.width ?? Infinity) >= 300) ?? sorted.at(-1);
    const entry = { ...item, images: cover ? [cover] : [] };
    this.save([entry, ...this.items().filter((existing) => existing.uri !== item.uri)]);
  }

  remove(uri: string): void {
    this.save(this.items().filter((item) => item.uri !== uri));
  }

  clear(): void {
    this.save([]);
  }

  private save(items: RecentSearch[]): void {
    const kept = items.slice(0, MAX_ITEMS);
    this.items.set(kept);
    try {
      if (kept.length) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
      } else {
        localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Storage can be full or blocked; the list still works for this visit.
    }
  }
}

function read(): RecentSearch[] {
  try {
    const items: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(items) ? (items as RecentSearch[]).slice(0, MAX_ITEMS) : [];
  } catch {
    return [];
  }
}
