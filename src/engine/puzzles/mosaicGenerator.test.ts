import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS } from '../curriculumUnits';
import { canonicalAnswerKey } from '../puzzlePairs';
import { MOSAIC_ARTWORKS } from './mosaicArtworks';
import { generateMosaicPuzzle } from './mosaicGenerator';

describe('mosaicGenerator — Picture-Reveal Cut & Paste Mosaic', () => {
  it('provides 6 original monochrome Maldivian line-art SVGs', () => {
    expect(MOSAIC_ARTWORKS).toHaveLength(6);
    for (const art of MOSAIC_ARTWORKS) {
      expect(art.svgContent).toContain('#111111');
      expect(art.title.length).toBeGreaterThan(2);
    }
  });

  it('generates 3x3 (9 tiles) and 4x3 (12 tiles) mosaics with unique answers, exact square viewBox slices, and scrambled cut-outs', () => {
    for (const gridSize of ['3x3', '4x3'] as const) {
      const puzzle = generateMosaicPuzzle({
        unitId: 'G4-U4',
        tier: 'core',
        gridSize,
        seed: 'MV-4K9P',
        artworkId: 'sea-turtle',
      });

      const expectedCount = gridSize === '3x3' ? 9 : 12;
      expect(puzzle.baseboardTiles).toHaveLength(expectedCount);
      expect(puzzle.cutoutTiles).toHaveLength(expectedCount);
      expect(puzzle.artwork.id).toBe('sea-turtle');

      const seenAnswers = new Set<string>();
      for (const tile of puzzle.baseboardTiles) {
        expect(tile.sliceW).toBe(120);
        expect(tile.sliceH).toBe(120);
        const key = canonicalAnswerKey(tile.pair.answer);
        expect(seenAnswers.has(key)).toBe(false);
        seenAnswers.add(key);
      }

      // Scrambled order contains exact same tiles and is deranged from baseboard order
      const baseboardNums = puzzle.baseboardTiles.map((t) => t.tileNumber);
      const cutoutNums = puzzle.cutoutTiles.map((t) => t.tileNumber);
      expect([...cutoutNums].sort((a, b) => a - b)).toEqual(baseboardNums);
      expect(cutoutNums).not.toEqual(baseboardNums);
    }
  });

  it('produces 100% unique answers across all 24 NIE units (Grades 4–6) in 4x3 mosaic mode', () => {
    expect(CURRICULUM_UNITS).toHaveLength(24);
    for (const unit of CURRICULUM_UNITS) {
      const puzzle = generateMosaicPuzzle({
        unitId: unit.id,
        tier: 'core',
        gridSize: '4x3',
        seed: 'MV-6G2M',
      });
      expect(puzzle.baseboardTiles).toHaveLength(12);
      const seen = new Set(
        puzzle.baseboardTiles.map((t) => canonicalAnswerKey(t.pair.answer)),
      );
      expect(seen.size, `${unit.id} must have 12 unique answers`).toBe(12);
    }
  });
});
