import {
  MALDIVIAN_ISLANDS,
  MALDIVIAN_STUDENTS,
} from '../../data/maldivesContext';
import type { Rng } from '../rng';
import type {
  DifficultyTier,
  GeneratedWorksheet,
  GeneratorModule,
  QuestionItem,
  QuestionVisual,
  SyllabusOutcome,
  WorksheetConfig,
} from '../types';

/**
 * MGS621 (Grade 6 — Measurement and Geometry — Shapes (S), NIE p. 60):
 * "Investigate, make, draw and identify the nets that can be used to create
 * the prisms; cubes, cuboids, pyramids, cylinders and cones."
 *
 * Covers NIE indicators MGS621.a–d:
 * - Distinguishing flat 2D nets from 3D solids formed when folded
 * - Deconstructing everyday Maldivian packages (cartons, tins, gift boxes) into nets
 * - Identifying nets of cubes (valid vs invalid), cuboids, triangular prisms,
 *   square-based pyramids, cylinders, and cones using `solid-net` SVGs
 * - Counting faces (F), edges (E), and vertices (V) and verifying Euler's formula V − E + F = 2
 */

export type SolidNetKind = Extract<QuestionVisual, { type: 'solid-net' }>['solid'];

export interface SolidSpec {
  solid: SolidNetKind;
  name: string;
  isPolyhedron: boolean;
  isValidNet: boolean;
  faces: number;
  edges: number;
  vertices: number;
  curvedSurfaces: number;
  netComposition: string;
  packageExample: string;
}

export const SOLID_SPECS: Record<SolidNetKind, SolidSpec> = {
  'cube-cross': {
    solid: 'cube-cross',
    name: 'Cube',
    isPolyhedron: true,
    isValidNet: true,
    faces: 6,
    edges: 12,
    vertices: 8,
    curvedSurfaces: 0,
    netComposition: '6 congruent square faces arranged in a valid cross net',
    packageExample: 'a square tea-pack carton or wooden dice box',
  },
  'cube-t': {
    solid: 'cube-t',
    name: 'Cube',
    isPolyhedron: true,
    isValidNet: true,
    faces: 6,
    edges: 12,
    vertices: 8,
    curvedSurfaces: 0,
    netComposition: '6 congruent square faces arranged in a valid T-shaped net',
    packageExample: 'a cubical souvenir gift box',
  },
  'cube-invalid': {
    solid: 'cube-invalid',
    name: 'Invalid cube net',
    isPolyhedron: true,
    isValidNet: false,
    faces: 6,
    edges: 12,
    vertices: 8,
    curvedSurfaces: 0,
    netComposition:
      '6 squares where two top flaps sit on the same side of the central strip, causing them to overlap when folded',
    packageExample: 'a mis-cut cardboard cube template',
  },
  cuboid: {
    solid: 'cuboid',
    name: 'Cuboid (rectangular prism)',
    isPolyhedron: true,
    isValidNet: true,
    faces: 6,
    edges: 12,
    vertices: 8,
    curvedSurfaces: 0,
    netComposition: '3 pairs of congruent rectangular faces (6 rectangles in total)',
    packageExample: 'a Maldivian grocery biscuit box or cereal carton',
  },
  'triangular-prism': {
    solid: 'triangular-prism',
    name: 'Triangular prism',
    isPolyhedron: true,
    isValidNet: true,
    faces: 5,
    edges: 9,
    vertices: 6,
    curvedSurfaces: 0,
    netComposition: '2 congruent triangular end faces and 3 rectangular lateral faces',
    packageExample: 'a triangular chocolate bar box or tent-shaped display pack',
  },
  'square-pyramid': {
    solid: 'square-pyramid',
    name: 'Square-based pyramid',
    isPolyhedron: true,
    isValidNet: true,
    faces: 5,
    edges: 8,
    vertices: 5,
    curvedSurfaces: 0,
    netComposition: '1 square base and 4 congruent triangular lateral faces',
    packageExample: 'a pyramid-shaped souvenir lantern or gift box',
  },
  cylinder: {
    solid: 'cylinder',
    name: 'Cylinder',
    isPolyhedron: false,
    isValidNet: true,
    faces: 2,
    edges: 2,
    vertices: 0,
    curvedSurfaces: 1,
    netComposition: '2 congruent circular bases and 1 rectangular curved surface',
    packageExample: 'a cylindrical canned tuna tin or condensed milk tin',
  },
  cone: {
    solid: 'cone',
    name: 'Cone',
    isPolyhedron: false,
    isValidNet: true,
    faces: 1,
    edges: 1,
    vertices: 1,
    curvedSurfaces: 1,
    netComposition: '1 circular base and 1 circular sector (curved surface)',
    packageExample: 'a paper party hat or ice-cream cone wrapper',
  },
};

/**
 * Verifies Euler's polyhedron relation: V − E + F = 2.
 */
export function checkEulerFormula(
  vertices: number,
  edges: number,
  faces: number,
): boolean {
  return vertices - edges + faces === 2;
}

interface PolyhedronEulerEntry {
  name: string;
  faces: number;
  edges: number;
  vertices: number;
  baseDesc: string;
}

