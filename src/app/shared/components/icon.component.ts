import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Filled glyphs use `fill`, line glyphs use `stroke`. All are drawn on a 24px grid. */
const ICONS = {
  home: { fill: 'M12 2.8 2 11.4l1.3 1.5 1.2-1V21H10v-6.5h4V21h5.5v-9.1l1.2 1 1.3-1.5z' },
  search: { stroke: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15zM16 16l5 5' },
  library: { fill: 'M3 3h2.2v18H3zm5.4 0h2.2v18H8.4zm4.9.9 2.1-.8 6.3 17.2-2.1.8z' },
  play: {
    fill: 'M7 4.6v14.8c0 .8.9 1.3 1.6.9l12-7.4c.6-.4.6-1.4 0-1.8l-12-7.4C7.9 3.3 7 3.8 7 4.6z',
  },
  pause: {
    fill: 'M6.5 4h3.5a.5.5 0 0 1 .5.5v15a.5.5 0 0 1-.5.5H6.5a.5.5 0 0 1-.5-.5v-15a.5.5 0 0 1 .5-.5zm7.5 0h3.5a.5.5 0 0 1 .5.5v15a.5.5 0 0 1-.5.5H14a.5.5 0 0 1-.5-.5v-15A.5.5 0 0 1 14 4z',
  },
  next: {
    fill: 'M17 4h2v16h-2zM5 5.1v13.8c0 .8.9 1.3 1.6.8L16 12.8c.5-.4.5-1.2 0-1.6L6.6 4.3C5.9 3.8 5 4.3 5 5.1z',
  },
  previous: {
    fill: 'M5 4h2v16H5zm14 1.1v13.8c0 .8-.9 1.3-1.6.8L8 12.8c-.5-.4-.5-1.2 0-1.6l9.4-6.9c.7-.5 1.6 0 1.6.8z',
  },
  shuffle: {
    stroke:
      'M3 7h3c2.3 0 3.6 1.2 4.6 3.1l2.8 3.8C14.4 15.8 15.7 17 18 17h3M3 17h3c1.5 0 2.5-.5 3.4-1.4m5.2-7.2c.9-.9 1.9-1.4 3.4-1.4h3M18.5 4.5 21 7l-2.5 2.5m0 5L21 17l-2.5 2.5',
  },
  repeat: {
    stroke:
      'M4 12V9.5A3.5 3.5 0 0 1 7.5 6H20m-2.5-2.5L20 6l-2.5 2.5M20 12v2.5a3.5 3.5 0 0 1-3.5 3.5H4m2.5 2.5L4 18l2.5-2.5',
  },
  volume: {
    stroke: 'M3.5 9.5v5h3.5l5 4v-13l-5 4zM15.5 9a4 4 0 0 1 0 6m2.5-8.5a7.5 7.5 0 0 1 0 11',
  },
  mute: { stroke: 'M3.5 9.5v5h3.5l5 4v-13l-5 4zM16 9.5l5 5m0-5-5 5' },
  devices: { stroke: 'M3 4.5h13v10H3zM6.5 19h6M18.5 8.5H21v11h-2.5z' },
  heart: {
    fill: 'M12 20.6 10.6 19.3C5.4 14.6 2 11.6 2 7.9 2 4.9 4.4 2.5 7.5 2.5c1.7 0 3.4.8 4.5 2.1 1.1-1.3 2.8-2.1 4.5-2.1 3.1 0 5.5 2.4 5.5 5.4 0 3.7-3.4 6.7-8.6 11.4z',
  },
  pin: {
    fill: 'M15.2 2.5 21.5 8.8l-1.4 1.4-1.1-.4-3.6 3.6.4 4.2-1.4 1.4-4.1-4.1L5 20.2 3.8 19l5.3-5.3L5 9.6l1.4-1.4 4.2.4 3.6-3.6-.4-1.1z',
  },
  plus: { stroke: 'M12 5v14M5 12h14' },
  list: { stroke: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01' },
  add: { stroke: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v8m-4-4h8' },
  saved: {
    fill: 'M12 2.5a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zM6.6 12.9l1.1-1.1 3 3 5.6-5.6 1.1 1.1-6.7 6.7z',
  },
  more: {
    fill: 'M4.5 13.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm7.5 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm7.5 0a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z',
  },
  queue: { stroke: 'M3 6h18M3 12h12M3 18h8m8-3.5v6l4-3z' },
  album: { stroke: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-7a2 2 0 1 0 0-4 2 2 0 0 0 0 4z' },
  close: { stroke: 'M6 6l12 12M18 6 6 18' },
  clock: { stroke: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zm0-13.5V12l3 2' },
  music: {
    stroke: 'M9 18V5.5l11-2V16M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  },
  equalizer: { fill: 'M4 10h3v10H4zm6.5-6h3v16h-3zM17 13h3v7h-3z' },
  logout: {
    stroke:
      'M14 4h4.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H14M9 16.5 4.5 12 9 7.5M4.5 12H15',
  },
} satisfies Record<string, { fill: string } | { stroke: string }>;

export type IconName = keyof typeof ICONS;

@Component({
  selector: 'app-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 24 24" class="size-full">
      @if (glyph().fill; as d) {
        <path [attr.d]="d" fill="currentColor" fill-rule="evenodd" />
      } @else {
        <path
          [attr.d]="glyph().stroke"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      }
    </svg>
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  protected readonly glyph = computed(
    () => ICONS[this.name()] as { fill?: string; stroke?: string },
  );
}
