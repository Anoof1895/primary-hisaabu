/**
 * Dhivehi (Thaana) number naming, Arabic-Indic numerals, and MVR currency formatting
 * aligned with the Maldives NIE Revised National Curriculum (Grades 4 & 5).
 */

const UNITS_STANDALONE = [
  'ސުމެއް',
  'އެކެއް',
  'ދޭއް',
  'ތިނެއް',
  'ހަތަރެއް',
  'ފަހެއް',
  'ހައެއް',
  'ހަތެއް',
  'އަށެއް',
  'ނުވައެއް',
] as const;

const UNITS_PREFIX = [
  '',
  'އެއް',
  'ދެ',
  'ތިން',
  'ހަތަރު',
  'ފަސް',
  'ހަ',
  'ހަތް',
  'އަށް',
  'ނުވަ',
] as const;

const TEENS = [
  'ދިހައެއް',
  'އެގާރަ',
  'ބާރަ',
  'ތޭރަ',
  'ސާދަ',
  'ފަނަރަ',
  'ސޯޅަ',
  'ސަތާރަ',
  'އަށާރަ',
  'ނަވާރަ',
] as const;

const TWENTIES = [
  'ވިހި',
  'އެކާވީސް',
  'ބާވީސް',
  'ތޭވީސް',
  'ސައުވީސް',
  'ފަންސަވީސް',
  'ސައްބީސް',
  'ހަތާވީސް',
  'އަށާވީސް',
  'ނަވާވީސް',
] as const;

const TENS_ROOTS = [
  '',
  'ދިހަ',
  'ވިހި',
  'ތިރީސް',
  'ސާޅީސް',
  'ފަންސާސް',
  'ފަސްދޮޅަސް',
  'ހަތްދިހަ',
  'އަށްޑިހަ',
  'ނުވަދިހަ',
] as const;

const ARABIC_INDIC_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'] as const;

/**
 * Converts an integer from 0 to 99 into Dhivehi words.
 * When `asMultiplier` is true, uses the combining form (e.g. `އެއް`, `ދެ`, `ދިހަ`)
 * suitable immediately before scale nouns (`ހާސް`, `ލައްކަ`, `މިލިއަން`).
 */
function underHundredToDhivehi(n: number, asMultiplier: boolean): string {
  if (n === 0) return UNITS_STANDALONE[0];
  if (n < 10) {
    return asMultiplier ? UNITS_PREFIX[n] : UNITS_STANDALONE[n];
  }
  if (n === 10) {
    return asMultiplier ? 'ދިހަ' : TEENS[0];
  }
  if (n < 20) {
    return TEENS[n - 10];
  }
  if (n < 30) {
    return TWENTIES[n - 20];
  }

  const tens = Math.floor(n / 10);
  const ones = n % 10;
  const tensWord = TENS_ROOTS[tens];
  if (ones === 0) {
    return tensWord;
  }
  const onesWord = asMultiplier ? UNITS_PREFIX[ones] : UNITS_STANDALONE[ones];
  return `${tensWord} ${onesWord}`;
}

/**
 * Converts a hundreds digit (1-9) to its Dhivehi phrase.
 * Uses `ދުއިސައްތަ` for 200 and `ސަތޭކަ` for standalone 100.
 */
function hundredsToDhivehi(hundreds: number, isAlone: boolean): string {
  if (hundreds === 0) return '';
  if (hundreds === 1) return isAlone ? 'ސަތޭކަ' : 'އެއް ސަތޭކަ';
  if (hundreds === 2) return 'ދުއިސައްތަ';
  return `${UNITS_PREFIX[hundreds]} ސަތޭކަ`;
}

/**
 * Converts a whole number from 0 to 99,999,999 into standard Maldivian Dhivehi (Thaana) words.
 * Supports Grade 4 (up to 6-digit `NAN404`) and Grade 5 (up to 8-digit `NAN504`) numbers
 * using `ސަތޭކަ` (100), `ހާސް` (1,000), `ލައްކަ` (100,000), and `މިލިއަން` (1,000,000).
 */
export function numberToDhivehiWords(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 99_999_999) {
    throw new RangeError(
      `numberToDhivehiWords expects an integer between 0 and 99,999,999 (received ${n}).`,
    );
  }

  if (n === 0) return UNITS_STANDALONE[0];

  const parts: string[] = [];

  const millions = Math.floor(n / 1_000_000);
  const afterMillions = n % 1_000_000;

  const lakhs = Math.floor(afterMillions / 100_000);
  const afterLakhs = afterMillions % 100_000;

  const thousands = Math.floor(afterLakhs / 1_000);
  const afterThousands = afterLakhs % 1_000;

  const hundreds = Math.floor(afterThousands / 100);
  const remainder = afterThousands % 100;

  if (millions > 0) {
    parts.push(`${underHundredToDhivehi(millions, true)} މިލިއަން`);
  }

  if (lakhs > 0) {
    parts.push(`${UNITS_PREFIX[lakhs]} ލައްކަ`);
  }

  if (thousands > 0) {
    parts.push(`${underHundredToDhivehi(thousands, true)} ހާސް`);
  }

  if (hundreds > 0) {
    const isStandaloneHundred =
      millions === 0 && lakhs === 0 && thousands === 0 && remainder === 0;
    parts.push(hundredsToDhivehi(hundreds, isStandaloneHundred));
  }

  if (remainder > 0) {
    parts.push(underHundredToDhivehi(remainder, false));
  }

  return parts.join(' ');
}

/**
 * Converts Western digits (0-9) in a number or string into Arabic-Indic (Hindu-Arabic) numerals (`٠١٢٣٤٥٦٧٨٩`).
 */
export function toArabicIndic(input: number | string): string {
  return String(input).replace(/[0-9]/g, (digit) => ARABIC_INDIC_DIGITS[Number(digit)]);
}

const LRM = '\u200E';

/**
 * Formats a multi-number list of Arabic-Indic numerals with explicit Left-to-Right
 * isolation (`\u200E`) after each numeral so plain-text renderers (PowerPoint, PDFs,
 * clipboard) never flip the list order RTL or pull trailing punctuation to the left.
 */
export function formatArabicIndicList(
  values: readonly (number | string)[],
  separator = ', ',
): string {
  return values.map((v) => `${toArabicIndic(v)}${LRM}`).join(separator);
}

/**
 * Formats an amount in Maldivian Rufiyaa & Laari cleanly (e.g., `MVR 4.25`, `MVR 1,250.00`).
 */
export function formatMvr(amount: number): string {
  if (!Number.isFinite(amount)) {
    throw new RangeError(`formatMvr expects a finite number (received ${amount}).`);
  }
  const negative = amount < 0;
  const formatted = Math.abs(amount).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return negative ? `-MVR ${formatted}` : `MVR ${formatted}`;
}