const EULER_POLYHEDRA: readonly PolyhedronEulerEntry[] = [
  { name: 'cube', faces: 6, edges: 12, vertices: 8, baseDesc: 'square' },
  { name: 'cuboid (rectangular prism)', faces: 6, edges: 12, vertices: 8, baseDesc: 'rectangular' },
  { name: 'triangular prism', faces: 5, edges: 9, vertices: 6, baseDesc: 'triangular' },
  { name: 'square-based pyramid', faces: 5, edges: 8, vertices: 5, baseDesc: 'square' },
  { name: 'pentagonal prism', faces: 7, edges: 15, vertices: 10, baseDesc: 'pentagonal' },
  { name: 'hexagonal prism', faces: 8, edges: 18, vertices: 12, baseDesc: 'hexagonal' },
  { name: 'triangular-based pyramid (tetrahedron)', faces: 4, edges: 6, vertices: 4, baseDesc: 'triangular' },
  { name: 'pentagonal-based pyramid', faces: 6, edges: 10, vertices: 6, baseDesc: 'pentagonal' },
];

/**
 * Exact opposite face index pairs matching SolidNetSVG.tsx layout:
 * - cube-cross: 0=top, 1=left, 2=base, 3=right, 4=far-right, 5=bottom => (0,5), (1,3), (2,4)
 * - cube-t:     0=left, 1=base, 2=right, 3=down1, 4=down2, 5=down3     => (0,2), (1,4), (3,5)
 * - cuboid:     0=top, 1=left, 2=base, 3=right, 4=far-right, 5=bottom  => (0,5), (1,3), (2,4)
 */
const OPPOSITE_PAIRS: Record<'cube-cross' | 'cube-t' | 'cuboid', readonly [number, number][]> = {
  'cube-cross': [
    [0, 5],
    [1, 3],
    [2, 4],
  ],
  'cube-t': [
    [0, 2],
    [1, 4],
    [3, 5],
  ],
  cuboid: [
    [0, 5],
    [1, 3],
    [2, 4],
  ],
};

interface BuiltQuestion {
  signature: string;
  question: QuestionItem;
}

type TierBuilder = (qNum: number, rng: Rng) => BuiltQuestion;

// ---------------------------------------------------------------------------
// SUPPORT TIER BUILDERS
// ---------------------------------------------------------------------------

