import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { buildLiveLabUrl, parseStudioDeepLink } from './deepLink';

afterEach(() => {
  cleanup();
  window.history.pushState({}, '', '/');
});

describe('deepLink helpers & App URL routing', () => {
  it('builds a clean live-lab deep-link URL using origin and pathname', () => {
    window.history.pushState({}, '', '/studio/');
    const url = buildLiveLabUrl('naf414', 'fraction-wall');
    expect(url).toBe(
      `${window.location.origin}/studio/?mode=teach&outcome=NAF414&lab=fraction-wall`,
    );
  });

  it('parses mode, outcome (auto-resolving grade 4 or 5), and lab from URL search params', () => {
    expect(
      parseStudioDeepLink('?mode=teach&outcome=NAF414&lab=fraction-wall'),
    ).toEqual({
      mode: 'teach',
      outcomeCode: 'NAF414',
      grade: 4,
      labId: 'fraction-wall',
    });

    expect(
      parseStudioDeepLink('?outcome=cdh535&lab=carroll-diagram'),
    ).toEqual({
      mode: 'teach',
      outcomeCode: 'CDH535',
      grade: 5,
      labId: 'carroll-diagram',
    });

    expect(parseStudioDeepLink('?mode=markbook&outcome=INVALID&lab=nope')).toEqual({
      mode: 'markbook',
    });
  });

  it('opens directly into Teach mode and the requested manipulative lab via URL query params', () => {
    window.history.pushState(
      {},
      '',
      '/?mode=teach&outcome=NAF414&lab=fraction-wall',
    );
    render(<App />);

    // ManipulativeHost should be open directly on Interactive Fraction Wall
    expect(screen.getByTestId('manipulative-host')).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: /switch manipulative tool/i }),
    ).toHaveValue('fraction-wall');
    expect(screen.getByTestId('manipulative-back-to-slide')).toBeInTheDocument();
  });
});
