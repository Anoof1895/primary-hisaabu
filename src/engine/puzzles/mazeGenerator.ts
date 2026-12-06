import { getUnitById, type CurriculumUnitId } from '../curriculumUnits';
import {
  canonicalAnswerKey,
  generateUnitPuzzlePairs,
  type PuzzlePair,
} from '../puzzlePairs';
import { createRng, normalizeSeed, type Rng } from '../rng';
import type { DifficultyTier, Grade } from '../types';

export type MazeGridSize = '3x4' | '4x4';

export type MazeDirection = 'right' | 'left' | 'down' | 'up';

export interface MazeArrow {
  fromRow: number;
  fromCol: number;
  toRow: number;
  toCol: number;
  direction: MazeDirection;
  label: string;
  isCorrect: boolean;
}

export interface MazeCell {
  id: string;
  row: number;
  col: number;
  isStart: boolean;
  isFinish: boolean;
  onSolutionPath: boolean;
  /** 1-based step index along the winning path (undefined for off-path decoy boxes). */
  pathStep?: number;
  /** Question pair inside this box (undefined only for FINISH). */
  pair?: PuzzlePair;
  arrows: MazeArrow[];
}

export interface GeneratedMazePuzzle {
  unitId: CurriculumUnitId;
  unitTitle: string;
  grade: Grade;
  tier: DifficultyTier;
  seed: string;
  gridSize: MazeGridSize;
  cols: number;
  rows: number;
  cells: MazeCell[][];
  /** Ordered coordinates from START to FINISH */
  solutionPath: Array<{ row: number; col: number }>;
  /** Ordered winning steps (each box along the path before FINISH + its exact answer) */
  solutionSteps: Array<{
    step: number;
    row: number;
    col: number;
    pair: PuzzlePair;
    direction: MazeDirection;
  }>;
}

interface Coord {
  row: number;
  col: number;
}

function edgeKey(a: Coord, b: Coord): string {
  const k1 = `${a.row},${a.col}`;
  const k2 = `${b.row},${b.col}`;
  return k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
}

function directionBetween(from: Coord, to: Coord): MazeDirection {
  if (to.col > from.col) return 'right';
  if (to.col < from.col) return 'left';
  if (to.row > from.row) return 'down';
  return 'up';
}

function getNeighbors(c: Coord, rows: number, cols: number): Coord[] {
  const dirs: Coord[] = [
    { row: c.row, col: c.col + 1 },
    { row: c.row + 1, col: c.col },
    { row: c.row, col: c.col - 1 },
    { row: c.row - 1, col: c.col },
  ];
  return dirs.filter(
    (n) => n.row >= 0 && n.row < rows && n.col >= 0 && n.col < cols,
  );
}

/**
 * Finds a deterministic self-avoiding path from (0,0) to (rows-1, cols-1)
 * with length inside [minLen, maxLen] using randomized backtracking DFS.
 */
function findSelfAvoidingPath(
  rows: number,
  cols: number,
  minLen: number,
  maxLen: number,
  rng: Rng,
): Coord[] {
  const target: Coord = { row: rows - 1, col: cols - 1 };
  const visited = Array.from({ length: rows }, () =>
    Array<boolean>(cols).fill(false),
  );
  const path: Coord[] = [{ row: 0, col: 0 }];
  visited[0][0] = true;

  let found: Coord[] | null = null;
  let nodesExplored = 0;

  const dfs = (curr: Coord): boolean => {
    nodesExplored += 1;
    if (nodesExplored > 4000) return false;

    if (curr.row === target.row && curr.col === target.col) {
      if (path.length >= minLen && path.length <= maxLen) {
        found = [...path];
        return true;
      }
      return false;
    }

    if (path.length >= maxLen) {
      return false;
    }

    const neighbors = rng.shuffle(getNeighbors(curr, rows, cols));
    for (const next of neighbors) {
      if (visited[next.row][next.col]) continue;
      // Avoid reaching target prematurely if below minLen
      if (
        next.row === target.row &&
        next.col === target.col &&
        path.length + 1 < minLen
      ) {
        continue;
      }
      visited[next.row][next.col] = true;
      path.push(next);
      if (dfs(next)) return true;
      path.pop();
      visited[next.row][next.col] = false;
    }
    return false;
  };

  dfs({ row: 0, col: 0 });
  if (found) return found;

  // Deterministic snake fallback guaranteed to hit exact target length
  const fallback: Coord[] = [];
  for (let r = 0; r < rows; r++) {
    if (r % 2 === 0) {
      for (let c = 0; c < cols; c++) fallback.push({ row: r, col: c });
    } else {
      for (let c = cols - 1; c >= 0; c--) fallback.push({ row: r, col: c });
    }
  }
  // Ensure ends at (rows-1, cols-1)
  if (
    fallback[fallback.length - 1].row !== target.row ||
    fallback[fallback.length - 1].col !== target.col
  ) {
    // Simple 3x4 / 4x4 guaranteed valid snake ending at bottom-right
    const safe: Coord[] = [];
    for (let r = 0; r < rows - 2; r++) {
      if (r % 2 === 0) {
        for (let c = 0; c < cols; c++) safe.push({ row: r, col: c });
      } else {
        for (let c = cols - 1; c >= 0; c--) safe.push({ row: r, col: c });
      }
    }
    const lastCol = safe[safe.length - 1].col;
    if (lastCol === 0) {
      for (let c = 0; c < cols; c++) safe.push({ row: rows - 2, col: c });
      safe.push({ row: rows - 1, col: cols - 1 });
    } else {
      safe.push({ row: rows - 2, col: cols - 1 });
      safe.push({ row: rows - 1, col: cols - 1 });
    }
    return safe;
  }
  return fallback;
}