function buildSupportIdentifyNet(qNum: number, rng: Rng): BuiltQuestion {
  const solid = rng.pick([
    'cube-cross',
    'cuboid',
    'triangular-prism',
    'square-pyramid',
    'cylinder',
    'cone',
  ] as const);
  const spec = SOLID_SPECS[solid];

  return {
    signature: `sup-id-net:${solid}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `Look at the flat 2D net shown below. Name the 3D solid it forms when folded along the dashed lines, and describe the 2D shapes in the net.`,
      visual: {
        type: 'solid-net',
        solid,
        showSolidNameInAnswer: true,
        alt: `Flat 2D net of a ${spec.name.toLowerCase()} with dashed fold lines.`,
      },
      answerLines: 2,
      answer: `${spec.name} — ${spec.netComposition}`,
      workingSteps: [
        `Count and identify the 2D shapes in the flat net: ${spec.netComposition}.`,
        `Folding along the dashed edges joins the faces into a ${spec.name.toLowerCase()}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupport2DVs3D(qNum: number, rng: Rng): BuiltQuestion {
  const solid = rng.pick([
    'cube-cross',
    'cuboid',
    'triangular-prism',
    'square-pyramid',
    'cylinder',
    'cone',
  ] as const);
  const spec = SOLID_SPECS[solid];
  const student = rng.pick(MALDIVIAN_STUDENTS);
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `sup-2d3d:${solid}:${student}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `In a craft lesson in ${island.display}, ${student} cuts open ${spec.packageExample} and lays it completely flat as shown below. State (a) whether the unfolded net is 2D or 3D, (b) whether the folded package is 2D or 3D, and (c) the name of the 3D solid.`,
      visual: {
        type: 'solid-net',
        solid,
        showSolidNameInAnswer: true,
        alt: `Unfolded flat 2D net from ${spec.packageExample}.`,
      },
      answerLines: 3,
      answer: `(a) 2D (two-dimensional flat shape); (b) 3D (three-dimensional solid); (c) ${spec.name}`,
      workingSteps: [
        `A flat unfolded net has only length and width, so it is 2D (two-dimensional).`,
        `Once folded into a closed container it has length, width, and height (depth), so it is 3D.`,
        `Its faces (${spec.netComposition}) form a ${spec.name.toLowerCase()}.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportCountNetFaces(qNum: number, rng: Rng): BuiltQuestion {
  const items = [
    {
      solid: 'triangular-prism' as const,
      ask: 'How many triangular faces and how many rectangular faces make up this net, and what 3D prism does it form?',
      ans: '2 triangular faces and 3 rectangular faces (5 faces total) — Triangular prism',
      step: 'The two shaded end flaps are triangles (2) and the middle strip has 3 rectangles (2 + 3 = 5 faces).',
    },
    {
      solid: 'square-pyramid' as const,
      ask: 'How many square faces and how many triangular faces make up this net, and what 3D solid does it form?',
      ans: '1 square base and 4 triangular faces (5 faces total) — Square-based pyramid',
      step: 'The shaded center is 1 square base surrounded by 4 triangles that meet at the apex (1 + 4 = 5 faces).',
    },
    {
      solid: 'cylinder' as const,
      ask: 'Name the 2D shapes that appear in this flat net and identify the 3D solid it creates when rolled and folded.',
      ans: '2 circular bases and 1 rectangle (curved surface) — Cylinder',
      step: 'The rectangle wraps into a curved tube and the 2 circles close the top and bottom to make a cylinder.',
    },
    {
      solid: 'cone' as const,
      ask: 'Name the two parts of this flat net and state which 3D solid it creates when folded.',
      ans: '1 circular base and 1 curved sector — Cone',
      step: 'Rolling the sector brings its straight edges together into a point (apex) over the circular base: a cone.',
    },
    {
      solid: 'cube-t' as const,
      ask: 'How many congruent square faces are in this T-shaped net, and which 3D solid does it fold into?',
      ans: '6 congruent square faces — Cube',
      step: 'Count all squares in the T-net: 3 across the top plus 3 down the stem = 6 squares, folding into a cube.',
    },
    {
      solid: 'cuboid' as const,
      ask: 'How many rectangular faces are in this flat net, and what 3D prism does it form when folded?',
      ans: '6 rectangular faces (3 matching pairs) — Cuboid (rectangular prism)',
      step: 'Count the 6 rectangles in the net (top, bottom, front, back, left, right): they fold into a cuboid.',
    },
  ] as const;

  const chosen = rng.pick(items);

  return {
    signature: `sup-count-faces:${chosen.solid}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: chosen.ask,
      visual: {
        type: 'solid-net',
        solid: chosen.solid,
        showSolidNameInAnswer: true,
        alt: `2D net for counting faces of a ${SOLID_SPECS[chosen.solid].name.toLowerCase()}.`,
      },
      answerLines: 2,
      answer: chosen.ans,
      workingSteps: [chosen.step],
      marks: 2,
    },
  };
}

function buildSupportPolyhedronFEV(qNum: number, rng: Rng): BuiltQuestion {
  const solid = rng.pick([
    'cube-cross',
    'cuboid',
    'triangular-prism',
    'square-pyramid',
  ] as const);
  const spec = SOLID_SPECS[solid];

  return {
    signature: `sup-fev:${solid}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `This flat net folds into a ${spec.name.toLowerCase()}. Write the number of faces (F), edges (E), and vertices (V) of the folded 3D solid.`,
      visual: {
        type: 'solid-net',
        solid,
        showSolidNameInAnswer: true,
        alt: `Net of a ${spec.name.toLowerCase()} for counting faces, edges, and vertices.`,
      },
      answerLines: 2,
      answer: `Faces (F) = ${spec.faces}, Edges (E) = ${spec.edges}, Vertices (V) = ${spec.vertices}`,
      workingSteps: [
        `Count the flat polygons in the net to get Faces: F = ${spec.faces}.`,
        `When folded into a ${spec.name.toLowerCase()}, pairs of outer net edges meet to form E = ${spec.edges} edges and V = ${spec.vertices} corners (vertices).`,
        `Check Euler's rule: V − E + F = ${spec.vertices} − ${spec.edges} + ${spec.faces} = 2.`,
      ],
      marks: 3,
    },
  };
}

function buildSupportPackageMatch(qNum: number, rng: Rng): BuiltQuestion {
  const packages = [
    {
      item: 'a canned tuna tin from an island shop',
      solid: 'Cylinder',
      net: '2 circles and 1 rectangle',
    },
    {
      item: 'a cardboard biscuit box',
      solid: 'Cuboid (rectangular prism)',
      net: '6 rectangles (3 equal pairs)',
    },
    {
      item: 'a wooden game die',
      solid: 'Cube',
      net: '6 equal squares',
    },
    {
      item: 'a triangular chocolate carton',
      solid: 'Triangular prism',
      net: '2 equal triangles and 3 rectangles',
    },
    {
      item: 'an ice-cream cone paper sleeve with a circular lid',
      solid: 'Cone',
      net: '1 circle and 1 curved sector',
    },
    {
      item: 'a square-based souvenir pyramid box',
      solid: 'Square-based pyramid',
      net: '1 square and 4 triangles',
    },
  ] as const;

  const chosen = rng.pick(packages);
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `sup-pkg:${chosen.solid}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `${student} carefully opens ${chosen.item} along its glued seams and flattens it on the table. Name the 3D solid and list the 2D shapes in its flat net.`,
      answerLines: 2,
      answer: `${chosen.solid}; flat net contains ${chosen.net}`,
      workingSteps: [
        `Match the everyday object (${chosen.item}) to its 3D shape: ${chosen.solid}.`,
        `Unfolding every surface gives ${chosen.net}.`,
      ],
      marks: 2,
    },
  };
}

function buildSupportValidCubeVariants(qNum: number, rng: Rng): BuiltQuestion {
  const solid = rng.pick(['cube-cross', 'cube-t'] as const);
  const label = solid === 'cube-cross' ? 'cross-shaped' : 'T-shaped';

  return {
    signature: `sup-valid-cube:${solid}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `Can this ${label} arrangement of 6 squares be folded along the dashed lines to make a closed cube with no overlapping faces? Answer Yes or No and explain why.`,
      visual: {
        type: 'solid-net',
        solid,
        showSolidNameInAnswer: true,
        alt: `Valid ${label} net of 6 squares for a cube.`,
      },
      answerLines: 2,
      answer: `Yes — it is a valid cube net (${SOLID_SPECS[solid].netComposition})`,
      workingSteps: [
        `Fold the 4 squares in the main strip to form the bottom, two sides, and top of the cube.`,
        `The remaining 2 squares sit on opposite sides of the strip, closing the front and back with no overlap.`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CORE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildCoreValidVsInvalidCube(qNum: number, rng: Rng): BuiltQuestion {
  const solid = rng.pick(['cube-invalid', 'cube-cross', 'cube-t'] as const);
  const isValid = SOLID_SPECS[solid].isValidNet;
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `core-valid-cube:${solid}:${student}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `${student} drew the 6-square net shown below to build a closed cube. Decide whether this is a valid cube net (Yes or No) and give a clear geometric reason.`,
      visual: {
        type: 'solid-net',
        solid,
        showSolidNameInAnswer: true,
        alt: `Six-square net tested for folding into a closed cube.`,
      },
      answerLines: 2,
      answer: isValid
        ? `Yes — valid cube net (${solid === 'cube-cross' ? 'cross net' : 'T-net'})`
        : `No — invalid cube net; two squares overlap on one side, leaving the opposite face open`,
      workingSteps: isValid
        ? [
            `Four squares in a row wrap around 4 sides of the cube.`,
            `The other two squares are on opposite sides of that row, closing both open ends cleanly.`,
          ]
        : [
            `Four squares form the bottom strip, while BOTH extra squares sit above the strip on the same side.`,
            `When folded, the two top squares collide on the same face, leaving the opposite side missing a face.`,
          ],
      marks: 2,
    },
  };
}

function buildCoreNetAndEuler(qNum: number, rng: Rng): BuiltQuestion {
  const solid = rng.pick([
    'cube-cross',
    'cube-t',
    'cuboid',
    'triangular-prism',
    'square-pyramid',
  ] as const);
  const spec = SOLID_SPECS[solid];

  return {
    signature: `core-euler-net:${solid}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `Identify the 3D polyhedron formed by the net below. Record its Faces (F), Edges (E), and Vertices (V), and verify Euler's formula (V − E + F = 2).`,
      visual: {
        type: 'solid-net',
        solid,
        showSolidNameInAnswer: true,
        alt: `Polyhedron net for identifying solid and checking Euler's formula.`,
      },
      answerLines: 3,
      answer: `${spec.name}: F = ${spec.faces}, E = ${spec.edges}, V = ${spec.vertices}; check ${spec.vertices} − ${spec.edges} + ${spec.faces} = 2`,
      workingSteps: [
        `Identify the net: ${spec.netComposition} → ${spec.name}.`,
        `Count features: F = ${spec.faces}, E = ${spec.edges}, V = ${spec.vertices}.`,
        `Substitute into Euler's formula: V − E + F = ${spec.vertices} − ${spec.edges} + ${spec.faces} = 2 (verified).`,
      ],
      marks: 3,
    },
  };
}

function buildCoreCurvedSolidNet(qNum: number, rng: Rng): BuiltQuestion {
  const solid = rng.pick(['cylinder', 'cone'] as const);
  const spec = SOLID_SPECS[solid];
  const island = rng.pick(MALDIVIAN_ISLANDS);

  return {
    signature: `core-curved:${solid}:${island.name}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `A packaging workshop in ${island.display} uses the flat net shown below. (a) Name the 3D solid formed. (b) State how many flat faces and how many curved surfaces it has. (c) Explain why this solid is NOT a polyhedron.`,
      visual: {
        type: 'solid-net',
        solid,
        showSolidNameInAnswer: true,
        alt: `Flat 2D net of a curved 3D solid (${spec.name.toLowerCase()}).`,
      },
      answerLines: 3,
      answer: `(a) ${spec.name}; (b) ${spec.faces} flat circular ${spec.faces === 1 ? 'face' : 'faces'} and ${spec.curvedSurfaces} curved surface; (c) It has a curved surface, whereas polyhedra have only flat polygonal faces`,
      workingSteps: [
        `The net has ${spec.netComposition}, which folds into a ${spec.name.toLowerCase()}.`,
        `It has ${spec.faces} flat circular ${spec.faces === 1 ? 'face' : 'faces'} and 1 curved surface.`,
        `Polyhedra (like prisms and pyramids) must have all flat polygonal faces and straight edges, so a ${spec.name.toLowerCase()} is not a polyhedron.`,
      ],
      marks: 3,
    },
  };
}

function buildCoreMissingEulerValue(qNum: number, rng: Rng): BuiltQuestion {
  const poly = rng.pick(EULER_POLYHEDRA);
  const hide = rng.pick(['F', 'E', 'V'] as const);

  let givenText: string;
  let answer: string;
  let step: string;

  if (hide === 'F') {
    givenText = `V = ${poly.vertices} vertices and E = ${poly.edges} edges`;
    answer = `F = ${poly.faces} faces`;
    step = `V − E + F = 2 → ${poly.vertices} − ${poly.edges} + F = 2 → F = 2 + ${poly.edges} − ${poly.vertices} = ${poly.faces}.`;
  } else if (hide === 'E') {
    givenText = `V = ${poly.vertices} vertices and F = ${poly.faces} faces`;
    answer = `E = ${poly.edges} edges`;
    step = `V − E + F = 2 → ${poly.vertices} − E + ${poly.faces} = 2 → E = ${poly.vertices} + ${poly.faces} − 2 = ${poly.edges}.`;
  } else {
    givenText = `F = ${poly.faces} faces and E = ${poly.edges} edges`;
    answer = `V = ${poly.vertices} vertices`;
    step = `V − E + F = 2 → V − ${poly.edges} + ${poly.faces} = 2 → V = 2 + ${poly.edges} − ${poly.faces} = ${poly.vertices}.`;
  }

  return {
    signature: `core-miss-euler:${poly.name}:${hide}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `A ${poly.name} has ${givenText}. Use Euler's relation (V − E + F = 2) to calculate the missing value (${hide}).`,
      answerLines: 2,
      answer,
      workingSteps: [
        `Write Euler's formula for polyhedra: V − E + F = 2.`,
        step,
        `Check: ${poly.vertices} − ${poly.edges} + ${poly.faces} = 2.`,
      ],
      marks: 2,
    },
  };
}

function buildCoreCompareTwoNets(qNum: number, rng: Rng): BuiltQuestion {
  const pairs = [
    {
      key: 'tp-sp',
      a: 'triangular prism',
      b: 'square-based pyramid',
      q: 'Both a triangular prism and a square-based pyramid have exactly 5 faces. Compare their 2D nets and explain how you can tell them apart immediately.',
      ans: 'Triangular prism net has 2 triangles + 3 rectangles; square-based pyramid net has 1 square + 4 triangles',
      steps: [
        'A triangular prism has 2 parallel triangular bases joined by 3 rectangular lateral faces (5 faces, 9 edges, 6 vertices).',
        'A square-based pyramid has 1 square base with 4 triangles meeting at one apex (5 faces, 8 edges, 5 vertices).',
      ],
    },
    {
      key: 'cube-cuboid',
      a: 'cube',
      b: 'cuboid',
      q: 'Both a cube and a cuboid have 6 faces, 12 edges, and 8 vertices. How do their flat 2D nets differ?',
      ans: 'A cube net consists of 6 identical squares, whereas a non-cube cuboid net has rectangles of up to 3 different sizes (3 congruent pairs)',
      steps: [
        'All edges of a cube have the same length, so every face in its net is a congruent square.',
        'A cuboid has length, width, and height that are not all equal, producing 3 pairs of matching rectangular faces.',
      ],
    },
    {
      key: 'cyl-cone',
      a: 'cylinder',
      b: 'cone',
      q: 'Compare the 2D net of a cylinder and the 2D net of a cone. State one similarity and one difference.',
      ans: 'Similarity: both include a circular base and a curved surface; Difference: a cylinder net has 2 circles and 1 rectangle, while a cone net has 1 circle and 1 sector',
      steps: [
        'Cylinder net = 2 congruent circles + 1 rectangle (whose length equals the circle circumference).',
        'Cone net = 1 circle + 1 circular sector (whose arc length equals the circle circumference).',
      ],
    },
    {
      key: 'prism-pyramid',
      a: 'prism',
      b: 'pyramid',
      q: 'When you unfold any prism compared to any pyramid, what 2D shape always forms the lateral (side) faces of a prism versus a pyramid?',
      ans: 'Prisms have rectangular lateral faces (between 2 parallel bases); pyramids have triangular lateral faces (meeting at 1 apex)',
      steps: [
        'In a prism, two congruent polygon bases are connected by rectangles.',
        'In a pyramid, one polygon base has triangles rising from every base edge to a single top vertex.',
      ],
    },
  ] as const;

  const chosen = rng.pick(pairs);

  return {
    signature: `core-cmp:${chosen.key}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: chosen.q,
      answerLines: 3,
      answer: chosen.ans,
      workingSteps: [...chosen.steps],
      marks: 2,
    },
  };
}

function buildCoreCylinderWrapCheck(qNum: number, rng: Rng): BuiltQuestion {
  const island = rng.pick(MALDIVIAN_ISLANDS);
  const h = rng.int(8, 15);
  const circ = rng.int(18, 32);

  return {
    signature: `core-cyl-wrap:${h}:${circ}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `A cylindrical tuna tin sold in ${island.display} is ${h} cm tall, and the distance around its circular lid (circumference) is ${circ} cm. If you peel off the side label and lay it flat as part of the cylinder's net, what shape is the label and what are its dimensions?`,
      visual: {
        type: 'solid-net',
        solid: 'cylinder',
        showSolidNameInAnswer: true,
        alt: `Cylinder net showing two circular bases and a rectangular curved-surface label.`,
      },
      answerLines: 2,
      answer: `Rectangle measuring ${circ} cm by ${h} cm`,
      workingSteps: [
        `The curved surface of a cylinder unrolls into a flat rectangle.`,
        `Its width equals the height of the tin (${h} cm) and its length wraps exactly around the circle (${circ} cm).`,
      ],
      marks: 2,
    },
  };
}

