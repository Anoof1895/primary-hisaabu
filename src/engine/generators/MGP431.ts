import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
  type MaldivianIsland,
} from '../../data/maldivesContext';
import type { Rng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionItem,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * MGP431 (Grade 4 — Measurement and Geometry — Positions and directions (P)):
 * "Use simple maps and grids to represent position and follow routes, using compass directions."
 *
 * Covers NIE indicators MGP431.a–e:
 * - 8-point compass rose (N, NE, E, SE, S, SW, W, NW)
 * - Finding Qibla direction from the Maldives (approx. West-Northwest / WNW)
 * - Describing locations of landmarks on simple island grid maps
 * - Reading 1-indexed numbered grid positions (col, row) with (1,1) bottom-left and North UP
 * - Following and reversing multi-step compass routes & drawing island maps with Qibla marked
 */

export type CompassDirection = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export interface CompassVector {
  dCol: number;
  dRow: number;
  fullName: string;
  opposite: CompassDirection;
  bearingDeg: number;
}

export const COMPASS_DIRECTIONS: readonly CompassDirection[] = [
  'N',
  'NE',
  'E',
  'SE',
  'S',
  'SW',
  'W',
  'NW',
] as const;

export const COMPASS_VECTORS: Record<CompassDirection, CompassVector> = {
  N: { dCol: 0, dRow: 1, fullName: 'North', opposite: 'S', bearingDeg: 0 },
  NE: { dCol: 1, dRow: 1, fullName: 'North-East', opposite: 'SW', bearingDeg: 45 },
  E: { dCol: 1, dRow: 0, fullName: 'East', opposite: 'W', bearingDeg: 90 },
  SE: { dCol: 1, dRow: -1, fullName: 'South-East', opposite: 'NW', bearingDeg: 135 },
  S: { dCol: 0, dRow: -1, fullName: 'South', opposite: 'N', bearingDeg: 180 },
  SW: { dCol: -1, dRow: -1, fullName: 'South-West', opposite: 'NE', bearingDeg: 225 },
  W: { dCol: -1, dRow: 0, fullName: 'West', opposite: 'E', bearingDeg: 270 },
  NW: { dCol: -1, dRow: 1, fullName: 'North-West', opposite: 'SE', bearingDeg: 315 },
};

export interface GridPoint {
  col: number;
  row: number;
}

export interface IslandLandmark extends GridPoint {
  name: string;
  marker?: 'dot' | 'star';
}

/**
 * Steps `steps` grid squares from `start` in 8-point compass direction `dir`.
 * Grid convention: 1-indexed (col, row), (1,1) bottom-left, North = row + 1.
 */
export function stepCompass(
  start: GridPoint,
  dir: CompassDirection,
  steps: number,
): GridPoint {
  const vec = COMPASS_VECTORS[dir];
  return {
    col: start.col + vec.dCol * steps,
    row: start.row + vec.dRow * steps,
  };
}

/**
 * Returns the exact 8-point compass direction from `from` to `to` if they lie
 * on a cardinal or exact 45-degree diagonal line, or null otherwise.
 */
export function exactDirectionBetween(
  from: GridPoint,
  to: GridPoint,
): CompassDirection | null {
  const dc = to.col - from.col;
  const dr = to.row - from.row;
  if (dc === 0 && dr === 0) return null;
  if (dc === 0) return dr > 0 ? 'N' : 'S';
  if (dr === 0) return dc > 0 ? 'E' : 'W';
  if (Math.abs(dc) !== Math.abs(dr)) return null;
  if (dc > 0 && dr > 0) return 'NE';
  if (dc > 0 && dr < 0) return 'SE';
  if (dc < 0 && dr < 0) return 'SW';
  return 'NW';
}

/**
 * Rotates an 8-point compass heading by a multiple of 45° clockwise or anticlockwise.
 */
export function rotateCompass(
  start: CompassDirection,
  degrees: number,
  clockwise: boolean,
): CompassDirection {
  const idx = COMPASS_DIRECTIONS.indexOf(start);
  const steps = Math.round(degrees / 45);
  const delta = clockwise ? steps : -steps;
  const nextIdx = (((idx + delta) % 8) + 8) % 8;
  return COMPASS_DIRECTIONS[nextIdx];
}

const LANDMARK_NAMES = [
  'Mosque',
  'Jetty',
  'School',
  'Clinic',
  'Market',
  'Harbour',
  'Park',
  'Beach',
  'Shop',
  'Ferry',
  'Library',
] as const;

/**
 * Well-spaced 5×5 landmark templates (all pairwise Chebyshev distance >= 2).
 * Center is always (3, 3) so all 8 compass directions from center are exact!
 */
const GRID_5X5_SPOTS: readonly GridPoint[] = [
  { col: 3, row: 3 }, // center
  { col: 3, row: 5 }, // N
  { col: 5, row: 5 }, // NE
  { col: 5, row: 3 }, // E
  { col: 5, row: 1 }, // SE
  { col: 3, row: 1 }, // S
  { col: 1, row: 1 }, // SW
  { col: 1, row: 3 }, // W
  { col: 1, row: 5 }, // NW
];

/**
 * Well-spaced 6×6 landmark templates (all pairwise Chebyshev distance >= 2).
 */
interface PresetMap {
  cols: number;
  rows: number;
  spots: readonly GridPoint[];
}

const MAPS_6X6: readonly PresetMap[] = [
  {
    cols: 6,
    rows: 6,
    spots: [
      { col: 1, row: 1 },
      { col: 3, row: 3 },
      { col: 5, row: 5 },
      { col: 1, row: 5 },
      { col: 5, row: 1 },
    ],
  },
  {
    cols: 6,
    rows: 6,
    spots: [
      { col: 2, row: 2 },
      { col: 4, row: 4 },
      { col: 6, row: 2 },
      { col: 2, row: 6 },
      { col: 6, row: 6 },
    ],
  },
  {
    cols: 6,
    rows: 6,
    spots: [
      { col: 1, row: 2 },
      { col: 4, row: 2 },
      { col: 4, row: 5 },
      { col: 1, row: 5 },
      { col: 6, row: 4 },
    ],
  },
];

interface GenerationState {
  islands: MaldivianIsland[];
  islandIdx: number;
  students: string[];
  studentIdx: number;
  dirIdx: number;
  mapIdx: number;
  qiblaVariant: number;
  routeVariant: number;
  roseVariant: number;
  drawVariant: number;
  usedPrompts: Set<string>;
}

function createState(rng: Rng): GenerationState {
  return {
    islands: rng.shuffle(MALDIVIAN_ISLANDS),
    islandIdx: 0,
    students: rng.shuffle(MALDIVIAN_STUDENTS),
    studentIdx: 0,
    dirIdx: 0,
    mapIdx: 0,
    qiblaVariant: 0,
    routeVariant: 0,
    roseVariant: 0,
    drawVariant: 0,
    usedPrompts: new Set<string>(),
  };
}

function nextIsland(s: GenerationState): MaldivianIsland {
  const i = s.islands[s.islandIdx % s.islands.length];
  s.islandIdx += 1;
  return i;
}

function nextStudent(s: GenerationState): string {
  const st = s.students[s.studentIdx % s.students.length];
  s.studentIdx += 1;
  return st;
}

function pickDistinctLandmarks(
  spots: readonly GridPoint[],
  rng: Rng,
  requiredFirst?: string,
): IslandLandmark[] {
  const pool = rng
    .shuffle(LANDMARK_NAMES)
    .filter((n) => n !== requiredFirst);
  const chosenNames = requiredFirst
    ? [requiredFirst, ...pool.slice(0, spots.length - 1)]
    : pool.slice(0, spots.length);

  return spots.map((pt, idx) => ({
    col: pt.col,
    row: pt.row,
    name: chosenNames[idx],
    marker: idx === 0 ? 'star' : 'dot',
  }));
}

function fmtCoord(pt: GridPoint): string {
  return `(${pt.col}, ${pt.row})`;
}

/* -------------------------------------------------------------------------- */
/*                               SUPPORT TIER                                 */
/* -------------------------------------------------------------------------- */

function buildSupportReadGridPositions(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const selectedSpots = [
    GRID_5X5_SPOTS[0],
    GRID_5X5_SPOTS[2],
    GRID_5X5_SPOTS[4],
    GRID_5X5_SPOTS[6],
    GRID_5X5_SPOTS[8],
  ];
  const landmarks = pickDistinctLandmarks(selectedSpots, rng);
  const targets = rng.shuffle(landmarks).slice(0, 3);

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `Use the numbered grid map of ${island.display} below to write the grid position (column, row) of: (a) ${targets[0].name}, (b) ${targets[1].name}, and (c) ${targets[2].name}.`,
    visual: {
      type: 'compass-grid',
      cols: 5,
      rows: 5,
      landmarks,
      alt: `5 by 5 numbered island grid map of ${island.display} with five landmarks and an 8-point compass rose.`,
    },
    answerLines: 2,
    answer: `(a) ${fmtCoord(targets[0])}; (b) ${fmtCoord(targets[1])}; (c) ${fmtCoord(targets[2])}`,
    workingSteps: targets.map(
      (t) =>
        `${t.name}: read across to column ${t.col}, then up to row ${t.row} -> ${fmtCoord(t)}.`,
    ),
    marks: 3,
  };
}

