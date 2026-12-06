import { getOutcomeByCode, SYLLABUS_OUTCOMES } from '../data/syllabus';
import type { Grade, SyllabusOutcome } from './types';

export type CurriculumUnitId =
  | 'G4-U1'
  | 'G4-U2'
  | 'G4-U3'
  | 'G4-U4'
  | 'G4-U5'
  | 'G4-U6'
  | 'G4-U7'
  | 'G4-U8'
  | 'G5-U1'
  | 'G5-U2'
  | 'G5-U3'
  | 'G5-U4'
  | 'G5-U5'
  | 'G5-U6'
  | 'G5-U7'
  | 'G5-U8'
  | 'G6-U1'
  | 'G6-U2'
  | 'G6-U3'
  | 'G6-U4'
  | 'G6-U5'
  | 'G6-U6'
  | 'G6-U7'
  | 'G6-U8';

export interface CurriculumUnit {
  id: CurriculumUnitId;
  grade: Grade;
  unitNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  shortCode: string;
  title: string;
  codeRangeLabel: string;
  outcomeCodes: readonly string[];
}

/**
 * Official 24-Unit NIE Key Stage 2 Curriculum Map (8 units per grade)
 * partitioning 100% of all 100 Grade 4 (33), Grade 5 (35), and Grade 6 (32) outcomes.
 */
export const CURRICULUM_UNITS: readonly CurriculumUnit[] = [
  // Grade 4 (33 outcomes)
  {
    id: 'G4-U1',
    grade: 4,
    unitNumber: 1,
    shortCode: 'U1',
    title: 'Number Concept & Numerals',
    codeRangeLabel: 'NAN404–408',
    outcomeCodes: ['NAN404', 'NAN405', 'NAN406', 'NAN407', 'NAN408'],
  },
  {
    id: 'G4-U2',
    grade: 4,
    unitNumber: 2,
    shortCode: 'U2',
    title: 'Four Operations & Patterns',
    codeRangeLabel: 'NAO409–412, NAF413',
    outcomeCodes: ['NAO409', 'NAO410', 'NAO411', 'NAO412', 'NAF413'],
  },
  {
    id: 'G4-U3',
    grade: 4,
    unitNumber: 3,
    shortCode: 'U3',
    title: 'Fractions',
    codeRangeLabel: 'NAF414–417',
    outcomeCodes: ['NAF414', 'NAF415', 'NAF416', 'NAF417'],
  },
  {
    id: 'G4-U4',
    grade: 4,
    unitNumber: 4,
    shortCode: 'U4',
    title: 'Decimals & MVR Money',
    codeRangeLabel: 'NAF418–421',
    outcomeCodes: ['NAF418', 'NAF419', 'NAF420', 'NAF421'],
  },
  {
    id: 'G4-U5',
    grade: 4,
    unitNumber: 5,
    shortCode: 'U5',
    title: 'Measurement & Time',
    codeRangeLabel: 'MGM422–427',
    outcomeCodes: ['MGM422', 'MGM423', 'MGM424', 'MGT425', 'MGT426', 'MGM427'],
  },
  {
    id: 'G4-U6',
    grade: 4,
    unitNumber: 6,
    shortCode: 'U6',
    title: 'Shapes, Angles & Maps',
    codeRangeLabel: 'MGS428–429, MGP430–431',
    outcomeCodes: ['MGS428', 'MGS429', 'MGP430', 'MGP431'],
  },
  {
    id: 'G4-U7',
    grade: 4,
    unitNumber: 7,
    shortCode: 'U7',
    title: 'Data Handling',
    codeRangeLabel: 'CDH432–433',
    outcomeCodes: ['CDH432', 'CDH433'],
  },
  {
    id: 'G4-U8',
    grade: 4,
    unitNumber: 8,
    shortCode: 'U8',
    title: 'Mathematical Thinking',
    codeRangeLabel: 'MPS401–403',
    outcomeCodes: ['MPS401', 'MPS402', 'MPS403'],
  },

  // Grade 5 (35 outcomes)
  {
    id: 'G5-U1',
    grade: 5,
    unitNumber: 1,
    shortCode: 'U1',
    title: 'Large Numbers & Properties',
    codeRangeLabel: 'NAN504–511',
    outcomeCodes: [
      'NAN504',
      'NAN505',
      'NAN506',
      'NAN507',
      'NAN508',
      'NAN509',
      'NAN510',
      'NAN511',
    ],
  },
  {
    id: 'G5-U2',
    grade: 5,
    unitNumber: 2,
    shortCode: 'U2',
    title: 'Operations, BODMAS & Integers',
    codeRangeLabel: 'NAO512–516',
    outcomeCodes: ['NAO512', 'NAO513', 'NAO514', 'NAO515', 'NAO516'],
  },
  {
    id: 'G5-U3',
    grade: 5,
    unitNumber: 3,
    shortCode: 'U3',
    title: 'Fractions Mastery',
    codeRangeLabel: 'NAF517–520',
    outcomeCodes: ['NAF517', 'NAF518', 'NAF519', 'NAF520'],
  },
  {
    id: 'G5-U4',
    grade: 5,
    unitNumber: 4,
    shortCode: 'U4',
    title: 'Decimals to Thousandths',
    codeRangeLabel: 'NAF521–524',
    outcomeCodes: ['NAF521', 'NAF522', 'NAF523', 'NAF524'],
  },
  {
    id: 'G5-U5',
    grade: 5,
    unitNumber: 5,
    shortCode: 'U5',
    title: 'Measurement, Volume & Time',
    codeRangeLabel: 'MGM525–528',
    outcomeCodes: ['MGM525', 'MGM526', 'MGM527', 'MGM528'],
  },
  {
    id: 'G5-U6',
    grade: 5,
    unitNumber: 6,
    shortCode: 'U6',
    title: 'Geometry, 360° Angles & Coordinates',
    codeRangeLabel: 'MGS529–530, MGP531–532',
    outcomeCodes: ['MGS529', 'MGS530', 'MGP531', 'MGP532'],
  },
  {
    id: 'G5-U7',
    grade: 5,
    unitNumber: 7,
    shortCode: 'U7',
    title: 'Chance, Graphs & Carroll Diagrams',
    codeRangeLabel: 'CDH533–535',
    outcomeCodes: ['CDH533', 'CDH534', 'CDH535'],
  },
  {
    id: 'G5-U8',
    grade: 5,
    unitNumber: 8,
    shortCode: 'U8',
    title: 'Mathematical Thinking',
    codeRangeLabel: 'MPS501–503',
    outcomeCodes: ['MPS501', 'MPS502', 'MPS503'],
  },

  // Grade 6 (32 outcomes)
  {
    id: 'G6-U1',
    grade: 6,
    unitNumber: 1,
    shortCode: 'U1',
    title: 'Rounding & Number Patterns',
    codeRangeLabel: 'NAN604, NAA605',
    outcomeCodes: ['NAN604', 'NAA605'],
  },
  {
    id: 'G6-U2',
    grade: 6,
    unitNumber: 2,
    shortCode: 'U2',
    title: 'Algebra, Equations & 4-Quadrant Graphs',
    codeRangeLabel: 'NAA606–608',
    outcomeCodes: ['NAA606', 'NAA607', 'NAA608'],
  },
  {
    id: 'G6-U3',
    grade: 6,
    unitNumber: 3,
    shortCode: 'U3',
    title: 'Integers, MVR Money & Budgets',
    codeRangeLabel: 'NAO609–611',
    outcomeCodes: ['NAO609', 'NAO610', 'NAO611'],
  },
  {
    id: 'G6-U4',
    grade: 6,
    unitNumber: 4,
    shortCode: 'U4',
    title: 'Fractions & Decimal Operations',
    codeRangeLabel: 'NAF612–616',
    outcomeCodes: ['NAF612', 'NAF613', 'NAF614', 'NAF615', 'NAF616'],
  },
  {
    id: 'G6-U5',
    grade: 6,
    unitNumber: 5,
    shortCode: 'U5',
    title: 'Percentages, Discounts & Ratios',
    codeRangeLabel: 'NAF617–618, NAR619–620',
    outcomeCodes: ['NAF617', 'NAF618', 'NAR619', 'NAR620'],
  },
  {
    id: 'G6-U6',
    grade: 6,
    unitNumber: 6,
    shortCode: 'U6',
    title: '3D Nets, Symmetry & Angles',
    codeRangeLabel: 'MGS621–622, MGP623–625',
    outcomeCodes: ['MGS621', 'MGS622', 'MGP623', 'MGP624', 'MGP625'],
  },
  {
    id: 'G6-U7',
    grade: 6,
    unitNumber: 7,
    shortCode: 'U7',
    title: 'Prisms, Displacement & Timetables',
    codeRangeLabel: 'MGM626–629',
    outcomeCodes: ['MGM626', 'MGM627', 'MGM628', 'MGM629'],
  },
  {
    id: 'G6-U8',
    grade: 6,
    unitNumber: 8,
    shortCode: 'U8',
    title: 'Chance, Pie Charts & Problem Solving',
    codeRangeLabel: 'CDC630, CDH631–632, MPS601–603',
    outcomeCodes: ['CDC630', 'CDH631', 'CDH632', 'MPS601', 'MPS602', 'MPS603'],
  },
] as const;

