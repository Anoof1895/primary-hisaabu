import JSZip from 'jszip';
import { describe, expect, it, vi } from 'vitest';
import { SLIDE_THEME_LIST } from './lessonDeck';
import {
  applyProjectorQuizEdits,
  generateProjectorQuiz,
} from './projectorQuiz';
import {
  buildQuizPptxFilename,
  generateQuizPptxBuffer,
  getQuizFontPptxFace,
} from './quizPptxExport';
import type { PptxRasterizer } from './svgToPng';

const MOCK_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=';

function createMockRasterizer(): {
  rasterizer: PptxRasterizer;
  visualCalls: Array<{ type: string; mode: 'question' | 'answer' }>;
  elementCalls: number;
} {
  const visualCalls: Array<{ type: string; mode: 'question' | 'answer' }> = [];
  let elementCalls = 0;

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
    rasterizeDhivehi: vi.fn(async () => ({
      dataUrl: MOCK_PNG_DATA_URL,
      width: 1200,
      height: 220,
      aspectRatio: 1200 / 220,
    })),
    rasterizeElement: vi.fn(async () => {
      elementCalls += 1;
      return {
        dataUrl: MOCK_PNG_DATA_URL,
        width: 1200,
        height: 600,
        aspectRatio: 2,
      };
    }),
  };

  return {
    rasterizer,
    visualCalls,
    get elementCalls() {
      return elementCalls;
    },
  };
}

async function assertZeroBrandingOrSeedOnVisibleSlides(
  zip: JSZip,
): Promise<void> {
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

describe('quizPptxExport (Phase 2B 1-Click Quiz PowerPoint Deck)', () => {
  it('builds clean sanitized <Grade>_U<N>_<Unit>_Quiz.pptx filenames', () => {
    const quiz = generateProjectorQuiz({
      unitId: 'G4-U3',
      tier: 'core',
      roundCount: 8,
      seed: 'MV-4K9P',
    });
    expect(buildQuizPptxFilename(quiz)).toBe('G4_U3_Fractions_Quiz.pptx');
    expect(getQuizFontPptxFace('times-new-roman')).toBe('Times New Roman');
    expect(getQuizFontPptxFace('ibm-plex')).toBe('IBM Plex Sans');
  });

  it('generates a valid editable 18-slide .pptx for an 8-round quiz with 3x SVGs, Speaker Notes, Times New Roman font, and ZERO branding/seed clutter', async () => {
    const quiz = generateProjectorQuiz({
      unitId: 'G4-U6',
      tier: 'core',
      roundCount: 8,
      seed: 'MV-4K9P',
    });
    const mock = createMockRasterizer();

    const buffer = await generateQuizPptxBuffer(quiz, {
      themeId: 'chalkboard-botanical',
      fontFamily: 'times-new-roman',
      schoolName: 'FAEC',
      rasterizer: mock.rasterizer,
    });

    expect(buffer.byteLength).toBeGreaterThan(15_000);

    // Verify ZIP PK signature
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

    // 1 Title + 8*2 Q/A pairs + 1 NIE Coverage Summary = 18 slides
    expect(slideFiles).toHaveLength(18);
    expect(notesFiles).toHaveLength(18);

    // Strict zero branding / seed footer clutter check
    await assertZeroBrandingOrSeedOnVisibleSlides(zip);

    // Verify Times New Roman font is respected in slide XML
    const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
    expect(slide1Xml).toContain('Times New Roman');
    expect(slide1Xml).toContain('Whole-Class Quiz Show');

    // Verify final slide lists NIE Curriculum Coverage Summary
    const finalSlideXml = await zip
      .file('ppt/slides/slide18.xml')!
      .async('string');
    expect(finalSlideXml).toContain('NIE Curriculum Coverage Summary');
    expect(finalSlideXml).toContain('MGS428');
    expect(finalSlideXml).toContain('MGS429');

    // Verify Speaker Notes quietly include Reference Code & NIE indicators
    const notes1Xml = await zip
      .file('ppt/notesSlides/notesSlide1.xml')!
      .async('string');
    expect(notes1Xml).toContain('MV-4K9P');

    // Verify 3x DPI rasterizers were invoked for Visual Challenges (Q+A) and OddOneOut/Riddle/Cryptarithm (3*2 = 6)
    expect(mock.visualCalls.some((c) => c.mode === 'question')).toBe(true);
    expect(mock.visualCalls.some((c) => c.mode === 'answer')).toBe(true);
    expect(mock.elementCalls).toBe(6);
  });

  it('generates a valid 26-slide .pptx for a 12-round Grade 5 quiz', async () => {
    const quiz = generateProjectorQuiz({
      unitId: 'G5-U1',
      tier: 'challenge',
      roundCount: 12,
      seed: 'MV-7X2Q',
    });
    const mock = createMockRasterizer();

    const buffer = await generateQuizPptxBuffer(quiz, {
      themeId: 'maldives-editorial',
      fontFamily: 'ibm-plex',
      rasterizer: mock.rasterizer,
    });

    const zip = await JSZip.loadAsync(buffer);
    const slideFiles = Object.keys(zip.files).filter((f) =>
      /^ppt\/slides\/slide\d+\.xml$/.test(f),
    );
    // 1 Title + 12*2 Q/A pairs + 1 Coverage Summary = 26 slides
    expect(slideFiles).toHaveLength(26);
    await assertZeroBrandingOrSeedOnVisibleSlides(zip);
  });

  it('exports all 4 Studio Themes and preserves inline round title/prompt edits & hide-outcome toggle', async () => {
    const baseQuiz = generateProjectorQuiz({
      unitId: 'G4-U1',
      tier: 'core',
      roundCount: 8,
      seed: 'MV-4K9P',
    });
    const firstRound = baseQuiz.rounds[0];
    const editedQuiz = applyProjectorQuizEdits(baseQuiz, {
      roundTitles: { [firstRound.id]: 'Custom Speed Warm-Up' },
      roundPrompts: { [firstRound.id]: 'What is 45 + 55 mentally?' },
    });

    for (const theme of SLIDE_THEME_LIST) {
      const mock = createMockRasterizer();
      const buffer = await generateQuizPptxBuffer(editedQuiz, {
        themeId: theme.id,
        fontFamily: 'ibm-plex',
        showOutcomeAndPoints: false,
        rasterizer: mock.rasterizer,
      });
      const zip = await JSZip.loadAsync(buffer);
      await assertZeroBrandingOrSeedOnVisibleSlides(zip);

      const slide1Xml = await zip.file('ppt/slides/slide1.xml')!.async('string');
      expect(slide1Xml.toUpperCase()).toContain(
        theme.coverBg.replace('#', '').toUpperCase(),
      );

      const slide2Xml = await zip.file('ppt/slides/slide2.xml')!.async('string');
      expect(slide2Xml).toContain('Custom Speed Warm-Up');
      expect(slide2Xml).toContain('What is 45 + 55 mentally?');
      expect(slide2Xml).not.toContain('pts');
    }
  });
});
