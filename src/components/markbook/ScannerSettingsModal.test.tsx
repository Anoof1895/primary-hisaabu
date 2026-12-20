import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getOutcomeByCode } from '../../data/syllabus';
import { generateWorksheet } from '../../engine/generators/registry';
import { generateWeeklyLessonPlan } from '../../engine/lessonPlanGenerator';
import { loadScannerSettings } from '../../engine/marksheetScanner';
import { WorksheetRemixModal } from '../WorksheetRemixModal';
import { LessonPlanAiModal } from '../plan/LessonPlanAiModal';
import { MarkbookWorkspace } from './MarkbookWorkspace';
import { ScannerSettingsModal } from './ScannerSettingsModal';

describe('ScannerSettingsModal stacking and cross-tab access', () => {
  beforeEach(() => {
    window.localStorage.clear();
    global.fetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          configured: false,
          keyCount: 0,
          defaultModel: 'gemini-helium',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }) as typeof fetch;
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('uses z-[60] so it renders above z-50 modals and closes on Escape', () => {
    const onClose = vi.fn();
    render(
      <ScannerSettingsModal
        settings={{ apiKeys: [], model: 'gemini-helium' }}
        onSave={vi.fn()}
        onClose={onClose}
      />,
    );

    const dialog = screen.getByRole('dialog', { name: 'Scanner Settings' });
    expect(dialog.className).toContain('z-[60]');

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders ScannerSettingsModal after and above ScanReviewModal when opened from Scan Paper Photo (AI)', async () => {
    render(<MarkbookWorkspace />);

    // Wait for initial fetchProxyStatus effect to settle
    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(1);
    });

    // Top bar should no longer clutter with a standalone Scanner Settings button
    expect(
      screen.queryByRole('button', { name: /Scanner Settings/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: /Scan Paper Photo \(AI\)/i }),
    );
    const scanDialog = screen.getByRole('dialog', {
      name: /AI Photo-to-Excel Marksheet Scanner/i,
    });
    expect(scanDialog).toBeInTheDocument();

    // Click Scanner Settings button inside ScanReviewModal
    fireEvent.click(screen.getByRole('button', { name: /Scanner Settings/i }));

    const settingsDialog = screen.getByRole('dialog', {
      name: 'Scanner Settings',
    });
    expect(settingsDialog).toBeInTheDocument();
    expect(settingsDialog.className).toContain('z-[60]');
    expect(
      Boolean(
        scanDialog.compareDocumentPosition(settingsDialog) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
  });

  it('opens Scanner Settings inside WorksheetRemixModal, saves keys, and keeps Remix modal open on Escape', () => {
    const outcome = getOutcomeByCode('NAN404')!;
    const sheet = generateWorksheet(
      {
        outcomeCode: outcome.code,
        tier: 'core',
        questionCount: 4,
        seed: 'MV-4K9P',
        includeAnswerKey: true,
        includeMpsReflection: false,
        schoolName: '',
      },
      outcome,
    )!;
    const onCancel = vi.fn();

    render(
      <WorksheetRemixModal
        worksheet={sheet}
        scope={{ kind: 'worksheet' }}
        proxyStatus={{
          configured: false,
          keyCount: 0,
          defaultModel: 'gemini-helium',
        }}
        onApply={vi.fn()}
        onCancel={onCancel}
      />,
    );

    expect(
      screen.getByText(/No Gemini API keys detected yet/i),
    ).toBeInTheDocument();

    // Open Scanner Settings from footer button
    fireEvent.click(screen.getByTestId('remix-scanner-settings-btn'));
    expect(
      screen.getByRole('dialog', { name: 'Scanner Settings' }),
    ).toBeInTheDocument();

    // Escape should only close Scanner Settings, NOT WorksheetRemixModal
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Scanner Settings' }),
    ).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    // Open again and save a key + model
    fireEvent.click(screen.getByTestId('remix-scanner-settings-btn'));
    fireEvent.change(
      screen.getByLabelText(/Gemini API key pool/i),
      { target: { value: 'AIzaTestRemixKey123' } },
    );
    fireEvent.click(screen.getByRole('radio', { name: /gemini-3\.8-flash/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    expect(loadScannerSettings()).toEqual({
      apiKeys: ['AIzaTestRemixKey123'],
      model: 'gemini-3.8-flash',
    });
    expect(
      screen.queryByText(/No Gemini API keys detected yet/i),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/Local browser keys \(1\) · gemini-3\.8-flash/i),
    ).toBeInTheDocument();
  });

  it('opens Scanner Settings inside LessonPlanAiModal and enables Generate Enhancement after saving a key', () => {
    const plan = generateWeeklyLessonPlan({
      grade: 4,
      primaryOutcomeCode: 'NAN404',
    });
    const onCancel = vi.fn();

    render(
      <LessonPlanAiModal
        plan={plan}
        proxyStatus={{
          configured: false,
          keyCount: 0,
          defaultModel: 'gemini-helium',
        }}
        onApply={vi.fn()}
        onCancel={onCancel}
      />,
    );

    const generateBtn = screen.getByTestId('plan-ai-generate-btn');
    expect(generateBtn).toBeDisabled();

    fireEvent.click(screen.getByTestId('plan-ai-scanner-settings-btn'));
    expect(
      screen.getByRole('dialog', { name: 'Scanner Settings' }),
    ).toBeInTheDocument();

    // Escape closes only Scanner Settings
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(
      screen.queryByRole('dialog', { name: 'Scanner Settings' }),
    ).not.toBeInTheDocument();
    expect(onCancel).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId('plan-ai-scanner-settings-btn'));
    fireEvent.change(
      screen.getByLabelText(/Gemini API key pool/i),
      { target: { value: 'AIzaTestPlanKey456' } },
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save Settings' }));

    expect(loadScannerSettings().apiKeys).toEqual(['AIzaTestPlanKey456']);
    expect(generateBtn).not.toBeDisabled();
    expect(
      screen.getByText(/Local BYOK Ready \(1 key/i),
    ).toBeInTheDocument();
  });
});
