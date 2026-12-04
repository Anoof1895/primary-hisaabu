import type { Grade, StrandId, SyllabusOutcome } from '../engine/types';
import rawSyllabus from './syllabus.json';

export interface StrandMeta {
  id: StrandId;
  name: string;
  shortName: string;
}

export const STRANDS: readonly StrandMeta[] = [
  { id: 'NA', name: 'Number and Algebra', shortName: 'Number & Algebra' },
  {
    id: 'MG',
    name: 'Measurement and Geometry',
    shortName: 'Measurement & Geometry',
  },
  {
    id: 'CD',
    name: 'Chance and Handling Data',
    shortName: 'Chance & Data',
  },
  {
    id: 'MPS',
    name: 'Mathematical Process Skills',
    shortName: 'Process Skills',
  },
] as const;

export const SYLLABUS_OUTCOMES: readonly SyllabusOutcome[] =
  rawSyllabus as SyllabusOutcome[];

export function getOutcomeByCode(code: string): SyllabusOutcome | undefined {
  const normalized = code.trim().toUpperCase();
  return SYLLABUS_OUTCOMES.find((o) => o.code.toUpperCase() === normalized);
}

export function filterOutcomes(params: {
  grade: Grade;
  strandId: StrandId | 'ALL';
  query: string;
}): SyllabusOutcome[] {
  const q = params.query.trim().toLowerCase();
  return SYLLABUS_OUTCOMES.filter((outcome) => {
    if (outcome.grade !== params.grade) return false;
    if (params.strandId !== 'ALL' && outcome.strandId !== params.strandId) {
      return false;
    }
    if (q.length === 0) return true;
    return (
      outcome.code.toLowerCase().includes(q) ||
      outcome.shortTitle.toLowerCase().includes(q) ||
      outcome.subStrand.toLowerCase().includes(q) ||
      outcome.outcomeText.toLowerCase().includes(q)
    );
  });
}
