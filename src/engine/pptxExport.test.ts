import JSZip from 'jszip';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { QuestionVisualRenderer } from '../components/visuals/QuestionVisualRenderer';
import { getOutcomeByCode } from '../data/syllabus';
import {
  generateLessonDeck,
  SLIDE_THEME_LIST,
  type SlideThemeId,
} from './lessonDeck';
import type { ManipulativeId } from './manipulativeRegistry';
import {
  buildLessonPptxFilename,
  generateLessonPptxBuffer,
} from './pptxExport';
import {
  prepareStandaloneSvgMarkup,
  type PptxRasterizer,
} from './svgToPng';

// Valid 1x1 transparent PNG data URL for jsdom testing
const MOCK_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

function createMockRasterizer(): {
  rasterizer: PptxRasterizer;
  visualCalls: Array<{ type: string; mode: 'question' | 'answer' }>;
  dhivehiCalls: string[];
} {
  const visualCalls: Array<{ type: string; mode: 'question' | 'answer' }> = [];
  const dhivehiCalls: string[] = [];

  const rasterizer: PptxRasterizer = {
    rasterizeVisual: vi.fn(async (visual, mode) => {
      visualCalls.push({ type: visual.type, mode });
      return {
        dataUrl: MOCK_PNG_DATA_URL,
        width: 900,
        height: 540,
        aspectRatio: 900 / 540,
      };
    }),
    rasterizeDhivehi: vi.fn(async (text) => {
      dhivehiCalls.push(text);
      return {
        dataUrl: MOCK_PNG_DATA_URL,
        width: 1200,
        height: 240,
        aspectRatio: 5,
      };
    }),
  };

  return { rasterizer, visualCalls, dhivehiCalls };
}

async function assertNoBrandingOrSeedOnAnySlide(zip: JSZip): Promise<void> {
  const slideFiles = Object.keys(zip.files).filter((f) =>
    /^ppt\/slides\/slide\d+\.xml$/.test(f),
  );
  for (const file of slideFiles) {
    const xml = await zip.file(file)!.async('string');
    expect(xml, `${file} must not contain "Primary Hisaabu"`).not.toContain(
      'Primary Hisaabu',
    );
    expect(xml, `${file} must not contain "Seed "`).not.toContain('Seed ');
  }
}