const UNIT_BY_ID = new Map<CurriculumUnitId, CurriculumUnit>(
  CURRICULUM_UNITS.map((unit) => [unit.id, unit]),
);

const UNIT_BY_OUTCOME = new Map<string, CurriculumUnit>();
for (const unit of CURRICULUM_UNITS) {
  for (const code of unit.outcomeCodes) {
    UNIT_BY_OUTCOME.set(code.toUpperCase(), unit);
  }
}

export function getUnitsByGrade(grade: Grade): CurriculumUnit[] {
  return CURRICULUM_UNITS.filter((unit) => unit.grade === grade);
}

export function getUnitById(unitId: CurriculumUnitId): CurriculumUnit {
  const unit = UNIT_BY_ID.get(unitId);
  if (!unit) {
    return CURRICULUM_UNITS[0];
  }
  return unit;
}

export function getDefaultUnitForGrade(grade: Grade): CurriculumUnitId {
  if (grade === 6) return 'G6-U1';
  if (grade === 5) return 'G5-U1';
  return 'G4-U1';
}

export function getUnitForOutcomeCode(code: string): CurriculumUnit | undefined {
  return UNIT_BY_OUTCOME.get(code.trim().toUpperCase());
}

export function getOutcomesForUnit(unitId: CurriculumUnitId): SyllabusOutcome[] {
  const unit = getUnitById(unitId);
  const outcomes: SyllabusOutcome[] = [];
  for (const code of unit.outcomeCodes) {
    const found = getOutcomeByCode(code);
    if (found) outcomes.push(found);
  }
  return outcomes;
}

export function getAllMappedOutcomeCodes(): string[] {
  return CURRICULUM_UNITS.flatMap((unit) => [...unit.outcomeCodes]);
}

export function getUnmappedSyllabusOutcomes(): SyllabusOutcome[] {
  return SYLLABUS_OUTCOMES.filter(
    (outcome) => !UNIT_BY_OUTCOME.has(outcome.code.toUpperCase()),
  );
}
