import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS } from '../curriculumUnits';
import { canonicalAnswerKey } from '../puzzlePairs';
import { generateTarsiaPuzzle } from './tarsiaGenerator';

describe('tarsiaGenerator — Shared-Edge Bijection & Cut-Out Safety', () => {
  it('generates valid 8-triangle (8 internal pairs) and 16-triangle (18 internal pairs) jigsaws with exact edge bijection', () => {
    for (const size of [8, 16] as const) {
      const puzzle = generateTarsiaPuzzle({
        unitId: 'G4-U3',
        tier: 'core',
        size,
        seed: 'MV-4K9P',
      });

      expect(puzzle.pieces).toHaveLength(size);
      expect(puzzle.cutoutPlacements).toHaveLength(size);
      expect(puzzle.matches).toHaveLength(size === 8 ? 8 : 18);

      const pieceById = new Map(puzzle.pieces.map((p) => [p.id, p]));
      const seenAnswers = new Set<string>();

      for (const m of puzzle.matches) {
        const fromPiece = pieceById.get(m.fromPieceId)!;
        const toPiece = pieceById.get(m.toPieceId)!;
        const fromEdge = fromPiece.edges[m.fromEdge];
        const toEdge = toPiece.edges[m.toEdge];

        expect(fromEdge.kind).toBe('prompt');
        expect(toEdge.kind).toBe('answer');
        expect(fromEdge.text).toBe(m.pair.prompt);
        expect(toEdge.text).toBe(m.pair.answer);
        expect(fromEdge.pairNumber).toBe(m.pairNumber);
        expect(toEdge.pairNumber).toBe(m.pairNumber);

        const ansKey = canonicalAnswerKey(m.pair.answer);
        expect(seenAnswers.has(ansKey)).toBe(false);
        seenAnswers.add(ansKey);
      }

      // Scrambled mode should not place paired hypotenuses back-to-back in the same cut-out square
      for (let i = 0; i < puzzle.cutoutPlacements.length; i += 2) {
        const a = puzzle.cutoutPlacements[i].piece;
        const b = puzzle.cutoutPlacements[i + 1].piece;
        expect(a.edges.hypotenuse.pairNumber).not.toBe(
          b.edges.hypotenuse.pairNumber,
        );
      }
    }
  });

  it('supports unscrambled mode and non-colliding Challenge outer decoys across all 24 units', () => {
    expect(CURRICULUM_UNITS).toHaveLength(24);
    for (const unit of CURRICULUM_UNITS) {
      const puzzle = generateTarsiaPuzzle({
        unitId: unit.id,
        tier: 'challenge',
        size: 16,
        seed: 'MV-7X2Q',
        includeDecoys: true,
        unscrambled: true,
      });

      expect(puzzle.matches).toHaveLength(18);
      const uniqueAns = new Set(
        puzzle.matches.map((m) => canonicalAnswerKey(m.pair.answer)),
      );
      expect(uniqueAns.size, `${unit.id} must have 18 unique Tarsia answers`).toBe(18);
      const decoyEdges = puzzle.pieces.flatMap((p) =>
        Object.values(p.edges).filter((e) => e.kind === 'decoy'),
      );
      expect(decoyEdges.length).toBeGreaterThan(0);

      // Unscrambled cut-out matches solved grid coordinates 1:1
      puzzle.cutoutPlacements.forEach((pl) => {
        expect(pl.cutCol).toBe(pl.piece.solvedCol);
        expect(pl.cutRow).toBe(pl.piece.solvedRow);
        expect(pl.cutHalf).toBe(pl.piece.solvedHalf);
      });
    }
  });
});
