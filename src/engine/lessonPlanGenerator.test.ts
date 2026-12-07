import { describe, expect, it } from 'vitest';
import { SYLLABUS_OUTCOMES } from '../data/syllabus';
import {
  generateWeeklyLessonPlan,
  sanitizePedagogicalText,
} from './lessonPlanGenerator';
import { createDefaultTeacherProfile } from './lessonPlanTypes';

describe('lessonPlanGenerator (offline deterministic engine across all 100 NIE outcomes)', () => {
  it('generates complete FAEC weekly lesson plans for ALL 100 KS2 outcomes with exact 70/70/35 timings', () => {
    expect(SYLLABUS_OUTCOMES.length).toBe(100);

    const profile = {
      ...createDefaultTeacherProfile(),
      teacherName: 'Rugiyya Ahmed',
      supervisorName: 'Ismail Naseer',
      supervisorDesignation: 'Leading Teacher',
      year: 2026,
      semester: 2 as const,
    };

    for (const outcome of SYLLABUS_OUTCOMES) {
      const plan = generateWeeklyLessonPlan({
        grade: outcome.grade,
        primaryOutcomeCode: outcome.code,
        weekNumber: 15,
        dateRange: '15th – 19th November',
        profile,
      });

      expect(plan.grade).toBe(outcome.grade);
      expect(plan.primaryOutcomeCode).toBe(outcome.code);
      expect(plan.strandLabel).toContain(`(${outcome.strandId})`);
      expect(plan.subStrandLabel).toBe(outcome.subStrand);
      expect(plan.priorKnowledge.trim().length).toBeGreaterThan(15);
      expect(plan.targetedVocabulary.trim().length).toBeGreaterThan(10);

      // Exact FAEC 3-day timing invariant (70 / 70 / 35 min)
      expect(plan.days).toHaveLength(3);
      expect(plan.days[0].schedule.label).toBe('Day 1 (period 1&2)');
      expect(plan.days[0].schedule.totalMinutes).toBe(70);
      expect(plan.days[0].schedule.starterMin).toBe(3);
      expect(plan.days[0].schedule.mainMin).toBe(65);
      expect(plan.days[0].schedule.closureMin).toBe(2);

      expect(plan.days[1].schedule.label).toBe('Day 2 (period 3&4)');
      expect(plan.days[1].schedule.totalMinutes).toBe(70);
      expect(plan.days[1].schedule.starterMin).toBe(3);
      expect(plan.days[1].schedule.mainMin).toBe(65);
      expect(plan.days[1].schedule.closureMin).toBe(2);

      expect(plan.days[2].schedule.label).toBe('Day 3 (period 5)');
      expect(plan.days[2].schedule.totalMinutes).toBe(35);
      expect(plan.days[2].schedule.starterMin).toBe(2);
      expect(plan.days[2].schedule.mainMin).toBe(30);
      expect(plan.days[2].schedule.closureMin).toBe(3);

      for (const day of plan.days) {
        expect(day.outcomeCode).toBe(outcome.code);
        expect(day.outcomeText.trim().length).toBeGreaterThan(10);
        expect(day.indicatorsText.trim().length).toBeGreaterThan(5);
        expect(day.learningIntention.trim().length).toBeGreaterThan(10);
        expect(day.successCriteria.length).toBeGreaterThanOrEqual(1);
        expect(day.resources.trim().length).toBeGreaterThan(3);
        expect(day.starterActivities).toContain('Greet the students.');
        expect(day.mainBodyActivities.trim().length).toBeGreaterThan(30);
        expect(day.closureActivities.trim().length).toBeGreaterThan(10);
        expect(day.assessment.trim().length).toBeGreaterThan(10);

        // Zero "protector" typos across all 100 outcomes
        const dayBlob = JSON.stringify(day);
        expect(dayBlob).not.toMatch(/\bprotectors?\b/i);
      }

      // 4 blank Reflection rows by default
      expect(plan.reflection.objectivesAchieved).toEqual(['', '', '']);
      expect(plan.reflection.activitiesEffective).toEqual(['', '', '']);
      expect(plan.reflection.implementedAsPlanned).toEqual(['', '', '']);
      expect(plan.reflection.strengthsAndImprovements).toEqual(['', '', '']);

      // Supervisor defaults populated from profile
      expect(plan.supervisor.name).toBe('Ismail Naseer');
      expect(plan.supervisor.designation).toBe('Leading Teacher');
      expect(plan.supervisor.checkedDate).toBe('');
      expect(plan.supervisor.comment).toBe('');
    }
  });

  it('produces tailored angle & protractor pedagogy for Grade 5 MGP531 Week 15', () => {
    const plan = generateWeeklyLessonPlan({
      grade: 5,
      primaryOutcomeCode: 'MGP531',
      weekNumber: 15,
      dateRange: '15th – 19th November',
    });

    expect(plan.headerTitleLine).toBe('WEEKLY PLAN 2026');
    expect(plan.headerWeekLine).toBe('WEEK 15 (15th – 19th November)');
    expect(plan.strandLabel).toBe('Measurement and Geometry (MG)');
    expect(plan.subStrandLabel).toBe('Positions & directions (P)');
    expect(plan.targetedVocabulary.toLowerCase()).toContain('protractor');
    expect(plan.targetedVocabulary.toLowerCase()).toContain('acute');
    expect(plan.days[0].resources.toLowerCase()).toContain('protractor');
    expect(plan.days[0].indicatorsText).toContain('a.');
    expect(plan.days[1].indicatorsText).toContain('b.');
    expect(plan.days[2].indicatorsText).toContain('c.');
  });

  it('supports 2-outcome weeks and explicit per-day outcome/indicator overrides', () => {
    const plan = generateWeeklyLessonPlan({
      grade: 5,
      primaryOutcomeCode: 'MGP531',
      secondaryOutcomeCode: 'MGP532',
      weekNumber: 16,
      dayAssignments: [
        { outcomeCode: 'MGP531', indicatorCodes: ['MGP531.a'] },
        { outcomeCode: 'MGP531', indicatorCodes: ['MGP531.b', 'MGP531.c'] },
        { outcomeCode: 'MGP532', indicatorCodes: ['MGP532.a'] },
      ],
    });

    expect(plan.days[0].outcomeCode).toBe('MGP531');
    expect(plan.days[1].outcomeCode).toBe('MGP531');
    expect(plan.days[1].indicatorCodes).toEqual(['MGP531.b', 'MGP531.c']);
    expect(plan.days[2].outcomeCode).toBe('MGP532');
    expect(plan.days[2].indicatorCodes).toEqual(['MGP532.a']);
  });

  it('fixes protector typos cleanly in sanitizePedagogicalText', () => {
    expect(
      sanitizePedagogicalText(
        'Measure angles using a protector and draw with protectors.',
      ),
    ).toBe('Measure angles using a protractor and draw with protractors.');
  });

  it('uses data/probability success criteria for Strand 4 (CD) outcomes like CDH432 (never metric units)', () => {
    const cdOutcomes = SYLLABUS_OUTCOMES.filter((o) => o.strandId === 'CD');
    expect(cdOutcomes.length).toBeGreaterThan(0);

    for (const outcome of cdOutcomes) {
      const plan = generateWeeklyLessonPlan({
        grade: outcome.grade,
        primaryOutcomeCode: outcome.code,
        weekNumber: 5,
      });

      for (const day of plan.days) {
        const joined = day.successCriteria.join(' ');
        expect(joined.toLowerCase()).not.toContain('metric units');
      }
    }

    const cdh432 = generateWeeklyLessonPlan({
      grade: 4,
      primaryOutcomeCode: 'CDH432',
      weekNumber: 6,
    });
    expect(cdh432.days[1].successCriteria).toContain(
      'Interpret data accurately and justify conclusions using the graph or diagram.',
    );
  });
});
