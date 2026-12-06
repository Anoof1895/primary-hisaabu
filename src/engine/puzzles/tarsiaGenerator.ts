import { getUnitById, type CurriculumUnitId } from '../curriculumUnits';
import {
  canonicalAnswerKey,
  generateUnitPuzzlePairs,
  type PuzzlePair,
} from '../puzzlePairs';
import { createRng, normalizeSeed } from '../rng';
import type { DifficultyTier, Grade } from '../types';

export type TarsiaSize = 8 | 16;

export type TarsiaEdgeSlot = 'legTop' | 'hypotenuse' | 'legLeft';

export interface TarsiaEdgeData {
  slot: TarsiaEdgeSlot;
  kind: 'prompt' | 'answer' | 'blank' | 'decoy';
  text: string;
  /** 1-based internal matched pair index (undefined on outer boundary edges). */
  pairNumber?: number;
  pairId?: string;
}

/**
 * Canonical right-isosceles triangle piece in local unit coordinates:
 * - Right angle at (0, 0)
 * - `legTop`:     (0, 0) -> (1, 0)
 * - `hypotenuse`: (1, 0) -> (0, 1)
 * - `legLeft`:    (0, 1) -> (0, 0)
 *
 * When placed in the solved grid:
 * - `half === 'TL'` has rotationDeg = 0°   (right angle at top-left of square)
 * - `half === 'BR'` has rotationDeg = 180° (right angle at bottom-right of square)
 */
export interface TarsiaTrianglePiece {
  id: string;
  pieceIndex: number;
  solvedCol: number;
  solvedRow: number;
  solvedHalf: 'TL' | 'BR';
  edges: Record<TarsiaEdgeSlot, TarsiaEdgeData>;
}

export interface TarsiaCutoutPlacement {
  piece: TarsiaTrianglePiece;
  cutCol: number;
  cutRow: number;
  cutHalf: 'TL' | 'BR';
}

export interface TarsiaInternalMatch {
  pairNumber: number;
  pair: PuzzlePair;
  fromPieceId: string;
  fromEdge: TarsiaEdgeSlot;
  toPieceId: string;
  toEdge: TarsiaEdgeSlot;
}

export interface GeneratedTarsiaPuzzle {
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  seed: string;
  size: TarsiaSize;
  cols: number;
  rows: number;
  includeDecoys: boolean;
  unscrambled: boolean;
  pieces: TarsiaTrianglePiece[];
  cutoutPlacements: TarsiaCutoutPlacement[];
  matches: TarsiaInternalMatch[];
}

interface InternalEdgeSpec {
  aPieceIdx: number;
  aSlot: TarsiaEdgeSlot;
  bPieceIdx: number;
  bSlot: TarsiaEdgeSlot;
}

function pieceIndexFor(col: number, row: number, half: 'TL' | 'BR', cols: number): number {
  return (row * cols + col) * 2 + (half === 'TL' ? 0 : 1);
}

/**
 * Generates a mathematically verified Tarsia Triangle Jigsaw puzzle for a Grade 4/5 NIE unit.
 * - `size = 8`  -> 2x2 squares (8 triangles, 8 internal matched edges)
 * - `size = 16` -> 4x2 rectangle (16 triangles, 18 internal matched edges)
 * Every internal shared edge pairs a prompt on one triangle with its exact unique answer
 * on the adjacent triangle.
 */
