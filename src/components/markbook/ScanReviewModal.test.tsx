import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as marksheetScanner from '../../engine/marksheetScanner';
import { ScanReviewModal } from './ScanReviewModal';

vi.mock('../../engine/marksheetScanner', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../engine/marksheetScanner')>();
  return {
    ...actual,
    prepareMarksheetImage: vi.fn(),
    scanMarksheetWithGemini: vi.fn(),
    scanMarksheetViaProxy: vi.fn(),
  };
});

const MOCK_PREPARED_IMAGE = {
  base64: 'ZmFrZS1pbWFnZS1ieXRlcw==',
  mimeType: 'image/jpeg' as const,
  previewDataUrl: 'data:image/jpeg;base64,ZmFrZS1pbWFnZS1ieXRlcw==',
  width: 800,
  height: 600,
};

const MOCK_SCANNED_RESULT = {
  title: 'Mental Maths',
  className: '4B',
  grade: 4 as const,
  tests: [{ id: 't-1', label: '1', maxMarks: 10 }],
  students: [
    {
      id: 'stu-1',
      rollNo: 1,
      name: 'Aishath Zoya',
      scores: { 't-1': 9 },
    },
  ],
  modelUsed: 'gemini-4-hydrogen',
  keyIndexUsed: 0,
};

function dispatchWindowPaste(file: File, target: EventTarget = window) {
  const event = new Event('paste', {
    bubbles: true,
    cancelable: true,
  }) as ClipboardEvent;

  Object.defineProperty(event, 'clipboardData', {
    value: {
      items: [
        {
          kind: 'file',
          type: file.type,
          getAsFile: () => file,
        },
      ],
    },
  });

  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

describe('ScanReviewModal clipboard paste & mobile camera support', () => {
  const defaultSettings = {
    apiKeys: ['TEST_GEMINI_KEY'],
    model: 'gemini-4-hydrogen',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(marksheetScanner.prepareMarksheetImage).mockResolvedValue(
      MOCK_PREPARED_IMAGE,
    );
    vi.mocked(marksheetScanner.scanMarksheetWithGemini).mockResolvedValue(
      MOCK_SCANNED_RESULT,
    );
  });

  it('renders updated paste dropzone copy, Paste from Clipboard button, and mobile camera capture input', () => {
    const { container } = render(
      <ScanReviewModal
        settings={defaultSettings}
        onOpenSettings={vi.fn()}
        onLoadIntoMarkbook={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByText(
        /Drop, paste \((Cmd\/Ctrl\+V|⌘V)\), or click to choose a marksheet photo/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Paste from Clipboard/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Take Photo/i }),
    ).toBeInTheDocument();

    const cameraInput = container.querySelector(
      'input[type="file"][capture="environment"]',
    );
    expect(cameraInput).not.toBeNull();
    expect(cameraInput).toHaveAttribute('accept', 'image/*');
  });

  it('routes a window Ctrl+V / Cmd+V pasted image File through resize + scan flow', async () => {
    render(
      <ScanReviewModal
        settings={defaultSettings}
        onOpenSettings={vi.fn()}
        onLoadIntoMarkbook={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    const pastedFile = new File(['mock-png-bytes'], 'wall-chart.png', {
      type: 'image/png',
    });
    const pasteEvent = dispatchWindowPaste(pastedFile);

    expect(pasteEvent.defaultPrevented).toBe(true);

    await waitFor(() => {
      expect(marksheetScanner.prepareMarksheetImage).toHaveBeenCalledWith(
        pastedFile,
      );
    });

    await waitFor(() => {
      expect(marksheetScanner.scanMarksheetWithGemini).toHaveBeenCalledWith(
        expect.objectContaining({
          imageBase64: MOCK_PREPARED_IMAGE.base64,
          mimeType: MOCK_PREPARED_IMAGE.mimeType,
          apiKeys: ['TEST_GEMINI_KEY'],
        }),
      );
    });

    expect(
      await screen.findByText('Verify Scanned Marksheet'),
    ).toBeInTheDocument();
    expect(screen.getByDisplayValue('Aishath Zoya')).toBeInTheDocument();
  });

  it('ignores window paste events when focused inside a text input', async () => {
    render(
      <ScanReviewModal
        settings={defaultSettings}
        onOpenSettings={vi.fn()}
        onLoadIntoMarkbook={vi.fn()}
        onClose={vi.fn()}
      />,
    );

    // First scan to enter review mode where text inputs are present
    const initialFile = new File(['initial'], 'first.png', {
      type: 'image/png',
    });
    dispatchWindowPaste(initialFile);

    const titleInput = await screen.findByLabelText('Scanned sheet title');
    expect(marksheetScanner.prepareMarksheetImage).toHaveBeenCalledTimes(1);

    // Paste while targeting the text input — should NOT trigger a second scan
    const secondFile = new File(['second'], 'second.png', {
      type: 'image/png',
    });
    const inputPasteEvent = dispatchWindowPaste(secondFile, titleInput);

    expect(inputPasteEvent.defaultPrevented).toBe(false);
    expect(marksheetScanner.prepareMarksheetImage).toHaveBeenCalledTimes(1);
  });

  it('shows graceful Ctrl+V fallback tip when Paste from Clipboard permission is blocked', async () => {
    const originalClipboard = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: {
        read: vi.fn().mockRejectedValue(new Error('Permission denied')),
      },
    });

    try {
      render(
        <ScanReviewModal
          settings={defaultSettings}
          onOpenSettings={vi.fn()}
          onLoadIntoMarkbook={vi.fn()}
          onClose={vi.fn()}
        />,
      );

      fireEvent.click(
        screen.getByRole('button', { name: /Paste from Clipboard/i }),
      );

      expect(
        await screen.findByText(/Press (Cmd\/Ctrl\+V|⌘V) to paste/),
      ).toBeInTheDocument();
    } finally {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: originalClipboard,
      });
    }
  });

  it('displays native ⌘V paste shortcut copy on macOS platforms', () => {
    const platformDescriptor = Object.getOwnPropertyDescriptor(
      navigator,
      'platform',
    );
    Object.defineProperty(navigator, 'platform', {
      configurable: true,
      value: 'MacIntel',
    });

    try {
      render(
        <ScanReviewModal
          settings={defaultSettings}
          onOpenSettings={vi.fn()}
          onLoadIntoMarkbook={vi.fn()}
          onClose={vi.fn()}
        />,
      );

      expect(
        screen.getByText(
          'Drop, paste (⌘V), or click to choose a marksheet photo',
        ),
      ).toBeInTheDocument();
    } finally {
      if (platformDescriptor) {
        Object.defineProperty(navigator, 'platform', platformDescriptor);
      }
    }
  });
});
