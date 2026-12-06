import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';
import { getOutcomeByCode } from '../data/syllabus';
import { generateLessonDeck } from './lessonDeck';
import { generateLessonPptxBuffer } from './pptxExport';
import type { PptxRasterizer } from './svgToPng';
import {
  buildPptxSlidePlan,
  countActiveTeachCustomizations,
  DEFAULT_TEACH_OPTIONS,
  getVisibleSlideIndices,
  sanitizeTeachOptions,
} from './teachOptions';

const MOCK_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

function createMockRasterizer(): PptxRasterizer {
  return {
    rasterizeVisual: vi.fn(async () => ({
      dataUrl: MOCK_PNG_DATA_URL,
      width: 900,
      height: 540,
      aspectRatio: 900 / 540,
    })),
    rasterizeDhivehi: vi.fn(async () => ({
      dataUrl: MOCK_PNG_DATA_URL,
      width: 1200,
      height: 240,
      aspectRatio: 5,
    })),
  };
}

describe('teachOptions & customizable PPTX export', () => {
  it('sanitizes invalid inputs and counts active customizations accurately', () => {
    expect(sanitizeTeachOptions(null)).toEqual(DEFAULT_TEACH_OPTIONS);
    expect(
      sanitizeTeachOptions({
        includeWarmup: false,
        slideFont: 'unknown-font',
        includeLiveLabLink: 'yes',
      }),
    ).toEqual({
      ...DEFAULT_TEACH_OPTIONS,
      includeWarmup: false,
      slideFont: 'ibm-plex',
      includeLiveLabLink: true,
    });

    expect(countActiveTeachCustomizations(DEFAULT_TEACH_OPTIONS)).toBe(0);
    expect(
      countActiveTeachCustomizations({
        ...DEFAULT_TEACH_OPTIONS,
        includeWarmup: false,
        includeLiveLabLink: false,
        slideFont: 'lexend',
      }),
    ).toBe(3);
  });

  it('computes visible live slides and PPTX slide plans accurately', () => {
    expect(getVisibleSlideIndices(DEFAULT_TEACH_OPTIONS)).toEqual([
      0, 1, 2, 3, 4, 5,
    ]);
    expect(
      getVisibleSlideIndices({
        ...DEFAULT_TEACH_OPTIONS,
        includeWarmup: false,
        includeExitTicket: false,
      }),
    ).toEqual([0, 2, 3, 4]);

    // Default with lab = 11 slides; without lab = 10 slides
    expect(buildPptxSlidePlan(DEFAULT_TEACH_OPTIONS, true)).toHaveLength(11);
    expect(buildPptxSlidePlan(DEFAULT_TEACH_OPTIONS, false)).toHaveLength(10);

    // Minimal (all optional slides OFF) = Title + I Do (2) + We Do (2) = 5 slides
    expect(
      buildPptxSlidePlan(
        {
          ...DEFAULT_TEACH_OPTIONS,
          includeWarmup: false,
          includeBoardSlide: false,
          includeWhiteboard: false,
          includeExitTicket: false,
        },
        true,
      ),
    ).toEqual(['title', 'ido-q', 'ido-a', 'wedo-q', 'wedo-a']);
  });

  it('exports fewer PPTX slides, omits live-lab hyperlinks when disabled, and applies chosen slide font', async () => {
    const outcome = getOutcomeByCode('NAF414')!;
    const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
    const rasterizer = createMockRasterizer();

    const buffer = await generateLessonPptxBuffer(deck, {
      themeId: 'maldives-editorial',
      rasterizer,
      teachOptions: {
        includeWarmup: false,
        includeBoardSlide: false,
        includeWhiteboard: true,
        includeExitTicket: false,
        includeLiveLabLink: false,
        slideFont: 'lexend',
      },
    });

    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files).filter((f) =>
      /^ppt\/slides\/slide\d+\.xml$/.test(f),
    );
    // Title (1) + I Do (2) + We Do (2) + You Do (2) = 7 slides
    expect(slideFiles).toHaveLength(7);

    const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    expect(slide1Xml).toContain('Lexend');
    expect(slide1Xml).toContain('1 / 7');

    // No live lab link badge or hyperlink relationship anywhere
    for (const file of slideFiles) {
      const xml = await zip.file(file)!.async('string');
      expect(xml).not.toContain('Open Live Interactive Lab');
    }
    const relFiles = Object.keys(zip.files).filter((f) =>
      /^ppt\/slides\/_rels\/slide\d+\.xml\.rels$/.test(f),
    );
    for (const rel of relFiles) {
      const relXml = await zip.file(rel)!.async('string');
      expect(relXml).not.toContain('lab=');
    }
  });

  it('supports Times New Roman in TeachOptions and exports native Times New Roman in PPTX XML', async () => {
    const sanitized = sanitizeTeachOptions({ slideFont: 'times-new-roman' });
    expect(sanitized.slideFont).toBe('times-new-roman');
    expect(countActiveTeachCustomizations(sanitized)).toBe(1);

    const outcome = getOutcomeByCode('NAN404')!;
    const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
    const rasterizer = createMockRasterizer();
    const buffer = await generateLessonPptxBuffer(deck, {
      themeId: 'maldives-editorial',
      rasterizer,
      teachOptions: { slideFont: 'times-new-roman' },
    });

    const zip = await JSZip.loadAsync(buffer);
    const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    expect(slide1Xml).toContain('Times New Roman');
  });
});