// ---------------------------------------------------------------------------
// CHALLENGE TIER BUILDERS
// ---------------------------------------------------------------------------

function buildChallengeOppositeFaceCube(qNum: number, rng: Rng): BuiltQuestion {
  const solid = rng.pick(['cube-cross', 'cube-t'] as const);
  const labelSets = [
    ['A', 'B', 'C', 'D', 'E', 'F'],
    ['P', 'Q', 'R', 'S', 'T', 'U'],
    ['1', '2', '3', '4', '5', '6'],
    ['K', 'L', 'M', 'N', 'V', 'W'],
  ] as const;
  const labels = rng.shuffle(rng.pick(labelSets));
  const pairs = OPPOSITE_PAIRS[solid];
  const chosenPair = rng.pick(pairs);
  const flip = rng.bool();
  const askIdx = flip ? chosenPair[1] : chosenPair[0];
  const oppIdx = flip ? chosenPair[0] : chosenPair[1];
  const askLabel = labels[askIdx];
  const oppLabel = labels[oppIdx];

  return {
    signature: `chal-opp-cube:${solid}:${askIdx}:${askLabel}:${oppLabel}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `When the labelled net below is folded into a closed cube, which face will be directly opposite face ${askLabel}? Explain how you visualized the fold.`,
      visual: {
        type: 'solid-net',
        solid,
        faceLabels: labels,
        showSolidNameInAnswer: true,
        alt: `Cube net (${solid}) with faces labelled ${labels.join(', ')}.`,
      },
      answerLines: 2,
      answer: `Face ${oppLabel}`,
      workingSteps: [
        `Identify the shaded base face (${labels[solid === 'cube-cross' ? 2 : 1]}) and fold the adjacent faces upward at 90°.`,
        `All opposite face pairs in this net are: ${pairs.map(([i, j]) => `${labels[i]} ↔ ${labels[j]}`).join(', ')}.`,
        `Therefore, face ${oppLabel} is directly opposite face ${askLabel}.`,
      ],
      marks: 2,
    },
  };
}

function buildChallengeOppositeFaceCuboid(qNum: number, rng: Rng): BuiltQuestion {
  const labels = rng.shuffle(['A', 'B', 'C', 'D', 'E', 'F']);
  const pairs = OPPOSITE_PAIRS.cuboid;
  const askPair = rng.pick(pairs);
  const askIdx = askPair[0];
  const oppIdx = askPair[1];

  return {
    signature: `chal-opp-cuboid:${askIdx}:${labels[askIdx]}:${labels[oppIdx]}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `The cuboid net below has faces labelled A to F. When folded into a closed rectangular prism, which face is opposite and congruent to face ${labels[askIdx]}? List all three opposite pairs.`,
      visual: {
        type: 'solid-net',
        solid: 'cuboid',
        faceLabels: labels,
        showSolidNameInAnswer: true,
        alt: `Cuboid net with rectangular faces labelled ${labels.join(', ')}.`,
      },
      answerLines: 2,
      answer: `Face ${labels[oppIdx]} (all opposite pairs: ${pairs.map(([i, j]) => `${labels[i]} ↔ ${labels[j]}`).join(', ')})`,
      workingSteps: [
        `In a cuboid net, opposite faces are congruent rectangles separated by one intervening face.`,
        `Pairs: ${pairs.map(([i, j]) => `${labels[i]} ↔ ${labels[j]}`).join(', ')}.`,
        `Thus face ${labels[oppIdx]} is opposite face ${labels[askIdx]}.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeFixInvalidNet(qNum: number, rng: Rng): BuiltQuestion {
  const labelSets = [
    ['A', 'B', 'C', 'D', 'E', 'F'],
    ['1', '2', '3', '4', '5', '6'],
    ['P', 'Q', 'R', 'S', 'T', 'U'],
  ] as const;
  const labels = [...rng.pick(labelSets)];
  // In cube-invalid: idx 0 and idx 1 are the two adjacent top flaps on the same side of the 4-square strip [2,3,4,5].
  const flap1 = labels[0];
  const flap2 = labels[1];
  const student = rng.pick(MALDIVIAN_STUDENTS);

  return {
    signature: `chal-fix-invalid:${labels[0]}:${student}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `${student} tries to fold the 6-square net below into a cube, but it fails. (a) Which two labelled squares overlap onto the same face when folded? (b) Describe one single square move that fixes this net into a valid cube net.`,
      visual: {
        type: 'solid-net',
        solid: 'cube-invalid',
        faceLabels: labels,
        showSolidNameInAnswer: true,
        alt: `Invalid cube net with faces ${labels.join(', ')} where ${flap1} and ${flap2} sit on the same top side.`,
      },
      answerLines: 3,
      answer: `(a) Faces ${flap1} and ${flap2} overlap; (b) Move either ${flap1} or ${flap2} to the bottom side of the 4-square strip (${labels[2]}–${labels[5]})`,
      workingSteps: [
        `Squares ${labels[2]}, ${labels[3]}, ${labels[4]}, ${labels[5]} wrap around 4 sides of the cube.`,
        `Both ${flap1} and ${flap2} sit on the top side of that strip, so they fold onto the same end and collide, leaving the bottom end open.`,
        `Moving ${flap1} (or ${flap2}) to the opposite (bottom) edge of any square in the strip produces a valid cube net.`,
      ],
      marks: 3,
    },
  };
}

