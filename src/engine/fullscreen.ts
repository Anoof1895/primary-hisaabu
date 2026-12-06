/**
 * Cross-browser Fullscreen API helpers with macOS Safari WebKit fallbacks.
 */

interface WebkitFullscreenDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitFullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export function getFullscreenElement(): Element | null {
  if (typeof document === 'undefined') return null;
  const doc = document as WebkitFullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

export function requestElementFullscreen(el: HTMLElement | null): void {
  if (!el) return;
  const target = el as WebkitFullscreenElement;
  try {
    if (typeof target.requestFullscreen === 'function') {
      void Promise.resolve(target.requestFullscreen()).catch(() => {
        // Headless or browser-blocked fullscreen stays in full-viewport overlay mode
      });
      return;
    }
    if (typeof target.webkitRequestFullscreen === 'function') {
      void Promise.resolve(target.webkitRequestFullscreen()).catch(() => {
        // Safari fallback stays in full-viewport overlay mode
      });
    }
  } catch {
    // Ignore synchronous Fullscreen API restrictions gracefully
  }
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