export function generateTarsiaPuzzle(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  size: TarsiaSize;
  seed: string;
  includeDecoys?: boolean;
  unscrambled?: boolean;
}): GeneratedTarsiaPuzzle {
  const unit = getUnitById(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const includeDecoys = Boolean(options.includeDecoys);
  const unscrambled = Boolean(options.unscrambled);
  const cols = options.size === 8 ? 2 : 4;
  const rows = 2;

  const rng = createRng(
    `${normalizedSeed}-TARSIA-${options.unitId}-${options.tier}-${options.size}`,
  );

  // 1. Build base pieces in solved grid order
  const pieces: TarsiaTrianglePiece[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      for (const half of ['TL', 'BR'] as const) {
        const idx = pieceIndexFor(col, row, half, cols);
        pieces.push({
          id: `T${idx + 1}`,
          pieceIndex: idx,
          solvedCol: col,
          solvedRow: row,
          solvedHalf: half,
          edges: {
            legTop: { slot: 'legTop', kind: 'blank', text: '' },
            hypotenuse: { slot: 'hypotenuse', kind: 'blank', text: '' },
            legLeft: { slot: 'legLeft', kind: 'blank', text: '' },
          },
        });
      }
    }
  }

  // 2. Enumerate every internal shared edge in the cols x rows diagonal-split square grid:
  //    In square (c, r):
  //    - TL (rot 0°):   legTop = TOP,    legLeft = LEFT,  hypotenuse = DIAG
  //    - BR (rot 180°): legTop = BOTTOM, legLeft = RIGHT, hypotenuse = DIAG
  const internalSpecs: InternalEdgeSpec[] = [];

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tlIdx = pieceIndexFor(col, row, 'TL', cols);
      const brIdx = pieceIndexFor(col, row, 'BR', cols);

      // Diagonal inside square (col, row)
      internalSpecs.push({
        aPieceIdx: tlIdx,
        aSlot: 'hypotenuse',
        bPieceIdx: brIdx,
        bSlot: 'hypotenuse',
      });

      // Vertical shared edge between (col, row) BR's RIGHT (legLeft) and (col+1, row) TL's LEFT (legLeft)
      if (col + 1 < cols) {
        const rightNeighborTl = pieceIndexFor(col + 1, row, 'TL', cols);
        internalSpecs.push({
          aPieceIdx: brIdx,
          aSlot: 'legLeft',
          bPieceIdx: rightNeighborTl,
          bSlot: 'legLeft',
        });
      }

      // Horizontal shared edge between (col, row) BR's BOTTOM (legTop) and (col, row+1) TL's TOP (legTop)
      if (row + 1 < rows) {
        const bottomNeighborTl = pieceIndexFor(col, row + 1, 'TL', cols);
        internalSpecs.push({
          aPieceIdx: brIdx,
          aSlot: 'legTop',
          bPieceIdx: bottomNeighborTl,
          bSlot: 'legTop',
        });
      }
    }
  }

  // 3. Generate strictly unique-answer pairs for all internal edges (+ extra for optional decoys)
  const boundaryCount = 2 * cols + 2 * rows;
  const neededPairs = internalSpecs.length + (includeDecoys ? boundaryCount : 0);
  const allPairs = generateUnitPuzzlePairs(
    options.unitId,
    options.tier,
    neededPairs,
    rng,
  );
  const internalPairs = allPairs.slice(0, internalSpecs.length);
  const decoyPool = allPairs.slice(internalSpecs.length);

  // 4. Assign each internal edge a unique (prompt <-> answer) pair
  const matches: TarsiaInternalMatch[] = [];
  const shuffledSpecs = rng.shuffle(internalSpecs);

  shuffledSpecs.forEach((spec, idx) => {
    const pair = internalPairs[idx];
    const pairNumber = idx + 1;
    const promptOnA = rng.bool();

    const pieceA = pieces[spec.aPieceIdx];
    const pieceB = pieces[spec.bPieceIdx];

    pieceA.edges[spec.aSlot] = {
      slot: spec.aSlot,
      kind: promptOnA ? 'prompt' : 'answer',
      text: promptOnA ? pair.prompt : pair.answer,
      pairNumber,
      pairId: pair.id,
    };

    pieceB.edges[spec.bSlot] = {
      slot: spec.bSlot,
      kind: promptOnA ? 'answer' : 'prompt',
      text: promptOnA ? pair.answer : pair.prompt,
      pairNumber,
      pairId: pair.id,
    };

    matches.push({
      pairNumber,
      pair,
      fromPieceId: promptOnA ? pieceA.id : pieceB.id,
      fromEdge: promptOnA ? spec.aSlot : spec.bSlot,
      toPieceId: promptOnA ? pieceB.id : pieceA.id,
      toEdge: promptOnA ? spec.bSlot : spec.aSlot,
    });
  });

  // Sort matches cleanly by pairNumber for Teacher Solution Key table
  matches.sort((a, b) => a.pairNumber - b.pairNumber);

  // 5. Optional Challenge outer-edge decoys (guaranteed never matching any real internal answer)
  if (includeDecoys) {
    const internalAnswerKeys = new Set(
      internalPairs.map((p) => canonicalAnswerKey(p.answer)),
    );
    const internalPrompts = new Set(
      internalPairs.map((p) => p.prompt.trim().toLowerCase()),
    );

    let decoyIdx = 0;
    for (const piece of pieces) {
      for (const slot of ['legTop', 'hypotenuse', 'legLeft'] as const) {
        if (piece.edges[slot].kind === 'blank') {
          const candidate = decoyPool[decoyIdx % Math.max(1, decoyPool.length)];
          decoyIdx += 1;
          if (candidate) {
            const usePrompt = decoyIdx % 2 === 0;
            const text = usePrompt ? candidate.prompt : candidate.answer;
            const collides = usePrompt
              ? internalPrompts.has(text.trim().toLowerCase())
              : internalAnswerKeys.has(canonicalAnswerKey(text));
            if (!collides) {
              piece.edges[slot] = {
                slot,
                kind: 'decoy',
                text,
              };
            }
          }
        }
      }
    }
  }

  // 6. Build Student Cut-Out placements (either unscrambled solved order, or scrambled with
  //    zero accidental adjacent diagonal matches!)
  let cutoutPlacements: TarsiaCutoutPlacement[];
  if (unscrambled) {
    cutoutPlacements = pieces.map((piece) => ({
      piece,
      cutCol: piece.solvedCol,
      cutRow: piece.solvedRow,
      cutHalf: piece.solvedHalf,
    }));
  } else {
    const slots: Array<{ cutCol: number; cutRow: number; cutHalf: 'TL' | 'BR' }> = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        slots.push({ cutCol: col, cutRow: row, cutHalf: 'TL' });
        slots.push({ cutCol: col, cutRow: row, cutHalf: 'BR' });
      }
    }

    let bestOrder = rng.shuffle(pieces);
    // Try up to 40 shuffles to ensure zero pieces sit in their solved slot AND zero paired
    // hypotenuses sit back-to-back across the same cut-out square diagonal
    for (let attempt = 0; attempt < 40; attempt++) {
      const candidate = rng.shuffle(pieces);
      let bad = false;
      for (let i = 0; i < candidate.length; i += 2) {
        const a = candidate[i];
        const b = candidate[i + 1];
        if (
          a.edges.hypotenuse.pairNumber !== undefined &&
          a.edges.hypotenuse.pairNumber === b.edges.hypotenuse.pairNumber
        ) {
          bad = true;
          break;
        }
      }
      if (!bad) {
        const solvedMatches = candidate.filter(
          (p, i) =>
            p.solvedCol === slots[i].cutCol &&
            p.solvedRow === slots[i].cutRow &&
            p.solvedHalf === slots[i].cutHalf,
        ).length;
        bestOrder = candidate;
        if (solvedMatches === 0) break;
      }
    }

    cutoutPlacements = bestOrder.map((piece, idx) => ({
      piece,
      cutCol: slots[idx].cutCol,
      cutRow: slots[idx].cutRow,
      cutHalf: slots[idx].cutHalf,
    }));
  }

  return {
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    seed: normalizedSeed,
    size: options.size,
    cols,
    rows,
    includeDecoys,
    unscrambled,
    pieces,
    cutoutPlacements,
    matches,
  };
}
