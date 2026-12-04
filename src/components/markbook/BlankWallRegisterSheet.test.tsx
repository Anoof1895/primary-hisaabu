import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BlankWallRegisterSheet } from './BlankWallRegisterSheet';
import { createBlankClass, createSample4BClass } from '../../engine/markbookStorage';

describe('BlankWallRegisterSheet', () => {
  it('renders strictly monochrome A4 Landscape wall register with Title, Class, Marks out of, and empty score boxes', () => {
    const sample = createSample4BClass();
    const { container } = render(<BlankWallRegisterSheet markbook={sample} />);

    const section = screen.getByLabelText('Blank Wall Register Print Sheet');
    expect(section).toHaveClass('print-only-register');
    expect(container.querySelector('style')?.textContent).toContain(
      '@page { size: A4 landscape; margin: 10mm; }',
    );

    expect(screen.getByRole('heading', { name: 'Mental Maths' })).toBeInTheDocument();
    expect(screen.getByText('Class: 4B')).toBeInTheDocument();
    expect(screen.getByText('Grade 4')).toBeInTheDocument();
    expect(screen.getByText('Marks out of')).toBeInTheDocument();
    expect(screen.getByText('Aishath Zoya')).toBeInTheDocument();

    // Every student row has 10 empty score cells (2 + 10 = 12 cells per row)
    const bodyRows = container.querySelectorAll('tbody tr');
    expect(bodyRows).toHaveLength(sample.students.length);
    expect(bodyRows[0].querySelectorAll('td')).toHaveLength(12);
    // Score cells must be blank (no scores printed on a blank wall register)
    expect(bodyRows[0].querySelectorAll('td')[2].textContent?.trim()).toBe('');
  });

  it('renders 20 numbered blank rows when a class has 0 students', () => {
    const emptyClass = createBlankClass({ className: '5A', grade: 5 });
    const { container } = render(
      <BlankWallRegisterSheet markbook={emptyClass} />,
    );

    const bodyRows = container.querySelectorAll('tbody tr');
    expect(bodyRows).toHaveLength(20);
    expect(screen.getByText('Class: 5A')).toBeInTheDocument();
  });
});
