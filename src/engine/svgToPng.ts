import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QuestionVisualRenderer } from '../components/visuals/QuestionVisualRenderer';
import type { QuestionVisual } from './types';

export interface RasterizedImage {
  dataUrl: string;
  width: number;
  height: number;
  aspectRatio: number;
}

export interface VisualRasterizeOptions {
  scale?: number;
  backgroundColor?: string;
  paddingPx?: number;
  maxDimensionPx?: number;
}

export interface DhivehiRasterizeOptions {
  textColor: string;
  backgroundColor: string;
  borderColor?: string;
  maxWidthPx?: number;
  fontSizePx?: number;
  scale?: number;
}

export interface PptxRasterizer {
  rasterizeVisual(
    visual: QuestionVisual,
    mode: 'question' | 'answer',
    options?: VisualRasterizeOptions,
  ): Promise<RasterizedImage | null>;
  rasterizeDhivehi(
    text: string,
    options: DhivehiRasterizeOptions,
  ): Promise<RasterizedImage | null>;
  rasterizeElement?(
    element: ReactElement,
    options?: VisualRasterizeOptions,
  ): Promise<RasterizedImage | null>;
}

/**
 * Extracts the standalone `<svg>...</svg>` element from rendered React markup
 * and normalizes namespace, dimensions, and font fallbacks for offscreen canvas rendering.
 */