/**
 * Generates a Math Path Maze (3x4 or 4x4) with a guaranteed unique valid path
 * from START (0,0) to FINISH (rows-1, cols-1), zero bidirectional arrow collisions,
 * and plausible misconception distractors pointing into dead-end/non-solution boxes.
 */
export function generateMazePuzzle(options: {
  unitId: CurriculumUnitId;
  tier: DifficultyTier;
  gridSize?: MazeGridSize;
  seed: string;
}): GeneratedMazePuzzle {
  const unit = getUnitById(options.unitId);
  const normalizedSeed = normalizeSeed(options.seed);
  const gridSize: MazeGridSize =
    options.gridSize ?? (options.tier === 'challenge' ? '4x4' : '3x4');
  const cols = gridSize === '4x4' ? 4 : 3;
  const rows = 4;

  const rng = createRng(
    `${normalizedSeed}-MAZE-${options.unitId}-${options.tier}-${gridSize}`,
  );

  // Target path nodes (including START and FINISH):
  // 3x4 -> 9..11 nodes (8..10 questions); 4x4 -> 11..13 nodes (10..12 questions)
  const minNodes = gridSize === '4x4' ? 11 : 9;
  const maxNodes = gridSize === '4x4' ? 13 : 11;
  const solutionPath = findSelfAvoidingPath(rows, cols, minNodes, maxNodes, rng);

  const pathIndexMap = new Map<string, number>();
  solutionPath.forEach((coord, idx) => {
    pathIndexMap.set(`${coord.row},${coord.col}`, idx);
  });

  // Generate strictly unique-answer pairs for all non-finish boxes
  const totalBoxes = rows * cols - 1;
  const pairs = generateUnitPuzzlePairs(
    options.unitId,
    options.tier,
    totalBoxes,
    rng,
  );

  const cells: MazeCell[][] = [];
  let pairCursor = 0;

  for (let r = 0; r < rows; r++) {
    const rowCells: MazeCell[] = [];
    for (let c = 0; c < cols; c++) {
      const isStart = r === 0 && c === 0;
      const isFinish = r === rows - 1 && c === cols - 1;
      const pathIdx = pathIndexMap.get(`${r},${c}`);
      const onSolutionPath = pathIdx !== undefined;
      const pair = isFinish ? undefined : pairs[pairCursor++];

      rowCells.push({
        id: `M-${r}-${c}`,
        row: r,
        col: c,
        isStart,
        isFinish,
        onSolutionPath,
        pathStep: onSolutionPath ? pathIdx + 1 : undefined,
        pair,
        arrows: [],
      });
    }
    cells.push(rowCells);
  }

  // Track used undirected grid edges so NO two opposing arrows ever collide in the same gutter
  const usedEdges = new Set<string>();
  const solutionSteps: GeneratedMazePuzzle['solutionSteps'] = [];

  // 1. Add all winning arrows along the true solution path
  for (let i = 0; i < solutionPath.length - 1; i++) {
    const curr = solutionPath[i];
    const next = solutionPath[i + 1];
    const cell = cells[curr.row][curr.col];
    const pair = cell.pair!;
    const dir = directionBetween(curr, next);

    usedEdges.add(edgeKey(curr, next));
    cell.arrows.push({
      fromRow: curr.row,
      fromCol: curr.col,
      toRow: next.row,
      toCol: next.col,
      direction: dir,
      label: pair.answer,
      isCorrect: true,
    });

    solutionSteps.push({
      step: i + 1,
      row: curr.row,
      col: curr.col,
      pair,
      direction: dir,
    });
  }

  // 2. Add 1-2 plausible distractor arrows out of each true-path box (preferring off-path boxes,
  //    never pointing directly into FINISH!)
  for (let i = 0; i < solutionPath.length - 1; i++) {
    const curr = solutionPath[i];
    const cell = cells[curr.row][curr.col];
    const pair = cell.pair!;

    const availableNeighbors = getNeighbors(curr, rows, cols).filter((n) => {
      if (n.row === rows - 1 && n.col === cols - 1) return false;
      return !usedEdges.has(edgeKey(curr, n));
    });

    // Prioritize off-path decoy neighbors first
    const offPath = rng.shuffle(
      availableNeighbors.filter((n) => !cells[n.row][n.col].onSolutionPath),
    );
    const otherPath = rng.shuffle(
      availableNeighbors.filter((n) => cells[n.row][n.col].onSolutionPath),
    );
    const orderedTargets = [...offPath, ...otherPath];

    const maxDistractors = Math.min(2, orderedTargets.length, pair.distractorAnswers.length);
    for (let d = 0; d < maxDistractors; d++) {
      const target = orderedTargets[d];
      usedEdges.add(edgeKey(curr, target));
      cell.arrows.push({
        fromRow: curr.row,
        fromCol: curr.col,
        toRow: target.row,
        toCol: target.col,
        direction: directionBetween(curr, target),
        label: pair.distractorAnswers[d],
        isCorrect: false,
      });
    }
  }

  // 3. Add 1-2 outgoing decoy arrows from off-path boxes along unused edges (never to FINISH)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = cells[r][c];
      if (cell.onSolutionPath || cell.isFinish || !cell.pair) continue;

      const available = rng.shuffle(
        getNeighbors({ row: r, col: c }, rows, cols).filter((n) => {
          if (n.row === rows - 1 && n.col === cols - 1) return false;
          return !usedEdges.has(edgeKey({ row: r, col: c }, n));
        }),
      );

      const count = Math.min(2, available.length, cell.pair.distractorAnswers.length);
      for (let d = 0; d < count; d++) {
        const target = available[d];
        usedEdges.add(edgeKey({ row: r, col: c }, target));
        cell.arrows.push({
          fromRow: r,
          fromCol: c,
          toRow: target.row,
          toCol: target.col,
          direction: directionBetween({ row: r, col: c }, target),
          label: cell.pair.distractorAnswers[d],
          isCorrect: false,
        });
      }
    }
  }

  return {
    unitId: options.unitId,
    unitTitle: `${unit.shortCode} · ${unit.title}`,
    grade: unit.grade,
    tier: options.tier,
    seed: normalizedSeed,
    gridSize,
    cols,
    rows,
    cells,
    solutionPath,
    solutionSteps,
  };
}

