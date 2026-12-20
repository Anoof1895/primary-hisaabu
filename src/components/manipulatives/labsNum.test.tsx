import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { numberToDhivehiWords } from '../../engine/dhivehi';
import { SLIDE_THEMES } from '../../engine/lessonDeck';
import { AreaModelLab } from './AreaModelLab';
import { PlaceValueLab } from './PlaceValueLab';

describe('AreaModelLab', () => {
  it('renders default 34 × 13 grid and toggles a cell on click and keyboard', () => {
    render(<AreaModelLab theme={SLIDE_THEMES['maldives-editorial']} />);

    const cell00 = screen.getByTestId('area-cell-0-0');
    expect(cell00).toHaveTextContent('30 × 10');
    expect(cell00).toHaveTextContent('?');
    expect(cell00).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(cell00);
    expect(cell00).toHaveTextContent('300');
    expect(cell00).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('area-sum-bar')).toHaveTextContent('300 = 300');

    // Keyboard Enter toggles back to hidden
    fireEvent.keyDown(cell00, { key: 'Enter' });
    expect(cell00).toHaveTextContent('?');
    expect(cell00).toHaveAttribute('aria-pressed', 'false');
  });

  it('reveals all partial products (442) and hides all', () => {
    render(<AreaModelLab theme={SLIDE_THEMES['chalkboard-botanical']} />);

    fireEvent.click(screen.getByRole('button', { name: 'Reveal All' }));
    const sumBar = screen.getByTestId('area-sum-bar');
    expect(sumBar).toHaveTextContent('300 + 40 + 90 + 12 = 442');
    expect(sumBar).toHaveTextContent('4 / 4 parts revealed');

    fireEvent.click(screen.getByRole('button', { name: 'Hide All' }));
    expect(sumBar).toHaveTextContent('0 / 4 parts revealed');
    expect(screen.getByTestId('area-cell-0-0')).toHaveTextContent('?');
  });

  it('switches to 1,234 × 6 preset, resets revealed cells, and reveals 7,404', () => {
    render(<AreaModelLab theme={SLIDE_THEMES['warm-studio']} />);

    fireEvent.click(screen.getByRole('button', { name: 'Reveal All' }));
    expect(screen.getByTestId('area-sum-bar')).toHaveTextContent('442');

    fireEvent.click(screen.getByRole('button', { name: '1,234 × 6' }));
    expect(screen.getByTestId('area-sum-bar')).toHaveTextContent('0 / 4 parts revealed');
    expect(screen.getByTestId('area-cell-0-0')).toHaveTextContent('1,000 × 6');
    expect(screen.getByTestId('area-cell-0-3')).toHaveTextContent('4 × 6');

    fireEvent.click(screen.getByRole('button', { name: 'Reveal All' }));
    expect(screen.getByTestId('area-sum-bar')).toHaveTextContent(
      '6,000 + 1,200 + 180 + 24 = 7,404',
    );
  });

  it('allows typing multi-digit factors without clamping mid-keystroke and clamps on blur or Enter', () => {
    render(<AreaModelLab theme={SLIDE_THEMES['maldives-editorial']} />);

    const factorAInput = screen.getByLabelText('Factor A') as HTMLInputElement;
    const factorBInput = screen.getByLabelText('Factor B') as HTMLInputElement;

    // Typing "2" should NOT snap to "10"; typing "25" updates to 25
    fireEvent.change(factorAInput, { target: { value: '2' } });
    expect(factorAInput.value).toBe('2');
    fireEvent.change(factorAInput, { target: { value: '25' } });
    expect(factorAInput.value).toBe('25');
    expect(screen.getByTestId('area-sum-bar')).toHaveTextContent('25 × 13');

    // Out-of-range value clamps on blur
    fireEvent.change(factorAInput, { target: { value: '5' } });
    expect(factorAInput.value).toBe('5');
    fireEvent.blur(factorAInput);
    expect(factorAInput.value).toBe('10');
    expect(screen.getByTestId('area-sum-bar')).toHaveTextContent('10 × 13');

    // Clearing Factor B restores previous value on blur; typing "1" -> "15" works cleanly
    fireEvent.change(factorBInput, { target: { value: '' } });
    expect(factorBInput.value).toBe('');
    fireEvent.blur(factorBInput);
    expect(factorBInput.value).toBe('13');

    fireEvent.change(factorBInput, { target: { value: '1' } });
    expect(factorBInput.value).toBe('1');
    fireEvent.change(factorBInput, { target: { value: '15' } });
    fireEvent.keyDown(factorBInput, { key: 'Enter' });
    expect(factorBInput.value).toBe('15');
    expect(screen.getByTestId('area-sum-bar')).toHaveTextContent('10 × 15');
  });
});