function buildSupportCompassFromCenter(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const centerSpot = GRID_5X5_SPOTS[0]; // (3, 3)
  // Pick 4 outer spots spaced around center (either cardinals or diagonals)
  const useDiagonals = state.dirIdx % 2 === 0;
  state.dirIdx += 1;
  const outerSpots = useDiagonals
    ? [GRID_5X5_SPOTS[2], GRID_5X5_SPOTS[4], GRID_5X5_SPOTS[6], GRID_5X5_SPOTS[8]]
    : [GRID_5X5_SPOTS[1], GRID_5X5_SPOTS[3], GRID_5X5_SPOTS[5], GRID_5X5_SPOTS[7]];

  const landmarks = pickDistinctLandmarks([centerSpot, ...outerSpots], rng, 'School');
  const [center, ...others] = landmarks;
  const asked = rng.shuffle(others).slice(0, 2);
  const dir1 = exactDirectionBetween(center, asked[0])!;
  const dir2 = exactDirectionBetween(center, asked[1])!;

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `On the ${island.display} map below, ${center.name} is at the center ${fmtCoord(center)}. Using the 8-point compass rose, state the compass direction from ${center.name} to: (a) ${asked[0].name}, and (b) ${asked[1].name}.`,
    visual: {
      type: 'compass-grid',
      cols: 5,
      rows: 5,
      landmarks,
      alt: `5 by 5 island grid map of ${island.display} centered on ${center.name} at (3, 3).`,
    },
    answerLines: 2,
    answer: `(a) ${dir1} (${COMPASS_VECTORS[dir1].fullName}); (b) ${dir2} (${COMPASS_VECTORS[dir2].fullName})`,
    workingSteps: [
      `From ${center.name} ${fmtCoord(center)} to ${asked[0].name} ${fmtCoord(asked[0])}: direction is ${dir1} (${COMPASS_VECTORS[dir1].fullName}).`,
      `From ${center.name} ${fmtCoord(center)} to ${asked[1].name} ${fmtCoord(asked[1])}: direction is ${dir2} (${COMPASS_VECTORS[dir2].fullName}).`,
    ],
    marks: 2,
  };
}

