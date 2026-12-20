import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { SLIDE_THEMES } from '../../engine/lessonDeck';
import { IntegerCountersLab } from './IntegerCountersLab';
import { FractionWallLab } from './FractionWallLab';

describe('IntegerCountersLab', () => {
  it('mounts with the +4 + (−2) preset and live equation', () => {
    render(<IntegerCountersLab theme={SLIDE_THEMES['maldives-editorial']} />);

    expect(screen.getAllByTestId('pos-counter')).toHaveLength(4);
    expect(screen.getAllByTestId('neg-counter')).toHaveLength(2);
    expect(screen.getByTestId('integer-equation')).toHaveTextContent('(+4) + (−2) = +2');
  });

  it('supports adding +1 and −1 counters and clicking a counter to remove it', () => {
    render(<IntegerCountersLab theme={SLIDE_THEMES['warm-studio']} />);

    fireEvent.click(screen.getByRole('button', { name: '+ Add (+1)' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add (−1)' }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add (−1)' }));

    expect(screen.getAllByTestId('pos-counter')).toHaveLength(5);
    expect(screen.getAllByTestId('neg-counter')).toHaveLength(4);
    expect(screen.getByTestId('integer-equation')).toHaveTextContent('(+5) + (−4) = +1');

    fireEvent.click(screen.getAllByTestId('pos-counter')[0]);
    expect(screen.getAllByTestId('pos-counter')).toHaveLength(4);
    expect(screen.getByTestId('integer-equation')).toHaveTextContent('(+4) + (−4) = 0');
  });

  it('pairs and cancels zero pairs leaving clean net counters', () => {
    render(<IntegerCountersLab theme={SLIDE_THEMES['maldives-editorial']} />);

    const pairBtn = screen.getByRole('button', { name: /Pair Zero Pairs/i });
    const cancelBtn = screen.getByRole('button', { name: /Cancel Zero Pairs/i });

    expect(cancelBtn).toBeDisabled();

    fireEvent.click(pairBtn);
    expect(screen.getAllByTestId('zero-pair-group')).toHaveLength(2);
    expect(screen.getAllByTestId('pos-counter')).toHaveLength(2);
    expect(screen.queryAllByTestId('neg-counter')).toHaveLength(0);
    expect(cancelBtn).not.toBeDisabled();

    fireEvent.click(cancelBtn);
    expect(screen.queryAllByTestId('zero-pair-group')).toHaveLength(0);
    expect(screen.getAllByTestId('pos-counter')).toHaveLength(2);
    expect(screen.queryAllByTestId('neg-counter')).toHaveLength(0);
    expect(screen.getByTestId('integer-equation')).toHaveTextContent('(+2) + 0 = +2');
  });

  it('handles the +3 + (−3) preset and cancels to an empty 0 mat', () => {
    render(<IntegerCountersLab theme={SLIDE_THEMES['midnight-keynote']} />);

    fireEvent.click(screen.getByRole('button', { name: '+3 + (−3)' }));
    expect(screen.getAllByTestId('pos-counter')).toHaveLength(3);
    expect(screen.getAllByTestId('neg-counter')).toHaveLength(3);
    expect(screen.getByTestId('integer-equation')).toHaveTextContent('(+3) + (−3) = 0');

    fireEvent.click(screen.getByRole('button', { name: /Pair Zero Pairs/i }));
    expect(screen.getAllByTestId('zero-pair-group')).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: /Cancel Zero Pairs/i }));
    expect(screen.getByTestId('empty-mat-zero')).toBeInTheDocument();
    expect(screen.getByTestId('integer-equation')).toHaveTextContent('0 + 0 = 0');
  });

  it('toggles Show / Hide Net Value on the equation bar', () => {
    render(<IntegerCountersLab theme={SLIDE_THEMES['maldives-editorial']} />);

    expect(screen.getByTestId('integer-equation')).toHaveTextContent('(+4) + (−2) = +2');

    fireEvent.click(screen.getByRole('button', { name: 'Hide Net Value' }));
    expect(screen.getByTestId('integer-equation')).toHaveTextContent('(+4) + (−2) = ?');

    fireEvent.click(screen.getByRole('button', { name: 'Show Net Value' }));
    expect(screen.getByTestId('integer-equation')).toHaveTextContent('(+4) + (−2) = +2');
  });

  it('removes a paired counter cleanly without desyncing pair count', () => {
    render(<IntegerCountersLab theme={SLIDE_THEMES['maldives-editorial']} />);
    fireEvent.click(screen.getByRole('button', { name: /Pair Zero Pairs/i }));
    expect(screen.getAllByTestId('zero-pair-group')).toHaveLength(2);

    fireEvent.click(screen.getByRole('button', { name: 'Remove paired −1 counter 1' }));
    expect(screen.getAllByTestId('zero-pair-group')).toHaveLength(1);
    expect(screen.getByTestId('integer-equation')).toHaveTextContent('(+4) + (−1) = +3');
  });
});

