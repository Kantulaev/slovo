import confetti from 'canvas-confetti';

const SANCTUARY_COLORS = ['#2D6A4F', '#49A078', '#D98A2B', '#F2B84B', '#E7A645', '#FAF0D7'];

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return true;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Celebratory dual-cannon confetti burst on lesson completion (144fps-safe & reduced-motion aware).
 */
export function fireLessonConfetti(): void {
  if (prefersReducedMotion()) return;
  try {
    confetti({
      particleCount: 44,
      angle: 60,
      spread: 58,
      origin: {x: 0.14, y: 0.68},
      colors: SANCTUARY_COLORS,
      ticks: 160,
      scalar: 0.95,
      disableForReducedMotion: true,
    });
    confetti({
      particleCount: 44,
      angle: 120,
      spread: 58,
      origin: {x: 0.86, y: 0.68},
      colors: SANCTUARY_COLORS,
      ticks: 160,
      scalar: 0.95,
      disableForReducedMotion: true,
    });
  } catch {
    // Graceful no-op if canvas is unavailable
  }
}

/**
 * Warm golden shimmer burst when opening Blessing Chests or Milestone Chests.
 */
export function fireChestConfetti(): void {
  if (prefersReducedMotion()) return;
  try {
    confetti({
      particleCount: 55,
      spread: 74,
      startVelocity: 32,
      origin: {x: 0.5, y: 0.56},
      colors: ['#D98A2B', '#F2B84B', '#FFE49E', '#2D6A4F', '#63C598'],
      ticks: 150,
      scalar: 0.92,
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore
  }
}

/**
 * Subtle compact sparkle pop when solving a Russian Breakthrough quick check.
 */
export function fireBreakthroughSpark(): void {
  if (prefersReducedMotion()) return;
  try {
    confetti({
      particleCount: 22,
      spread: 46,
      startVelocity: 24,
      origin: {x: 0.5, y: 0.62},
      colors: ['#2D6A4F', '#63C598', '#F2B84B'],
      ticks: 110,
      scalar: 0.78,
      disableForReducedMotion: true,
    });
  } catch {
    // Ignore
  }
}
