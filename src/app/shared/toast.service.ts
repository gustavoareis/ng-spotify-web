import { Injectable, signal } from '@angular/core';

const TOAST_MS = 3000;

/** Short confirmations ("Adicionado à fila"), shown by the shell and hidden after a moment. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  readonly message = signal<string | null>(null);
  private timer: number | undefined;

  show(message: string): void {
    window.clearTimeout(this.timer);
    this.message.set(message);
    this.timer = window.setTimeout(() => this.message.set(null), TOAST_MS);
  }
}
