import { describe, expect, it } from 'vitest';
import {
  generateKenKenSheet,
  solveKenKen,
  type KenKenSize,
} from './kenkenGenerator';

const SEEDS = ['MV-4K9P', 'MV-7H2X', 'MV-9Q3L', 'MV-2D8W', 'MV-5N6R', 'MV-8T4C'];

function isLatinSquare(grid: number[][], size: number): boolean {
  for (let r = 0; r < size; r++) {
    const rowSet = new Set(grid[r]);
    if (rowSet.size !== size) return false;
    for (let v = 1; v <= size; v++) {
      if (!rowSet.has(v)) return false;
    }
  }
  for (let c = 0; c < size; c++) {
    const colSet = new Set<number>();
    for (let r = 0; r < size; r++) colSet.add(grid[r][c]);
    if (colSet.size !== size) return false;
  }
  return true;
}

describe('kenkenGenerator — Backtracking Unique-Solution Calcudoku Grids', () => {
  it('guarantees strictly 1 unique valid Latin-square solution across 3×3, 4×4, and 5×5 seeds', () => {
    const sizes: readonly KenKenSize[] = [3, 4, 5];

    for (const size of sizes) {
      const tier = size === 3 ? 'support' : size === 4 ? 'core' : 'challenge';
      for (const seed of SEEDS) {
        const sheet = generateKenKenSheet({
          unitId: size === 5 ? 'G5-U2' : 'G4-U2',
          tier,
          size,
          seed,
        });

        // 3×3 renders 2 grids per page; 4×4 and 5×5 render 1 grid per page
        expect(sheet.puzzles).toHaveLength(size === 3 ? 2 : 1);

        for (const puzzle of sheet.puzzles) {
          expect(puzzle.size).toBe(size);
          expect(isLatinSquare(puzzle.solution, size)).toBe(true);

          // Every cell belongs to exactly 1 cage
          const covered = new Set<string>();
          for (const cage of puzzle.cages) {
            expect(cage.cells.length).toBeGreaterThanOrEqual(1);
            expect(cage.cells.length).toBeLessThanOrEqual(3);
            for (const cell of cage.cells) {
              const key = `${cell.row},${cell.col}`;
              expect(covered.has(key)).toBe(false);
              covered.add(key);
              expect(puzzle.cageIdGrid[cell.row][cell.col]).toBe(cage.id);
            }
          }
          expect(covered.size).toBe(size * size);

          // Independent backtracking check confirms strictly 1 unique solution matching puzzle.solution
          const solutions = solveKenKen(size, puzzle.cages, 2);
          expect(solutions, `Non-unique KenKen ${size}×${size} seed ${seed}`).toHaveLength(1);
          expect(solutions[0]).toEqual(puzzle.solution);
          expect(puzzle.verifiedUniqueSolutions).toBe(1);
        }
      }
    }
  });

  it('is strictly deterministic for identical seeds', () => {
    const a = generateKenKenSheet({ unitId: 'G5-U1', tier: 'challenge', size: 5, seed: 'MV-4K9P' });
    const b = generateKenKenSheet({ unitId: 'G5-U1', tier: 'challenge', size: 5, seed: 'MV-4K9P' });
    expect(a).toEqual(b);
  });
});
