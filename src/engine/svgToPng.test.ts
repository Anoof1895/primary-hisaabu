import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  prepareStandaloneSvgMarkup,
  rasterizeSvgElement,
} from './svgToPng';

describe('Safari SVG-to-PNG rasterization hardening (svgToPng.ts)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('injects explicit numeric width and height matching viewBox for WebKit/Safari', () => {
    const prepared = prepareStandaloneSvgMarkup(
      '<div class="wrap"><svg viewBox="0 0 420 260" class="w-full h-full"><circle cx="50" cy="50" r="20"/></svg></div>',
    );
    expect(prepared).not.toBeNull();
    expect(prepared!.width).toBe(420);
    expect(prepared!.height).toBe(260);
    expect(prepared!.svgMarkup).toContain('width="420"');
    expect(prepared!.svgMarkup).toContain('height="260"');
    expect(prepared!.svgMarkup).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(prepared!.svgMarkup).toContain('viewBox="0 0 420 260"');
  });

  it('replaces percentage width/height with explicit numeric viewBox dimensions', () => {
    const prepared = prepareStandaloneSvgMarkup(
      '<svg viewBox="0 0 600 300" width="100%" height="100%"><rect width="600" height="300"/></svg>',
    );
    expect(prepared).not.toBeNull();
    expect(prepared!.svgMarkup).toContain('width="600"');
    expect(prepared!.svgMarkup).toContain('height="300"');
    expect(prepared!.svgMarkup).not.toContain('width="100%"');
    expect(prepared!.svgMarkup).not.toContain('height="100%"');
  });

  it('synthesizes a matching viewBox and numeric dimensions when viewBox is missing', () => {
    const prepared = prepareStandaloneSvgMarkup(
      '<svg width="240px" height="150px"><line x1="0" y1="0" x2="240" y2="150"/></svg>',
    );
    expect(prepared).not.toBeNull();
    expect(prepared!.width).toBe(240);
    expect(prepared!.height).toBe(150);
    expect(prepared!.svgMarkup).toContain('viewBox="0 0 240 150"');
    expect(prepared!.svgMarkup).toContain('width="240"');
    expect(prepared!.svgMarkup).toContain('height="150"');
  });

  it('awaits img.decode() before drawImage and handles decode rejection safely', async () => {
    const callOrder: string[] = [];
    const drawImage = vi.fn(() => {
      callOrder.push('drawImage');
    });
    const fillRect = vi.fn();
    const toDataURL = vi.fn(() => 'data:image/png;base64,FAKE');

    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, 'createElement').mockImplementation(((tagName: string) => {
      if (tagName.toLowerCase() === 'canvas') {
        return {
          width: 0,
          height: 0,
          getContext: () => ({
            fillStyle: '',
            imageSmoothingEnabled: true,
            imageSmoothingQuality: 'high',
            fillRect,
            drawImage,
          }),
          toDataURL,
        } as unknown as HTMLCanvasElement;
      }
      return origCreateElement(tagName);
    }) as typeof document.createElement);

    const OriginalImage = globalThis.Image;
    class MockSafariImage {
      decoding = '';
      onload: (() => void) | null = null;
      onerror: ((err: unknown) => void) | null = null;
      decode = vi.fn(() => {
        callOrder.push('decode');
        return Promise.reject(new Error('WebKit SVG decode quirk'));
      });
      set src(_val: string) {
        queueMicrotask(() => {
          this.onload?.();
        });
      }
    }
    vi.stubGlobal('Image', MockSafariImage);

    try {
      const result = await rasterizeSvgElement(
        createElement(
          'svg',
          { viewBox: '0 0 200 100' },
          createElement('rect', { width: 200, height: 100 }),
        ),
      );
      expect(result).not.toBeNull();
      expect(result!.dataUrl).toBe('data:image/png;base64,FAKE');
      expect(callOrder).toEqual(['decode', 'drawImage']);
    } finally {
      vi.stubGlobal('Image', OriginalImage);
    }
  });
});