function buildSupportSimpleRoute(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const spots = [
    { col: 1, row: 1 },
    { col: 1, row: 4 },
    { col: 4, row: 4 },
    { col: 4, row: 1 },
  ];
  const landmarks = pickDistinctLandmarks(spots, rng, 'Jetty');
  const [start, mid, end] = landmarks;

  const leg1Dir = exactDirectionBetween(start, mid)!; // N
  const leg1Steps = Math.max(Math.abs(mid.col - start.col), Math.abs(mid.row - start.row));
  const leg2Dir = exactDirectionBetween(mid, end)!; // E
  const leg2Steps = Math.max(Math.abs(end.col - mid.col), Math.abs(end.row - mid.row));

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `${student} starts at ${start.name} ${fmtCoord(start)} on ${island.display}. ${student} walks ${leg1Steps} squares ${COMPASS_VECTORS[leg1Dir].fullName} (${leg1Dir}), then ${leg2Steps} squares ${COMPASS_VECTORS[leg2Dir].fullName} (${leg2Dir}). Which landmark does ${student} reach, and what is its grid position?`,
    visual: {
      type: 'compass-grid',
      cols: 5,
      rows: 5,
      landmarks,
      highlightRoute: [
        [start.col, start.row],
        [mid.col, mid.row],
        [end.col, end.row],
      ],
      alt: `5 by 5 grid map of ${island.display} showing a route from ${start.name} via ${mid.name} to ${end.name}.`,
    },
    answerLines: 2,
    answer: `${end.name} at ${fmtCoord(end)}`,
    workingSteps: [
      `Start at ${start.name} ${fmtCoord(start)}.`,
      `Move ${leg1Steps} squares ${leg1Dir}: reach ${mid.name} at ${fmtCoord(mid)}.`,
      `Move ${leg2Steps} squares ${leg2Dir}: arrive at ${end.name} at ${fmtCoord(end)}.`,
    ],
    marks: 2,
  };
}

function buildSupportQiblaIntro(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const spots = [
    { col: 3, row: 3 },
    { col: 1, row: 5 },
    { col: 5, row: 3 },
    { col: 3, row: 1 },
  ];
  const landmarks = pickDistinctLandmarks(spots, rng, 'Mosque');
  const mosque = landmarks[0];

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `From the Maldives (${island.display}), the Qibla direction toward Makkah is approximately West-Northwest (WNW). On the map below, give the grid position of the ${mosque.name} and name the two compass points that WNW lies between.`,
    visual: {
      type: 'compass-grid',
      cols: 5,
      rows: 5,
      landmarks,
      showQiblaArrowInAnswer: true,
      alt: `5 by 5 island grid map of ${island.display} with Mosque at (3, 3) and compass rose for Qibla direction.`,
    },
    answerLines: 2,
    answer: `${mosque.name} is at ${fmtCoord(mosque)}; Qibla (WNW) lies between West (W) and North-West (NW)`,
    workingSteps: [
      `Locate ${mosque.name} on the grid: column ${mosque.col}, row ${mosque.row} -> ${fmtCoord(mosque)}.`,
      `WNW stands for West-Northwest, which lies halfway between W (270°) and NW (315°).`,
    ],
    marks: 2,
  };
}

