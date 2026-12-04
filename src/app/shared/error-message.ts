import { HttpErrorResponse } from '@angular/common/http';

/** Turns any thrown value into a message a listener can act on. */
export function errorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const apiMessage = (error.error as { error?: { message?: string } } | null)?.error?.message;
    return apiMessage ? `${fallback} ${apiMessage}.` : fallback;
  }
  return error instanceof Error ? error.message : fallback;
}
