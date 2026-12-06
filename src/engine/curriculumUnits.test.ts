import { describe, expect, it } from 'vitest';
import { SYLLABUS_OUTCOMES } from '../data/syllabus';
import {
  CURRICULUM_UNITS,
  getAllMappedOutcomeCodes,
  getDefaultUnitForGrade,
  getOutcomesForUnit,
  getUnitForOutcomeCode,
  getUnitsByGrade,
  getUnmappedSyllabusOutcomes,
} from './curriculumUnits';

describe('curriculumUnits — Official 24-Unit NIE Curriculum Map', () => {
  it('defines exactly 24 units (8 for Grade 4, 8 for Grade 5, 8 for Grade 6)', () => {
    expect(CURRICULUM_UNITS).toHaveLength(24);
    expect(getUnitsByGrade(4)).toHaveLength(8);
    expect(getUnitsByGrade(5)).toHaveLength(8);
    expect(getUnitsByGrade(6)).toHaveLength(8);
    expect(getDefaultUnitForGrade(4)).toBe('G4-U1');
    expect(getDefaultUnitForGrade(5)).toBe('G5-U1');
    expect(getDefaultUnitForGrade(6)).toBe('G6-U1');
  });

  it('partitions 100% of all 100 Grade 4, 5 & 6 NIE outcomes (33 G4, 35 G5, 32 G6) with zero gaps or duplicates', () => {
    expect(SYLLABUS_OUTCOMES).toHaveLength(100);
    const unmapped = getUnmappedSyllabusOutcomes();
    expect(unmapped).toHaveLength(0);

    const mapped = getAllMappedOutcomeCodes();
    expect(mapped).toHaveLength(100);
    expect(new Set(mapped).size).toBe(100);

    const g4Count = getUnitsByGrade(4).reduce(
      (sum, u) => sum + u.outcomeCodes.length,
      0,
    );
    const g5Count = getUnitsByGrade(5).reduce(
      (sum, u) => sum + u.outcomeCodes.length,
      0,
    );
    const g6Count = getUnitsByGrade(6).reduce(
      (sum, u) => sum + u.outcomeCodes.length,
      0,
    );
    expect(g4Count).toBe(33);
    expect(g5Count).toBe(35);
    expect(g6Count).toBe(32);

    for (const unit of CURRICULUM_UNITS) {
      const outcomes = getOutcomesForUnit(unit.id);
      expect(outcomes).toHaveLength(unit.outcomeCodes.length);
      for (const o of outcomes) {
        expect(o.grade).toBe(unit.grade);
        expect(getUnitForOutcomeCode(o.code)?.id).toBe(unit.id);
      }
    }
  });
});
