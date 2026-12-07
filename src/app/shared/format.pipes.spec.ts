import { artistNames, CoverPipe, DurationPipe, songCount, totalDuration } from './format.pipes';

describe('format pipes', () => {
  it('joins artist names', () => {
    expect(artistNames([{ name: 'Daft Punk' }, { name: 'Pharrell Williams' }])).toBe(
      'Daft Punk, Pharrell Williams',
    );
    expect(artistNames(undefined)).toBe('');
  });

  it('formats milliseconds as m:ss', () => {
    const duration = new DurationPipe();
    expect(duration.transform(0)).toBe('0:00');
    expect(duration.transform(65_999)).toBe('1:05');
    expect(duration.transform(null)).toBe('0:00');
  });

  it('writes song counts and album lengths in Portuguese', () => {
    expect(songCount(1)).toBe('1 música');
    expect(songCount(12)).toBe('12 músicas');
    expect(totalDuration(45 * 60_000 + 3_000)).toBe('45 min 3 s');
    expect(totalDuration(72 * 60_000 + 30_000)).toBe('1 h 12 min');
  });

  it('picks the smallest cover that is at least the requested size', () => {
    const cover = new CoverPipe();
    const images = [
      { url: 'large', width: 640, height: 640 },
      { url: 'small', width: 64, height: 64 },
      { url: 'medium', width: 300, height: 300 },
    ];
    expect(cover.transform(images, 64)).toBe('small');
    expect(cover.transform(images, 200)).toBe('medium');
    expect(cover.transform(images, 1000)).toBe('large');
    expect(cover.transform([], 64)).toBeNull();
  });
});
