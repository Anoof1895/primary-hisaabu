import {
  Blocks,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type {
  LessonDeck,
  LessonSlide,
  LessonSlideId,
  SlideThemeSpec,
} from '../../engine/lessonDeck';
import {
  getManipulativeForOutcome,
  type ManipulativeId,
} from '../../engine/manipulativeRegistry';
import type { DifficultyTier, QuestionItem } from '../../engine/types';
import { QuestionVisualRenderer } from '../visuals/QuestionVisualRenderer';
import { ClassroomTimer } from './ClassroomTimer';

export const VIRTUAL_SLIDE_W = 1280;
export const VIRTUAL_SLIDE_H = 720;

export interface SlideInteractiveState {
  warmupRevealed: [boolean, boolean];
  workedStepsRevealed: number;
  guidedRevealed: boolean;
  whiteboardRevealed: Record<DifficultyTier, boolean>;
  exitRevealed: boolean;
}

export interface SlideCanvasProps {
  deck: LessonDeck;
  slide: LessonSlide;
  theme: SlideThemeSpec;
  editable: boolean;
  interactive: SlideInteractiveState;
  onEditTitle?: (slideId: LessonSlideId, nextTitle: string) => void;
  onEditPrompt?: (slideId: LessonSlideId, nextPrompt: string) => void;
  onToggleWarmup: (index: 0 | 1) => void;
  onRevealAllWarmup: () => void;
  onAdvanceWorkedStep: () => void;
  onResetWorkedSteps: () => void;
  onToggleGuided: () => void;
  onRerollGuided: () => void;
  onToggleWhiteboardTier: (tier: DifficultyTier) => void;
  onRevealAllWhiteboard: () => void;
  onToggleExit: () => void;
  onLaunchManipulative?: (id: ManipulativeId) => void;
  onOpenBoardTools?: () => void;
}

function SlideDiagramPlate({
  question,
  mode,
  theme,
  heightClass,
}: {
  question: QuestionItem;
  mode: 'question' | 'answer';
  theme: SlideThemeSpec;
  heightClass: string;
}) {
  if (!question.visual) return null;
  return (
    <div
      className={`slide-visual-host flex w-full items-center justify-center overflow-hidden rounded-xl border p-4 shadow-xs ${heightClass}`}
      style={{
        backgroundColor: theme.diagramBg,
        borderColor: theme.diagramBorder,
      }}
    >
      <QuestionVisualRenderer
        visual={question.visual}
        mode={mode}
        spacing="spacious"
      />
    </div>
  );
}

function DhivehiCallout({
  text,
  theme,
  compact = false,
}: {
  text?: string;
  theme: SlideThemeSpec;
  compact?: boolean;
}) {
  if (!text) return null;
  return (
    <div
      className={`w-full rounded-xl border px-5 ${compact ? 'py-2.5' : 'py-3.5'}`}
      style={{
        backgroundColor: theme.surfaceAlt,
        borderColor: theme.border,
      }}
    >
      <p
        lang="dv"
        dir="rtl"
        className={`dhivehi text-right font-normal ${
          compact ? 'text-[23px]' : 'text-[30px]'
        }`}
        style={{ color: theme.ink }}
      >
        {text}
      </p>
    </div>
  );
}

function AutoGrowPromptTextarea({
  value,
  onChange,
  ariaLabel,
  className,
  color,
  minRows,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  ariaLabel: string;
  className: string;
  color: string;
  minRows: number;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > 0) {
      el.style.height = `${el.scrollHeight}px`;
    }
  }, [value, className]);

  const fallbackRows = Math.max(
    minRows,
    Math.ceil(value.length / 40),
  );

  return (
    <textarea
      ref={textareaRef}
      value={value}
      rows={fallbackRows}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      className={`slide-inline-editable shrink-0 w-full resize-none px-1.5 py-0.5 -ml-1.5 ${className}`}
      style={{ color }}
    />
  );
}

