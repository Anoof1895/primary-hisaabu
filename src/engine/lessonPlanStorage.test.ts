import { beforeEach, describe, expect, it } from 'vitest';
import { generateWeeklyLessonPlan } from './lessonPlanGenerator';
import {
  deleteLessonPlan,
  duplicateLessonPlan,
  formatWeekDateRange,
  LESSON_PLAN_ARCHIVE_STORAGE_KEY,
  LESSON_PLAN_PROFILE_STORAGE_KEY,
  loadSavedLessonPlans,
  loadTeacherProfile,
  resetProfileToFaecSchedule,
  saveLessonPlan,
  saveTeacherProfile,
} from './lessonPlanStorage';
import { createDefaultTeacherProfile } from './lessonPlanTypes';

describe('lessonPlanStorage (profile & weekly plan archive persistence)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('persists Teacher Profile across sessions and resets cleanly to FAEC 70/70/35', () => {
    const initial = loadTeacherProfile();
    expect(initial.supervisorDesignation).toBe('Leading Teacher');
    expect(initial.year).toBe(2026);
    expect(initial.semester).toBe(1);
    expect(initial.daySchedule.map((d) => d.totalMinutes)).toEqual([70, 70, 35]);

    const updated = {
      ...initial,
      teacherName: 'Rugiyya Ahmed',
      supervisorName: 'Ismail Naseer',
      semester: 2 as const,
      defaultStarterText: 'Greet class.\nQuick mental warm-up.',
      daySchedule: [
        { ...initial.daySchedule[0], totalMinutes: 60, mainMin: 55 },
        initial.daySchedule[1],
        initial.daySchedule[2],
      ] as typeof initial.daySchedule,
    };

    saveTeacherProfile(updated);
    const reloaded = loadTeacherProfile();
    expect(reloaded.teacherName).toBe('Rugiyya Ahmed');
    expect(reloaded.supervisorName).toBe('Ismail Naseer');
    expect(reloaded.semester).toBe(2);
    expect(reloaded.defaultStarterText).toBe(
      'Greet class.\nQuick mental warm-up.',
    );
    expect(reloaded.daySchedule[0].mainMin).toBe(55);

    const reset = resetProfileToFaecSchedule(reloaded);
    expect(reset.daySchedule.map((d) => d.totalMinutes)).toEqual([70, 70, 35]);
    expect(reset.daySchedule[0].mainMin).toBe(65);
    expect(reset.teacherName).toBe('Rugiyya Ahmed');
  });

  it('recovers gracefully from corrupt localStorage JSON', () => {
    window.localStorage.setItem(LESSON_PLAN_PROFILE_STORAGE_KEY, '{bad json');
    window.localStorage.setItem(LESSON_PLAN_ARCHIVE_STORAGE_KEY, 'not-array');

    const profile = loadTeacherProfile();
    expect(profile.supervisorDesignation).toBe('Leading Teacher');
    expect(loadSavedLessonPlans()).toEqual([]);
  });

  it('saves, loads, duplicates, and deletes weekly plans in localStorage', () => {
    const profile = {
      ...createDefaultTeacherProfile(),
      teacherName: 'Aishath',
      supervisorName: 'Hassan',
    };
    const plan = generateWeeklyLessonPlan({
      grade: 5,
      primaryOutcomeCode: 'MGP531',
      weekNumber: 15,
      dateRange: '15th – 19th November',
      profile,
    });
    plan.days[0].assessment = 'Custom edited assessment note.';

    const afterSave = saveLessonPlan(plan);
    expect(afterSave).toHaveLength(1);
    expect(loadSavedLessonPlans()[0].days[0].assessment).toBe(
      'Custom edited assessment note.',
    );

    const { plans: afterDup, duplicated } = duplicateLessonPlan(plan.id);
    expect(duplicated).not.toBeNull();
    expect(afterDup).toHaveLength(2);
    expect(duplicated?.weekNumber).toBe(16);
    expect(duplicated?.id).not.toBe(plan.id);

    const afterDelete = deleteLessonPlan(plan.id);
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0].id).toBe(duplicated?.id);
  });

  it('formats Sun–Thu Maldives school weeks accurately (same month & cross-month)', () => {
    expect(formatWeekDateRange('2026-11-15')).toBe('15th – 19th November');
    expect(formatWeekDateRange('2026-11-29')).toBe(
      '29th November – 3rd December',
    );
    expect(formatWeekDateRange('2026-03-01')).toBe('1st – 5th March');
    expect(formatWeekDateRange('invalid')).toBe('');
  });
});
