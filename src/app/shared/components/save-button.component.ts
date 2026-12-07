import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { SavedStore } from '../../core/library/saved.store';
import { IconComponent } from './icon.component';

/**
 * Spotify's "+" / green check: saves a track to Liked Songs, or an album or playlist to the
 * library. The parent asks `SavedStore.check` for the URIs it shows, in one batch.
 */
@Component({
  selector: 'app-save-button',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [IconComponent],
  host: { class: 'inline-grid' },
  template: `
    <button
      type="button"
      class="grid size-full place-items-center transition-[color,transform] hover:scale-105"
      [class]="saved() ? 'text-brand hover:text-brand-bright' : 'text-subdued hover:text-white'"
      [attr.aria-label]="label()"
      [attr.aria-pressed]="saved()"
      [attr.title]="label()"
      (click)="$event.preventDefault(); $event.stopPropagation(); store.toggle(uri())"
    >
      <app-icon [name]="saved() ? 'saved' : 'add'" class="size-full" />
    </button>
  `,
})
export class SaveButtonComponent {
  protected readonly store = inject(SavedStore);

  readonly uri = input.required<string>();

  protected readonly saved = computed(() => !!this.store.isSaved(this.uri()));
  protected readonly label = computed(() => {
    const track = this.uri().startsWith('spotify:track:');
    if (this.saved()) {
      return track ? 'Remover de Músicas Curtidas' : 'Remover de Sua Biblioteca';
    }
    return track ? 'Salvar em Músicas Curtidas' : 'Salvar em Sua Biblioteca';
  });
}
