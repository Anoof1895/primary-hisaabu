import {
  Blocks,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  StepForward,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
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
import {
  getSlideFontFamilyCss,
  type SlideFontFamily,
} from '../../engine/teachOptions';
import type { DifficultyTier, QuestionItem } from '../../engine/types';
import { ArabicIndicText } from '../puzzles/MathText';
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
  slideFont?: SlideFontFamily;
  slidePosition?: number;
  slideTotal?: number;
}

/**
 * Subtle coastal wave & architectural grid geometry rendered behind the Slide 1
 * asymmetric left cover spine. Crisp, restrained, zero visual noise.
 */
function CoverGeometricArt({
  stroke,
  accent,
}: {
  stroke: string;
  accent: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 720"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 h-full w-full"
    >
      {/* Delicate architectural grid lines */}
      <g stroke={stroke} strokeWidth="1" opacity="0.55">
        <line x1="56" y1="0" x2="56" y2="720" />
        <line x1="176" y1="0" x2="176" y2="720" />
        <line x1="296" y1="0" x2="296" y2="720" />
        <line x1="0" y1="168" x2="400" y2="168" />
        <line x1="0" y1="496" x2="400" y2="496" />
      </g>
      {/* Subtle Maldivian atoll wave arcs along lower spine */}
      <g fill="none" stroke={stroke} strokeWidth="1.5" opacity="0.75">
        <path d="M -30 570 Q 100 520 215 572 T 430 564" />
        <path d="M -30 608 Q 115 562 230 612 T 430 604" />
        <path d="M -30 646 Q 130 604 245 650 T 430 644" />
      </g>
      {/* Minimal geometric compass arc in upper-right corner of cover panel */}
      <circle
        cx="388"
        cy="64"
        r="112"
        fill="none"
        stroke={stroke}
        strokeWidth="1.25"
        opacity="0.6"
      />
      <circle
        cx="388"
        cy="64"
        r="64"
        fill="none"
        stroke={accent}
        strokeWidth="1.25"
        opacity="0.35"
      />
    </svg>
  );
}

/**
 * Floating light-paper visual plate ensuring monochrome black diagrams, protractors,
 * and grids stay 100% crisp and legible from the back row even on dark themes.
 */