export function SlideCanvas({
  deck,
  slide,
  theme,
  editable,
  interactive,
  onEditTitle,
  onEditPrompt,
  onToggleWarmup,
  onRevealAllWarmup,
  onAdvanceWorkedStep,
  onResetWorkedSteps,
  onToggleGuided,
  onRerollGuided,
  onToggleWhiteboardTier,
  onRevealAllWhiteboard,
  onToggleExit,
  onLaunchManipulative,
  onOpenBoardTools,
}: SlideCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number>(0.72);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const nextScale = Math.min(
          rect.width / VIRTUAL_SLIDE_W,
          rect.height / VIRTUAL_SLIDE_H,
        );
        setScale(Math.max(0.2, Math.min(1.6, nextScale)));
      }
    };

    recompute();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(recompute);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', recompute);
    return () => window.removeEventListener('resize', recompute);
  }, []);

  const renderEditableTitle = (
    titleText: string,
    slideId: LessonSlideId,
    className: string,
  ) => {
    if (!editable || !onEditTitle) {
      return (
        <h2 className={className} style={{ color: theme.ink }}>
          {titleText}
        </h2>
      );
    }
    return (
      <input
        type="text"
        value={titleText}
        onChange={(e) => onEditTitle(slideId, e.target.value)}
        aria-label={`Edit slide ${slide.slideNumber} title`}
        className={`slide-inline-editable w-full px-1.5 py-0.5 -ml-1.5 ${className}`}
        style={{ color: theme.ink }}
      />
    );
  };

  const renderEditablePrompt = (
    promptText: string,
    slideId: LessonSlideId,
    className: string,
    rows = 2,
    color = theme.ink,
  ) => {
    if (!editable || !onEditPrompt) {
      return (
        <p className={`shrink-0 ${className}`} style={{ color }}>
          {promptText}
        </p>
      );
    }
    return (
      <AutoGrowPromptTextarea
        value={promptText}
        onChange={(nextValue) => onEditPrompt(slideId, nextValue)}
        ariaLabel={`Edit slide ${slide.slideNumber} prompt`}
        className={className}
        color={color}
        minRows={rows}
      />
    );
  };

  const renderStandardHeader = (rightSlot?: React.ReactNode) => (
    <div
      className="flex shrink-0 items-end justify-between gap-6 border-b pb-4"
      style={{ borderColor: theme.border }}
    >
      <div className="min-w-0 flex-1">
        <p
          className="tabular-nums text-[15px] font-semibold tracking-tight"
          style={{ color: theme.accent }}
        >
          {slide.phaseLabel} · {deck.outcome.code} · Grade {deck.outcome.grade}
        </p>
        <div className="mt-1">
          {renderEditableTitle(
            slide.title,
            slide.id,
            'text-[34px] font-bold leading-tight tracking-[-0.025em]',
          )}
        </div>
      </div>
      {rightSlot && <div className="flex shrink-0 items-center gap-2.5">{rightSlot}</div>}
    </div>
  );

  const renderFooter = () => (
    <footer
      className="mt-auto flex shrink-0 items-center justify-end pt-3 text-[14px]"
      style={{ color: theme.inkMuted }}
    >
      <span className="tabular-nums font-semibold">
        Slide {slide.slideNumber} / 6
      </span>
    </footer>
  );

  const renderSlideBody = () => {
    // -----------------------------------------------------------------------
    // SLIDE 1: Title & Learning Intention
    // -----------------------------------------------------------------------
    if (slide.kind === 'title') {
      return (
        <div className="relative flex h-full w-full flex-col pl-16 pr-14 pt-12 pb-7">
          <div
            aria-hidden="true"
            className="absolute top-0 bottom-0 left-0 w-[18px]"
            style={{ backgroundColor: theme.accent }}
          />

          <p
            className="tabular-nums text-[18px] font-semibold"
            style={{ color: theme.accent }}
          >
            {slide.schoolName ? `${slide.schoolName} · ` : ''}
            {slide.subtitle}
          </p>

          <div className="mt-3">
            {renderEditableTitle(
              slide.title,
              slide.id,
              'text-[48px] font-bold leading-[1.08] tracking-[-0.03em]',
            )}
          </div>

          <div
            className="mt-7 rounded-2xl border px-7 py-5"
            style={{
              backgroundColor: theme.surfaceAlt,
              borderColor: theme.accent,
            }}
          >
            <p
              className="text-[15px] font-semibold"
              style={{ color: theme.accent }}
            >
              Learning Intention
            </p>
            <div className="mt-1.5">
              {renderEditablePrompt(
                slide.learningIntention,
                slide.id,
                `font-semibold leading-snug ${
                  slide.learningIntention.length > 110 ? 'text-[21px]' : 'text-[24px]'
                }`,
                2,
                theme.ink,
              )}
            </div>
          </div>

          <div className="mt-7 flex-1">
            <p
              className="text-[18px] font-bold"
              style={{ color: theme.ink }}
            >
              Success Criteria
            </p>
            <ul className="mt-3.5 space-y-3">
              {slide.successCriteria.map((criterion, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3.5 text-[20px] leading-snug"
                  style={{ color: theme.ink }}
                >
                  <CheckCircle2
                    className="mt-0.5 h-6 w-6 shrink-0"
                    style={{ color: theme.accent }}
                  />
                  <span>{criterion}</span>
                </li>
              ))}
            </ul>
          </div>

          {renderFooter()}
        </div>
      );
    }

    // -----------------------------------------------------------------------
    // SLIDE 2: Warm-Up Starter (2 Support questions)
    // -----------------------------------------------------------------------
    if (slide.kind === 'warmup') {
      const bothRevealed =
        interactive.warmupRevealed[0] && interactive.warmupRevealed[1];
      return (
        <div className="flex h-full w-full flex-col px-14 pt-9 pb-7">
          {renderStandardHeader(
            <button
              type="button"
              onClick={onRevealAllWarmup}
              className="studio-transition inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-[15px] font-semibold"
              style={{
                backgroundColor: bothRevealed ? theme.surface : theme.accent,
                borderColor: bothRevealed ? theme.borderStrong : theme.accent,
                color: bothRevealed ? theme.ink : theme.accentInk,
              }}
            >
              {bothRevealed ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  <span>Hide All Answers</span>
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  <span>Reveal All Answers</span>
                </>
              )}
            </button>,
          )}

          <div className="mt-3.5">
            {renderEditablePrompt(
              slide.prompt,
              slide.id,
              'text-[19px] leading-snug',
              1,
              theme.inkMuted,
            )}
          </div>

          <div className="mt-4 grid min-h-0 flex-1 grid-cols-2 gap-6">
            {slide.questions.map((q, idx) => {
              const revealed = interactive.warmupRevealed[idx as 0 | 1];
              return (
                <article
                  key={q.id}
                  className="flex min-h-0 flex-col justify-between rounded-2xl border p-6"
                  style={{
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                  }}
                >
                  <div className="flex min-h-0 flex-1 flex-col gap-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="tabular-nums text-[16px] font-bold"
                        style={{ color: theme.accent }}
                      >
                        Starter {idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleWarmup(idx as 0 | 1)}
                        className="studio-transition inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[14px] font-semibold"
                        style={{
                          backgroundColor: revealed
                            ? theme.answerBg
                            : theme.bg,
                          borderColor: revealed
                            ? theme.answerBorder
                            : theme.borderStrong,
                          color: revealed ? theme.answerInk : theme.ink,
                        }}
                      >
                        {revealed ? (
                          <>
                            <EyeOff className="h-3.5 w-3.5" />
                            <span>Hide Answer</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5" />
                            <span>Reveal Answer</span>
                          </>
                        )}
                      </button>
                    </div>

                    <p
                      className={`tabular-nums leading-snug font-medium ${
                        q.prompt.length > 165
                          ? 'text-[17px]'
                          : q.prompt.length > 110
                            ? 'text-[19px]'
                            : 'text-[22px]'
                      }`}
                      style={{ color: theme.ink }}
                    >
                      {q.prompt}
                    </p>

                    {q.dhivehiText && (
                      <DhivehiCallout text={q.dhivehiText} theme={theme} />
                    )}

                    {q.visual && (
                      <div className="min-h-0 flex-1">
                        <SlideDiagramPlate
                          question={q}
                          mode={revealed ? 'answer' : 'question'}
                          theme={theme}
                          heightClass={revealed ? 'max-h-[168px]' : 'max-h-[225px]'}
                        />
                      </div>
                    )}
                  </div>

                  {revealed ? (
                    <div
                      data-testid={`warmup-answer-${idx}`}
                      className="mt-4 rounded-xl border px-4 py-3"
                      style={{
                        backgroundColor: theme.answerBg,
                        borderColor: theme.answerBorder,
                      }}
                    >
                      <p
                        className="tabular-nums text-[19px] font-bold leading-snug"
                        style={{ color: theme.answerInk }}
                      >
                        Answer: {q.answer}
                      </p>
                    </div>
                  ) : (
                    <div
                      className="mt-4 rounded-xl border border-dashed px-4 py-3 text-[15px]"
                      style={{
                        borderColor: theme.borderStrong,
                        color: theme.inkMuted,
                      }}
                    >
                      Answer hidden · Click Reveal Answer when pairs are ready
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {renderFooter()}
        </div>
      );
    }

    // -----------------------------------------------------------------------
    // SLIDE 3: Concept & Worked Example ("I Do")
    // -----------------------------------------------------------------------
    if (slide.kind === 'worked-example') {
      const totalSteps = slide.steps.length;
      const revealedCount = interactive.workedStepsRevealed;
      const showFinalAnswer = revealedCount > totalSteps;
      const nextActionLabel =
        revealedCount < totalSteps
          ? `Reveal Step ${revealedCount + 1}`
          : revealedCount === totalSteps
            ? 'Reveal Final Answer'
            : 'All Steps Revealed';

      const hasVisual = Boolean(slide.question.visual);

      return (
        <div className="flex h-full w-full flex-col px-14 pt-9 pb-7">
          {renderStandardHeader(
            <>
              {revealedCount > 0 && (
                <button
                  type="button"
                  onClick={onResetWorkedSteps}
                  className="studio-transition inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[15px] font-medium"
                  style={{
                    backgroundColor: theme.surface,
                    borderColor: theme.borderStrong,
                    color: theme.ink,
                  }}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Reset Steps</span>
                </button>
              )}
              <button
                type="button"
                onClick={onAdvanceWorkedStep}
                disabled={showFinalAnswer}
                className="studio-transition inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[15px] font-semibold disabled:opacity-55"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.accentInk,
                }}
              >
                <StepForward className="h-4 w-4" />
                <span>{nextActionLabel}</span>
              </button>
            </>,
          )}

          {hasVisual ? (
            <div className="mt-5 grid min-h-0 flex-1 grid-cols-12 gap-7">
              {/* Left: Problem Statement + Visual Diagram */}
              <div className="col-span-6 flex min-h-0 flex-col gap-4">
                {renderEditablePrompt(
                  slide.prompt,
                  slide.id,
                  `tabular-nums font-semibold leading-snug ${
                    slide.prompt.length > 190
                      ? 'text-[17px]'
                      : slide.prompt.length > 110
                        ? 'text-[19px]'
                        : 'text-[23px]'
                  }`,
                  2,
                  theme.ink,
                )}
                {slide.question.dhivehiText && (
                  <DhivehiCallout text={slide.question.dhivehiText} theme={theme} />
                )}
                <div className="min-h-0 flex-1">
                  <SlideDiagramPlate
                    question={slide.question}
                    mode={showFinalAnswer ? 'answer' : 'question'}
                    theme={theme}
                    heightClass="h-full max-h-[360px]"
                  />
                </div>
              </div>

              {/* Right: Step-by-step Reveal Panel */}
              <div
                className="col-span-6 flex min-h-0 flex-col justify-between rounded-2xl border p-6"
                style={{
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                }}
              >
                <div className="min-h-0 flex-1 overflow-y-auto">
                  <div className="flex items-center justify-between">
                    <h3
                      className="text-[18px] font-bold"
                      style={{ color: theme.accent }}
                    >
                      Worked Steps
                    </h3>
                    <span
                      className="tabular-nums text-[14px] font-medium"
                      style={{ color: theme.inkMuted }}
                    >
                      {Math.min(revealedCount, totalSteps)} / {totalSteps} steps
                    </span>
                  </div>

                  {revealedCount === 0 ? (
                    <div
                      className="mt-6 rounded-xl border border-dashed px-5 py-7 text-center"
                      style={{ borderColor: theme.borderStrong }}
                    >
                      <p
                        className="text-[19px] font-medium"
                        style={{ color: theme.inkMuted }}
                      >
                        Press Spacebar or click Reveal Step 1 to walk through the solution.
                      </p>
                    </div>
                  ) : (
                    <ol className="mt-4 space-y-3">
                      {slide.steps.slice(0, revealedCount).map((step, idx) => (
                        <li
                          key={idx}
                          data-testid={`worked-step-${idx}`}
                          className="flex items-start gap-3 rounded-xl border px-4 py-3"
                          style={{
                            backgroundColor: theme.bg,
                            borderColor: theme.border,
                          }}
                        >
                          <span
                            className="tabular-nums mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[14px] font-bold"
                            style={{
                              backgroundColor: theme.accent,
                              color: theme.accentInk,
                            }}
                          >
                            {idx + 1}
                          </span>
                          <span
                            className="tabular-nums text-[19px] leading-snug"
                            style={{ color: theme.ink }}
                          >
                            {step}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>

                {showFinalAnswer && (
                  <div
                    data-testid="worked-final-answer"
                    className="mt-4 flex items-center gap-3 rounded-xl border-2 px-5 py-3.5"
                    style={{
                      backgroundColor: theme.answerBg,
                      borderColor: theme.answerBorder,
                    }}
                  >
                    <Check
                      className="h-6 w-6 shrink-0"
                      style={{ color: theme.answerInk }}
                    />
                    <p
                      className="tabular-nums text-[21px] font-bold leading-snug"
                      style={{ color: theme.answerInk }}
                    >
                      Final Answer: {slide.question.answer}
                    </p>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-5 flex min-h-0 flex-1 flex-col gap-5">
              <div
                className="rounded-2xl border px-7 py-5"
                style={{
                  backgroundColor: theme.surfaceAlt,
                  borderColor: theme.border,
                }}
              >
                {renderEditablePrompt(
                  slide.prompt,
                  slide.id,
                  `tabular-nums font-semibold leading-snug ${
                    slide.prompt.length > 190
                      ? 'text-[20px]'
                      : slide.prompt.length > 110
                        ? 'text-[22px]'
                        : 'text-[25px]'
                  }`,
                  2,
                  theme.ink,
                )}
                {slide.question.dhivehiText && (
                  <div className="mt-3">
                    <DhivehiCallout text={slide.question.dhivehiText} theme={theme} />
                  </div>
                )}
              </div>

              <div className="flex min-h-0 flex-1 flex-col justify-between">
                {revealedCount === 0 ? (
                  <div
                    className="flex flex-1 items-center justify-center rounded-2xl border border-dashed p-6"
                    style={{ borderColor: theme.borderStrong }}
                  >
                    <p
                      className="text-[21px] font-medium"
                      style={{ color: theme.inkMuted }}
                    >
                      Press Spacebar or click Reveal Step 1 to model the worked solution.
                    </p>
                  </div>
                ) : (
                  <ol className="space-y-3">
                    {slide.steps.slice(0, revealedCount).map((step, idx) => (
                      <li
                        key={idx}
                        data-testid={`worked-step-${idx}`}
                        className="flex items-start gap-3.5 rounded-xl border px-5 py-3.5"
                        style={{
                          backgroundColor: theme.surface,
                          borderColor: theme.border,
                        }}
                      >
                        <span
                          className="tabular-nums mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[15px] font-bold"
                          style={{
                            backgroundColor: theme.accent,
                            color: theme.accentInk,
                          }}
                        >
                          {idx + 1}
                        </span>
                        <span
                          className="tabular-nums text-[21px] leading-snug"
                          style={{ color: theme.ink }}
                        >
                          {step}
                        </span>
                      </li>
                    ))}
                  </ol>
                )}

                {showFinalAnswer && (
                  <div
                    data-testid="worked-final-answer"
                    className="mt-4 flex items-center gap-3 rounded-xl border-2 px-6 py-4"
                    style={{
                      backgroundColor: theme.answerBg,
                      borderColor: theme.answerBorder,
                    }}
                  >
                    <Check
                      className="h-6 w-6 shrink-0"
                      style={{ color: theme.answerInk }}
                    />
                    <p
                      className="tabular-nums text-[23px] font-bold leading-snug"
                      style={{ color: theme.answerInk }}
                    >
                      Final Answer: {slide.question.answer}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {renderFooter()}
        </div>
      );
    }

    // -----------------------------------------------------------------------
    // SLIDE 4: Guided Practice ("We Do")
    // -----------------------------------------------------------------------
    if (slide.kind === 'guided-practice') {
      const revealed = interactive.guidedRevealed;
      const hasVisual = Boolean(slide.question.visual);

      return (
        <div className="flex h-full w-full flex-col px-14 pt-9 pb-7">
          {renderStandardHeader(
            <>
              <button
                type="button"
                onClick={onRerollGuided}
                className="studio-transition inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-[15px] font-semibold"
                style={{
                  backgroundColor: theme.surface,
                  borderColor: theme.borderStrong,
                  color: theme.ink,
                }}
              >
                <RefreshCw className="h-4 w-4" />
                <span>New Example</span>
              </button>
              <button
                type="button"
                onClick={onToggleGuided}
                className="studio-transition inline-flex items-center gap-2 rounded-xl px-4 py-2 text-[15px] font-semibold"
                style={{
                  backgroundColor: revealed ? theme.answerBg : theme.accent,
                  borderColor: revealed ? theme.answerBorder : theme.accent,
                  color: revealed ? theme.answerInk : theme.accentInk,
                }}
              >
                {revealed ? (
                  <>
                    <EyeOff className="h-4 w-4" />
                    <span>Hide Solution</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" />
                    <span>Reveal Solution</span>
                  </>
                )}
              </button>
            </>,
          )}

          <div className="mt-5 grid min-h-0 flex-1 grid-cols-12 gap-7">
            {/* Left / Main Question */}
            <div
              className={`${
                hasVisual ? 'col-span-6' : 'col-span-7'
              } flex min-h-0 flex-col gap-4`}
            >
              {renderEditablePrompt(
                slide.prompt,
                slide.id,
                `tabular-nums font-semibold leading-snug ${
                  slide.prompt.length > 190
                    ? 'text-[17px]'
                    : slide.prompt.length > 110
                      ? 'text-[19px]'
                      : 'text-[23px]'
                }`,
                2,
                theme.ink,
              )}

              {slide.question.dhivehiText && (
                <DhivehiCallout text={slide.question.dhivehiText} theme={theme} />
              )}

              {hasVisual && (
                <div className="min-h-0 flex-1">
                  <SlideDiagramPlate
                    question={slide.question}
                    mode={revealed ? 'answer' : 'question'}
                    theme={theme}
                    heightClass="h-full max-h-[310px]"
                  />
                </div>
              )}
            </div>

            {/* Right: Collaborative Board Area / Revealed Solution */}
            <div
              className={`${
                hasVisual ? 'col-span-6' : 'col-span-5'
              } flex min-h-0 flex-col justify-between rounded-2xl border p-6`}
              style={{
                backgroundColor: theme.surface,
                borderColor: theme.border,
              }}
            >
              {revealed ? (
                <div className="flex min-h-0 flex-1 flex-col justify-between">
                  <div>
                    <h3
                      className="text-[18px] font-bold"
                      style={{ color: theme.accent }}
                    >
                      Class Solution
                    </h3>
                    <ol className="mt-3.5 space-y-2.5">
                      {slide.steps.slice(0, 4).map((step, idx) => (
                        <li
                          key={idx}
                          className="tabular-nums rounded-xl border px-4 py-2.5 text-[18px] leading-snug"
                          style={{
                            backgroundColor: theme.bg,
                            borderColor: theme.border,
                            color: theme.ink,
                          }}
                        >
                          <span
                            className="mr-2 font-bold"
                            style={{ color: theme.accent }}
                          >
                            {idx + 1}.
                          </span>
                          {step}
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div
                    data-testid="guided-solution-answer"
                    className="mt-4 rounded-xl border-2 px-5 py-3.5"
                    style={{
                      backgroundColor: theme.answerBg,
                      borderColor: theme.answerBorder,
                    }}
                  >
                    <p
                      className="tabular-nums text-[21px] font-bold leading-snug"
                      style={{ color: theme.answerInk }}
                    >
                      Answer: {slide.question.answer}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex flex-1 flex-col justify-center gap-4 px-2">
                  <h3
                    className="text-[22px] font-bold"
                    style={{ color: theme.accent }}
                  >
                    Solve Together on the Board
                  </h3>
                  <ul
                    className="space-y-3 text-[19px] leading-snug"
                    style={{ color: theme.inkMuted }}
                  >
                    <li>1. Ask a student to read the problem and spot key values.</li>
                    <li>2. Build the first step together before writing the rest.</li>
                    <li>3. Click Reveal Solution or press Space to check the class answer.</li>
                  </ul>
                </div>
              )}
            </div>
          </div>

          {/* Phase 2B Interactive Manipulative Slot Bar */}
          {(() => {
            const matchedTool = getManipulativeForOutcome(deck.outcome.code);
            return (
              <div
                data-testid="phase-2b-manipulative-slot"
                className="mt-4 flex shrink-0 items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-[14px]"
                style={{
                  backgroundColor: theme.surface,
                  borderColor: matchedTool ? theme.accent : theme.borderStrong,
                  color: theme.inkMuted,
                }}
              >
                <span
                  className="flex min-w-0 items-center gap-2 font-semibold"
                  style={{ color: theme.ink }}
                >
                  <Blocks
                    className="h-4 w-4 shrink-0"
                    style={{ color: theme.accent }}
                  />
                  <span className="truncate">{slide.manipulativeLabel}</span>
                </span>

                {matchedTool ? (
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenBoardTools?.()}
                      className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-semibold transition-opacity hover:opacity-85"
                      style={{
                        backgroundColor: theme.bg,
                        borderColor: theme.borderStrong,
                        color: theme.ink,
                      }}
                    >
                      <span>Board Tools</span>
                    </button>
                    <button
                      type="button"
                      data-testid="launch-slide-manipulative"
                      onClick={() => onLaunchManipulative?.(matchedTool.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: theme.accent,
                        color: theme.accentInk,
                      }}
                    >
                      <Blocks className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Launch {matchedTool.title}</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    data-testid="open-board-tools-fallback"
                    onClick={() => onOpenBoardTools?.()}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-[13px] font-semibold transition-opacity hover:opacity-85"
                    style={{
                      backgroundColor: theme.bg,
                      borderColor: theme.borderStrong,
                      color: theme.ink,
                    }}
                  >
                    <Blocks
                      className="h-3.5 w-3.5"
                      style={{ color: theme.accent }}
                      aria-hidden="true"
                    />
                    <span>Open Board Tools</span>
                  </button>
                )}
              </div>
            );
          })()}

          {renderFooter()}
        </div>
      );
    }

    // -----------------------------------------------------------------------
    // SLIDE 5: Mini-Whiteboard Challenge ("You Do")
    // -----------------------------------------------------------------------
    if (slide.kind === 'whiteboard-challenge') {
      const tiers: readonly {
        id: DifficultyTier;
        label: string;
        item: QuestionItem;
        cardBg: string;
        accentColor: string;
      }[] = [
        {
          id: 'support',
          label: 'Support',
          item: slide.tiers.support,
          cardBg: theme.tierSupportBg,
          accentColor: theme.tierSupportAccent,
        },
        {
          id: 'core',
          label: 'Core',
          item: slide.tiers.core,
          cardBg: theme.tierCoreBg,
          accentColor: theme.tierCoreAccent,
        },
        {
          id: 'challenge',
          label: 'Challenge',
          item: slide.tiers.challenge,
          cardBg: theme.tierChallengeBg,
          accentColor: theme.tierChallengeAccent,
        },
      ];

      const allRevealed =
        interactive.whiteboardRevealed.support &&
        interactive.whiteboardRevealed.core &&
        interactive.whiteboardRevealed.challenge;

      return (
        <div className="flex h-full w-full flex-col px-14 pt-8 pb-6">
          {renderStandardHeader(
            <button
              type="button"
              onClick={onRevealAllWhiteboard}
              className="studio-transition inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-[15px] font-semibold"
              style={{
                backgroundColor: allRevealed ? theme.surface : theme.accent,
                borderColor: allRevealed ? theme.borderStrong : theme.accent,
                color: allRevealed ? theme.ink : theme.accentInk,
              }}
            >
              {allRevealed ? (
                <>
                  <EyeOff className="h-4 w-4" />
                  <span>Hide All</span>
                </>
              ) : (
                <>
                  <Eye className="h-4 w-4" />
                  <span>Reveal All Answers</span>
                </>
              )}
            </button>,
          )}

          {/* Built-in Classroom Countdown Timer Bar */}
          <div className="mt-3.5 shrink-0">
            <ClassroomTimer variant="slide" theme={theme} defaultMinutes={2} />
          </div>

          {/* 3 Side-by-Side Differentiated Cards */}
          <div className="mt-4 grid min-h-0 flex-1 grid-cols-3 gap-5">
            {tiers.map((tier) => {
              const revealed = interactive.whiteboardRevealed[tier.id];
              return (
                <article
                  key={tier.id}
                  data-testid={`whiteboard-card-${tier.id}`}
                  className="relative flex min-h-0 flex-col justify-between overflow-hidden rounded-2xl border p-5"
                  style={{
                    backgroundColor: tier.cardBg,
                    borderColor: theme.border,
                  }}
                >
                  <span
                    aria-hidden="true"
                    className="absolute top-0 right-0 left-0 h-[5px]"
                    style={{ backgroundColor: tier.accentColor }}
                  />

                  <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden pt-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3
                        className="text-[19px] font-bold"
                        style={{ color: tier.accentColor }}
                      >
                        {tier.label}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onToggleWhiteboardTier(tier.id)}
                        className="studio-transition inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[13px] font-semibold"
                        style={{
                          backgroundColor: revealed
                            ? theme.answerBg
                            : theme.bg,
                          borderColor: revealed
                            ? theme.answerBorder
                            : theme.borderStrong,
                          color: revealed ? theme.answerInk : theme.ink,
                        }}
                      >
                        {revealed ? 'Hide' : 'Reveal'}
                      </button>
                    </div>

                    <p
                      className={`tabular-nums leading-snug font-medium ${
                        tier.item.prompt.length > 155
                          ? 'text-[15px]'
                          : tier.item.prompt.length > 110
                            ? 'text-[16px]'
                            : 'text-[18px]'
                      }`}
                      style={{ color: theme.ink }}
                    >
                      {tier.item.prompt}
                    </p>

                    {tier.item.dhivehiText && (
                      <DhivehiCallout
                        text={tier.item.dhivehiText}
                        theme={theme}
                        compact
                      />
                    )}

                    {tier.item.visual && (
                      <div className="min-h-0 flex-1">
                        <SlideDiagramPlate
                          question={tier.item}
                          mode={revealed ? 'answer' : 'question'}
                          theme={theme}
                          heightClass={revealed ? 'max-h-[120px]' : 'max-h-[168px]'}
                        />
                      </div>
                    )}
                  </div>

                  {revealed && (
                    <div
                      data-testid={`whiteboard-answer-${tier.id}`}
                      className="mt-3 rounded-xl border px-3.5 py-2.5"
                      style={{
                        backgroundColor: theme.answerBg,
                        borderColor: theme.answerBorder,
                      }}
                    >
                      <p
                        className="tabular-nums text-[16px] font-bold leading-snug"
                        style={{ color: theme.answerInk }}
                      >
                        {tier.item.answer}
                      </p>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          {renderFooter()}
        </div>
      );
    }

    // -----------------------------------------------------------------------
    // SLIDE 6: Exit Ticket & NIE Reflection
    // -----------------------------------------------------------------------
    const exitRevealed = interactive.exitRevealed;
    return (
      <div className="flex h-full w-full flex-col px-14 pt-9 pb-7">
        {renderStandardHeader(
          <button
            type="button"
            onClick={onToggleExit}
            className="studio-transition inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-[15px] font-semibold"
            style={{
              backgroundColor: exitRevealed ? theme.answerBg : theme.surface,
              borderColor: exitRevealed
                ? theme.answerBorder
                : theme.borderStrong,
              color: exitRevealed ? theme.answerInk : theme.ink,
            }}
          >
            {exitRevealed ? (
              <>
                <EyeOff className="h-4 w-4" />
                <span>Hide Exit Answer</span>
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" />
                <span>Reveal Exit Answer</span>
              </>
            )}
          </button>,
        )}

        <div className="mt-5 grid min-h-0 flex-1 grid-cols-12 gap-7">
          {/* Left: Quick Exit Ticket */}
          <div
            className="col-span-6 flex min-h-0 flex-col justify-between rounded-2xl border p-6"
            style={{
              backgroundColor: theme.surface,
              borderColor: theme.border,
            }}
          >
            <div className="flex min-h-0 flex-1 flex-col gap-4">
              <h3
                className="text-[20px] font-bold"
                style={{ color: theme.accent }}
              >
                Quick Exit Ticket
              </h3>

              {renderEditablePrompt(
                slide.prompt,
                slide.id,
                `tabular-nums font-medium leading-snug ${
                  slide.prompt.length > 170
                    ? 'text-[18px]'
                    : slide.prompt.length > 110
                      ? 'text-[19px]'
                      : 'text-[22px]'
                }`,
                2,
                theme.ink,
              )}

              {slide.exitQuestion.dhivehiText && (
                <DhivehiCallout
                  text={slide.exitQuestion.dhivehiText}
                  theme={theme}
                />
              )}

              {slide.exitQuestion.visual && (
                <div className="min-h-0 flex-1">
                  <SlideDiagramPlate
                    question={slide.exitQuestion}
                    mode={exitRevealed ? 'answer' : 'question'}
                    theme={theme}
                    heightClass="h-full max-h-[210px]"
                  />
                </div>
              )}
            </div>

            {exitRevealed && (
              <div
                data-testid="exit-ticket-answer"
                className="mt-4 rounded-xl border-2 px-4 py-3"
                style={{
                  backgroundColor: theme.answerBg,
                  borderColor: theme.answerBorder,
                }}
              >
                <p
                  className="tabular-nums text-[19px] font-bold leading-snug"
                  style={{ color: theme.answerInk }}
                >
                  Check: {slide.exitQuestion.answer}
                </p>
              </div>
            )}
          </div>

          {/* Right: NIE Reflection Starters */}
          <div
            className="col-span-6 flex min-h-0 flex-col justify-between rounded-2xl border p-6"
            style={{
              backgroundColor: theme.surfaceAlt,
              borderColor: theme.accent,
            }}
          >
            <div>
              <h3
                className="text-[20px] font-bold"
                style={{ color: theme.accent }}
              >
                NIE Lesson Reflection
              </h3>
              <p
                className="mt-1.5 text-[16px]"
                style={{ color: theme.inkMuted }}
              >
                Choose one starter and share with your partner or write in your notebook:
              </p>

              <div className="mt-5 space-y-4">
                {slide.reflectionStarters.map((starter, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border px-5 py-4"
                    style={{
                      backgroundColor: theme.bg,
                      borderColor: theme.border,
                    }}
                  >
                    <p
                      className="text-[20px] font-medium italic leading-snug"
                      style={{ color: theme.ink }}
                    >
                      &ldquo;{starter}&rdquo;
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <p
              className="mt-4 text-[14px]"
              style={{ color: theme.inkMuted }}
            >
              NIE Key Stage 2 · Mathematical Process Skills Reflection
            </p>
          </div>
        </div>

        {renderFooter()}
      </div>
    );
  };

  return (
    <div
      ref={containerRef}
      className="flex h-full w-full items-center justify-center overflow-hidden"
    >
      <div
        style={{
          width: `${VIRTUAL_SLIDE_W * scale}px`,
          height: `${VIRTUAL_SLIDE_H * scale}px`,
          position: 'relative',
          flexShrink: 0,
        }}
      >
        <section
          aria-label={`Slide ${slide.slideNumber}: ${slide.title}`}
          data-testid="lesson-slide-canvas"
          data-slide-theme={theme.id}
          data-slide-number={slide.slideNumber}
          className="overflow-hidden rounded-xl border shadow-lg"
          style={{
            width: `${VIRTUAL_SLIDE_W}px`,
            height: `${VIRTUAL_SLIDE_H}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            backgroundColor: theme.bg,
            borderColor: theme.border,
            color: theme.ink,
          }}
        >
          {slide.kind !== 'title' && (
            <div
              aria-hidden="true"
              className="h-[6px] w-full shrink-0"
              style={{ backgroundColor: theme.accent }}
            />
          )}
          <div className="h-[calc(100%-6px)] w-full">{renderSlideBody()}</div>
        </section>
      </div>
    </div>
  );
}
