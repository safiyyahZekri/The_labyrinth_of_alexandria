/**
 * The story's clock: the intro leaves the hero at the basement door at 23:43, and the game's own
 * clock (the time played) runs on from there. The deadline is 23:59.
 */
const START_SECONDS = 23 * 3600 + 43 * 60;
const MIDNIGHT = 24 * 3600;

/** When he hands the project in, after playing for this long. */
export interface SubmissionTime {
  /** The time on the office's stamp, as HH:MM, or 23:59:59 when he was too slow. */
  readonly time: string;
  /** He took past midnight: the story lets him in at the very last second (the TA blinked). */
  readonly late: boolean;
}

export function submissionTime(elapsedMillis: number): SubmissionTime {
  const at = START_SECONDS + Math.floor(Math.max(0, elapsedMillis) / 1000);
  if (at >= MIDNIGHT) {
    return { time: '23:59:59', late: true };
  }
  const hours = Math.floor(at / 3600);
  const minutes = Math.floor((at % 3600) / 60);
  return { time: `${hours}:${String(minutes).padStart(2, '0')}`, late: false };
}
