import { getOutcomeByCode } from '../data/syllabus';
import {
  MANIPULATIVE_CATALOG,
  type ManipulativeId,
} from './manipulativeRegistry';
import type { Grade } from './types';

export type StudioModeParam =
  | 'worksheets'
  | 'teach'
  | 'puzzles'
  | 'plan'
  | 'markbook';

export interface ParsedStudioDeepLink {
  mode?: StudioModeParam;
  outcomeCode?: string;
  grade?: Grade;
  labId?: ManipulativeId;
}

const VALID_MODES = new Set<StudioModeParam>([
  'worksheets',
  'teach',
  'puzzles',
  'plan',
  'markbook',
]);

const VALID_LAB_IDS = new Set<string>(
  MANIPULATIVE_CATALOG.map((entry) => entry.id),
);

/**
 * Parses optional URL search params (`?mode=teach&outcome=NAF414&lab=fraction-wall`)
 * into validated initial studio state.
 */
export function parseStudioDeepLink(search: string): ParsedStudioDeepLink {
  const params = new URLSearchParams(search);
  const result: ParsedStudioDeepLink = {};

  const rawMode = params.get('mode')?.trim().toLowerCase();
  if (rawMode && VALID_MODES.has(rawMode as StudioModeParam)) {
    result.mode = rawMode as StudioModeParam;
  }

  const rawOutcome = params.get('outcome')?.trim().toUpperCase();
  if (rawOutcome) {
    const matched = getOutcomeByCode(rawOutcome);
    if (matched) {
      result.outcomeCode = matched.code;
      result.grade = matched.grade;
    }
  }

  const rawLab = params.get('lab')?.trim().toLowerCase();
  if (rawLab && VALID_LAB_IDS.has(rawLab)) {
    result.labId = rawLab as ManipulativeId;
    if (!result.mode) {
      result.mode = 'teach';
    }
  }

  return result;
}

/**
 * Builds a 1-click deep link URL that opens Primary Hisaabu directly in Teach mode
 * with the specified NIE outcome and live interactive manipulative lab open.
 */
export function buildLiveLabUrl(
  outcomeCode: string,
  labId: ManipulativeId,
): string {
  const normalizedCode = outcomeCode.trim().toUpperCase();
  const baseUrl =
    typeof window !== 'undefined' &&
    window.location &&
    window.location.origin &&
    window.location.origin !== 'null'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://primaryhisaabu.app/';

  const params = new URLSearchParams({
    mode: 'teach',
    outcome: normalizedCode,
    lab: labId,
  });
  return `${baseUrl}?${params.toString()}`;
}
