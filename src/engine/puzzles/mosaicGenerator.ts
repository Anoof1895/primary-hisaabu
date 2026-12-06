import { getUnitById, type CurriculumUnitId } from '../curriculumUnits';
import { generateUnitPuzzlePairs, type PuzzlePair } from '../puzzlePairs';
import { createRng, normalizeSeed } from '../rng';
import type { DifficultyTier, Grade } from '../types';
import {
  getMosaicArtworkById,
  MOSAIC_ARTWORKS,
  type MosaicArtworkId,
  type MosaicArtworkSpec,
} from './mosaicArtworks';

export type MosaicGridSize = '3x3' | '4x3';

export interface MosaicTile {
  tileNumber: number;
  row: number;
  col: number;
  pair: PuzzlePair;
  /** Exact monochrome SVG viewBox slice into the 480x360 artwork canvas */
  sliceX: number;
  sliceY: number;
  sliceW: number;
  sliceH: number;
}

export interface GeneratedMosaicPuzzle {
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  seed: string;
  gridSize: MosaicGridSize;
  cols: number;
  rows: number;
  artwork: MosaicArtworkSpec;
  masterViewBox: { x: number; y: number; w: number; h: number };
  /** Ordered row-major (row 0..rows-1, col 0..cols-1) for Page 1 Baseboard */
  baseboardTiles: MosaicTile[];
  /** Deterministically scrambled order for Page 2 Student Cut-Out Sheet */
  cutoutTiles: MosaicTile[];
}

/**
 * Generates a Picture-Reveal Cut & Paste Mosaic puzzle with strictly unique baseboard answers
 * and exact square SVG viewBox tile slices of one of 6 original Maldivian line-art artworks.
 */
export function generateMosaicPuzzle(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  gridSize: MosaicGridSize;
  seed: string;
  artworkId?: MosaicArtworkId | 'auto';
}): GeneratedMosaicPuzzle {
  const unit = getUnitById(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const cols = options.gridSize === '4x3' ? 4 : 3;
  const rows = 3;
  const tileCount = cols * rows;

  const rng = createRng(
    `${normalizedSeed}-MOSAIC-${options.unitId}-${options.tier}-${options.gridSize}`,
  );

  const artwork =
    options.artworkId && options.artworkId !== 'auto'
      ? getMosaicArtworkById(options.artworkId)
      : rng.pick(MOSAIC_ARTWORKS);

  const pairs = generateUnitPuzzlePairs(
    options.unitId,
    options.tier,
    tileCount,
    rng,
  );

  // Master artwork coordinate mapping:
  // - 3x3 uses centered 360x360 window (x: 60..420, y: 0..360) -> 120x120 square tiles
  // - 4x3 uses full 480x360 window (x: 0..480, y: 0..360) -> 120x120 square tiles
  const masterViewBox =
    cols === 3
      ? { x: 60, y: 0, w: 360, h: 360 }
      : { x: 0, y: 0, w: 480, h: 360 };
  const tileSvgSize = 120;

  const baseboardTiles: MosaicTile[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const idx = row * cols + col;
      baseboardTiles.push({
        tileNumber: idx + 1,
        row,
        col,
        pair: pairs[idx],
        sliceX: masterViewBox.x + col * tileSvgSize,
        sliceY: masterViewBox.y + row * tileSvgSize,
        sliceW: tileSvgSize,
        sliceH: tileSvgSize,
      });
    }
  }

  // Scramble cut-out order ensuring a clean derangement (no tile stays at its exact baseboard index)
  let cutoutTiles = rng.shuffle(baseboardTiles);
  for (let attempt = 0; attempt < 30; attempt++) {
    const candidate = rng.shuffle(baseboardTiles);
    const fixedPoints = candidate.filter(
      (t, i) => t.tileNumber === baseboardTiles[i].tileNumber,
    ).length;
    cutoutTiles = candidate;
    if (fixedPoints === 0) break;
  }

  return {
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    seed: normalizedSeed,
    gridSize: options.gridSize,
    cols,
    rows,
    artwork,
    masterViewBox,
    baseboardTiles,
    cutoutTiles,
  };
}