function buildChallengeDiceOppositeSum(qNum: number, rng: Rng): BuiltQuestion {
  const solid = rng.pick(['cube-cross', 'cube-t'] as const);
  const pairs = OPPOSITE_PAIRS[solid];
  // Standard die: opposite pairs are (1,6), (2,5), (3,4)
  const diePairs = rng.shuffle([
    [1, 6],
    [2, 5],
    [3, 4],
  ]);
  const faceLabels = new Array<string>(6).fill('');
  const unknowns = ['X', 'Y', 'Z'];
  const solved: Array<{ letter: string; value: number; oppVal: number }> = [];

  pairs.forEach(([i, j], idx) => {
    const flip = rng.bool();
    const givenVal = flip ? diePairs[idx][1] : diePairs[idx][0];
    const hiddenVal = flip ? diePairs[idx][0] : diePairs[idx][1];
    faceLabels[i] = String(givenVal);
    faceLabels[j] = unknowns[idx];
    solved.push({ letter: unknowns[idx], value: hiddenVal, oppVal: givenVal });
  });

  return {
    signature: `chal-dice:${solid}:${faceLabels.join('-')}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `On a standard game die, opposite faces always add up to 7. Use the cube net below to find the exact numbers for X, Y, and Z.`,
      visual: {
        type: 'solid-net',
        solid,
        faceLabels,
        showSolidNameInAnswer: true,
        alt: `Cube die net (${solid}) with faces labelled ${faceLabels.join(', ')}.`,
      },
      answerLines: 2,
      answer: solved.map((s) => `${s.letter} = ${s.value}`).join(', '),
      workingSteps: solved.map(
        (s) => `${s.letter} is opposite ${s.oppVal}, so ${s.letter} = 7 − ${s.oppVal} = ${s.value}.`,
      ),
      marks: 3,
    },
  };
}

function buildChallengeSketchNet(qNum: number, rng: Rng): BuiltQuestion {
  const specs = [
    {
      key: 'cuboid-532',
      prompt:
        'Sketch a labelled 2D net for a cuboid (rectangular prism) measuring 5 cm long, 3 cm wide, and 2 cm high. Label the dimensions on the faces and use dashed lines for fold edges.',
      answer:
        'Valid 6-rectangle net with 2 faces of 5 cm × 3 cm, 2 faces of 5 cm × 2 cm, and 2 faces of 3 cm × 2 cm',
      steps: [
        'Draw a central strip of four alternating faces: 5×2, 3×2, 5×2, 3×2.',
        'Attach two 5×3 flaps on opposite sides of one 5×2 face and mark all 5 internal fold lines dashed.',
      ],
    },
    {
      key: 'tri-prism-43',
      prompt:
        'Sketch a labelled 2D net for a triangular prism whose two ends are equilateral triangles of side 3 cm and whose length is 5 cm. Mark the dashed fold lines.',
      answer:
        'Valid 5-face net: three 3 cm × 5 cm rectangles side by side with two 3 cm equilateral triangles attached on opposite ends of the middle rectangle',
      steps: [
        'Draw 3 joined rectangles, each 3 cm wide and 5 cm tall, with 2 dashed vertical fold lines.',
        'Attach an equilateral triangle (3 cm sides) to the top and bottom edges of the center rectangle with dashed fold lines.',
      ],
    },
    {
      key: 'sq-pyr-45',
      prompt:
        'Sketch a labelled 2D net for a square-based pyramid with a 4 cm × 4 cm square base and four identical triangular faces of slant edge 5 cm.',
      answer:
        'Valid 5-face net: central 4 cm × 4 cm square with 4 congruent isosceles triangles (4 cm base, 5 cm sides) attached along all 4 dashed base edges',
      steps: [
        'Draw a 4 cm × 4 cm central square using dashed lines for the 4 fold edges.',
        'Draw one congruent isosceles triangle on each of the 4 sides pointing outward.',
      ],
    },
    {
      key: 'cube-non-cross',
      prompt:
        'Sketch a valid 2D cube net made of six 2 cm × 2 cm squares that is DIFFERENT from the standard cross net (for example, a T-net or Z-net). Mark the 5 dashed fold lines.',
      answer:
        'Valid non-cross cube net of 6 congruent 2 cm × 2 cm squares (e.g. T-net, L-net, or staircase/Z-net) with 5 fold lines',
      steps: [
        'Arrange 6 squares so no 2×2 solid block is formed and flaps lie on opposite sides of any 3- or 4-square strip.',
        'Verify that folding produces 3 opposite pairs with no overlapping faces.',
      ],
    },
  ] as const;

  const chosen = rng.pick(specs);

  return {
    signature: `chal-sketch:${chosen.key}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: chosen.prompt,
      workspace: 'draw-box',
      answerLines: 1,
      answer: chosen.answer,
      workingSteps: [...chosen.steps],
      marks: 3,
    },
  };
}

