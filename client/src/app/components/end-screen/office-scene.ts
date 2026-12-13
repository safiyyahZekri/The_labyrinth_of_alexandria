import { drawText, textWidth } from '../intro/pixel-font';

/**
 * The win's last scene, as pixel art in the intro's style: the Submission Office at the bottom of
 * the basement. A stone wall with the office's sign, a notice that it closes at 23:59 and a clock
 * showing the time he made it in; a counter with the submissions tray, under a green desk lamp. His
 * project slides into the tray, and the office's stamp comes down on it: RECEIVED, and the time.
 *
 * Drawn on a small canvas (OFFICE_WIDTH x OFFICE_HEIGHT) that the page scales up with square
 * pixels. officeFrame says where everything is at a moment; drawOffice draws that moment.
 */

export const OFFICE_WIDTH = 480;
export const OFFICE_HEIGHT = 270;

/** The project sliding into the tray, then the stamp coming down on it, in ms from the scene's start. */
export const FOLDER_IN_MILLIS = 900;
export const STAMP_FROM = 1_100;
/** When the stamp lands: the thump, and the music. */
export const STAMP_AT = 1_400;
export const STAMP_UP_FROM = 1_600;
export const STAMP_UP_MILLIS = 350;

/** Where the project lies once it is in the tray: on top of the others, sticking up so its stamp shows. */
const FOLDER = { x: 176, y: 96, w: 128, h: 54 } as const;
/** How far below its place the project starts (off the bottom of the picture). */
const FOLDER_FROM = OFFICE_HEIGHT + 10;
/** The stamp's base, where it presses on the project. */
const STAMP_DOWN_Y = FOLDER.y - 6;
const STAMP_UP_Y = -70;

/** One moment of the scene. */
export interface OfficeFrame {
  /** The top of the project, in canvas pixels. */
  readonly folderY: number;
  /** The bottom of the stamp's base, or null once it is gone. */
  readonly stampY: number | null;
  /** The project has been stamped. */
  readonly stamped: boolean;
  /** The time on the clock and on the stamp's mark. */
  readonly time: string;
  /** A running clock in milliseconds, for the lamp's flicker. */
  readonly now: number;
}

/** The scene at `millis` from its start, the time being when he handed the project in. */
export function officeFrame(millis: number, now: number, time: string): OfficeFrame {
  const slide = easeOut(clamp(millis / FOLDER_IN_MILLIS));
  const folderY = Math.round(FOLDER_FROM + (FOLDER.y - FOLDER_FROM) * slide);
  let stampY: number | null = null;
  if (millis >= STAMP_FROM && millis < STAMP_UP_FROM + STAMP_UP_MILLIS) {
    const down = easeIn(clamp((millis - STAMP_FROM) / (STAMP_AT - STAMP_FROM)));
    const up = easeOut(clamp((millis - STAMP_UP_FROM) / STAMP_UP_MILLIS));
    const y = millis < STAMP_UP_FROM ? STAMP_UP_Y + (STAMP_DOWN_Y - STAMP_UP_Y) * down : STAMP_DOWN_Y + (STAMP_UP_Y - STAMP_DOWN_Y) * up;
    stampY = Math.round(y);
  }
  return { folderY, stampY, stamped: millis >= STAMP_AT, time, now };
}

/** Draws the scene; `shade` is a second canvas's context of the same size, for the dark. */
export function drawOffice(ctx: CanvasRenderingContext2D, shade: CanvasRenderingContext2D, frame: OfficeFrame): void {
  ctx.globalCompositeOperation = 'source-over';
  drawWall(ctx);
  drawCounter(ctx);
  drawTray(ctx, 'back');
  drawFolder(ctx, frame);
  drawTray(ctx, 'front');
  drawLamp(ctx);
  drawDarkness(ctx, shade);
  drawGlowing(ctx, frame);
  if (frame.stampY !== null) {
    drawStamp(ctx, frame.stampY);
  }
}

// ---------- The wall ----------