export function prepareStandaloneSvgMarkup(
  renderedHtml: string,
): { svgMarkup: string; width: number; height: number } | null {
  const svgMatch = renderedHtml.match(/<svg[\s\S]*?<\/svg>/i);
  if (!svgMatch) return null;

  let svg = svgMatch[0];
  let width = 320;
  let height = 200;

  const viewBoxMatch = svg.match(/viewBox=["']([^"']+)["']/i);
  let hasValidViewBox = false;
  if (viewBoxMatch) {
    const parts = viewBoxMatch[1]
      .trim()
      .split(/[\s,]+/)
      .map(Number);
    if (
      parts.length === 4 &&
      Number.isFinite(parts[2]) &&
      Number.isFinite(parts[3]) &&
      parts[2] > 0 &&
      parts[3] > 0
    ) {
      width = parts[2];
      height = parts[3];
      hasValidViewBox = true;
    }
  }
  if (!hasValidViewBox) {
    const wMatch = svg.match(/\bwidth=["'](\d+(?:\.\d+)?)(?:px)?["']/i);
    const hMatch = svg.match(/\bheight=["'](\d+(?:\.\d+)?)(?:px)?["']/i);
    if (wMatch) width = Number(wMatch[1]) || width;
    if (hMatch) height = Number(hMatch[1]) || height;
  }

  // Normalize opening <svg ...> tag: explicit xmlns, viewBox, numeric width/height (required by Safari/WebKit), and clean font family
  svg = svg.replace(/<svg\b([^>]*)>/i, (_full, attrs: string) => {
    let cleaned = attrs
      .replace(/\sclass=["'][^"']*["']/gi, '')
      .replace(/\sstyle=["'][^"']*["']/gi, '')
      .replace(/\swidth=["'][^"']*["']/gi, '')
      .replace(/\sheight=["'][^"']*["']/gi, '');

    if (!/\bxmlns=/i.test(cleaned)) {
      cleaned += ' xmlns="http://www.w3.org/2000/svg"';
    }
    if (!/\bxmlns:xlink=/i.test(cleaned)) {
      cleaned += ' xmlns:xlink="http://www.w3.org/1999/xlink"';
    }
    if (!hasValidViewBox) {
      cleaned = cleaned.replace(/\sviewBox=["'][^"']*["']/gi, '');
      cleaned += ` viewBox="0 0 ${width} ${height}"`;
    }
    cleaned += ` width="${width}" height="${height}" style="font-family: 'IBM Plex Sans', 'Segoe UI', Arial, sans-serif;"`;
    return `<svg${cleaned}>`;
  });

  return { svgMarkup: svg, width, height };
}

async function waitForDocumentFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return;
  try {
    const ready = document.fonts.ready;
    if (ready && typeof ready.then === 'function') {
      await ready;
    }
  } catch {
    // Proceed gracefully if FontFaceSet rejects in restricted environments
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Renders any standalone React SVG element into a crisp 3x high-DPI PNG data URL
 * via an offscreen HTMLCanvasElement for PowerPoint & Google Slides fidelity.
 */
export async function rasterizeSvgElement(
  element: ReactElement,
  options: VisualRasterizeOptions = {},
): Promise<RasterizedImage | null> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }

  const rawMarkup = renderToStaticMarkup(element);
  const prepared = prepareStandaloneSvgMarkup(rawMarkup);
  if (!prepared) return null;

  const requestedScale = options.scale ?? 3;
  const maxDim = options.maxDimensionPx ?? 2100;
  const pad = options.paddingPx ?? 10;
  const bg = options.backgroundColor ?? '#FFFFFF';

  const contentW = prepared.width + pad * 2;
  const contentH = prepared.height + pad * 2;
  const clampedScale = Math.min(
    requestedScale,
    maxDim / Math.max(contentW, contentH, 1),
  );
  const scale = Math.max(1, clampedScale);

  const canvasW = Math.max(1, Math.round(contentW * scale));
  const canvasH = Math.max(1, Math.round(contentH * scale));

  const svgDataUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(prepared.svgMarkup)}`;

  try {
    await waitForDocumentFonts();
    const img = await loadImage(svgDataUri);
    // Ensure Safari/WebKit finishes decoding SVG bitmap before drawImage
    await img.decode?.().catch(() => {});
    const canvas = document.createElement('canvas');
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      img,
      Math.round(pad * scale),
      Math.round(pad * scale),
      Math.round(prepared.width * scale),
      Math.round(prepared.height * scale),
    );

    const dataUrl = canvas.toDataURL('image/png');
    return {
      dataUrl,
      width: canvasW,
      height: canvasH,
      aspectRatio: canvasW / canvasH,
    };
  } catch {
    return null;
  }
}

/**
 * Renders any QuestionVisual React SVG into a crisp 3x high-DPI PNG data URL
 * via an offscreen HTMLCanvasElement for 100% fidelity across PowerPoint & Google Slides.
 */
export async function rasterizeQuestionVisual(
  visual: QuestionVisual,
  mode: 'question' | 'answer',
  options: VisualRasterizeOptions = {},
): Promise<RasterizedImage | null> {
  return rasterizeSvgElement(
    createElement(QuestionVisualRenderer, { visual, mode }),
    options,
  );
}

function wrapRtlLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxLineWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const nextCandidate = `${current} ${words[i]}`;
    if (ctx.measureText(nextCandidate).width <= maxLineWidth) {
      current = nextCandidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

/**
 * Renders Dhivehi Thaana text onto a 3x high-DPI offscreen canvas using the
 * bundled Faruma.ttf font so classroom PCs without Faruma installed still show
 * sharp, accurately shaped RTL Thaana inside exported PowerPoint decks.
 */
export async function rasterizeDhivehiText(
  text: string,
  options: DhivehiRasterizeOptions,
): Promise<RasterizedImage | null> {
  const trimmed = text.trim();
  if (!trimmed || typeof document === 'undefined') {
    return null;
  }

  const fontSize = options.fontSizePx ?? 34;
  const maxWidth = options.maxWidthPx ?? 640;
  const scale = options.scale ?? 3;
  const padX = 24;
  const padY = 16;

  try {
    if (document.fonts && typeof document.fonts.load === 'function') {
      await document.fonts.load(`400 ${fontSize}px "Faruma"`);
    }
  } catch {
    // Proceed gracefully with fallback font if FontFaceSet rejects
  }
  await waitForDocumentFonts();

  const measureCanvas = document.createElement('canvas');
  const measureCtx = measureCanvas.getContext('2d');
  if (!measureCtx) return null;

  const fontSpec = `400 ${fontSize}px "Faruma", "MV Boli", "Thaana", sans-serif`;
  measureCtx.font = fontSpec;
  measureCtx.direction = 'rtl';

  const innerMaxW = Math.max(200, maxWidth - padX * 2);
  const lines = wrapRtlLines(measureCtx, trimmed, innerMaxW);
  if (lines.length === 0) return null;

  const lineHeight = Math.round(fontSize * 1.75);
  const widestLine = lines.reduce(
    (max, line) => Math.max(max, measureCtx.measureText(line).width),
    0,
  );
  const logicalW = Math.min(
    maxWidth,
    Math.max(240, Math.ceil(widestLine + padX * 2 + 12)),
  );
  const logicalH = Math.ceil(lines.length * lineHeight + padY * 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(logicalW * scale);
  canvas.height = Math.round(logicalH * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(scale, scale);

  // Rounded card fill + subtle border
  const r = 10;
  ctx.beginPath();
  ctx.moveTo(r, 0.5);
  ctx.lineTo(logicalW - r, 0.5);
  ctx.quadraticCurveTo(logicalW - 0.5, 0.5, logicalW - 0.5, r);
  ctx.lineTo(logicalW - 0.5, logicalH - r);
  ctx.quadraticCurveTo(logicalW - 0.5, logicalH - 0.5, logicalW - r, logicalH - 0.5);
  ctx.lineTo(r, logicalH - 0.5);
  ctx.quadraticCurveTo(0.5, logicalH - 0.5, 0.5, logicalH - r);
  ctx.lineTo(0.5, r);
  ctx.quadraticCurveTo(0.5, 0.5, r, 0.5);
  ctx.closePath();

  ctx.fillStyle = options.backgroundColor;
  ctx.fill();
  if (options.borderColor) {
    ctx.strokeStyle = options.borderColor;
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  ctx.font = fontSpec;
  ctx.direction = 'rtl';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = options.textColor;

  lines.forEach((line, idx) => {
    const y = padY + idx * lineHeight + lineHeight * 0.52;
    ctx.fillText(line, logicalW - padX, y);
  });

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: canvas.width,
    height: canvas.height,
    aspectRatio: logicalW / logicalH,
  };
}

export const defaultBrowserRasterizer: PptxRasterizer = {
  rasterizeVisual: rasterizeQuestionVisual,
  rasterizeDhivehi: rasterizeDhivehiText,
  rasterizeElement: rasterizeSvgElement,
};