describe('FractionWallLab', () => {
  const EXPECTED_DENOMINATORS = [1, 2, 3, 4, 5, 6, 8, 10, 12] as const;

  it('renders all 9 NIE denominators with matching tile counts', () => {
    render(<FractionWallLab theme={SLIDE_THEMES['maldives-editorial']} />);

    for (const denom of EXPECTED_DENOMINATORS) {
      const row = screen.getByTestId(`fraction-row-${denom}`);
      expect(within(row).getAllByRole('button')).toHaveLength(denom);
      expect(screen.getByTestId(`row-total-${denom}`)).toHaveTextContent(`0/${denom}`);
    }

    expect(screen.getByRole('button', { name: '1 whole tile' })).toHaveTextContent('1 whole');
  });

  it('toggles tile shading and updates live row totals and Clear Wall', () => {
    render(<FractionWallLab theme={SLIDE_THEMES['midnight-keynote']} />);

    const fourthsRow = screen.getByTestId('fraction-row-4');
    const fourthTiles = within(fourthsRow).getAllByRole('button');

    expect(fourthTiles[0]).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(fourthTiles[0]);
    fireEvent.click(fourthTiles[1]);

    expect(fourthTiles[0]).toHaveAttribute('aria-pressed', 'true');
    expect(fourthTiles[1]).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('row-total-4')).toHaveTextContent('2/4');

    // Toggle off one tile
    fireEvent.click(fourthTiles[1]);
    expect(screen.getByTestId('row-total-4')).toHaveTextContent('1/4');

    // Clear Wall resets all tiles
    fireEvent.click(screen.getByRole('button', { name: 'Clear Wall' }));
    expect(fourthTiles[0]).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByTestId('row-total-4')).toHaveTextContent('0/4');
  });

  it('updates matching equivalents readout when equivalence guide moves', () => {
    render(<FractionWallLab theme={SLIDE_THEMES['maldives-editorial']} />);

    // Default guide starts at 50%
    expect(screen.getByTestId('equivalence-readout')).toHaveTextContent(
      '1/2 = 2/4 = 3/6 = 4/8 = 5/10 = 6/12',
    );

    const slider = screen.getByRole('slider', { name: 'Equivalence guide position' });

    fireEvent.change(slider, { target: { value: '25' } });
    expect(screen.getByTestId('equivalence-readout')).toHaveTextContent('1/4 = 2/8 = 3/12');

    fireEvent.change(slider, { target: { value: '75' } });
    expect(screen.getByTestId('equivalence-readout')).toHaveTextContent('3/4 = 6/8 = 9/12');

    // Quick snap button for 1/3
    fireEvent.click(screen.getByRole('button', { name: '1/3' }));
    expect(screen.getByTestId('equivalence-readout')).toHaveTextContent('1/3 = 2/6 = 4/12');

    // Hide / Show guide toggle
    fireEvent.click(screen.getByRole('button', { name: 'Hide Guide' }));
    expect(screen.queryByTestId('equivalence-guide-line')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show Guide' }));
    expect(screen.getByTestId('equivalence-guide-line')).toBeInTheDocument();
  });

  it('switches tile label modes between Fractions, Decimals, and Hidden', () => {
    render(<FractionWallLab theme={SLIDE_THEMES['warm-studio']} />);

    const halvesRow = screen.getByTestId('fraction-row-2');
    const firstHalf = within(halvesRow).getAllByRole('button')[0];
    expect(firstHalf).toHaveTextContent('1/2');

    fireEvent.click(screen.getByRole('button', { name: 'Decimals' }));
    expect(firstHalf).toHaveTextContent('0.5');
    expect(screen.getByRole('button', { name: '1 whole tile' })).toHaveTextContent('1.0');

    fireEvent.click(screen.getByRole('button', { name: 'Hidden' }));
    expect(firstHalf).toHaveTextContent('');

    fireEvent.click(screen.getByRole('button', { name: 'Fractions' }));
    expect(firstHalf).toHaveTextContent('1/2');
    expect(firstHalf.className).toContain('overflow-hidden');
  });
});