function buildSupportCompassRoseFacts(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const pairs: readonly {
    q: string;
    a: string;
    steps: string[];
  }[] = [
    {
      q: 'On an 8-point compass rose: (a) which direction is halfway between North and East? (b) Which direction is directly opposite to South-West (SW)?',
      a: '(a) NE (North-East); (b) NE (North-East)',
      steps: [
        'Halfway between N and E is NE (North-East).',
        'Opposite to SW is NE (180° across the compass rose).',
      ],
    },
    {
      q: 'On an 8-point compass rose: (a) which direction is halfway between South and West? (b) Which direction is directly opposite to North-West (NW)?',
      a: '(a) SW (South-West); (b) SE (South-East)',
      steps: [
        'Halfway between S and W is SW (South-West).',
        'Opposite to NW is SE (180° across the compass rose).',
      ],
    },
    {
      q: 'On an 8-point compass rose: (a) which direction is halfway between North and West? (b) Which direction is directly opposite to East (E)?',
      a: '(a) NW (North-West); (b) W (West)',
      steps: [
        'Halfway between N and W is NW (North-West).',
        'Opposite to E is W.',
      ],
    },
  ];
  const item = pairs[state.roseVariant % pairs.length];
  state.roseVariant += 1;

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: item.q,
    answerLines: 2,
    answer: item.a,
    workingSteps: item.steps,
    marks: 2,
  };
}

/* -------------------------------------------------------------------------- */
/*                                 CORE TIER                                  */
/* -------------------------------------------------------------------------- */

function buildCoreDiagonalRouteFollow(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const spots = [
    { col: 1, row: 1 },
    { col: 3, row: 3 },
    { col: 5, row: 3 },
    { col: 5, row: 5 },
    { col: 1, row: 5 },
  ];
  const landmarks = pickDistinctLandmarks(spots, rng, 'Harbour');
  const [l0, l1, l2, l3] = landmarks;

  // Route: l0 (1,1) -> 2 NE -> l1 (3,3) -> 2 E -> l2 (5,3) -> 2 N -> l3 (5,5)
  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `${student} starts at ${l0.name} ${fmtCoord(l0)} on ${island.display}. Follow this route: 2 squares NE, then 2 squares E, then 2 squares N. Record each landmark visited and the final grid position.`,
    visual: {
      type: 'compass-grid',
      cols: 6,
      rows: 6,
      landmarks,
      alt: `6 by 6 island grid map of ${island.display} with five well-spaced landmarks.`,
    },
    answerLines: 3,
    answer: `${l0.name} ${fmtCoord(l0)} -> ${l1.name} ${fmtCoord(l1)} -> ${l2.name} ${fmtCoord(l2)} -> ${l3.name} ${fmtCoord(l3)}`,
    workingSteps: [
      `Start at ${l0.name} ${fmtCoord(l0)}.`,
      `2 squares NE (+2 col, +2 row) -> ${l1.name} ${fmtCoord(l1)}.`,
      `2 squares E (+2 col, 0 row) -> ${l2.name} ${fmtCoord(l2)}.`,
      `2 squares N (0 col, +2 row) -> ${l3.name} ${fmtCoord(l3)}.`,
    ],
    marks: 3,
  };
}

