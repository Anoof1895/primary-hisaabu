/**
 * Cross-browser Fullscreen API helpers with macOS/iPadOS Safari WebKit
 * fallbacks and graceful no-op handling on iOS Safari (where <div> elements
 * do not support native requestFullscreen and stay in full-viewport overlay mode).
 */

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function isNativeFullscreenSupported(el?: HTMLElement | null): boolean {
  if (typeof document === 'undefined') return false;
  const doc = document as WebkitFullscreenDocument;
  if (doc.fullscreenEnabled === false && doc.webkitFullscreenEnabled !== true) {
    return false;
  }
  const target = (el ?? document.documentElement) as WebkitFullscreenElement | null;
  if (!target) return false;
  return (
    typeof target.requestFullscreen === 'function' ||
    typeof target.webkitRequestFullscreen === 'function'
  );
}

export function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as WebkitFullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

/**
 * Attempts to enter native browser fullscreen on `el`.
 * Resolves to `true` if native fullscreen succeeded, or `false` if unavailable
 * or rejected (e.g. iOS Safari or headless/restricted environments), allowing
 * callers to remain cleanly in full-viewport overlay mode without throwing.
 */
export function requestElementFullscreen(
  el: HTMLElement | null,
): Promise<boolean> {
  if (!el) return Promise.resolve(false);
  const target = el as WebkitFullscreenElement;
  try {
    if (typeof target.requestFullscreen === 'function') {
      return Promise.resolve(target.requestFullscreen())
        .then(() => true)
        .catch(() => false);
    }
    if (typeof target.webkitRequestFullscreen === 'function') {
      return Promise.resolve(target.webkitRequestFullscreen())
        .then(() => true)
        .catch(() => false);
    }
  } catch {
    // Ignore synchronous Fullscreen API restrictions gracefully (e.g. iOS Safari)
  }
  return Promise.resolve(false);
}

export function exitDocumentFullscreen(): void {
  if (typeof document === 'undefined' || !getFullscreenElement()) return;
  const doc = document as WebkitFullscreenDocument;
  try {
    if (typeof doc.exitFullscreen === 'function') {
      void Promise.resolve(doc.exitFullscreen()).catch(() => {
        // Fallback exit handled by caller
      });
      return;
    }
    if (typeof doc.webkitExitFullscreen === 'function') {
      void Promise.resolve(doc.webkitExitFullscreen()).catch(() => {
        // Fallback exit handled by caller
      });
    }
  } catch {
    // Ignore synchronous Fullscreen API errors gracefully
  }
}

export function addFullscreenChangeListener(handler: () => void): () => void {
  if (typeof document === 'undefined') {
    return () => {};
  }
  document.addEventListener('fullscreenchange', handler);
  document.addEventListener('webkitfullscreenchange', handler);
  return () => {
    document.removeEventListener('fullscreenchange', handler);
    document.removeEventListener('webkitfullscreenchange', handler);
  };
}
