/** The levels the server registers. The client only lists them; what they do is the server's. */
export const LEVELS = ['EASY', 'MEDIUM', 'HARD'] as const;

export type Level = (typeof LEVELS)[number];