function buildCoreDescribeHighlightedRoute(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const variant = state.routeVariant % 2;
  state.routeVariant += 1;

  const spots =
    variant === 0
      ? [
          { col: 1, row: 5 },
          { col: 3, row: 3 },
          { col: 5, row: 1 },
          { col: 5, row: 5 },
        ]
      : [
          { col: 5, row: 1 },
          { col: 3, row: 3 },
          { col: 3, row: 5 },
          { col: 1, row: 1 },
        ];
  const landmarks = pickDistinctLandmarks(spots, rng);
  const [a, b, c] = landmarks;

  const d1 = exactDirectionBetween(a, b)!;
  const s1 = Math.max(Math.abs(b.col - a.col), Math.abs(b.row - a.row));
  const d2 = exactDirectionBetween(b, c)!;
  const s2 = Math.max(Math.abs(c.col - b.col), Math.abs(c.row - b.row));

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `Write step-by-step 8-point compass directions (including square counts) to follow the dashed route on ${island.display} from ${a.name} ${fmtCoord(a)} to ${c.name} ${fmtCoord(c)} via ${b.name}.`,
    visual: {
      type: 'compass-grid',
      cols: 6,
      rows: 6,
      landmarks,
      highlightRoute: [
        [a.col, a.row],
        [b.col, b.row],
        [c.col, c.row],
      ],
      alt: `6 by 6 grid map of ${island.display} with dashed route from ${a.name} to ${c.name} via ${b.name}.`,
    },
    answerLines: 2,
    answer: `From ${a.name}, go ${s1} squares ${d1} to ${b.name} ${fmtCoord(b)}, then ${s2} squares ${d2} to ${c.name} ${fmtCoord(c)}`,
    workingSteps: [
      `Leg 1: ${fmtCoord(a)} to ${fmtCoord(b)} is ${s1} squares ${d1} (${COMPASS_VECTORS[d1].fullName}).`,
      `Leg 2: ${fmtCoord(b)} to ${fmtCoord(c)} is ${s2} squares ${d2} (${COMPASS_VECTORS[d2].fullName}).`,
    ],
    marks: 2,
  };
}

function buildCoreRelativeDirections(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const preset = MAPS_6X6[state.mapIdx % MAPS_6X6.length];
  state.mapIdx += 1;
  const landmarks = pickDistinctLandmarks(preset.spots, rng);

  // Find two pairs with exact 8-point compass directions (prefer intercardinals)
  const exactPairs: Array<{ from: IslandLandmark; to: IslandLandmark; dir: CompassDirection }> = [];
  for (let i = 0; i < landmarks.length; i++) {
    for (let j = 0; j < landmarks.length; j++) {
      if (i === j) continue;
      const dir = exactDirectionBetween(landmarks[i], landmarks[j]);
      if (dir) {
        exactPairs.push({ from: landmarks[i], to: landmarks[j], dir });
      }
    }
  }
  const intercardinals = exactPairs.filter((p) => p.dir.length === 2);
  const chosenPool = rng.shuffle(
    intercardinals.length >= 2 ? intercardinals : exactPairs,
  );
  const p1 = chosenPool[0];
  const p2 =
    chosenPool.find((p) => p.from.name !== p1.from.name || p.to.name !== p1.to.name) ??
    chosenPool[1];

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `Look at the map of ${island.display} below. Give the exact 8-point compass direction: (a) from ${p1.from.name} to ${p1.to.name}, and (b) from ${p2.from.name} to ${p2.to.name}.`,
    visual: {
      type: 'compass-grid',
      cols: preset.cols,
      rows: preset.rows,
      landmarks,
      alt: `6 by 6 island grid map of ${island.display} for finding relative 8-point compass directions.`,
    },
    answerLines: 2,
    answer: `(a) ${p1.dir} (${COMPASS_VECTORS[p1.dir].fullName}); (b) ${p2.dir} (${COMPASS_VECTORS[p2.dir].fullName})`,
    workingSteps: [
      `(a) ${p1.from.name} ${fmtCoord(p1.from)} to ${p1.to.name} ${fmtCoord(p1.to)} -> ${p1.dir}.`,
      `(b) ${p2.from.name} ${fmtCoord(p2.from)} to ${p2.to.name} ${fmtCoord(p2.to)} -> ${p2.dir}.`,
    ],
    marks: 2,
  };
}

function buildCoreQiblaMapOrientation(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const spots = [
    { col: 4, row: 2 }, // Mosque
    { col: 2, row: 4 }, // NW of Mosque
    { col: 4, row: 5 }, // N of Mosque
    { col: 6, row: 2 }, // E of Mosque
    { col: 1, row: 2 }, // W of Mosque
  ];
  const landmarks = pickDistinctLandmarks(spots, rng, 'Mosque');
  const [mosque, nwSpot, , , wSpot] = landmarks;

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `On the ${island.display} map below, worshippers at the ${mosque.name} ${fmtCoord(mosque)} face Qibla (West-Northwest / WNW from the Maldives). (a) Which landmark lies directly West (W) of the ${mosque.name}? (b) Which landmark lies North-West (NW) of the ${mosque.name}? (c) Mark the Qibla direction arrow on the compass rose.`,
    visual: {
      type: 'compass-grid',
      cols: 6,
      rows: 6,
      landmarks,
      showQiblaArrowInAnswer: true,
      alt: `6 by 6 island grid map of ${island.display} showing Mosque at (4, 2) and landmarks to W and NW for Qibla orientation.`,
    },
    answerLines: 3,
    answer: `(a) ${wSpot.name} ${fmtCoord(wSpot)}; (b) ${nwSpot.name} ${fmtCoord(nwSpot)}; (c) Qibla arrow points WNW (between W and NW)`,
    workingSteps: [
      `West of ${mosque.name} (4, 2) is along row 2 to the left: ${wSpot.name} at ${fmtCoord(wSpot)}.`,
      `North-West of ${mosque.name} (4, 2) is 2 squares NW: ${nwSpot.name} at ${fmtCoord(nwSpot)}.`,
      `Qibla from the Maldives points WNW (between West and North-West, ~298°).`,
    ],
    marks: 3,
  };
}

