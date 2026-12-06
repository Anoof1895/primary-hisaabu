import { describe, expect, it, vi } from 'vitest';
import {
  addFullscreenChangeListener,
  exitDocumentFullscreen,
  getFullscreenElement,
  isNativeFullscreenSupported,
  requestElementFullscreen,
} from './fullscreen';
import { sanitizeMarkbookClass } from './markbookStorage';

describe('Safari WebKit fullscreen helpers & Grade 6 Markbook sanitizer', () => {
  it('falls back to webkitRequestFullscreen and webkitExitFullscreen when standard APIs are absent', async () => {
    const webkitReq = vi.fn();
    const fakeEl = {
      webkitRequestFullscreen: webkitReq,
    } as unknown as HTMLElement;

    expect(isNativeFullscreenSupported(fakeEl)).toBe(true);
    const entered = await requestElementFullscreen(fakeEl);
    expect(entered).toBe(true);
    expect(webkitReq).toHaveBeenCalledTimes(1);

    const webkitExit = vi.fn();
    Object.defineProperty(document, 'webkitFullscreenElement', {
      configurable: true,
      value: fakeEl,
    });
    Object.defineProperty(document, 'webkitExitFullscreen', {
      configurable: true,
      value: webkitExit,
    });

    try {
      expect(getFullscreenElement()).toBe(fakeEl);
      exitDocumentFullscreen();
      expect(webkitExit).toHaveBeenCalledTimes(1);

      const handler = vi.fn();
      const cleanup = addFullscreenChangeListener(handler);
      document.dispatchEvent(new Event('webkitfullscreenchange'));
      expect(handler).toHaveBeenCalledTimes(1);
      cleanup();
      document.dispatchEvent(new Event('webkitfullscreenchange'));
      expect(handler).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(document, 'webkitFullscreenElement', {
        configurable: true,
        value: undefined,
      });
      Object.defineProperty(document, 'webkitExitFullscreen', {
        configurable: true,
        value: undefined,
      });
    }
  });

  it('falls back gracefully on iOS Safari when native fullscreen is unavailable or rejects', async () => {
    // Simulate iOS Safari <div> where neither requestFullscreen nor webkitRequestFullscreen exists
    const iosDiv = {} as unknown as HTMLElement;
    expect(isNativeFullscreenSupported(iosDiv)).toBe(false);
    await expect(requestElementFullscreen(iosDiv)).resolves.toBe(false);
    await expect(requestElementFullscreen(null)).resolves.toBe(false);
    expect(() => exitDocumentFullscreen()).not.toThrow();

    // Simulate a rejecting requestFullscreen() (e.g. restricted WebKit context)
    const rejectingEl = {
      requestFullscreen: vi.fn().mockRejectedValue(new Error('Fullscreen blocked')),
    } as unknown as HTMLElement;
    await expect(requestElementFullscreen(rejectingEl)).resolves.toBe(false);
    expect(rejectingEl.requestFullscreen).toHaveBeenCalledTimes(1);

    // Simulate a synchronously throwing requestFullscreen()
    const throwingEl = {
      requestFullscreen: vi.fn(() => {
        throw new Error('Not allowed');
      }),
    } as unknown as HTMLElement;
    await expect(requestElementFullscreen(throwingEl)).resolves.toBe(false);
  });

  it('preserves Grade 6 classes in sanitizeMarkbookClass alongside Grades 4 and 5', () => {
    const g6 = sanitizeMarkbookClass({
      id: 'cls-6a',
      title: 'Mental Maths',
      className: '6A',
      grade: 6,
      tests: [{ id: 't-1', label: '1', maxMarks: 10 }],
      students: [],
    });
    expect(g6?.grade).toBe(6);

    const g5 = sanitizeMarkbookClass({ className: '5B', grade: 5 });
    expect(g5?.grade).toBe(5);

    const g4 = sanitizeMarkbookClass({ className: '4C', grade: 4 });
    expect(g4?.grade).toBe(4);
  });
});
