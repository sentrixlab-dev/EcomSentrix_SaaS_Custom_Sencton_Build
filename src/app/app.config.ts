import {
  ApplicationConfig,
  ErrorHandler,
  Injectable,
  isDevMode,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withNavigationErrorHandler } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';

import { routes } from './app.routes';

const CHUNK_RELOAD_STORAGE_KEY = 'es_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 10_000;

function extractErrorMessage(error: unknown): string {
  if (!error) return '';
  if (typeof error === 'string') return error;
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (typeof error === 'object' && 'message' in error) {
    return String((error as { message?: unknown }).message || '');
  }
  return String(error);
}

function isDynamicImportError(error: unknown): boolean {
  const msg = extractErrorMessage(error);
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('ChunkLoadError') ||
    msg.includes('Loading chunk')
  );
}

function tryRecoverFromChunkError(error: unknown, targetUrl?: string): boolean {
  if (typeof window === 'undefined' || !isDynamicImportError(error)) {
    return false;
  }
  try {
    const now = Date.now();
    const lastAttempt = Number(window.sessionStorage.getItem(CHUNK_RELOAD_STORAGE_KEY) || '0');
    if (Number.isFinite(lastAttempt) && now - lastAttempt < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_STORAGE_KEY, String(now));
    if (targetUrl && targetUrl.startsWith('/') && targetUrl !== window.location.pathname + window.location.search) {
      window.location.assign(targetUrl);
    } else {
      window.location.reload();
    }
    return true;
  } catch {
    return false;
  }
}

@Injectable()
class AppErrorHandler extends ErrorHandler {
  override handleError(error: unknown): void {
    const stack =
      error && typeof error === 'object' && 'stack' in error
        ? String((error as { stack?: unknown }).stack)
        : '';

    if (
      stack.includes('chrome-extension://') ||
      stack.includes('moz-extension://') ||
      stack.includes('safari-extension://')
    ) {
      return;
    }

    if (tryRecoverFromChunkError(error)) {
      return;
    }

    super.handleError(error);
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    { provide: ErrorHandler, useClass: AppErrorHandler },
    provideHttpClient(withFetch()),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withNavigationErrorHandler((navError) => {
        tryRecoverFromChunkError(navError.error, navError.url);
      }),
    ),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
  ],
};
