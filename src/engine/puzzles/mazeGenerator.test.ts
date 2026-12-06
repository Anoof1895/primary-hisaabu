import { describe, expect, it } from 'vitest';
import { CURRICULUM_UNITS } from '../curriculumUnits';
import { generateMazePuzzle, verifyMazeUniquePath } from './mazeGenerator';

describe('mazeGenerator — Unique Path Solver & Zero Arrow Collisions', () => {
  it('generates a verified unique valid path from START to FINISH across all 24 units (3x4 and 4x4)', () => {
    for (const unit of CURRICULUM_UNITS) {
      for (const gridSize of ['3x4', '4x4'] as const) {
        const maze = generateMazePuzzle({
          unitId: unit.id,
          tier: gridSize === '4x4' ? 'challenge' : 'core',
          gridSize,
          seed: 'MV-4K9P',
        });

        const check = verifyMazeUniquePath(maze);
        expect(check.valid, `${unit.id} ${gridSize}: ${check.reason}`).toBe(true);
        expect(maze.solutionSteps.length).toBeGreaterThanOrEqual(
          gridSize === '4x4' ? 10 : 8,
        );
        expect(maze.cells[0][0].isStart).toBe(true);
        expect(maze.cells[maze.rows - 1][maze.cols - 1].isFinish).toBe(true);
      }
    }
  });
});