function buildChallengeEulerPrismPyramid(qNum: number, rng: Rng): BuiltQuestion {
  const isPrism = rng.bool();
  const n = rng.pick([5, 6, 7, 8] as const);
  const polyNames: Record<number, string> = {
    5: 'pentagonal',
    6: 'hexagonal',
    7: 'heptagonal',
    8: 'octagonal',
  };
  const F = isPrism ? n + 2 : n + 1;
  const E = isPrism ? 3 * n : 2 * n;
  const V = isPrism ? 2 * n : n + 1;
  const kind = isPrism ? `${polyNames[n]} prism` : `${polyNames[n]}-based pyramid`;

  return {
    signature: `chal-euler-gen:${kind}`,
    question: {
      id: `mgs621-q${qNum}`,
      number: qNum,
      prompt: `A ${kind} has a ${n}-sided polygon base. Without a diagram, determine the number of faces (F), edges (E), and vertices (V) of this solid, describe the 2D shapes in its net, and verify Euler's relation V − E + F = 2.`,
      answerLines: 3,
      answer: `F = ${F}, E = ${E}, V = ${V}; net has ${isPrism ? `2 ${n}-gons and ${n} rectangles` : `1 ${n}-gon and ${n} triangles`}; check ${V} − ${E} + ${F} = 2`,
      workingSteps: isPrism
        ? [
            `An n-gonal prism has F = n + 2 = ${F} faces (2 ${polyNames[n]} bases + ${n} rectangles).`,
            `Edges E = 3n = ${E}; Vertices V = 2n = ${V}.`,
            `Euler check: V − E + F = ${V} − ${E} + ${F} = 2.`,
          ]
        : [
            `An n-gonal pyramid has F = n + 1 = ${F} faces (1 ${polyNames[n]} base + ${n} triangles).`,
            `Edges E = 2n = ${E}; Vertices V = n + 1 = ${V}.`,
            `Euler check: V − E + F = ${V} − ${E} + ${F} = 2.`,
          ],
      marks: 3,
    },
  };
}