function SlideDiagramPlate({
  question,
  mode,
  theme,
  heightClass,
  paddingClass = 'p-5',
}: {
  question: QuestionItem;
  mode: 'question' | 'answer';
  theme: SlideThemeSpec;
  heightClass: string;
  paddingClass?: string;
}) {
  if (!question.visual) return null;
  return (
    <div
      data-testid="slide-diagram-plate"
      className={`slide-visual-host flex w-full min-h-0 items-center justify-center overflow-hidden rounded-2xl border ${paddingClass} ${heightClass}`}
      style={{
        backgroundColor: theme.diagramBg,
        borderColor: theme.diagramBorder,
        boxShadow: theme.isDark
          ? '0 14px 32px rgba(0, 0, 0, 0.38)'
          : '0 8px 24px rgba(11, 31, 58, 0.06)',
      }}
    >
      <QuestionVisualRenderer
        visual={question.visual}
        mode={mode}
        spacing="spacious"
        fitContainer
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
      className={`w-full border-r-[4px] pr-5 pl-3 ${compact ? 'py-2' : 'py-3'}`}
      style={{
        backgroundColor: theme.surfaceAlt,
        borderColor: theme.accent,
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
  charsPerLine = 40,
}: {
  value: string;
  onChange: (nextValue: string) => void;
  ariaLabel: string;
  className: string;
  color: string;
  minRows: number;
  charsPerLine?: number;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;

    const resize = () => {
      el.style.height = 'auto';
      if (el.scrollHeight > 0) {
        const borderDelta = Math.max(0, el.offsetHeight - el.clientHeight);
        el.style.height = `${el.scrollHeight + borderDelta + 2}px`;
      }
    };

    resize();

    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(resize);
      observer.observe(el);
    }

    let cancelled = false;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!cancelled) resize();
      });
    }

    return () => {
      cancelled = true;
      observer?.disconnect();
    };
  }, [value, className]);

  const fallbackRows = Math.max(
    minRows,
    Math.ceil(value.length / charsPerLine),
  );

  return (
    <textarea
      ref={textareaRef}
      value={value}
      rows={fallbackRows}
      spellCheck={false}
      onChange={(e) => onChange(e.target.value)}
      aria-label={ariaLabel}
      className={`slide-inline-editable shrink-0 w-full resize-none overflow-hidden px-1.5 py-0.5 -ml-1.5 ${className}`}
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
  slideFont = 'ibm-plex',
  slidePosition,
  slideTotal,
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
    color = theme.ink,
    multiline = false,
  ) => {
    if (!editable || !onEditTitle) {
      return (
        <h2 className={className} style={{ color }}>
          <ArabicIndicText text={titleText} />
        </h2>
      );
    }
    if (multiline) {
      return (
        <AutoGrowPromptTextarea
          value={titleText}
          onChange={(nextValue) => onEditTitle(slideId, nextValue)}
          ariaLabel={`Edit slide ${slide.slideNumber} title`}
          className={className}
          color={color}
          minRows={2}
          charsPerLine={18}
        />
      );
    }
    return (
      <input
        type="text"
        value={titleText}
        spellCheck={false}
        onChange={(e) => onEditTitle(slideId, e.target.value)}
        aria-label={`Edit slide ${slide.slideNumber} title`}
        className={`slide-inline-editable w-full px-1.5 py-0.5 -ml-1.5 ${className}`}
        style={{ color }}
      />
    );
  };

  const renderEditablePrompt = (
    promptText: string,
    slideId: LessonSlideId,
    className: string,
    rows = 2,
    color = theme.ink,
    charsPerLine = 42,
  ) => {
    if (!editable || !onEditPrompt) {
      return (
        <p className={`shrink-0 ${className}`} style={{ color }}>
          <ArabicIndicText text={promptText} />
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
        charsPerLine={charsPerLine}
      />
    );
  };

  const renderStandardHeader = (rightSlot?: React.ReactNode) => (
    <div
      className="flex shrink-0 items-end justify-between gap-6 border-b pb-4"
      style={{ borderColor: theme.border }}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2.5 text-[15px] font-semibold tracking-tight">
          <span
            aria-hidden="true"
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: theme.accent }}
          />
          <span style={{ color: theme.accent }}>{slide.phaseLabel}</span>
          <span style={{ color: theme.borderStrong }}>·</span>
          <span className="tabular-nums" style={{ color: theme.inkMuted }}>
            {deck.outcome.code} · Grade {deck.outcome.grade}
          </span>
        </div>
        <div className="mt-1">
          {renderEditableTitle(
            slide.title,
            slide.id,
            'text-[34px] font-bold leading-tight tracking-[-0.025em]',
          )}
        </div>
      </div>
      {rightSlot && (
        <div className="flex shrink-0 items-center gap-2.5">{rightSlot}</div>
      )}
    </div>
  );

  const renderFooter = () => (
    <footer
      className="mt-auto flex shrink-0 items-center justify-end pt-3 text-[13.5px]"
      style={{ color: theme.inkMuted }}
    >
      <span className="tabular-nums font-medium tracking-tight">
        Slide {slidePosition ?? slide.slideNumber} / {slideTotal ?? 6}
      </span>
    </footer>
  );

  const renderSlideBody = () => {
    // -----------------------------------------------------------------------
    // SLIDE 1: Hero Editorial Cover — Asymmetric Split Layout (31% / 69%)
    // -----------------------------------------------------------------------
    if (slide.kind === 'title') {
      return (
        <div className="flex h-full w-full overflow-hidden">
          {/* Left Full-Bleed Editorial Cover Panel (~31%) */}
          <aside
            data-testid="slide-cover-spine"
            className="relative flex w-[400px] shrink-0 flex-col justify-between overflow-hidden px-11 py-12"
            style={{
              backgroundColor: theme.coverBg,
              color: theme.coverInk,
            }}
          >
            <CoverGeometricArt
              stroke={theme.coverPatternStroke}
              accent={theme.coverAccent}
            />

            <div className="relative z-10">
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="inline-block h-[3px] w-7"
                  style={{ backgroundColor: theme.coverAccent }}
                />
                <span
                  className="tabular-nums text-[15px] font-semibold tracking-tight"
                  style={{ color: theme.coverAccent }}
                >
                  Grade {deck.outcome.grade} · {deck.outcome.code}
                </span>
              </div>
              <p
                className="mt-2 text-[15px] font-medium"
                style={{ color: theme.coverInkMuted }}
              >
                {deck.outcome.strandName}
              </p>

              <div className="mt-8">
                {renderEditableTitle(
                  slide.title,
                  slide.id,
                  `font-bold leading-[1.15] tracking-[-0.025em] ${
                    slide.title.length > 36 ? 'text-[34px]' : 'text-[40px]'
                  }`,
                  theme.coverInk,
                  true,
                )}
              </div>
            </div>

            <div
              className="relative z-10 border-t pt-4"
              style={{ borderColor: theme.coverPatternStroke }}
            >
              <p
                className="text-[14px] font-medium"
                style={{ color: theme.coverInkMuted }}
              >
                {slide.schoolName
                  ? `${slide.schoolName} · Key Stage 2 Mathematics`
                  : 'NIE Key Stage 2 Mathematics'}
              </p>
            </div>
          </aside>

          {/* Right Open Editorial Stage (~69%) */}
          <div className="flex min-w-0 flex-1 flex-col px-14 pt-12 pb-7">
            {/* Learning Intention: Accent Left-Rule Editorial Callout (No SaaS Alert Box) */}
            <div
              className="border-l-[4px] pl-6"
              style={{ borderColor: theme.accent }}
            >
              <p
                className="text-[15px] font-semibold tracking-tight"
                style={{ color: theme.accent }}
              >
                Learning Intention
              </p>
              <div className="mt-2">
                {renderEditablePrompt(
                  slide.learningIntention,
                  slide.id,
                  `font-semibold leading-[1.28] tracking-[-0.02em] ${
                    slide.learningIntention.length > 120
                      ? 'text-[22px]'
                      : 'text-[26px]'
                  }`,
                  2,
                  theme.ink,
                  46,
                )}
              </div>
            </div>

            {/* Clean Typographic Rule */}
            <div
              aria-hidden="true"
              className="my-7 h-px w-full shrink-0"
              style={{ backgroundColor: theme.border }}
            />

            {/* Spacious Numbered Success Criteria */}
            <div className="min-h-0 flex-1">
              <p
                className="text-[17px] font-bold tracking-tight"
                style={{ color: theme.ink }}
              >
                Success Criteria
              </p>
              <ol className="mt-4 space-y-3.5">
                {slide.successCriteria.map((criterion, idx) => (
                  <li
                    key={idx}
                    className="flex items-baseline gap-4 text-[19.5px] leading-[1.4]"
                    style={{ color: theme.ink }}
                  >
                    <span
                      className="tabular-nums w-6 shrink-0 text-[18px] font-bold"
                      style={{ color: theme.accent }}
                    >
                      {idx + 1}.
                    </span>
                    <span className="min-w-0 flex-1">
                      <ArabicIndicText text={criterion} />
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            {renderFooter()}
          </div>
        </div>
      );
    }

    // -----------------------------------------------------------------------
    // SLIDE 2: Warm-Up Starter (Two Open Editorial Columns + Vertical Hairline)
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

          <div className="mt-3">
            {renderEditablePrompt(
              slide.prompt,
              slide.id,
              'text-[18px] leading-snug',
              1,
              theme.inkMuted,
              75,
            )}
          </div>

          <div className="mt-5 grid min-h-0 flex-1 grid-cols-2">
            {slide.questions.map((q, idx) => {
              const revealed = interactive.warmupRevealed[idx as 0 | 1];
              return (
                <article
                  key={q.id}
                  className={`flex min-h-0 flex-col justify-between ${
                    idx === 0 ? 'border-r pr-9' : 'pl-9'
                  }`}
                  style={{ borderColor: theme.border }}
                >
                  <div className="flex min-h-0 flex-1 flex-col gap-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="tabular-nums text-[16px] font-bold tracking-tight"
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
                            : theme.surface,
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
                      className={`tabular-nums font-semibold leading-[1.32] tracking-[-0.015em] ${
                        q.prompt.length > 165
                          ? 'text-[18px]'
                          : q.prompt.length > 110
                            ? 'text-[21px]'
                            : 'text-[24px]'
                      }`}
                      style={{ color: theme.ink }}
                    >
                      <ArabicIndicText text={q.prompt} />
                    </p>

                    {q.dhivehiText && (
                      <DhivehiCallout text={q.dhivehiText} theme={theme} />
                    )}

                    {q.visual && (
                      <div className="flex min-h-0 flex-1 w-full">
                        <SlideDiagramPlate
                          question={q}
                          mode={revealed ? 'answer' : 'question'}
                          theme={theme}
                          heightClass={
                            revealed
                              ? 'h-full max-h-[185px]'
                              : 'h-full max-h-[245px]'
                          }
                          paddingClass="p-3.5"
                        />
                      </div>
                    )}
                  </div>

                  {revealed ? (
                    <div
                      data-testid={`warmup-answer-${idx}`}
                      className="mt-5 border-l-[4px] px-5 py-3.5"
                      style={{
                        backgroundColor: theme.answerBg,
                        borderColor: theme.answerBorder,
                      }}
                    >
                      <p
                        className="tabular-nums text-[20px] font-bold leading-snug"
                        style={{ color: theme.answerInk }}
                      >
                        Answer: <ArabicIndicText text={q.answer} />
                      </p>
                    </div>
                  ) : (
                    <p
                      className="mt-5 border-t pt-3 text-[14.5px]"
                      style={{
                        borderColor: theme.border,
                        color: theme.inkMuted,
                      }}
                    >
                      Answer hidden · Click Reveal Answer when pairs are ready
                    </p>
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
    // SLIDE 3: Concept & Worked Example ("I Do") — Open Editorial Hierarchy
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
            <div className="mt-6 grid min-h-0 flex-1 grid-cols-12 gap-9">
              {/* Left: Open Editorial Prompt + Step-by-Step Working */}
              <div className="col-span-6 flex min-h-0 flex-col justify-between gap-4">
                <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                  {renderEditablePrompt(
                    slide.prompt,
                    slide.id,
                    `tabular-nums font-bold leading-[1.28] tracking-[-0.02em] ${
                      slide.prompt.length > 180
                        ? 'text-[19px]'
                        : slide.prompt.length > 110
                          ? 'text-[22px]'
                          : 'text-[26px]'
                    }`,
                    2,
                    theme.ink,
                    38,
                  )}

                  {slide.question.dhivehiText && (
                    <div className="mt-3">
                      <DhivehiCallout
                        text={slide.question.dhivehiText}
                        theme={theme}
                      />
                    </div>
                  )}

                  <div
                    className="mt-5 border-t pt-4"
                    style={{ borderColor: theme.border }}
                  >
                    <div className="flex items-center justify-between">
                      <h3
                        className="text-[16px] font-bold tracking-tight"
                        style={{ color: theme.accent }}
                      >
                        Worked Steps
                      </h3>
                      <span
                        className="tabular-nums text-[14px] font-medium"
                        style={{ color: theme.inkMuted }}
                      >
                        {Math.min(revealedCount, totalSteps)} / {totalSteps}{' '}
                        steps
                      </span>
                    </div>

                    {revealedCount === 0 ? (
                      <p
                        className="mt-4 text-[18px] leading-relaxed"
                        style={{ color: theme.inkMuted }}
                      >
                        Press Spacebar or click Reveal Step 1 to walk through
                        the solution together.
                      </p>
                    ) : (
                      <ol className="mt-3 divide-y" style={{ borderColor: theme.border }}>
                        {slide.steps.slice(0, revealedCount).map((step, idx) => (
                          <li
                            key={idx}
                            data-testid={`worked-step-${idx}`}
                            className="flex items-baseline gap-3.5 py-2.5"
                            style={{ borderColor: theme.border }}
                          >
                            <span
                              className="tabular-nums w-6 shrink-0 text-[16px] font-bold"
                              style={{ color: theme.accent }}
                            >
                              {idx + 1}.
                            </span>
                            <span
                              className="tabular-nums text-[18.5px] leading-snug"
                              style={{ color: theme.ink }}
                            >
                              <ArabicIndicText text={step} />
                            </span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </div>

                {showFinalAnswer && (
                  <div
                    data-testid="worked-final-answer"
                    className="flex items-center gap-3 border-l-[5px] px-5 py-3.5"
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
                      Final Answer: <ArabicIndicText text={slide.question.answer} />
                    </p>
                  </div>
                )}
              </div>

              {/* Right: Elevated Floating Light-Paper Visual Frame */}
              <div className="col-span-6 flex min-h-0 items-center justify-center">
                <SlideDiagramPlate
                  question={slide.question}
                  mode={showFinalAnswer ? 'answer' : 'question'}
                  theme={theme}
                  heightClass="h-full max-h-[450px]"
                  paddingClass="p-6"
                />
              </div>
            </div>
          ) : (
            /* Open Typographic Text-Forward Layout (Zero Gray Box Around Prompt!) */
            <div className="mt-7 flex min-h-0 flex-1 flex-col justify-between">
              <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                <div
                  className="border-l-[4px] pl-6"
                  style={{ borderColor: theme.accent }}
                >
                  {renderEditablePrompt(
                    slide.prompt,
                    slide.id,
                    `tabular-nums font-bold leading-[1.24] tracking-[-0.025em] ${
                      slide.prompt.length > 180
                        ? 'text-[23px]'
                        : slide.prompt.length > 100
                          ? 'text-[27px]'
                          : 'text-[32px]'
                    }`,
                    2,
                    theme.ink,
                    58,
                  )}
                </div>

                {slide.question.dhivehiText && (
                  <div className="mt-4">
                    <DhivehiCallout
                      text={slide.question.dhivehiText}
                      theme={theme}
                    />
                  </div>
                )}

                <div
                  className="mt-7 border-t pt-5"
                  style={{ borderColor: theme.border }}
                >
                  {revealedCount === 0 ? (
                    <p
                      className="text-[20px] leading-relaxed"
                      style={{ color: theme.inkMuted }}
                    >
                      Press Spacebar or click Reveal Step 1 to model the worked
                      solution step by step.
                    </p>
                  ) : (
                    <ol className="divide-y" style={{ borderColor: theme.border }}>
                      {slide.steps.slice(0, revealedCount).map((step, idx) => (
                        <li
                          key={idx}
                          data-testid={`worked-step-${idx}`}
                          className="flex items-baseline gap-4 py-3"
                          style={{ borderColor: theme.border }}
                        >
                          <span
                            className="tabular-nums w-7 shrink-0 text-[18px] font-bold"
                            style={{ color: theme.accent }}
                          >
                            {idx + 1}.
                          </span>
                          <span
                            className="tabular-nums text-[21px] leading-snug"
                            style={{ color: theme.ink }}
                          >
                            <ArabicIndicText text={step} />
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>

              {showFinalAnswer && (
                <div
                  data-testid="worked-final-answer"
                  className="mt-5 flex items-center gap-3 border-l-[5px] px-6 py-4"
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
                    className="tabular-nums text-[24px] font-bold leading-snug"
                    style={{ color: theme.answerInk }}
                  >
                    Final Answer: <ArabicIndicText text={slide.question.answer} />
                  </p>
                </div>
              )}
            </div>
          )}

          {renderFooter()}
        </div>
      );
    }

    // -----------------------------------------------------------------------
    // SLIDE 4: Guided Practice ("We Do") — Open Editorial Split + Compact Lab Strip
    // -----------------------------------------------------------------------
    if (slide.kind === 'guided-practice') {
      const revealed = interactive.guidedRevealed;
      const hasVisual = Boolean(slide.question.visual);

      return (
        <div className="flex h-full w-full flex-col px-14 pt-9 pb-6">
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

          {hasVisual ? (
            <div className="mt-5 grid min-h-0 flex-1 grid-cols-12 gap-9">
              {/* Left: Open Question + Class Solution */}
              <div className="col-span-6 flex min-h-0 flex-col justify-between gap-4">
                <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                  {renderEditablePrompt(
                    slide.prompt,
                    slide.id,
                    `tabular-nums font-bold leading-[1.28] tracking-[-0.02em] ${
                      slide.prompt.length > 180
                        ? 'text-[18px]'
                        : slide.prompt.length > 110
                          ? 'text-[21px]'
                          : 'text-[25px]'
                    }`,
                    2,
                    theme.ink,
                    38,
                  )}

                  {slide.question.dhivehiText && (
                    <div className="mt-3">
                      <DhivehiCallout
                        text={slide.question.dhivehiText}
                        theme={theme}
                      />
                    </div>
                  )}

                  <div
                    className="mt-4 border-t pt-4"
                    style={{ borderColor: theme.border }}
                  >
                    {revealed ? (
                      <>
                        <h3
                          className="text-[16px] font-bold tracking-tight"
                          style={{ color: theme.accent }}
                        >
                          Class Solution
                        </h3>
                        <ol className="mt-2.5 divide-y" style={{ borderColor: theme.border }}>
                          {slide.steps.slice(0, 4).map((step, idx) => (
                            <li
                              key={idx}
                              className="tabular-nums flex items-baseline gap-3 py-2 text-[17.5px] leading-snug"
                              style={{
                                borderColor: theme.border,
                                color: theme.ink,
                              }}
                            >
                              <span
                                className="w-5 shrink-0 font-bold"
                                style={{ color: theme.accent }}
                              >
                                {idx + 1}.
                              </span>
                              <span>
                                <ArabicIndicText text={step} />
                              </span>
                            </li>
                          ))}
                        </ol>
                      </>
                    ) : (
                      <div className="space-y-2.5">
                        <h3
                          className="text-[17px] font-bold"
                          style={{ color: theme.accent }}
                        >
                          Solve Together on the Board
                        </h3>
                        <ul
                          className="space-y-2 text-[17px] leading-snug"
                          style={{ color: theme.inkMuted }}
                        >
                          <li>1. Ask a student to read the problem and spot key values.</li>
                          <li>2. Build the first step together before writing the rest.</li>
                          <li>3. Press Space or click Reveal Solution to check.</li>
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                {revealed && (
                  <div
                    data-testid="guided-solution-answer"
                    className="border-l-[5px] px-5 py-3"
                    style={{
                      backgroundColor: theme.answerBg,
                      borderColor: theme.answerBorder,
                    }}
                  >
                    <p
                      className="tabular-nums text-[20px] font-bold leading-snug"
                      style={{ color: theme.answerInk }}
                    >
                      Answer: <ArabicIndicText text={slide.question.answer} />
                    </p>
                  </div>
                )}
              </div>

              {/* Right: Elevated Floating Visual Frame */}
              <div className="col-span-6 flex min-h-0 items-center justify-center">
                <SlideDiagramPlate
                  question={slide.question}
                  mode={revealed ? 'answer' : 'question'}
                  theme={theme}
                  heightClass="h-full max-h-[395px]"
                  paddingClass="p-5"
                />
              </div>
            </div>
          ) : (
            <div className="mt-6 grid min-h-0 flex-1 grid-cols-12 gap-9">
              {/* Left: Generous Open Display Prompt */}
              <div
                className="col-span-7 flex min-h-0 flex-col justify-center border-r pr-8"
                style={{ borderColor: theme.border }}
              >
                <div className="flex min-h-0 flex-col gap-4 overflow-y-auto pr-1">
                  <div
                    className="border-l-[4px] pl-6"
                    style={{ borderColor: theme.accent }}
                  >
                    {renderEditablePrompt(
                      slide.prompt,
                      slide.id,
                      `tabular-nums font-bold leading-[1.25] tracking-[-0.025em] ${
                        slide.prompt.length > 180
                          ? 'text-[22px]'
                          : slide.prompt.length > 100
                            ? 'text-[26px]'
                            : 'text-[31px]'
                      }`,
                      2,
                      theme.ink,
                      40,
                    )}
                  </div>

                  {slide.question.dhivehiText && (
                    <DhivehiCallout
                      text={slide.question.dhivehiText}
                      theme={theme}
                    />
                  )}
                </div>
              </div>

              {/* Right: Open Class Solution / Discussion Guide */}
              <div className="col-span-5 flex min-h-0 flex-col justify-between py-2">
                {revealed ? (
                  <>
                    <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                      <h3
                        className="text-[17px] font-bold tracking-tight"
                        style={{ color: theme.accent }}
                      >
                        Class Solution
                      </h3>
                      <ol className="mt-3 divide-y" style={{ borderColor: theme.border }}>
                        {slide.steps.slice(0, 4).map((step, idx) => (
                          <li
                            key={idx}
                            className="tabular-nums flex items-baseline gap-3 py-2.5 text-[18px] leading-snug"
                            style={{
                              borderColor: theme.border,
                              color: theme.ink,
                            }}
                          >
                            <span
                              className="w-5 shrink-0 font-bold"
                              style={{ color: theme.accent }}
                            >
                              {idx + 1}.
                            </span>
                            <span>
                              <ArabicIndicText text={step} />
                            </span>
                          </li>
                        ))}
                      </ol>
                    </div>

                    <div
                      data-testid="guided-solution-answer"
                      className="mt-4 border-l-[5px] px-5 py-3.5"
                      style={{
                        backgroundColor: theme.answerBg,
                        borderColor: theme.answerBorder,
                      }}
                    >
                      <p
                        className="tabular-nums text-[21px] font-bold leading-snug"
                        style={{ color: theme.answerInk }}
                      >
                        Answer: <ArabicIndicText text={slide.question.answer} />
                      </p>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-1 flex-col justify-center gap-4">
                    <h3
                      className="text-[20px] font-bold tracking-tight"
                      style={{ color: theme.accent }}
                    >
                      Solve Together on the Board
                    </h3>
                    <ul
                      className="space-y-3 text-[18px] leading-snug"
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
          )}

          {/* Sleek Hairline Interactive Manipulative Bar */}
          {(() => {
            const matchedTool = getManipulativeForOutcome(deck.outcome.code);
            return (
              <div
                data-testid="phase-2b-manipulative-slot"
                className="mt-4 flex shrink-0 items-center justify-between gap-3 border-t pt-3 text-[14px]"
                style={{
                  borderColor: theme.border,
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
                        backgroundColor: theme.surface,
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
                      backgroundColor: theme.surface,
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
    // SLIDE 5: Mini-Whiteboard Challenge ("You Do") — 3 Refined Tinted Editorial Columns
    // -----------------------------------------------------------------------
    if (slide.kind === 'whiteboard-challenge') {
      const tiers: readonly {
        id: DifficultyTier;
        tierNumber: 1 | 2 | 3;
        label: string;
        item: QuestionItem;
        cardBg: string;
        accentColor: string;
      }[] = [
        {
          id: 'support',
          tierNumber: 1,
          label: 'Support',
          item: slide.tiers.support,
          cardBg: theme.tierSupportBg,
          accentColor: theme.tierSupportAccent,
        },
        {
          id: 'core',
          tierNumber: 2,
          label: 'Core',
          item: slide.tiers.core,
          cardBg: theme.tierCoreBg,
          accentColor: theme.tierCoreAccent,
        },
        {
          id: 'challenge',
          tierNumber: 3,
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

          {/* 3 Cleanly Spaced Tinted Editorial Columns (No Generic Bootstrap Top Borders) */}
          <div className="mt-5 grid min-h-0 flex-1 grid-cols-3 gap-6">
            {tiers.map((tier) => {
              const revealed = interactive.whiteboardRevealed[tier.id];
              return (
                <article
                  key={tier.id}
                  data-testid={`whiteboard-card-${tier.id}`}
                  className="flex min-h-0 flex-col justify-between rounded-2xl px-6 py-5"
                  style={{
                    backgroundColor: tier.cardBg,
                  }}
                >
                  <div className="flex min-h-0 flex-1 flex-col gap-3.5 overflow-hidden">
                    <div
                      className="flex items-center justify-between gap-2 border-b pb-3"
                      style={{ borderColor: theme.border }}
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="tabular-nums flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[14px] font-bold"
                          style={{
                            backgroundColor: tier.accentColor,
                            color: theme.isDark ? '#0B1612' : '#FFFFFF',
                          }}
                        >
                          {tier.tierNumber}
                        </span>
                        <h3
                          className="text-[19px] font-bold tracking-tight"
                          style={{ color: tier.accentColor }}
                        >
                          {tier.label}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleWhiteboardTier(tier.id)}
                        className="studio-transition inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[13px] font-semibold"
                        style={{
                          backgroundColor: revealed ? theme.answerBg : theme.bg,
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
                      className={`tabular-nums leading-[1.35] font-medium ${
                        tier.item.prompt.length > 155
                          ? 'text-[16px]'
                          : tier.item.prompt.length > 110
                            ? 'text-[17.5px]'
                            : 'text-[19.5px]'
                      }`}
                      style={{ color: theme.ink }}
                    >
                      <ArabicIndicText text={tier.item.prompt} />
                    </p>

                    {tier.item.dhivehiText && (
                      <DhivehiCallout
                        text={tier.item.dhivehiText}
                        theme={theme}
                        compact
                      />
                    )}

                    {tier.item.visual && (
                      <div className="flex min-h-0 flex-1 w-full">
                        <SlideDiagramPlate
                          question={tier.item}
                          mode={revealed ? 'answer' : 'question'}
                          theme={theme}
                          heightClass={
                            revealed
                              ? 'h-full max-h-[138px]'
                              : 'h-full max-h-[192px]'
                          }
                          paddingClass="p-2.5"
                        />
                      </div>
                    )}
                  </div>

                  {revealed && (
                    <div
                      data-testid={`whiteboard-answer-${tier.id}`}
                      className="mt-3.5 border-l-[4px] px-4 py-2.5"
                      style={{
                        backgroundColor: theme.answerBg,
                        borderColor: theme.answerBorder,
                      }}
                    >
                      <p
                        className="tabular-nums text-[17px] font-bold leading-snug"
                        style={{ color: theme.answerInk }}
                      >
                        <ArabicIndicText text={tier.item.answer} />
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
    // SLIDE 6: Exit Ticket & NIE Reflection — Open Asymmetric Split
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

        <div className="mt-6 grid min-h-0 flex-1 grid-cols-12 gap-9">
          {/* Left: Open Editorial Exit Ticket */}
          <div className="col-span-6 flex min-h-0 flex-col justify-between py-1">
            <div className="flex min-h-0 flex-1 flex-col gap-4">
              <h3
                className="text-[17px] font-bold tracking-tight"
                style={{ color: theme.accent }}
              >
                Quick Exit Ticket
              </h3>

              {renderEditablePrompt(
                slide.prompt,
                slide.id,
                `tabular-nums font-semibold leading-[1.3] tracking-[-0.02em] ${
                  slide.prompt.length > 170
                    ? 'text-[19px]'
                    : slide.prompt.length > 110
                      ? 'text-[22px]'
                      : 'text-[25px]'
                }`,
                2,
                theme.ink,
                38,
              )}

              {slide.exitQuestion.dhivehiText && (
                <DhivehiCallout
                  text={slide.exitQuestion.dhivehiText}
                  theme={theme}
                />
              )}

              {slide.exitQuestion.visual && (
                <div className="flex min-h-0 flex-1 w-full">
                  <SlideDiagramPlate
                    question={slide.exitQuestion}
                    mode={exitRevealed ? 'answer' : 'question'}
                    theme={theme}
                    heightClass="h-full max-h-[225px]"
                    paddingClass="p-3.5"
                  />
                </div>
              )}
            </div>

            {exitRevealed && (
              <div
                data-testid="exit-ticket-answer"
                className="mt-4 border-l-[5px] px-5 py-3.5"
                style={{
                  backgroundColor: theme.answerBg,
                  borderColor: theme.answerBorder,
                }}
              >
                <p
                  className="tabular-nums text-[20px] font-bold leading-snug"
                  style={{ color: theme.answerInk }}
                >
                  Check: <ArabicIndicText text={slide.exitQuestion.answer} />
                </p>
              </div>
            )}
          </div>

          {/* Right: Softly Tinted Reflection Column (No Nested Card Cages) */}
          <div
            className="col-span-6 flex min-h-0 flex-col justify-between rounded-2xl px-8 py-7"
            style={{
              backgroundColor: theme.surface,
            }}
          >
            <div>
              <h3
                className="text-[18px] font-bold tracking-tight"
                style={{ color: theme.accent }}
              >
                NIE Lesson Reflection
              </h3>
              <p
                className="mt-1.5 text-[15.5px]"
                style={{ color: theme.inkMuted }}
              >
                Choose one starter to share with your partner or write in your
                notebook:
              </p>

              <div className="mt-6 space-y-5">
                {slide.reflectionStarters.map((starter, idx) => (
                  <div
                    key={idx}
                    className="border-l-[3px] pl-5 py-1"
                    style={{ borderColor: theme.accent }}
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
              className="mt-5 border-t pt-3.5 text-[13.5px]"
              style={{
                borderColor: theme.border,
                color: theme.inkMuted,
              }}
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
          data-slide-font={slideFont}
          data-slide-number={slidePosition ?? slide.slideNumber}
          className="overflow-hidden rounded-xl border shadow-lg"
          style={{
            width: `${VIRTUAL_SLIDE_W}px`,
            height: `${VIRTUAL_SLIDE_H}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            backgroundColor: theme.bg,
            borderColor: theme.border,
            color: theme.ink,
            fontFamily: getSlideFontFamilyCss(slideFont),
          }}
        >
          <div className="h-full w-full">{renderSlideBody()}</div>
        </section>
      </div>
    </div>
  );
}