function drawWall(ctx: CanvasRenderingContext2D): void {
  rect(ctx, '#34313d', 0, 0, OFFICE_WIDTH, 150);
  // Stone blocks, each row offset from the last.
  for (let row = 0; row * 14 < 150; row++) {
    const y = row * 14;
    rect(ctx, '#27252f', 0, y, OFFICE_WIDTH, 1);
    for (let x = row % 2 ? 12 : 30; x < OFFICE_WIDTH; x += 36) {
      rect(ctx, '#27252f', x, y, 1, 14);
    }
  }
  // The office's sign.
  const sign = 'Submission Office · B-3';
  const signW = textWidth(sign, 2) + 16;
  const signX = Math.round((OFFICE_WIDTH - signW) / 2);
  rect(ctx, '#1a120c', signX - 2, 10, signW + 4, 24);
  rect(ctx, '#4a2f1c', signX, 12, signW, 20);
  drawText(ctx, sign, signX + 8, 17, '#e6c86e', 2);
  // The notice taped to the wall.
  rect(ctx, '#e9e4d6', 36, 50, 92, 40);
  rect(ctx, '#c9c2b0', 36, 88, 92, 2);
  rect(ctx, '#d8cf9a', 76, 47, 12, 5);
  drawText(ctx, 'Closes at', 46, 56, '#3a3a3a');
  drawText(ctx, '23:59', 46, 66, '#c62828', 2);
  drawText(ctx, 'No exceptions', 46, 80, '#3a3a3a');
  // The clock's case (its digits glow, later).
  rect(ctx, '#141218', 352, 46, 96, 34);
  rect(ctx, '#2a2731', 352, 46, 96, 2);
  rect(ctx, '#0b0a0e', 357, 51, 86, 24);
}

// ---------- The counter, the tray, the project ----------

function drawCounter(ctx: CanvasRenderingContext2D): void {
  rect(ctx, '#7a5233', 0, 150, OFFICE_WIDTH, 16);
  rect(ctx, '#946640', 0, 150, OFFICE_WIDTH, 2);
  rect(ctx, '#4f341f', 0, 166, OFFICE_WIDTH, OFFICE_HEIGHT - 166);
  for (let x = 30; x < OFFICE_WIDTH; x += 60) {
    rect(ctx, '#432b19', x, 170, 2, OFFICE_HEIGHT - 170);
  }
  rect(ctx, '#3a2515', 0, 166, OFFICE_WIDTH, 3);
  // A mug of coffee, left of the tray.
  rect(ctx, '#e9e3d7', 110, 128, 20, 24);
  rect(ctx, '#3b2414', 112, 128, 16, 3);
  rect(ctx, '#e9e3d7', 130, 134, 5, 2);
  rect(ctx, '#e9e3d7', 133, 134, 2, 10);
  rect(ctx, '#e9e3d7', 130, 142, 5, 2);
  rect(ctx, '#2f5f45', 114, 136, 12, 8);
}

/** The tray: its back (behind the project), then its front lip and label (over it). */
function drawTray(ctx: CanvasRenderingContext2D, part: 'back' | 'front'): void {
  if (part === 'back') {
    rect(ctx, '#5b5f68', 164, 104, 152, 48);
    rect(ctx, '#474a52', 168, 108, 144, 40);
    // Others handed in before him.
    rect(ctx, '#a33a3a', 180, 110, 120, 30);
    rect(ctx, '#d7d2c4', 184, 106, 112, 32);
    return;
  }
  rect(ctx, '#7c818b', 160, 138, 160, 16);
  rect(ctx, '#9aa0aa', 160, 138, 160, 2);
  rect(ctx, '#e9e4d6', 202, 142, 76, 9);
  drawText(ctx, 'Submissions', 206, 144, '#2b2b2b');
}

function drawFolder(ctx: CanvasRenderingContext2D, frame: OfficeFrame): void {
  const { x, w, h } = FOLDER;
  const y = frame.folderY;
  if (y >= OFFICE_HEIGHT) {
    return;
  }
  rect(ctx, '#1d4f91', x, y - 4, 40, 6);
  rect(ctx, '#2a68b8', x, y, w, h);
  rect(ctx, '#3b7dd0', x, y, w, 2);
  rect(ctx, '#f3f1ea', x + 10, y + 8, w - 20, 13);
  drawText(ctx, 'Prog II · Project', x + 14, y + 12, '#1d2d4a');
  if (frame.stamped) {
    // RECEIVED and the time, in red ink, a little crooked.
    const mark = `Received ${frame.time}`;
    const mw = textWidth(mark) + 8;
    const mx = x + Math.round((w - mw) / 2) + 3;
    const my = y + 24;
    // On the office's receipt slip, clipped to the folder.
    rect(ctx, '#f3f1ea', mx - 3, my - 2, mw + 6, 15);
    ctx.fillStyle = '#d62828';
    ctx.fillRect(mx, my, mw, 1);
    ctx.fillRect(mx, my + 10, mw, 1);
    ctx.fillRect(mx, my, 1, 11);
    ctx.fillRect(mx + mw - 1, my, 1, 11);
    drawText(ctx, mark, mx + 4, my + 3, '#d62828');
  }
}

