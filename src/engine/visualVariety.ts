import type { QuestionVisual } from './types';

export type FractionModelStyle =
  | 'pizza'
  | 'pie'
  | 'chocolate-bar'
  | 'set-objects';
export type FractionObjectIcon = 'coconut' | 'fish' | 'star' | 'shell' | 'bottle';
export type MvrMoneyItem = Extract<
  QuestionVisual,
  { type: 'mvr-money' }
>['items'][number];

/**
 * Deterministically selects a varied visual model style (`pizza`, `pie`, or `chocolate-bar`)
 * from existing question parameters without consuming any RNG state.
 */
export function fractionModelStyleFor(
  denominator: number,
  salt: number,
): 'pizza' | 'pie' | 'chocolate-bar' {
  const styles: readonly ('pizza' | 'pie' | 'chocolate-bar')[] = [
    'pizza',
    'chocolate-bar',
    'pie',
  ];
  const idx = Math.abs(denominator * 3 + salt) % styles.length;
  return styles[idx];
}

/**
 * Returns a balanced rectangular `(rows, cols)` grid for a chocolate bar of `denominator` squares.
 */
export function chocolateGrid(denominator: number): { rows: number; cols: number } {
  switch (denominator) {
    case 2:
      return { rows: 1, cols: 2 };
    case 3:
      return { rows: 1, cols: 3 };
    case 4:
      return { rows: 2, cols: 2 };
    case 5:
      return { rows: 1, cols: 5 };
    case 6:
      return { rows: 2, cols: 3 };
    case 8:
      return { rows: 2, cols: 4 };
    case 9:
      return { rows: 3, cols: 3 };
    case 10:
      return { rows: 2, cols: 5 };
    case 12:
      return { rows: 3, cols: 4 };
    case 15:
      return { rows: 3, cols: 5 };
    case 16:
      return { rows: 4, cols: 4 };
    default: {
      const safe = Math.max(2, Math.min(20, Math.round(denominator)));
      for (let r = Math.floor(Math.sqrt(safe)); r >= 2; r -= 1) {
        if (safe % r === 0) {
          return { rows: r, cols: safe / r };
        }
      }
      return { rows: 1, cols: safe };
    }
  }
}

/**
 * Picks a contextual Maldivian monochrome icon for `set-objects` fraction models.
 */
export function objectIconFor(
  contextHint: string,
  salt = 0,
): FractionObjectIcon {
  const lower = contextHint.toLowerCase();
  if (lower.includes('coconut') || lower.includes('kurumba') || lower.includes('mango') || lower.includes('papaya') || lower.includes('banana')) {
    return 'coconut';
  }
  if (lower.includes('fish') || lower.includes('tuna') || lower.includes('reef') || lower.includes('mas')) {
    return 'fish';
  }
  if (lower.includes('shell') || lower.includes('cowrie') || lower.includes('beach')) {
    return 'shell';
  }
  if (lower.includes('bottle') || lower.includes('water') || lower.includes('juice') || lower.includes('drink')) {
    return 'bottle';
  }
  const icons: readonly FractionObjectIcon[] = [
    'star',
    'coconut',
    'fish',
    'shell',
    'bottle',
  ];
  return icons[Math.abs(salt) % icons.length];
}

interface MvrDenomination {
  laari: number;
  kind: 'note' | 'coin';
  label: string;
}

const MVR_DENOMINATIONS: readonly MvrDenomination[] = [
  { laari: 10000, kind: 'note', label: 'MVR 100' },
  { laari: 5000, kind: 'note', label: 'MVR 50' },
  { laari: 2000, kind: 'note', label: 'MVR 20' },
  { laari: 1000, kind: 'note', label: 'MVR 10' },
  { laari: 500, kind: 'note', label: 'MVR 5' },
  { laari: 200, kind: 'coin', label: 'MVR 2' },
  { laari: 100, kind: 'coin', label: 'MVR 1' },
  { laari: 50, kind: 'coin', label: '50 L' },
  { laari: 25, kind: 'coin', label: '25 L' },
  { laari: 10, kind: 'coin', label: '10 L' },
  { laari: 5, kind: 'coin', label: '5 L' },
  { laari: 1, kind: 'coin', label: '1 L' },
];

/**
 * Greedily decomposes a total amount in laari (100 laari = MVR 1) into realistic
 * Maldivian Rufiyaa notes and Laari coins.
 */
export function mvrBreakdown(totalLaari: number): MvrMoneyItem[] {
  let remaining = Math.max(0, Math.round(totalLaari));
  const items: MvrMoneyItem[] = [];
  for (const denom of MVR_DENOMINATIONS) {
    if (remaining >= denom.laari) {
      const count = Math.floor(remaining / denom.laari);
      remaining -= count * denom.laari;
      items.push({
        kind: denom.kind,
        label: denom.label,
        count,
      });
    }
  }
  return items;
}