function buildCoreDrawIslandMap(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const island = nextIsland(state);
  const variant = state.drawVariant % 2;
  state.drawVariant += 1;

  if (variant === 0) {
    return {
      id: `mgp431-q${qNum}`,
      number: qNum,
      prompt: `Draw a simple map of your school neighborhood on ${island.display} in the box below. Place the School in the center, the Mosque to the NW, the Jetty to the SE, and the Park to the E. Draw an 8-point compass rose and mark the Qibla arrow (WNW).`,
      workspace: 'draw-box',
      answerLines: 1,
      answer: `Map with School (center), Mosque (NW), Jetty (SE), Park (E), 8-point compass rose, and Qibla arrow pointing WNW`,
      workingSteps: [
        `Place School in the center and draw a compass rose with N pointing straight up.`,
        `Place Mosque up-left (NW), Jetty down-right (SE), and Park directly right (E).`,
        `Mark the Qibla arrow pointing WNW (between W and NW).`,
      ],
      marks: 3,
    };
  }

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `Draw a simple island map of ${island.display} showing the Harbour at the South (S), the Clinic at the North-East (NE), the Market at the West (W), and the Mosque in the center. Add a compass rose and mark the Qibla direction (WNW).`,
    workspace: 'draw-box',
    answerLines: 1,
    answer: `Map with Mosque (center), Harbour (S), Clinic (NE), Market (W), compass rose, and Qibla arrow pointing WNW`,
    workingSteps: [
      `Place Mosque in the center with N at the top of the compass rose.`,
      `Position Harbour directly below (S), Clinic up-right (NE), and Market directly left (W).`,
      `Draw the Qibla arrow pointing WNW (between W and NW).`,
    ],
    marks: 3,
  };
}

/* -------------------------------------------------------------------------- */
/*                               CHALLENGE TIER                               */
/* -------------------------------------------------------------------------- */

function buildChallengeReverseRoute(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const spots = [
    { col: 1, row: 1 },
    { col: 3, row: 3 },
    { col: 6, row: 3 },
    { col: 6, row: 6 },
    { col: 1, row: 6 },
  ];
  const landmarks = pickDistinctLandmarks(spots, rng, 'Jetty');
  const [a, b, c, d] = landmarks;

  // Forward: a(1,1) -> 2 NE -> b(3,3) -> 3 E -> c(6,3) -> 3 N -> d(6,6)
  // Reverse: d(6,6) -> 3 S -> c(6,3) -> 3 W -> b(3,3) -> 2 SW -> a(1,1)
  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `The dashed route on ${island.display} shows a delivery from ${a.name} ${fmtCoord(a)} to ${d.name} ${fmtCoord(d)} via ${b.name} and ${c.name}. Write the exact RETURN route from ${d.name} back to ${a.name} using 8-point compass directions and square counts.`,
    visual: {
      type: 'compass-grid',
      cols: 6,
      rows: 6,
      landmarks,
      highlightRoute: [
        [a.col, a.row],
        [b.col, b.row],
        [c.col, c.row],
        [d.col, d.row],
      ],
      alt: `6 by 6 island grid map of ${island.display} with a 3-leg dashed route from ${a.name} to ${d.name}.`,
    },
    answerLines: 3,
    answer: `From ${d.name} ${fmtCoord(d)}: 3 squares S to ${c.name} ${fmtCoord(c)}, then 3 squares W to ${b.name} ${fmtCoord(b)}, then 2 squares SW to ${a.name} ${fmtCoord(a)}`,
    workingSteps: [
      `Reverse the order of legs and replace each direction with its opposite (N↔S, E↔W, NE↔SW).`,
      `Leg 1 (reverse): ${d.name} (6, 6) -> 3 squares S -> ${c.name} (6, 3).`,
      `Leg 2 (reverse): ${c.name} (6, 3) -> 3 squares W -> ${b.name} (3, 3).`,
      `Leg 3 (reverse): ${b.name} (3, 3) -> 2 squares SW -> ${a.name} (1, 1).`,
    ],
    marks: 3,
  };
}

