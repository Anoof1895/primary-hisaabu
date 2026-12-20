import { Blocks, Check, Sparkles, X } from 'lucide-react';
import { useEffect } from 'react';
import type { SlideThemeSpec } from '../../engine/lessonDeck';
import {
  getManipulativeForOutcome,
  getManipulativeThemeTokens,
  MANIPULATIVE_CATALOG,
  type ManipulativeId,
} from '../../engine/manipulativeRegistry';

export interface BoardToolsPickerProps {
  open: boolean;
  theme: SlideThemeSpec;
  outcomeCode?: string;
  activeManipulativeId: ManipulativeId | null;
  onSelect: (id: ManipulativeId) => void;
  onClose: () => void;
}

export function BoardToolsPicker({
  open,
  theme,
  outcomeCode,
  activeManipulativeId,
  onSelect,
  onClose,
}: BoardToolsPickerProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const tokens = getManipulativeThemeTokens(theme);
  const matchedEntry = outcomeCode
    ? getManipulativeForOutcome(outcomeCode)
    : undefined;

  return (
    <div
      className="safe-pb-modal fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Board Tools"
      data-testid="board-tools-picker"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#06111C]/65 backdrop-blur-[2px]"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Dialog Panel */}
      <div
        className="relative z-10 flex max-h-[88dvh] w-full max-w-[900px] flex-col overflow-hidden rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: tokens.canvasBg,
          borderColor: tokens.borderStrong,
          color: tokens.ink,
        }}
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3 sm:px-5 sm:py-4"
          style={{
            backgroundColor: tokens.panelBg,
            borderColor: tokens.border,
          }}
        >
          <div className="flex items-center gap-2.5">
            <Blocks
              className="h-5 w-5"
              style={{ color: tokens.accent }}
              aria-hidden="true"
            />
            <div>
              <h2
                className="text-[17px] font-bold tracking-tight"
                style={{ color: tokens.ink }}
              >
                Board Tools
              </h2>
              <p className="text-[13px]" style={{ color: tokens.inkMuted }}>
                Launch an interactive manipulative lab live on the classroom board
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Board Tools"
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[13px] font-semibold transition-opacity hover:opacity-85"
            style={{
              backgroundColor: tokens.cardBg,
              borderColor: tokens.borderStrong,
              color: tokens.ink,
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
            <span>Close</span>
          </button>
        </div>

        {/* 8 Tool Cards */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3.5 sm:grid-cols-2 sm:p-5">
          {MANIPULATIVE_CATALOG.map((tool) => {
            const isMatched = matchedEntry?.id === tool.id;
            const isActive = activeManipulativeId === tool.id;

            return (
              <button
                key={tool.id}
                type="button"
                data-testid={`board-tool-card-${tool.id}`}
                onClick={() => {
                  onSelect(tool.id);
                  onClose();
                }}
                className="flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-all hover:shadow-md"
                style={{
                  backgroundColor: isActive ? tokens.accentSoft : tokens.cardBg,
                  borderColor: isActive || isMatched ? tokens.accent : tokens.border,
                  borderWidth: isActive ? '2px' : '1.5px',
                  color: tokens.ink,
                }}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span
                    className="text-[15px] font-bold leading-snug"
                    style={{ color: tokens.ink }}
                  >
                    {tool.title}
                  </span>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {isActive && (
                      <span
                        className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: tokens.accent,
                          color: tokens.accentInk,
                        }}
                      >
                        <Check className="h-3 w-3" aria-hidden="true" />
                        <span>Active</span>
                      </span>
                    )}
                    {tool.gradeTags.map((g) => (
                      <span
                        key={g}
                        className="rounded-full border px-2 py-0.5 text-[11px] font-semibold"
                        style={{
                          backgroundColor: tokens.panelAltBg,
                          borderColor: tokens.border,
                          color: tokens.inkMuted,
                        }}
                      >
                        Grade {g}
                      </span>
                    ))}
                  </div>
                </div>

                <p
                  className="text-[13px] leading-relaxed"
                  style={{ color: tokens.inkMuted }}
                >
                  {tool.description}
                </p>

                {isMatched && outcomeCode && (
                  <span
                    className="mt-auto inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
                    style={{
                      backgroundColor: tokens.answerBg,
                      borderColor: tokens.answerBorder,
                      color: tokens.answerInk,
                    }}
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    <span>Matched to {outcomeCode}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
