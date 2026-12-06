import { beforeEach, describe, expect, it } from 'vitest';
import { SYLLABUS_OUTCOMES } from '../data/syllabus';
import {
  deleteSavedBlueprint,
  EXAM_BLUEPRINTS_STORAGE_KEY,
  generateMultiTopicReplacementQuestion,
  generateMultiTopicWorksheet,
  getPresetsForGrade,
  loadSavedBlueprints,
  saveBlueprint,
  UNIT_TEST_PRESETS,
} from './examBuilder';
import { applyQuestionCustomizations } from './questionCustomization';
import type { ExamBlueprint, WorksheetConfig } from './types';

function makeConfig(seed = 'MV-4K9P', tier: 'support' | 'core' | 'challenge' = 'core'): WorksheetConfig {
  return {
    outcomeCode: 'NAN404',
    tier,
    questionCount: 6,
    seed,
    includeAnswerKey: true,
    includeMpsReflection: false,
    schoolName: 'FAEC',
  };
}

describe('examBuilder', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('generates deterministic multi-topic worksheets with Part A/B/C headers and exact per-topic counts', () => {
    const blueprint: ExamBlueprint = {
      id: 'test-g4-mix',
      title: 'Grade 4 Mid-Term Review',
      grade: 4,
      showSectionHeaders: true,
      items: [
        { outcomeCode: 'NAN404', count: 2 },
        { outcomeCode: 'NAO409', count: 3 },
        { outcomeCode: 'NAF418', count: 1 },
      ],
    };

    const sheetA = generateMultiTopicWorksheet(
      blueprint,
      makeConfig('MV-EXAM1'),
      SYLLABUS_OUTCOMES,
    );
    const sheetB = generateMultiTopicWorksheet(
      blueprint,
      makeConfig('MV-EXAM1'),
      SYLLABUS_OUTCOMES,
    );
    const sheetDifferentSeed = generateMultiTopicWorksheet(
      blueprint,
      makeConfig('MV-EXAM2'),
      SYLLABUS_OUTCOMES,
    );

    expect(sheetA).not.toBeNull();
    expect(sheetA).toEqual(sheetB);
    expect(sheetA!.isMultiTopic).toBe(true);
    expect(sheetA!.questions).toHaveLength(6);
    expect(sheetA!.questions.map((q) => q.number)).toEqual([1, 2, 3, 4, 5, 6]);

    // Verify Part A / Part B / Part C headers & sectionCode tags
    expect(sheetA!.questions[0].sectionTitle).toMatch(/^Part A:/);
    expect(sheetA!.questions[0].sectionCode).toBe('NAN404');
    expect(sheetA!.questions[1].sectionTitle).toMatch(/^Part A:/);
    expect(sheetA!.questions[2].sectionTitle).toMatch(/^Part B:/);
    expect(sheetA!.questions[2].sectionCode).toBe('NAO409');
    expect(sheetA!.questions[5].sectionTitle).toMatch(/^Part C:/);
    expect(sheetA!.questions[5].sectionCode).toBe('NAF418');

    // Different seed produces different questions
    const promptsA = sheetA!.questions.map((q) => q.prompt);
    const promptsDiff = sheetDifferentSeed!.questions.map((q) => q.prompt);
    expect(promptsA).not.toEqual(promptsDiff);

    // Toggling showSectionHeaders off omits sectionTitle while keeping sectionCode
    const noHeaders = generateMultiTopicWorksheet(
      { ...blueprint, showSectionHeaders: false },
      makeConfig('MV-EXAM1'),
      SYLLABUS_OUTCOMES,
    );
    expect(noHeaders!.questions.every((q) => q.sectionTitle === undefined)).toBe(true);
    expect(noHeaders!.questions[2].sectionCode).toBe('NAO409');
  });

  it('supports single-question swap while preserving section header and topic code', () => {
    const preset = getPresetsForGrade(4)[0];
    const config = makeConfig('MV-SWAP1');
    const sheet = generateMultiTopicWorksheet(preset, config, SYLLABUS_OUTCOMES)!;

    const targetIndex = 5; // Inside Part C (NAO409)
    const original = sheet.questions[targetIndex];
    const existingPrompts = new Set(
      sheet.questions.map((q) => q.prompt.trim().replace(/\s+/g, ' ')),
    );

    const replacement = generateMultiTopicReplacementQuestion(
      sheet,
      config,
      targetIndex,
      1,
      existingPrompts,
      SYLLABUS_OUTCOMES,
    );

    expect(replacement).not.toBeNull();
    expect(replacement!.number).toBe(targetIndex + 1);
    expect(replacement!.sectionTitle).toBe(original.sectionTitle);
    expect(replacement!.sectionCode).toBe(original.sectionCode);
    expect(replacement!.prompt).not.toBe(original.prompt);

    const customized = applyQuestionCustomizations(
      sheet,
      { [targetIndex]: replacement! },
      {},
    );
    expect(customized.questions[targetIndex].prompt).toBe(replacement!.prompt);
    expect(customized.questions[targetIndex].sectionTitle).toBe(original.sectionTitle);
    expect(customized.questions[targetIndex - 1]).toEqual(sheet.questions[targetIndex - 1]);
  });

  it('generates valid non-empty exam papers for all 6 built-in Unit Test presets (Grades 4, 5 & 6)', () => {
    expect(UNIT_TEST_PRESETS).toHaveLength(6);
    expect(getPresetsForGrade(4)).toHaveLength(2);
    expect(getPresetsForGrade(5)).toHaveLength(2);
    expect(getPresetsForGrade(6)).toHaveLength(2);

    for (const preset of UNIT_TEST_PRESETS) {
      const sheet = generateMultiTopicWorksheet(
        preset,
        makeConfig('MV-PRESET'),
        SYLLABUS_OUTCOMES,
      );
      expect(sheet).not.toBeNull();
      const expectedTotal = preset.items.reduce((sum, item) => sum + item.count, 0);
      expect(sheet!.questions).toHaveLength(expectedTotal);
      expect(sheet!.outcome.grade).toBe(preset.grade);
      expect(sheet!.includedOutcomes).toHaveLength(preset.items.length);
      const totalMarks = sheet!.questions.reduce((sum, q) => sum + (q.marks ?? 1), 0);
      expect(totalMarks).toBeGreaterThanOrEqual(expectedTotal);
      for (const q of sheet!.questions) {
        expect(q.prompt.trim().length).toBeGreaterThan(0);
        expect(q.answer.trim().length).toBeGreaterThan(0);
        expect(q.sectionTitle).toMatch(/^Part [A-Z]+:/);
      }
    }
  });

  it('generates complete Grade 6 multi-topic unit tests with section headers and valid answers', () => {
    const g6Presets = getPresetsForGrade(6);
    expect(g6Presets).toHaveLength(2);
    expect(g6Presets.map((p) => p.title)).toEqual([
      'G6 Algebra, Integers & Fractions Unit Test',
      'G6 Percentages, Ratios, Geometry & Data Assessment',
    ]);

    for (const preset of g6Presets) {
      const sheet = generateMultiTopicWorksheet(
        preset,
        makeConfig('MV-G6EXAM'),
        SYLLABUS_OUTCOMES,
      );
      expect(sheet).not.toBeNull();
      expect(sheet!.isMultiTopic).toBe(true);
      expect(sheet!.outcome.grade).toBe(6);
      expect(sheet!.includedOutcomes?.every((o) => o.grade === 6)).toBe(true);
      expect(sheet!.questions[0].sectionTitle).toMatch(/^Part A:/);
      expect(sheet!.questions.every((q) => q.answer.trim().length > 0)).toBe(true);
    }
  });

  it('saves, loads, and deletes custom blueprints in localStorage safely', () => {
    expect(loadSavedBlueprints()).toEqual([]);

    const custom: ExamBlueprint = {
      id: 'saved-g5-custom',
      title: 'Term 2 Revision Test',
      grade: 5,
      showSectionHeaders: true,
      items: [
        { outcomeCode: 'NAN511', count: 3 },
        { outcomeCode: 'MGP531', count: 2 },
      ],
    };

    const afterSave = saveBlueprint(custom);
    expect(afterSave).toHaveLength(1);
    expect(loadSavedBlueprints()).toEqual([custom]);

    const afterDelete = deleteSavedBlueprint(custom.id);
    expect(afterDelete).toEqual([]);
    expect(loadSavedBlueprints()).toEqual([]);

    // Corrupt storage falls back cleanly
    window.localStorage.setItem(EXAM_BLUEPRINTS_STORAGE_KEY, '{corrupt');
    expect(loadSavedBlueprints()).toEqual([]);
  });
});