function buildChallengeWorkBackwardsStart(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const student = nextStudent(state);
  const spots = [
    { col: 2, row: 2 },
    { col: 4, row: 4 },
    { col: 6, row: 2 },
    { col: 2, row: 6 },
    { col: 6, row: 6 },
  ];
  const landmarks = pickDistinctLandmarks(spots, rng);
  const [startLm, midLm, endLm] = landmarks;

  // Forward: startLm (2,2) -> 2 NE -> midLm (4,4) -> 2 SE -> endLm (6,2)
  const d1 = exactDirectionBetween(startLm, midLm)!; // NE
  const s1 = 2;
  const d2 = exactDirectionBetween(midLm, endLm)!; // SE
  const s2 = 2;

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `${student} walked ${s1} squares ${d1}, then ${s2} squares ${d2} on ${island.display} and finished at ${endLm.name} ${fmtCoord(endLm)}. Work backwards to find which landmark ${student} started from and its grid position.`,
    visual: {
      type: 'compass-grid',
      cols: 6,
      rows: 6,
      landmarks,
      alt: `6 by 6 island grid map of ${island.display} for working backwards from ${endLm.name} at (6, 2).`,
    },
    answerLines: 3,
    answer: `${startLm.name} at ${fmtCoord(startLm)}`,
    workingSteps: [
      `Undo the last move (${s2} squares ${d2}) by moving ${s2} squares ${COMPASS_VECTORS[d2].opposite} from ${fmtCoord(endLm)} -> ${fmtCoord(midLm)} (${midLm.name}).`,
      `Undo the first move (${s1} squares ${d1}) by moving ${s1} squares ${COMPASS_VECTORS[d1].opposite} from ${fmtCoord(midLm)} -> ${fmtCoord(startLm)} (${startLm.name}).`,
    ],
    marks: 3,
  };
}

function buildChallengeCompassTurns(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const scenarios: readonly {
    start: CompassDirection;
    deg: number;
    clockwise: boolean;
  }[] = [
    { start: 'NE', deg: 135, clockwise: true },
    { start: 'NW', deg: 90, clockwise: false },
    { start: 'SE', deg: 180, clockwise: true },
    { start: 'W', deg: 135, clockwise: true },
    { start: 'SW', deg: 90, clockwise: true },
  ];
  const sc = scenarios[state.roseVariant % scenarios.length];
  state.roseVariant += 1;
  const endDir = rotateCompass(sc.start, sc.deg, sc.clockwise);
  const turnWord = sc.clockwise ? 'clockwise' : 'anticlockwise';
  const student = nextStudent(state);

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `${student} is facing ${COMPASS_VECTORS[sc.start].fullName} (${sc.start}) on a compass rose. Each 1/8 turn between adjacent compass points is 45°. Which compass direction will ${student} face after turning ${sc.deg}° ${turnWord}?`,
    answerLines: 2,
    answer: `${endDir} (${COMPASS_VECTORS[endDir].fullName})`,
    workingSteps: [
      `Number of 45° steps: ${sc.deg}° ÷ 45° = ${sc.deg / 45} steps ${turnWord}.`,
      `Moving ${sc.deg / 45} compass points ${turnWord} from ${sc.start} lands on ${endDir} (${COMPASS_VECTORS[endDir].fullName}).`,
    ],
    marks: 2,
  };
}

function buildChallengeQiblaAndNavigation(
  qNum: number,
  state: GenerationState,
  rng: Rng,
): QuestionItem {
  const island = nextIsland(state);
  const spots = [
    { col: 5, row: 2 }, // Mosque
    { col: 3, row: 4 }, // NW of Mosque
    { col: 1, row: 2 }, // W of Mosque
    { col: 5, row: 5 }, // N of Mosque
    { col: 1, row: 6 }, // NW corner
  ];
  const landmarks = pickDistinctLandmarks(spots, rng, 'Mosque');
  const [mosque, nwLm, , nLm] = landmarks;

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `A visitor at ${mosque.name} ${fmtCoord(mosque)} on ${island.display} faces ${nLm.name} ${fmtCoord(nLm)} (due North). (a) To turn to face Qibla (WNW from the Maldives), should the visitor turn clockwise or anticlockwise for the shorter turn? (b) Which two compass points does Qibla lie between? (c) Give the exact compass direction and square count from ${mosque.name} to ${nwLm.name}.`,
    visual: {
      type: 'compass-grid',
      cols: 6,
      rows: 6,
      landmarks,
      showQiblaArrowInAnswer: true,
      alt: `6 by 6 grid map of ${island.display} with Mosque at (5, 2) for Qibla turn and navigation reasoning.`,
    },
    answerLines: 3,
    answer: `(a) Anticlockwise; (b) West (W) and North-West (NW); (c) 2 squares NW`,
    workingSteps: [
      `(a) From North (0°), turning anticlockwise passes NW (315°) to WNW (~298°), which is a ~62° turn (much shorter than turning clockwise).`,
      `(b) WNW lies between West (W) and North-West (NW).`,
      `(c) From ${fmtCoord(mosque)} to ${fmtCoord(nwLm)} is (−2 col, +2 row) = 2 squares NW.`,
    ],
    marks: 3,
  };
}