// ---------------------------------------------------------------------------
// GENERATOR ASSEMBLY
// ---------------------------------------------------------------------------

const BUILDERS_BY_TIER: Record<DifficultyTier, readonly TierBuilder[]> = {
  support: [
    buildSupportIdentifyNet,
    buildSupport2DVs3D,
    buildSupportCountNetFaces,
    buildSupportPolyhedronFEV,
    buildSupportPackageMatch,
    buildSupportValidCubeVariants,
  ],
  core: [
    buildCoreValidVsInvalidCube,
    buildCoreNetAndEuler,
    buildCoreCurvedSolidNet,
    buildCoreMissingEulerValue,
    buildCoreCompareTwoNets,
    buildCoreCylinderWrapCheck,
  ],
  challenge: [
    buildChallengeOppositeFaceCube,
    buildChallengeOppositeFaceCuboid,
    buildChallengeFixInvalidNet,
    buildChallengeDiceOppositeSum,
    buildChallengeSketchNet,
    buildChallengeEulerPrismPyramid,
  ],
};

const INSTRUCTIONS_BY_TIER: Record<DifficultyTier, string> = {
  support:
    'Identify the 3D solid formed by each flat 2D net, name its faces, and distinguish 2D nets from 3D objects.',
  core:
    'Test valid and invalid cube nets, identify nets of prisms, pyramids, cylinders, and cones, and verify Euler’s formula (V − E + F = 2).',
  challenge:
    'Visualise opposite faces on folded nets, fix invalid nets, sketch nets from 3D measurements, and apply Euler’s relation to higher prisms and pyramids.',
};

