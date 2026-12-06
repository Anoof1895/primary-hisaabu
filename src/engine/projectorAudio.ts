/**
 * Lightweight, zero-dependency Web Audio API chime synthesizer for the
 * 1-Computer Whole-Class Projector Quiz Show.
 *
 * Classroom-safe design:
 * - Always gated by an explicit `enabled` flag (OFF / muted by default).
 * - Uses gentle sine/triangle envelopes at low gain so classroom speakers
 *   are never startled.
 * - Fully safe in SSR / jsdom / locked-audio environments (never throws).
 */

export type QuizChimeKind =
  | 'clue'
  | 'reveal'
  | 'score'
  | 'timer-done'
  | 'podium';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {
        // Ignore autoplay policy restrictions cleanly
      });
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function scheduleTone(
  ctx: AudioContext,
  freqHz: number,
  startOffsetSec: number,
  durationSec: number,
  peakGain = 0.08,
  type: OscillatorType = 'sine',
): void {
  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freqHz, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

/**
 * Plays a gentle classroom chime if and only if `enabled === true`.
 */
export function playQuizChime(kind: QuizChimeKind, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (kind) {
      case 'clue':
        scheduleTone(ctx, 523.25, 0, 0.16, 0.065, 'triangle'); // C5
        break;
      case 'reveal':
        scheduleTone(ctx, 523.25, 0, 0.16, 0.07, 'sine'); // C5
        scheduleTone(ctx, 659.25, 0.09, 0.24, 0.075, 'sine'); // E5
        break;
      case 'score':
        scheduleTone(ctx, 587.33, 0, 0.11, 0.065, 'triangle'); // D5
        scheduleTone(ctx, 880.0, 0.08, 0.18, 0.07, 'triangle'); // A5
        break;
      case 'timer-done':
        scheduleTone(ctx, 659.25, 0, 0.18, 0.08, 'sine'); // E5
        scheduleTone(ctx, 523.25, 0.19, 0.18, 0.08, 'sine'); // C5
        scheduleTone(ctx, 659.25, 0.38, 0.3, 0.08, 'sine'); // E5
        break;
      case 'podium':
        scheduleTone(ctx, 523.25, 0, 0.16, 0.07, 'triangle'); // C5
        scheduleTone(ctx, 659.25, 0.11, 0.16, 0.07, 'triangle'); // E5
        scheduleTone(ctx, 783.99, 0.22, 0.18, 0.075, 'triangle'); // G5
        scheduleTone(ctx, 1046.5, 0.34, 0.34, 0.08, 'triangle'); // C6
        break;
    }
  } catch {
    // Never interrupt classroom flow if audio scheduling fails
  }
}