/** The office's rubber stamp, coming down from above: its base's bottom edge at y. */
function drawStamp(ctx: CanvasRenderingContext2D, y: number): void {
  const cx = FOLDER.x + FOLDER.w / 2;
  rect(ctx, '#8a1c1c', cx - 9, y - 58, 18, 14);
  rect(ctx, '#b02a2a', cx - 9, y - 58, 18, 3);
  rect(ctx, '#6b4a2b', cx - 4, y - 44, 8, 24);
  rect(ctx, '#3d3d44', cx - 30, y - 20, 60, 14);
  rect(ctx, '#55555e', cx - 30, y - 20, 60, 2);
  rect(ctx, '#8a1c1c', cx - 28, y - 6, 56, 6);
}

function drawLamp(ctx: CanvasRenderingContext2D): void {
  rect(ctx, '#b48a3a', 396, 146, 40, 6);
  rect(ctx, '#b48a3a', 414, 110, 4, 36);
  // The green banker's lamp shade.
  rect(ctx, '#1f6b3f', 384, 98, 64, 14);
  rect(ctx, '#2f8a55', 384, 98, 64, 3);
  rect(ctx, '#174f2f', 388, 112, 56, 2);
}

// ---------- Light and dark ----------

function drawDarkness(ctx: CanvasRenderingContext2D, shade: CanvasRenderingContext2D): void {
  shade.globalCompositeOperation = 'source-over';
  shade.clearRect(0, 0, OFFICE_WIDTH, OFFICE_HEIGHT);
  shade.fillStyle = 'rgb(6 4 12 / 85%)';
  shade.fillRect(0, 0, OFFICE_WIDTH, OFFICE_HEIGHT);
  shade.globalCompositeOperation = 'destination-out';
  // A bulb overhead, its light falling on the tray in rings.
  for (const [rx, ry, alpha] of [
    [210, 130, 0.3],
    [150, 95, 0.35],
    [95, 60, 0.4],
  ]) {
    ellipse(shade, `rgb(0 0 0 / ${alpha})`, 240, 120, rx, ry);
  }
  // The desk lamp's pool on the counter, the clock's glow.
  for (const [rx, ry, alpha] of [
    [80, 34, 0.35],
    [46, 18, 0.4],
  ]) {
    ellipse(shade, `rgb(0 0 0 / ${alpha})`, 416, 150, rx, ry);
  }
  shade.fillStyle = 'rgb(0 0 0 / 40%)';
  shade.fillRect(346, 40, 108, 46);
  ctx.drawImage(shade.canvas, 0, 0);
  // Warm light on the counter from the bulb, green-tinged under the lamp.
  ctx.globalCompositeOperation = 'lighter';
  ellipse(ctx, 'rgb(255 170 80 / 6%)', 240, 140, 150, 60);
  ellipse(ctx, 'rgb(120 255 160 / 6%)', 416, 150, 60, 22);
  ctx.globalCompositeOperation = 'source-over';
}

/** The clock's red digits and the lamp's bulb, over the dark. */
function drawGlowing(ctx: CanvasRenderingContext2D, frame: OfficeFrame): void {
  const scale = frame.time.length > 5 ? 2 : 3;
  const w = textWidth(frame.time, scale);
  drawText(ctx, frame.time, 400 - Math.round(w / 2), 63 - Math.round((5 * scale) / 2), '#ff4b3e', scale);
  rect(ctx, '#fff6c8', 400, 112, 32, 2);
}

// ---------- Helpers ----------

function rect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function ellipse(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, rx: number, ry: number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function clamp(t: number): number {
  return Math.min(1, Math.max(0, t));
}

function easeOut(t: number): number {
  return 1 - (1 - t) ** 3;
}

function easeIn(t: number): number {
  return t ** 3;
}