describe('PlaceValueLab', () => {
  it('auto-selects initial mode from outcomeCode', () => {
    const { unmount } = render(
      <PlaceValueLab theme={SLIDE_THEMES['maldives-editorial']} outcomeCode="NAN504" />,
    );
    expect(screen.getByRole('button', { name: 'Grade 5 (8-Digit)' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('3,412,650');
    unmount();

    render(<PlaceValueLab theme={SLIDE_THEMES['maldives-editorial']} outcomeCode="NAF521" />);
    expect(
      screen.getByRole('button', { name: 'Decimals (H T O . t h th)' }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('24.35');
  });

  it('switches modes, steps column digits, and shifts × 10 / ÷ 10 with overflow/underflow guards', () => {
    render(<PlaceValueLab theme={SLIDE_THEMES['chalkboard-botanical']} />);

    // Default Grade 4 = 42,580
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('42,580');

    // × 10 shifts left to 425,800 and disables × 10 (HTh occupied)
    const mulBtn = screen.getByRole('button', { name: /× 10/ });
    const divBtn = screen.getByRole('button', { name: /÷ 10/ });

    fireEvent.click(mulBtn);
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('425,800');
    expect(mulBtn).toBeDisabled();

    // ÷ 10 shifts right back to 42,580 then 4,258 and disables ÷ 10 (Ones occupied)
    fireEvent.click(divBtn);
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('42,580');
    fireEvent.click(divBtn);
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('4,258');
    expect(divBtn).toBeDisabled();

    // Column stepper: increase Ones from 8 to 9
    fireEvent.click(screen.getByRole('button', { name: 'Increase Ones' }));
    expect(screen.getByTestId('pv-digit-o')).toHaveTextContent('9');
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('4,259');

    // Switch to Grade 5
    fireEvent.click(screen.getByRole('button', { name: 'Grade 5 (8-Digit)' }));
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('3,412,650');

    // Switch to Decimals and shift × 10 -> 243.5
    fireEvent.click(screen.getByRole('button', { name: 'Decimals (H T O . t h th)' }));
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('24.35');
    fireEvent.click(screen.getByRole('button', { name: /× 10/ }));
    expect(screen.getByTestId('reveal-card-standard')).toHaveTextContent('243.5');
  });

  it('toggles all 4 reveal cards including Dhivehi Words with .dhivehi class and Thaana output', () => {
    render(<PlaceValueLab theme={SLIDE_THEMES['warm-studio']} />);

    const standardCard = screen.getByTestId('reveal-card-standard');
    const expandedCard = screen.getByTestId('reveal-card-expanded');
    const englishCard = screen.getByTestId('reveal-card-english');
    const dhivehiCard = screen.getByTestId('reveal-card-dhivehi');

    expect(standardCard).toHaveAttribute('aria-expanded', 'true');
    expect(expandedCard).toHaveAttribute('aria-expanded', 'false');
    expect(englishCard).toHaveAttribute('aria-expanded', 'false');
    expect(dhivehiCard).toHaveAttribute('aria-expanded', 'false');

    // Toggle Expanded, English, and Dhivehi on
    fireEvent.click(expandedCard);
    fireEvent.click(englishCard);
    fireEvent.click(dhivehiCard);

    expect(expandedCard).toHaveTextContent('40,000 + 2,000 + 500 + 80');
    expect(englishCard).toHaveTextContent('Forty-two thousand, five hundred eighty');

    const dhivehiParagraph = dhivehiCard.querySelector('p.dhivehi');
    expect(dhivehiParagraph).not.toBeNull();
    expect(dhivehiParagraph).toHaveAttribute('lang', 'dv');
    expect(dhivehiParagraph).toHaveAttribute('dir', 'rtl');
    expect(dhivehiParagraph).toHaveTextContent(numberToDhivehiWords(42580));

    // Switch to Decimals while Dhivehi card is revealed: should not throw and should render whole part in Dhivehi
    fireEvent.click(screen.getByRole('button', { name: 'Decimals (H T O . t h th)' }));
    const decimalDhivehiP = screen.getByTestId('reveal-card-dhivehi').querySelector('p.dhivehi');
    expect(decimalDhivehiP).not.toBeNull();
    expect(decimalDhivehiP).toHaveTextContent(numberToDhivehiWords(24));
    expect(screen.getByTestId('reveal-card-english')).toHaveTextContent(
      'Twenty-four and thirty-five hundredths',
    );
  });

  it('renders full non-truncated place-value column sublabels across Grade 4, Grade 5, and Decimals modes', () => {
    render(<PlaceValueLab theme={SLIDE_THEMES['maldives-editorial']} />);

    const assertNoTruncate = (testId: string, expectedText: string) => {
      const el = screen.getByTestId(testId);
      expect(el).toHaveTextContent(expectedText);
      expect(el.className).not.toContain('truncate');
      expect(el.className).not.toContain('whitespace-nowrap');
    };

    // Grade 4 (6-Digit)
    assertNoTruncate('pv-sublabel-hth', 'Hundred Thousands');
    assertNoTruncate('pv-sublabel-tth', 'Ten Thousands');

    // Grade 5 (8-Digit)
    fireEvent.click(screen.getByRole('button', { name: 'Grade 5 (8-Digit)' }));
    assertNoTruncate('pv-sublabel-tm', 'Ten Millions');
    assertNoTruncate('pv-sublabel-hth', 'Hundred Thousands');
    assertNoTruncate('pv-sublabel-tth', 'Ten Thousands');

    // Decimals
    fireEvent.click(screen.getByRole('button', { name: 'Decimals (H T O . t h th)' }));
    assertNoTruncate('pv-sublabel-hundredths', 'Hundredths');
    assertNoTruncate('pv-sublabel-thousandths', 'Thousandths');
  });
});
