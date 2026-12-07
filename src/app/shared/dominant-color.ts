export const FALLBACK_TINT = 'rgb(83 83 83)';
const SAMPLE_SIZE = 24;

/**
 * Average colour of a cover, weighted toward saturated pixels and kept dark enough for white
 * text on top. Falls back to neutral grey when the image cannot be read (e.g. no CORS headers).
 */
export function dominantColor(image: HTMLImageElement): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = SAMPLE_SIZE;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      return FALLBACK_TINT;
    }
    context.drawImage(image, 0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
    const { data } = context.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);

    let red = 0;
    let green = 0;
    let blue = 0;
    let weight = 0;
    for (let index = 0; index < data.length; index += 4) {
      const [r, g, b] = [data[index], data[index + 1], data[index + 2]];
      const saturation = Math.max(r, g, b) - Math.min(r, g, b);
      const pixelWeight = 1 + saturation / 16;
      red += r * pixelWeight;
      green += g * pixelWeight;
      blue += b * pixelWeight;
      weight += pixelWeight;
    }

    const scale = Math.min(1, 150 / Math.max(red / weight, green / weight, blue / weight, 1));
    const channel = (sum: number) => Math.round((sum / weight) * scale);
    return `rgb(${channel(red)} ${channel(green)} ${channel(blue)})`;
  } catch {
    return FALLBACK_TINT;
  }
}
