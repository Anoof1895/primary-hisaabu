import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SLIDE_THEMES } from '../../engine/lessonDeck';
import { ProtractorLab } from './ProtractorLab';
import { CubeVolumeLab } from './CubeVolumeLab';

afterEach(() => {
  cleanup();
});

describe('ProtractorLab', () => {
  it('defaults to 180° (G4) mode at 65° (Acute) and steps accurately with +15°, −5°, +1°', () => {
    render(<ProtractorLab theme={SLIDE_THEMES['maldives-editorial']} outcomeCode="MGP430" />);

    expect(screen.getByTestId('angle-readout').textContent).toBe('65°');
    expect(screen.getByTestId('classification-badge').textContent).toBe('Acute');
    expect(screen.getByRole('button', { name: '180° (G4)' }).getAttribute('aria-pressed')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: '+15°' }));
    expect(screen.getByTestId('angle-readout').textContent).toBe('80°');

    fireEvent.click(screen.getByRole('button', { name: '−5°' }));
    expect(screen.getByTestId('angle-readout').textContent).toBe('75°');

    fireEvent.click(screen.getByRole('button', { name: '+1°' }));
    expect(screen.getByTestId('angle-readout').textContent).toBe('76°');
  });

  it('classifies Acute, Right, Obtuse, Straight, and Reflex angles and clamps when switching from 360° to 180°', () => {
    render(<ProtractorLab theme={SLIDE_THEMES['chalkboard-botanical']} outcomeCode="MGP531" />);

    // Default for MGP531 is 360° (G5)
    expect(screen.getByRole('button', { name: '360° (G5)' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByTestId('angle-readout').textContent).toBe('65°');
    expect(screen.getByTestId('classification-badge').textContent).toBe('Acute');

    // Reach 90° (Right): 65 + 15 + 5 + 5 = 90
    fireEvent.click(screen.getByRole('button', { name: '+15°' }));
    fireEvent.click(screen.getByRole('button', { name: '+5°' }));
    fireEvent.click(screen.getByRole('button', { name: '+5°' }));
    expect(screen.getByTestId('angle-readout').textContent).toBe('90°');
    expect(screen.getByTestId('classification-badge').textContent).toBe('Right');

    // Reach 105° (Obtuse)
    fireEvent.click(screen.getByRole('button', { name: '+15°' }));
    expect(screen.getByTestId('angle-readout').textContent).toBe('105°');
    expect(screen.getByTestId('classification-badge').textContent).toBe('Obtuse');

    // Reach 180° (Straight): 105 + 5 * 15 = 180
    for (let i = 0; i < 5; i++) {
      fireEvent.click(screen.getByRole('button', { name: '+15°' }));
    }
    expect(screen.getByTestId('angle-readout').textContent).toBe('180°');
    expect(screen.getByTestId('classification-badge').textContent).toBe('Straight');

    // Reach 210° (Reflex) in 360° mode
    fireEvent.click(screen.getByRole('button', { name: '+15°' }));
    fireEvent.click(screen.getByRole('button', { name: '+15°' }));
    expect(screen.getByTestId('angle-readout').textContent).toBe('210°');
    expect(screen.getByTestId('classification-badge').textContent).toBe('Reflex');

    // Switching to 180° (G4) clamps reflex angle to 180° and blocks stepping past 180°
    fireEvent.click(screen.getByRole('button', { name: '180° (G4)' }));
    expect(screen.getByTestId('angle-readout').textContent).toBe('180°');
    expect(screen.getByTestId('classification-badge').textContent).toBe('Straight');

    fireEvent.click(screen.getByRole('button', { name: '+15°' }));
    expect(screen.getByTestId('angle-readout').textContent).toBe('180°');
  });

  it('defaults to 360° mode for MGS529 and toggles Protractor, Degrees, and Classification visibility', () => {
    render(<ProtractorLab theme={SLIDE_THEMES['warm-studio']} outcomeCode="MGS529" />);

    expect(screen.getByRole('button', { name: '360° (G5)' }).getAttribute('aria-pressed')).toBe('true');

    // Toggle Protractor overlay off and back on
    expect(screen.getByTestId('protractor-overlay')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide Protractor' }));
    expect(screen.queryByTestId('protractor-overlay')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Show Protractor' }));
    expect(screen.getByTestId('protractor-overlay')).toBeTruthy();

    // Toggle Degrees off and back on
    expect(screen.getByTestId('svg-degree-label')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide Degrees' }));
    expect(screen.queryByTestId('svg-degree-label')).toBeNull();
    expect(screen.getByTestId('angle-readout').textContent).toBe('Hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Show Degrees' }));
    expect(screen.getByTestId('svg-degree-label')).toBeTruthy();
    expect(screen.getByTestId('angle-readout').textContent).toBe('65°');

    // Toggle Classification off and back on
    expect(screen.getByTestId('classification-badge').textContent).toBe('Acute');
    fireEvent.click(screen.getByRole('button', { name: 'Hide Classification' }));
    expect(screen.queryByTestId('classification-badge')).toBeNull();
    expect(screen.getByTestId('classification-hidden').textContent).toBe('Hidden');
    fireEvent.click(screen.getByRole('button', { name: 'Show Classification' }));
    expect(screen.getByTestId('classification-badge').textContent).toBe('Acute');
  });

  it('supports keyboard slider interaction on ray handle and disables steppers at 0° and maxAngle', () => {
    render(<ProtractorLab theme={SLIDE_THEMES['maldives-editorial']} outcomeCode="MGP430" />);

    const handle = screen.getByTestId('ray-drag-handle');
    expect(handle).toHaveAttribute('tabindex', '0');

    fireEvent.keyDown(handle, { key: 'ArrowRight' });
    expect(screen.getByTestId('angle-readout')).toHaveTextContent('66°');
    fireEvent.keyDown(handle, { key: 'ArrowLeft', shiftKey: true });
    expect(screen.getByTestId('angle-readout')).toHaveTextContent('61°');

    fireEvent.keyDown(handle, { key: 'Home' });
    expect(screen.getByTestId('angle-readout')).toHaveTextContent('0°');
    expect(screen.getByRole('button', { name: '−1°' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '−15°' })).toBeDisabled();

    fireEvent.keyDown(handle, { key: 'End' });
    expect(screen.getByTestId('angle-readout')).toHaveTextContent('180°');
    expect(screen.getByRole('button', { name: '+1°' })).toBeDisabled();
    expect(screen.getByRole('button', { name: '+15°' })).toBeDisabled();
  });
});

describe('CubeVolumeLab', () => {
  it('defaults to 3 × 2 × 3 with 18 cm³, 18 ml, and 18 unit cubes', () => {
    render(<CubeVolumeLab theme={SLIDE_THEMES['maldives-editorial']} outcomeCode="MGM526" />);

    expect(screen.getByTestId('cube-volume-svg').getAttribute('data-dimensions')).toBe('3x2x3');
    expect(screen.getAllByTestId('unit-cube')).toHaveLength(18);
    expect(screen.getByTestId('volume-badge').textContent).toContain('18 cm³');
    expect(screen.getByTestId('capacity-badge').textContent).toContain('18 ml');
    expect(screen.getByTestId('capacity-badge').textContent).toContain('1 cm³ = 1 ml');
  });

  it('updates volume and unit cubes when changing dimensions and applying presets', () => {
    render(<CubeVolumeLab theme={SLIDE_THEMES['chalkboard-botanical']} outcomeCode="MGM526" />);

    // Increase Length from 3 to 4 -> 4 × 2 × 3 = 24
    fireEvent.click(screen.getByRole('button', { name: 'Increase Length (cm)' }));
    expect(screen.getByTestId('cube-volume-svg').getAttribute('data-dimensions')).toBe('4x2x3');
    expect(screen.getAllByTestId('unit-cube')).toHaveLength(24);
    expect(screen.getByTestId('volume-badge').textContent).toContain('24 cm³');

    // Apply Cube 3×3×3 preset -> 27 cm³
    fireEvent.click(screen.getByRole('button', { name: 'Cube 3×3×3' }));
    expect(screen.getByTestId('cube-volume-svg').getAttribute('data-dimensions')).toBe('3x3x3');
    expect(screen.getAllByTestId('unit-cube')).toHaveLength(27);
    expect(screen.getByTestId('volume-badge').textContent).toContain('27 cm³');
    expect(screen.getByTestId('capacity-badge').textContent).toContain('27 ml');

    // Apply Flat 4×3×1 preset -> 12 cm³
    fireEvent.click(screen.getByRole('button', { name: 'Flat 4×3×1' }));
    expect(screen.getByTestId('cube-volume-svg').getAttribute('data-dimensions')).toBe('4x3x1');
    expect(screen.getAllByTestId('unit-cube')).toHaveLength(12);
    expect(screen.getByTestId('volume-badge').textContent).toContain('12 cm³');
  });

  it('displays repeated-addition layer breakdown and highlights one layer when Highlight 1 Layer is toggled', () => {
    render(<CubeVolumeLab theme={SLIDE_THEMES['warm-studio']} outcomeCode="MGM526" />);

    expect(screen.queryByTestId('layer-breakdown')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Highlight 1 Layer' }));
    const breakdown = screen.getByTestId('layer-breakdown');
    expect(breakdown.textContent).toContain('6 + 6 + 6 = 18');

    const highlightedCubes = screen
      .getAllByTestId('unit-cube')
      .filter((el) => el.getAttribute('data-highlighted') === 'true');
    expect(highlightedCubes).toHaveLength(6);
  });

  it('toggles Volume (cm³) and Capacity (ml) reveal badges independently', () => {
    render(<CubeVolumeLab theme={SLIDE_THEMES['maldives-editorial']} outcomeCode="MGM526" />);

    const volumeBadge = screen.getByTestId('volume-badge');
    const capacityBadge = screen.getByTestId('capacity-badge');

    // Hide Volume
    fireEvent.click(volumeBadge);
    expect(volumeBadge.textContent).not.toContain('18 cm³');
    expect(volumeBadge.textContent).toContain('Hidden');
    expect(capacityBadge.textContent).toContain('18 ml');

    // Hide Capacity
    fireEvent.click(capacityBadge);
    expect(capacityBadge.textContent).not.toContain('18 ml');
    expect(capacityBadge.textContent).toContain('Hidden');

    // Reveal both again
    fireEvent.click(volumeBadge);
    fireEvent.click(capacityBadge);
    expect(volumeBadge.textContent).toContain('18 cm³');
    expect(capacityBadge.textContent).toContain('18 ml');

    // Stepper buttons have comfortable touch target (h-9 w-9)
    expect(screen.getByRole('button', { name: 'Increase Length (cm)' }).className).toContain('h-9 w-9');
    expect(screen.getByRole('button', { name: 'Decrease Length (cm)' }).className).toContain('h-9 w-9');
  });
});