describe('pptxExport & svgToPng', () => {
  it('builds clean sanitized PowerPoint filenames', () => {
    const outcome = getOutcomeByCode('NAN404')!;
    expect(buildLessonPptxFilename(outcome)).toMatch(
      /^NAN404_[A-Za-z0-9_-]+_Lesson\.pptx$/,
    );
  });

  it('extracts standalone SVG markup with explicit xmlns and dimensions for QuestionVisualRenderer', () => {
    const outcome = getOutcomeByCode('NAO410')!;
    const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
    const visual = deck.slides[2].question.visual!;

    const html = renderToStaticMarkup(
      createElement(QuestionVisualRenderer, { visual, mode: 'answer' }),
    );
    const prepared = prepareStandaloneSvgMarkup(html);

    expect(prepared).not.toBeNull();
    expect(prepared!.svgMarkup).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(prepared!.width).toBeGreaterThan(50);
    expect(prepared!.height).toBeGreaterThan(30);
  });

  it('generates a valid 11-slide editable .pptx for NAN404 (with Place-Value board slide, speaker notes seed, and zero branding footer)', async () => {
    const outcome = getOutcomeByCode('NAN404')!;
    const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
    const { rasterizer, visualCalls, dhivehiCalls } = createMockRasterizer();

    const buffer = await generateLessonPptxBuffer(deck, {
      themeId: 'maldives-editorial',
      rasterizer,
    });

    expect(buffer.byteLength).toBeGreaterThan(10_000);

    // Verify PK ZIP signature
    const bytes = new Uint8Array(buffer);
    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4b); // 'K'

    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files).filter((f) =>
      /^ppt\/slides\/slide\d+\.xml$/.test(f),
    );
    const notesFiles = Object.keys(zip.files).filter((f) =>
      /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(f),
    );

    expect(slideFiles).toHaveLength(11);
    expect(notesFiles).toHaveLength(11);

    // Zero branding / seed on visible slides
    await assertNoBrandingOrSeedOnAnySlide(zip);

    // Verify editable native text inside Slide 1 and Slide 11 XML
    const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    const decodedSlide1 = slide1Xml.replace(/&amp;/g, '&');
    expect(decodedSlide1).toContain(outcome.shortTitle);
    expect(decodedSlide1).toContain('Learning Intention');
    expect(decodedSlide1).toContain('Success Criteria');

    const slide11Xml = await zip
      .file('ppt/slides/slide11.xml')!
      .async('string');
    expect(slide11Xml).toContain('Today I learned about...');

    // Verify Teacher Speaker Notes on Slide 1 quietly include the Seed ID
    const notes1Xml = await zip
      .file('ppt/notesSlides/notesSlide1.xml')!
      .async('string');
    expect(notes1Xml).toContain('NAN404');
    expect(notes1Xml).toContain('MV-4K9P');

    // Verify SVG visual rasterizer and Dhivehi Thaana rasterizer were called
    expect(visualCalls.some((c) => c.mode === 'question')).toBe(true);
    expect(visualCalls.some((c) => c.mode === 'answer')).toBe(true);
    expect(dhivehiCalls.length).toBeGreaterThan(0);
  });

  it('exports native editable/draggable manipulative slides, deep-link hyperlinks, and clean footers across ALL 8 manipulatives', async () => {
    const labCases: Array<{
      code: string;
      labId: ManipulativeId;
      themeId: SlideThemeId;
      expectedBoardToken: string;
    }> = [
      {
        code: 'NAF414',
        labId: 'fraction-wall',
        themeId: 'maldives-editorial',
        expectedBoardToken: '1/12',
      },
      {
        code: 'CDH535',
        labId: 'carroll-diagram',
        themeId: 'warm-studio',
        expectedBoardToken: 'Multiple of 5',
      },
      {
        code: 'NAO515',
        labId: 'integer-counters',
        themeId: 'chalkboard-botanical',
        expectedBoardToken: 'Counter Supply Tray',
      },
      {
        code: 'NAO410',
        labId: 'area-model',
        themeId: 'midnight-keynote',
        expectedBoardToken: 'Partition and multiply',
      },
      {
        code: 'NAN404',
        labId: 'place-value',
        themeId: 'warm-studio',
        expectedBoardToken: 'Movable Digit Tiles',
      },
      {
        code: 'MGP532',
        labId: 'cartesian-q1',
        themeId: 'maldives-editorial',
        expectedBoardToken: 'Draggable Points',
      },
      {
        code: 'MGP531',
        labId: 'protractor',
        themeId: 'chalkboard-botanical',
        expectedBoardToken: 'Reflex',
      },
      {
        code: 'MGM526',
        labId: 'cube-volume',
        themeId: 'midnight-keynote',
        expectedBoardToken: 'Total Volume',
      },
    ];

    for (const tc of labCases) {
      const outcome = getOutcomeByCode(tc.code)!;
      const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
      const { rasterizer } = createMockRasterizer();

      const buffer = await generateLessonPptxBuffer(deck, {
        themeId: tc.themeId,
        rasterizer,
      });

      const zip = await JSZip.loadAsync(buffer);
      const slideFiles = Object.keys(zip.files).filter((f) =>
        /^ppt\/slides\/slide\d+\.xml$/.test(f),
      );
      const notesFiles = Object.keys(zip.files).filter((f) =>
        /^ppt\/notesSlides\/notesSlide\d+\.xml$/.test(f),
      );

      expect(slideFiles, `${tc.code} should have 11 slides`).toHaveLength(11);
      expect(notesFiles, `${tc.code} should have 11 notes`).toHaveLength(11);

      // No branding or seed on any visible slide
      await assertNoBrandingOrSeedOnAnySlide(zip);

      // Slide 6 ("We Do") has clickable live-lab badge and hyperlink relationship
      const slide6Xml = await zip.file('ppt/slides/slide6.xml')!.async('string');
      expect(slide6Xml).toContain('Open Live Interactive Lab');

      const slide6Rels = await zip
        .file('ppt/slides/_rels/slide6.xml.rels')!
        .async('string');
      expect(slide6Rels).toContain(`outcome=${tc.code}`);
      expect(slide6Rels).toContain(`lab=${tc.labId}`);

      // Slide 8 is the native editable/draggable Board Activity slide
      const slide8Xml = await zip.file('ppt/slides/slide8.xml')!.async('string');
      expect(slide8Xml).toContain('Board Activity / Interactive Visual');
      expect(slide8Xml).toContain(tc.expectedBoardToken);

      const notes8Xml = await zip
        .file('ppt/notesSlides/notesSlide8.xml')!
        .async('string');
      expect(notes8Xml).toContain(tc.code);
      expect(notes8Xml).toContain(`lab=${tc.labId}`);
    }
  });

  it('exports 10 slides cleanly for outcomes without a mapped manipulative (CDH534)', async () => {
    const outcome = getOutcomeByCode('CDH534')!;
    const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');
    const { rasterizer, visualCalls } = createMockRasterizer();

    const buffer = await generateLessonPptxBuffer(deck, {
      themeId: 'chalkboard-botanical',
      rasterizer,
    });

    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files).filter((f) =>
      /^ppt\/slides\/slide\d+\.xml$/.test(f),
    );
    expect(slideFiles).toHaveLength(10);
    expect(visualCalls.length).toBeGreaterThanOrEqual(4);
    await assertNoBrandingOrSeedOnAnySlide(zip);
  });

  it('exports all 4 Studio Themes with matching cover spine hex colors and zero branding clutter', async () => {
    const outcome = getOutcomeByCode('NAN404')!;
    const deck = generateLessonDeck(outcome, 'MV-4K9P', 'FAEC');

    for (const theme of SLIDE_THEME_LIST) {
      const { rasterizer } = createMockRasterizer();
      const buffer = await generateLessonPptxBuffer(deck, {
        themeId: theme.id,
        rasterizer,
      });
      const zip = await JSZip.loadAsync(buffer);
      await assertNoBrandingOrSeedOnAnySlide(zip);

      const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
      // Asymmetric editorial cover spine uses exact coverBg color hex (without #)
      expect(slide1Xml.toUpperCase()).toContain(
        theme.coverBg.replace('#', '').toUpperCase(),
      );
    }
  });
});