export interface MazeVerificationResult {
  valid: boolean;
  reason?: string;
  visitedCount: number;
}

/**
 * Independent graph solver that verifies starting at START and following ONLY
 * the exact canonical answer of each box yields a single unique, cycle-free path
 * reaching FINISH with zero ambiguous branches or distractor leaks.
 */
export function verifyMazeUniquePath(
  maze: GeneratedMazePuzzle,
): MazeVerificationResult {
  const visited = new Set<string>();
  let currRow = 0;
  let currCol = 0;
  let stepIdx = 0;

  while (true) {
    const key = `${currRow},${currCol}`;
    if (visited.has(key)) {
      return {
        valid: false,
        reason: `Cycle detected at (${currRow}, ${currCol})`,
        visitedCount: visited.size,
      };
    }
    visited.add(key);

    const expectedCoord = maze.solutionPath[stepIdx];
    if (
      !expectedCoord ||
      expectedCoord.row !== currRow ||
      expectedCoord.col !== currCol
    ) {
      return {
        valid: false,
        reason: `Diverged from expected solution path at step ${stepIdx}`,
        visitedCount: visited.size,
      };
    }

    const cell = maze.cells[currRow][currCol];
    if (cell.isFinish) {
      if (stepIdx !== maze.solutionPath.length - 1) {
        return {
          valid: false,
          reason: 'Reached FINISH before expected end of solution path',
          visitedCount: visited.size,
        };
      }
      return { valid: true, visitedCount: visited.size };
    }

    if (!cell.pair) {
      return {
        valid: false,
        reason: `Non-finish box (${currRow},${currCol}) is missing a question pair`,
        visitedCount: visited.size,
      };
    }

    const expectedAnswerKey = canonicalAnswerKey(cell.pair.answer);
    const matchingArrows = cell.arrows.filter(
      (arrow) => canonicalAnswerKey(arrow.label) === expectedAnswerKey,
    );

    if (matchingArrows.length !== 1) {
      return {
        valid: false,
        reason: `Box (${currRow},${currCol}) has ${matchingArrows.length} arrows matching its answer (expected 1)`,
        visitedCount: visited.size,
      };
    }

    const nextArrow = matchingArrows[0];
    if (!nextArrow.isCorrect) {
      return {
        valid: false,
        reason: `Matching arrow out of (${currRow},${currCol}) is not marked isCorrect`,
        visitedCount: visited.size,
      };
    }

    currRow = nextArrow.toRow;
    currCol = nextArrow.toCol;
    stepIdx += 1;
  }
}
