import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ArabicIndicText, MathText } from '../components/puzzles/MathText';
import {
  formatArabicIndicList,
  formatMvr,
  numberToDhivehiWords,
  toArabicIndic,
} from './dhivehi';

describe('dhivehi localization module', () => {
  describe('numberToDhivehiWords', () => {
    it('handles zero and single digits', () => {
      expect(numberToDhivehiWords(0)).toBe('ސުމެއް');
      expect(numberToDhivehiWords(1)).toBe('އެކެއް');
      expect(numberToDhivehiWords(5)).toBe('ފަހެއް');
      expect(numberToDhivehiWords(9)).toBe('ނުވައެއް');
    });

    it('handles teens (11-19)', () => {
      expect(numberToDhivehiWords(10)).toBe('ދިހައެއް');
      expect(numberToDhivehiWords(11)).toBe('އެގާރަ');
      expect(numberToDhivehiWords(12)).toBe('ބާރަ');
      expect(numberToDhivehiWords(13)).toBe('ތޭރަ');
      expect(numberToDhivehiWords(14)).toBe('ސާދަ');
      expect(numberToDhivehiWords(15)).toBe('ފަނަރަ');
      expect(numberToDhivehiWords(16)).toBe('ސޯޅަ');
      expect(numberToDhivehiWords(17)).toBe('ސަތާރަ');
      expect(numberToDhivehiWords(18)).toBe('އަށާރަ');
      expect(numberToDhivehiWords(19)).toBe('ނަވާރަ');
    });

    it('handles tens and compounds (20-99)', () => {
      expect(numberToDhivehiWords(20)).toBe('ވިހި');
      expect(numberToDhivehiWords(21)).toBe('އެކާވީސް');
      expect(numberToDhivehiWords(25)).toBe('ފަންސަވީސް');
      expect(numberToDhivehiWords(30)).toBe('ތިރީސް');
      expect(numberToDhivehiWords(40)).toBe('ސާޅީސް');
      expect(numberToDhivehiWords(50)).toBe('ފަންސާސް');
      expect(numberToDhivehiWords(60)).toBe('ފަސްދޮޅަސް');
      expect(numberToDhivehiWords(70)).toBe('ހަތްދިހަ');
      expect(numberToDhivehiWords(80)).toBe('އަށްޑިހަ');
      expect(numberToDhivehiWords(90)).toBe('ނުވަދިހަ');
      expect(numberToDhivehiWords(91)).toBe('ނުވަދިހަ އެކެއް');
      expect(numberToDhivehiWords(99)).toBe('ނުވަދިހަ ނުވައެއް');
    });

    it('handles hundreds, thousands, hundred-thousands (lakka), and millions', () => {
      expect(numberToDhivehiWords(100)).toBe('ސަތޭކަ');
      expect(numberToDhivehiWords(200)).toBe('ދުއިސައްތަ');
      expect(numberToDhivehiWords(1_000)).toBe('އެއް ހާސް');
      expect(numberToDhivehiWords(100_000)).toBe('އެއް ލައްކަ');
      expect(numberToDhivehiWords(1_000_000)).toBe('އެއް މިލިއަން');
    });

    it('formats Grade 4 (6-digit) and Grade 5 (8-digit) NIE syllabus examples accurately', () => {
      // NAN404.d example: 562,391
      expect(numberToDhivehiWords(562_391)).toBe(
        'ފަސް ލައްކަ ފަސްދޮޅަސް ދެ ހާސް ތިން ސަތޭކަ ނުވަދިހަ އެކެއް',
      );
      // NAN504.e example: 21,652,291
      expect(numberToDhivehiWords(21_652_291)).toBe(
        'އެކާވީސް މިލިއަން ހަ ލައްކަ ފަންސާސް ދެ ހާސް ދުއިސައްތަ ނުވަދިހަ އެކެއް',
      );
      // Maximum supported 8-digit value
      expect(numberToDhivehiWords(99_999_999)).toBe(
        'ނުވަދިހަ ނުވަ މިލިއަން ނުވަ ލައްކަ ނުވަދިހަ ނުވަ ހާސް ނުވަ ސަތޭކަ ނުވަދިހަ ނުވައެއް',
      );
    });

    it('throws RangeError for negative, non-integer, or > 99,999,999 inputs', () => {
      expect(() => numberToDhivehiWords(-1)).toThrow(RangeError);
      expect(() => numberToDhivehiWords(100_000_000)).toThrow(RangeError);
      expect(() => numberToDhivehiWords(12.5)).toThrow(RangeError);
    });
  });

  describe('toArabicIndic & formatArabicIndicList', () => {
    it('converts Western digits 0-9 to Arabic-Indic numerals while preserving text', () => {
      expect(toArabicIndic(0)).toBe('٠');
      expect(toArabicIndic(30)).toBe('٣٠');
      expect(toArabicIndic('0123456789')).toBe('٠١٢٣٤٥٦٧٨٩');
      expect(toArabicIndic('14 Ramadan 1446')).toBe('١٤ Ramadan ١٤٤٦');
    });

    it('isolates multi-number Arabic-Indic lists with LRM markers to prevent RTL reordering', () => {
      const formatted = formatArabicIndicList([0, 15, 19]);
      expect(formatted).toBe('٠\u200E, ١٥\u200E, ١٩\u200E');
    });

    it('wraps Arabic-Indic numeral runs in <span class="arabic-indic" dir="ltr"> in ArabicIndicText & MathText', () => {
      const html = renderToStaticMarkup(
        createElement(ArabicIndicText, {
          text: 'Write as Western numerals: \u200E٠\u200E, \u200E١٥\u200E, \u200E١٩\u200E.',
        }),
      );
      expect(html).toContain('<span class="arabic-indic" dir="ltr">٠</span>');
      expect(html).toContain('<span class="arabic-indic" dir="ltr">١٥</span>');
      expect(html).toContain('<span class="arabic-indic" dir="ltr">١٩</span>');

      const mathHtml = renderToStaticMarkup(
        createElement(MathText, { text: 'Convert ١٧ to Western' }),
      );
      expect(mathHtml).toContain('<span class="arabic-indic" dir="ltr">١٧</span>');
    });
  });

  describe('formatMvr', () => {
    it('formats Maldivian Rufiyaa and Laari cleanly', () => {
      expect(formatMvr(4.25)).toBe('MVR 4.25');
      expect(formatMvr(0)).toBe('MVR 0.00');
      expect(formatMvr(1250.5)).toBe('MVR 1,250.50');
      expect(formatMvr(-12.5)).toBe('-MVR 12.50');
    });
  });
});