export const mgs621Generator: GeneratorModule = {
  outcomeCode: 'MGS621',
  defaultLayout: 'two-column',
  generate(
    config: WorksheetConfig,
    outcome: SyllabusOutcome,
    rng: Rng,
  ): GeneratedWorksheet {
    const builders = BUILDERS_BY_TIER[config.tier];
    const questions: QuestionItem[] = [];
    const seenSignatures = new Set<string>();
    const seenPrompts = new Set<string>();

    for (let i = 0; i < config.questionCount; i++) {
      const builder = builders[i % builders.length];
      let chosen: BuiltQuestion | null = null;

      for (let attempt = 0; attempt < 35; attempt++) {
        const candidate = builder(i + 1, rng);
        if (
          !seenSignatures.has(candidate.signature) &&
          !seenPrompts.has(candidate.question.prompt)
        ) {
          chosen = candidate;
          break;
        }
      }

      if (!chosen) {
        for (const fallback of builders) {
          for (let attempt = 0; attempt < 15; attempt++) {
            const candidate = fallback(i + 1, rng);
            if (
              !seenSignatures.has(candidate.signature) &&
              !seenPrompts.has(candidate.question.prompt)
            ) {
              chosen = candidate;
              break;
            }
          }
          if (chosen) break;
        }
      }

      if (!chosen) {
        chosen = builder(i + 1, rng);
      }

      seenSignatures.add(chosen.signature);
      seenPrompts.add(chosen.question.prompt);
      questions.push(chosen.question);
    }

    return {
      config,
      outcome,
      title: outcome.shortTitle,
      instructions: INSTRUCTIONS_BY_TIER[config.tier],
      layout: 'two-column',
      questions,
      mpsPrompts: [
        'How can you tell whether a 6-square net will fold into a closed cube without cutting it out?',
        'Why does Euler’s relation (V − E + F = 2) work for prisms and pyramids, but not for cylinders or cones?',
        'Explain the difference between a flat 2D net and the 3D solid it creates.',
      ],
    };
  },
};
