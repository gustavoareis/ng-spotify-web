import { Pipe, PipeTransform } from '@angular/core';
import { SpotifyImage } from '../core/spotify/spotify.models';

/** `[{ name: 'A' }, { name: 'B' }]` → `'A, B'`. */
export function artistNames(artists: ReadonlyArray<{ name: string }> | null | undefined): string {
  return artists?.map((artist) => artist.name).join(', ') ?? '';
}

@Pipe({ name: 'artistNames' })
export class ArtistNamesPipe implements PipeTransform {
  transform = artistNames;
}

/** Milliseconds → `m:ss`. */
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(milliseconds: number | null | undefined): string {
    const totalSeconds = Math.floor((milliseconds ?? 0) / 1000);
    return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, '0')}`;
  }
}

/** `1` → `'1 música'`, `12` → `'12 músicas'`. */
export function songCount(total: number): string {
  return `${total} ${total === 1 ? 'música' : 'músicas'}`;
}

/** Album length the way Spotify writes it: `'45 min 3 s'`, or `'1 h 12 min'` past an hour. */
export function totalDuration(milliseconds: number): string {
  const totalSeconds = Math.round(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return hours ? `${hours} h ${minutes} min` : `${minutes} min ${seconds} s`;
}

/** Picks the smallest image at least `size` px wide, so thumbnails do not download 640px covers. */
@Pipe({ name: 'cover' })
export class CoverPipe implements PipeTransform {
  transform(images: SpotifyImage[] | null | undefined, size = 300): string | null {
    if (!images?.length) {
      return null;
    }
    const bySize = [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0));
    return (bySize.find((image) => (image.width ?? Infinity) >= size) ?? bySize.at(-1))!.url;
  }
}
