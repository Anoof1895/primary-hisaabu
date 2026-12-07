import type { Grade, StrandId } from './types';

export type SemesterNumber = 1 | 2;

export interface DayScheduleSlot {
  dayNumber: 1 | 2 | 3;
  label: string;
  totalMinutes: number;
  starterMin: number;
  mainMin: number;
  closureMin: number;
}

export type DayScheduleTuple = [
  DayScheduleSlot,
  DayScheduleSlot,
  DayScheduleSlot,
];

export interface TeacherPlanProfile {
  teacherName: string;
  supervisorName: string;
  supervisorDesignation: string;
  year: number;
  semester: SemesterNumber;
  defaultStarterText: string;
  daySchedule: DayScheduleTuple;
}

export interface DayLessonContent {
  dayNumber: 1 | 2 | 3;
  schedule: DayScheduleSlot;
  outcomeCode: string;
  outcomeText: string;
  indicatorCodes: string[];
  indicatorsText: string;
  learningIntention: string;
  successCriteria: string[];
  resources: string;
  starterActivities: string;
  mainBodyActivities: string;
  closureActivities: string;
  assessment: string;
}

export interface ReflectionRows {
  objectivesAchieved: [string, string, string];
  activitiesEffective: [string, string, string];
  implementedAsPlanned: [string, string, string];
  strengthsAndImprovements: [string, string, string];
}

export interface SupervisorSection {
  name: string;
  designation: string;
  checkedDate: string;
  comment: string;
}

export interface WeeklyLessonPlan {
  id: string;
  updatedAt: string;
  /** Optional free-text overrides for the 3 centered top lines (click-to-edit) */
  headerTitleLine: string;
  headerWeekLine: string;
  headerSemesterLine: string;
  year: number;
  semester: SemesterNumber;
  weekNumber: number;
  dateRange: string;
  grade: Grade;
  gradeDisplay: string;
  subject: string;
  teacherName: string;
  supervisorName: string;
  strandId: StrandId;
  strandLabel: string;
  subStrandLabel: string;
  primaryOutcomeCode: string;
  secondaryOutcomeCode?: string;
  priorKnowledge: string;
  targetedVocabulary: string;
  days: [DayLessonContent, DayLessonContent, DayLessonContent];
  reflection: ReflectionRows;
  supervisor: SupervisorSection;
}

export const FAEC_COLORS = {
  headerFill: '#D9E2F3',
  labelBlue: '#1F3864',
  supervisorHeaderBg: '#000000',
  supervisorHeaderText: '#FFFFFF',
  supervisorCommentBg: '#D9D9D9',
  border: '#000000',
  bodyText: '#000000',
} as const;

export const DEFAULT_STARTER_TEXT =
  'Greet the students.\nShare the learning intention and success criteria.';

export function createDefaultFaecSchedule(): DayScheduleTuple {
  return [
    {
      dayNumber: 1,
      label: 'Day 1 (period 1&2)',
      totalMinutes: 70,
      starterMin: 3,
      mainMin: 65,
      closureMin: 2,
    },
    {
      dayNumber: 2,
      label: 'Day 2 (period 3&4)',
      totalMinutes: 70,
      starterMin: 3,
      mainMin: 65,
      closureMin: 2,
    },
    {
      dayNumber: 3,
      label: 'Day 3 (period 5)',
      totalMinutes: 35,
      starterMin: 2,
      mainMin: 30,
      closureMin: 3,
    },
  ];
}

export function createDefaultTeacherProfile(): TeacherPlanProfile {
  return {
    teacherName: '',
    supervisorName: '',
    supervisorDesignation: 'Leading Teacher',
    year: 2026,
    semester: 1,
    defaultStarterText: DEFAULT_STARTER_TEXT,
    daySchedule: createDefaultFaecSchedule(),
  };
}

export function createBlankReflectionRows(): ReflectionRows {
  return {
    objectivesAchieved: ['', '', ''],
    activitiesEffective: ['', '', ''],
    implementedAsPlanned: ['', '', ''],
    strengthsAndImprovements: ['', '', ''],
  };
}

export function buildHeaderTitleLine(year: number): string {
  return `WEEKLY PLAN ${year}`;
}

export function buildHeaderWeekLine(
  weekNumber: number,
  dateRange: string,
): string {
  const cleanedDates = dateRange.trim();
  return cleanedDates.length > 0
    ? `WEEK ${weekNumber} (${cleanedDates})`
    : `WEEK ${weekNumber}`;
}

export function buildHeaderSemesterLine(semester: SemesterNumber): string {
  return `Semester ${semester}`;
}

export function cloneWeeklyLessonPlan(plan: WeeklyLessonPlan): WeeklyLessonPlan {
  return {
    ...plan,
    days: [
      {
        ...plan.days[0],
        schedule: { ...plan.days[0].schedule },
        indicatorCodes: [...plan.days[0].indicatorCodes],
        successCriteria: [...plan.days[0].successCriteria],
      },
      {
        ...plan.days[1],
        schedule: { ...plan.days[1].schedule },
        indicatorCodes: [...plan.days[1].indicatorCodes],
        successCriteria: [...plan.days[1].successCriteria],
      },
      {
        ...plan.days[2],
        schedule: { ...plan.days[2].schedule },
        indicatorCodes: [...plan.days[2].indicatorCodes],
        successCriteria: [...plan.days[2].successCriteria],
      },
    ],
    reflection: {
      objectivesAchieved: [...plan.reflection.objectivesAchieved] as [
        string,
        string,
        string,
      ],
      activitiesEffective: [...plan.reflection.activitiesEffective] as [
        string,
        string,
        string,
      ],
      implementedAsPlanned: [...plan.reflection.implementedAsPlanned] as [
        string,
        string,
        string,
      ],
      strengthsAndImprovements: [
        ...plan.reflection.strengthsAndImprovements,
      ] as [string, string, string],
    },
    supervisor: { ...plan.supervisor },
  };
}