function buildChallengeDesignGridMap(
  qNum: number,
  state: GenerationState,
): QuestionItem {
  const island = nextIsland(state);
  const variant = state.drawVariant % 2;
  state.drawVariant += 1;

  if (variant === 0) {
    return {
      id: `mgp431-q${qNum}`,
      number: qNum,
      prompt: `Sketch a 5 × 5 numbered grid map of ${island.display} in the box below. Plot Jetty at (1, 1), Mosque at (3, 3), School at (5, 3), and Beach at (5, 5). Draw the route Jetty -> Mosque -> School -> Beach, state its compass steps, and mark the Qibla (WNW) arrow.`,
      workspace: 'draw-box',
      answerLines: 2,
      answer: `Route: 2 squares NE to Mosque (3, 3), 2 squares E to School (5, 3), 2 squares N to Beach (5, 5); Qibla arrow points WNW`,
      workingSteps: [
        `Jetty (1, 1) to Mosque (3, 3): 2 squares NE.`,
        `Mosque (3, 3) to School (5, 3): 2 squares E.`,
        `School (5, 3) to Beach (5, 5): 2 squares N; mark Qibla arrow WNW on compass rose.`,
      ],
      marks: 3,
    };
  }

  return {
    id: `mgp431-q${qNum}`,
    number: qNum,
    prompt: `Sketch a 5 × 5 numbered grid map of ${island.display}. Plot Harbour at (5, 1), Market at (3, 3), Mosque at (1, 5), and Clinic at (5, 5). State the compass direction from Harbour to Mosque and from Market to Clinic, and mark Qibla (WNW).`,
    workspace: 'draw-box',
    answerLines: 2,
    answer: `Harbour (5, 1) to Mosque (1, 5): 4 squares NW; Market (3, 3) to Clinic (5, 5): 2 squares NE; Qibla arrow points WNW`,
    workingSteps: [
      `Harbour (5, 1) to Mosque (1, 5): (−4 col, +4 row) = 4 squares NW.`,
      `Market (3, 3) to Clinic (5, 5): (+2 col, +2 row) = 2 squares NE.`,
      `Add an 8-point compass rose with Qibla pointing WNW (between W and NW).`,
    ],
    marks: 3,
  };
}

type QuestionBuilder = (
  qNum: number,
  state: GenerationState,
  rng: Rng,
) => QuestionItem;

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly QuestionBuilder[]> = {
  support: [
    buildSupportReadGridPositions,
    buildSupportCompassFromCenter,
    buildSupportSimpleRoute,
    buildSupportQiblaIntro,
    buildSupportCompassRoseFacts,
  ],
  core: [
    buildCoreDiagonalRouteFollow,
    buildCoreDescribeHighlightedRoute,
    buildCoreRelativeDirections,
    buildCoreQiblaMapOrientation,
    buildCoreDrawIslandMap,
  ],
  challenge: [
    buildChallengeReverseRoute,
    buildChallengeWorkBackwardsStart,
    buildChallengeCompassTurns,
    buildChallengeQiblaAndNavigation,
    buildChallengeDesignGridMap,
  ],
};

export const mgp431Generator: GeneratorModule = {
  outcomeCode: 'MGP431',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const state = createState(rng);
    const questions: QuestionItem[] = [];

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let item = builder(i + 1, state, rng);

      let attempts = 0;
      while (state.usedPrompts.has(item.prompt) && attempts < 8) {
        item = builder(i + 1, state, rng);
        attempts += 1;
      }
      state.usedPrompts.add(item.prompt);
      questions.push(item);
    }

    const instructionsByTier: Record<DifficultyTier, string> = {
      support:
        'Read numbered grid positions as (column, row) starting from (1, 1) at the bottom-left. Use the 8-point compass rose with North pointing up.',
      core:
        'Follow and describe multi-step routes using N, NE, E, SE, S, SW, W, and NW on each Maldivian island grid map, and identify Qibla direction (WNW).',
      challenge:
        'Reverse multi-leg routes, work backwards to hidden starting points, calculate compass turns in 45° steps, and apply Qibla orientation.',
    };

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: instructionsByTier[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'When reversing a route on a grid map, why must you both reverse the order of steps and flip every compass direction to its opposite?',
        'How does a numbered grid (column, row) help island rescuers or ferry captains locate an exact place quickly?',
        'Why is the Qibla direction from the Maldives West-Northwest (WNW) rather than due West?',
      ],
    };
  },
};
