import { drawText, textWidth } from './pixel-font';

/**
 * The intro's first scene, as pixel art: the player's own view of a desk at night. A dark room,
 * lit from the side by a desk lamp and from the front by the laptop, which shows the course site
 * (TaskStream's assignments page). The cursor goes to the Programming II project, presses Submit,
 * and a popup says it has to be handed in at the office in the basement.
 *
 * It is drawn on a small canvas (ROOM_WIDTH x ROOM_HEIGHT) that the page scales up with square
 * pixels, so it looks like the game's sprites. dormFrame says where everything is at a moment;
 * drawDorm draws that moment.
 *
 * The end screen draws the same desk when the hero lost: no one at the laptop, the clock running
 * out to 00:00 and the project going past due (deadlineFrame).
 */

/** The canvas's own size, in its pixels. */
export const ROOM_WIDTH = 480;
export const ROOM_HEIGHT = 270;

/** The laptop's screen, in canvas pixels. */
const SCREEN = { x: 102, y: 18, w: 276, h: 166 } as const;

/** One row of the assignments table. */
interface Assignment {
  readonly name: string;
  readonly course: string;
  readonly due: string;
  readonly left: string;
  readonly urgency: 'late' | 'soon' | 'fine';
}

/** The table on the screen; the project is the first row, 18 minutes from its deadline. */
const ASSIGNMENTS: readonly Assignment[] = [
  { name: 'Project', course: 'Programming II · Project', due: 'Sun, Dec 13 · 11:59 PM', left: '! 18m left', urgency: 'late' },
  { name: 'Sheet 9', course: 'Computer Org · Sheet', due: 'Mon, Dec 14 · 11:59 PM', left: '1d 0h left', urgency: 'soon' },
  { name: 'Assembly Lab 3', course: 'Computer Org · Lab', due: 'Mon, Dec 14 · 11:59 PM', left: '1d 0h left', urgency: 'soon' },
  { name: 'Sheet 5', course: 'Control Systems · Sheet', due: 'Wed, Dec 16 · 6:00 PM', left: '2d 18h left', urgency: 'fine' },
  { name: 'Sheet 5', course: 'Data Structures · Sheet', due: 'Wed, Dec 16 · 6:00 PM', left: '2d 18h left', urgency: 'fine' },
  { name: 'Lab 3-A', course: 'Intro to AI · Lab', due: 'Thu, Dec 17 · 11:59 PM', left: '4d 0h left', urgency: 'fine' },
];

const ROW_TOP = SCREEN.y + 60;
const ROW_HEIGHT = 19;
const COLUMN = { name: SCREEN.x + 12, submit: SCREEN.x + 114, due: SCREEN.x + 156, status: SCREEN.x + 238 } as const;
const BUTTON = { w: 29, h: 10 } as const;

/** The Submit button of the project's row: where the cursor goes. */
const PROJECT_SUBMIT = { x: COLUMN.submit, y: ROW_TOP + 4 } as const;

/** Where the cursor rests, and where its tip ends up: on the project's Submit button. */
const CURSOR_REST = { x: SCREEN.x + 206, y: SCREEN.y + 140 } as const;
const CURSOR_ON_SUBMIT = { x: PROJECT_SUBMIT.x + 16, y: PROJECT_SUBMIT.y + 6 } as const;

/** The cursor's moves in the second beat, in milliseconds from its start. */
export const CURSOR_MOVE_FROM = 300;
export const CURSOR_MOVE_MILLIS = 1_200;
export const CLICK_AT = 1_650;
export const CLICK_MILLIS = 250;

/** One moment of the scene. */
export interface DormFrame {
  /** Where the cursor's tip is, in canvas pixels; null hides it. */
  readonly cursor: { readonly x: number; readonly y: number } | null;
  /** The Submit button is held down. */
  readonly pressed: boolean;
  /** The Submit button shows it is trying to upload. */
  readonly loading: boolean;
  /** The "submission closed" popup is up. */
  readonly popup: boolean;
  /** The clock's colon is lit (it blinks every half second). */
  readonly colon: boolean;
  /** Milliseconds since the scene started drawing, for the steam and the loading dots. */
  readonly now: number;
  /** The time on the clock (23:41 unless given). */
  readonly clock?: string;
  /** The deadline has passed: the project is past due on the page. */
  readonly pastDue?: boolean;
}

/** When the deadline passes in the end screen's version of the scene, in milliseconds from its start. */
export const DEADLINE_AT = 1_800;

/**
 * The desk after the hero lost: the clock at 23:59, its colon blinking, until DEADLINE_AT, when it
 * turns 00:00 and the project goes past due.
 */
export function deadlineFrame(millis: number, now: number): DormFrame {
  const passed = millis >= DEADLINE_AT;
  return {
    cursor: null,
    pressed: false,
    loading: false,
    popup: false,
    colon: passed || Math.floor(now / 500) % 2 === 0,
    now,
    clock: passed ? '00:00' : '23:59',
    pastDue: passed,
  };
}

/**
 * The scene at `millis` into beat `step` of the dorm (0: the page, 1: the cursor goes to Submit
 * and presses it, 2: the popup), `now` being any running clock in milliseconds.
 */
export function dormFrame(step: number, millis: number, now: number): DormFrame {
  const colon = Math.floor(now / 500) % 2 === 0;
  if (step <= 0) {
    return { cursor: CURSOR_REST, pressed: false, loading: false, popup: false, colon, now };
  }
  if (step >= 2) {
    return { cursor: CURSOR_ON_SUBMIT, pressed: false, loading: false, popup: true, colon, now };
  }
  const t = easeInOut(clamp((millis - CURSOR_MOVE_FROM) / CURSOR_MOVE_MILLIS));
  return {
    cursor: {
      x: Math.round(CURSOR_REST.x + (CURSOR_ON_SUBMIT.x - CURSOR_REST.x) * t),
      y: Math.round(CURSOR_REST.y + (CURSOR_ON_SUBMIT.y - CURSOR_REST.y) * t),
    },
    pressed: millis >= CLICK_AT && millis < CLICK_AT + CLICK_MILLIS,
    loading: millis >= CLICK_AT + CLICK_MILLIS,
    popup: false,
    colon,
    now,
  };
}

/**
 * Draws the scene. `shade` is a second canvas's context of the same size, used to build the
 * room's darkness with the lights cut out of it.
 */
export function drawDorm(ctx: CanvasRenderingContext2D, shade: CanvasRenderingContext2D, frame: DormFrame): void {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  drawRoom(ctx);
  drawLaptop(ctx);
  drawLamp(ctx);
  drawProps(ctx);
  drawDarkness(ctx, shade);
  drawPage(ctx, frame);
  drawLights(ctx, frame);
}

// ---------- The room ----------

function drawRoom(ctx: CanvasRenderingContext2D): void {
  // The back wall of the desk's wooden cubby, in planks.
  rect(ctx, '#3a2516', 0, 0, ROOM_WIDTH, 150);
  for (let x = 20; x < ROOM_WIDTH; x += 52) {
    rect(ctx, '#2c1b10', x, 0, 2, 142);
  }
  // Its left side, going back.
  poly(ctx, '#4a301d', [
    [0, 0],
    [36, 12],
    [36, 150],
    [0, 166],
  ]);
  rect(ctx, '#3a2516', 35, 12, 2, 138);
  // The shelf at the back, under the wall.
  rect(ctx, '#5b3b24', 36, 138, ROOM_WIDTH - 36, 6);
  rect(ctx, '#6e4a2e', 36, 138, ROOM_WIDTH - 36, 1);
  rect(ctx, '#24160d', 36, 144, ROOM_WIDTH - 36, 2);

  // Sticky notes, with scribbles.
  note(ctx, '#f2a7b8', 44, 22, 26, 22);
  note(ctx, '#f3d36b', 48, 52, 30, 28);
  note(ctx, '#b7e29b', 392, 10, 28, 20);
  note(ctx, '#b7e29b', 424, 14, 30, 22);
  note(ctx, '#efe4f4', 398, 40, 34, 30);

  // The desk, wood with its grain, from the shelf to us.
  rect(ctx, '#6a4529', 0, 146, ROOM_WIDTH, ROOM_HEIGHT - 146);
  poly(ctx, '#5a3a22', [
    [0, 166],
    [36, 150],
    [36, 146],
    [0, 146],
  ]);
  for (const [y, from, to] of [
    [158, 40, 300],
    [170, 330, 470],
    [186, 0, 120],
    [204, 380, 480],
    [226, 0, 70],
    [248, 400, 480],
    [262, 0, 40],
  ]) {
    rect(ctx, '#5a3a22', from, y, to - from, 1);
  }
}

function note(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  rect(ctx, 'rgb(0 0 0 / 35%)', x + 2, y + 2, w, h);
  rect(ctx, color, x, y, w, h);
  for (let line = y + 5; line < y + h - 3; line += 4) {
    rect(ctx, 'rgb(40 30 60 / 55%)', x + 3, line, w - 6 - ((line * 7) % 9), 1);
  }
}

// ---------- The laptop ----------

function drawLaptop(ctx: CanvasRenderingContext2D): void {
  // The screen's lid and bezel, the camera dot on top.
  rect(ctx, '#18181c', SCREEN.x - 8, SCREEN.y - 8, SCREEN.w + 16, SCREEN.h + 18);
  rect(ctx, '#26262c', SCREEN.x - 8, SCREEN.y - 8, SCREEN.w + 16, 1);
  rect(ctx, '#3b3b44', SCREEN.x + SCREEN.w / 2 - 1, SCREEN.y - 5, 2, 2);
  // A sticker on the bezel under the screen: JUST DO IT., black on pale pink, a white edge round it.
  const sticker = 'JUST DO IT.';
  const stickerW = textWidth(sticker) + 6;
  const stickerX = Math.round(SCREEN.x + SCREEN.w / 2 - stickerW / 2);
  rect(ctx, '#fbf3f4', stickerX - 1, 185, stickerW + 2, 9);
  rect(ctx, '#f1d3d8', stickerX, 186, stickerW, 7);
  drawText(ctx, sticker, stickerX + 3, 187, '#1c1a1d');
  // The hinge.
  rect(ctx, '#6f727a', SCREEN.x - 4, 194, SCREEN.w + 8, 3);
  rect(ctx, '#55585f', SCREEN.x - 4, 196, SCREEN.w + 8, 1);
  // The keyboard deck, wider as it comes towards us.
  poly(ctx, '#9b9ea5', [
    [88, 197],
    [392, 197],
    [458, ROOM_HEIGHT],
    [22, ROOM_HEIGHT],
  ]);
  rect(ctx, '#b8bbc1', 88, 197, 304, 1);
  // Five rows of keys, in perspective.
  for (let row = 0; row < 5; row++) {
    const top = 202 + row * 11;
    const keyH = 7 + Math.floor(row / 2);
    const left = deckEdge(top, 'left') + 12;
    const right = deckEdge(top, 'right') - 12;
    if (row === 4) {
      // The bottom row: small keys, the space bar in the middle.
      const span = right - left;
      keyRow(ctx, left, top, span * 0.3, 4, keyH);
      rect(ctx, '#34363b', left + span * 0.32, top, span * 0.36, keyH);
      keyRow(ctx, left + span * 0.7, top, span * 0.3, 4, keyH);
    } else {
      keyRow(ctx, left, top, right - left, 14, keyH);
    }
  }
  // The touchpad's top edge, the rest is out of view.
  rect(ctx, '#8d9096', 196, 262, 88, ROOM_HEIGHT - 262);
  rect(ctx, '#a9acb2', 196, 262, 88, 1);
}

/** Where the deck's left or right edge is at height y. */
function deckEdge(y: number, side: 'left' | 'right'): number {
  const t = (y - 197) / (ROOM_HEIGHT - 197);
  return side === 'left' ? 88 + (22 - 88) * t : 392 + (458 - 392) * t;
}

function keyRow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, keys: number, h: number): void {
  const gap = 2;
  const keyW = (w - gap * (keys - 1)) / keys;
  for (let k = 0; k < keys; k++) {
    rect(ctx, '#34363b', Math.round(x + k * (keyW + gap)), y, Math.round(keyW), h);
    rect(ctx, '#45474d', Math.round(x + k * (keyW + gap)), y, Math.round(keyW), 1);
  }
}

// ---------- The desk lamp, on the left ----------

const LAMP_MOUTH: readonly [number, number][] = [
  [64, 74],
  [94, 82],
];

function drawLamp(ctx: CanvasRenderingContext2D): void {
  rect(ctx, '#1d1d23', 26, 176, 40, 6);
  rect(ctx, '#2c2c34', 26, 176, 40, 1);
  rect(ctx, '#26262e', 44, 96, 4, 80);
  // The arm, up and to the right, in pixel steps.
  for (let i = 0; i < 26; i++) {
    rect(ctx, '#26262e', 46 + i, 96 - Math.round(i * 0.85), 4, 4);
  }
  // The shade, tipped down towards the desk.
  poly(ctx, '#33333d', [
    [66, 58],
    [90, 64],
    [96, 82],
    [62, 74],
  ]);
  rect(ctx, '#45454f', 70, 60, 16, 1);
}

// ---------- Things on the desk ----------

function drawProps(ctx: CanvasRenderingContext2D): void {
  // A mug of coffee on the desk, right of the laptop (clear of its keyboard).
  rect(ctx, 'rgb(0 0 0 / 35%)', 418, 206, 40, 4);
  rect(ctx, '#e9e3d7', 418, 170, 30, 38);
  rect(ctx, '#d4cdbf', 418, 202, 30, 6);
  rect(ctx, '#f6f2ea', 418, 170, 30, 2);
  rect(ctx, '#3b2414', 420, 172, 26, 4);
  rect(ctx, '#e9e3d7', 448, 178, 8, 3);
  rect(ctx, '#e9e3d7', 453, 178, 3, 18);
  rect(ctx, '#e9e3d7', 448, 193, 8, 3);
  rect(ctx, '#d9433b', 424, 183, 18, 12);
  rect(ctx, '#f6f2ea', 430, 187, 6, 4);
  // A rubber duck on the desk, left of the laptop, under the lamp.
  rect(ctx, 'rgb(0 0 0 / 35%)', 8, 228, 40, 4);
  rect(ctx, '#f6d23a', 8, 210, 36, 20);
  rect(ctx, '#f6d23a', 4, 212, 6, 8);
  rect(ctx, '#e0b92e', 8, 226, 36, 4);
  rect(ctx, '#e0b92e', 16, 214, 14, 8);
  rect(ctx, '#f6d23a', 28, 194, 18, 18);
  rect(ctx, '#fbe57a', 30, 196, 8, 3);
  rect(ctx, '#1b1b1b', 38, 200, 3, 3);
  rect(ctx, '#ffffff', 38, 200, 1, 1);
  rect(ctx, '#f08a24', 46, 204, 7, 4);
  rect(ctx, '#d66f12', 46, 207, 6, 2);
  // The alarm clock on the shelf, right of the laptop; its digits glow later.
  rect(ctx, '#141218', 404, 114, 62, 26);
  rect(ctx, '#2a2731', 404, 114, 62, 2);
  rect(ctx, '#0b0a0e', 408, 118, 54, 18);
}

// ---------- Light and dark ----------

/** Darkens the room everywhere but where the lamp and the screen light it, in steps, as pixel art does. */
function drawDarkness(ctx: CanvasRenderingContext2D, shade: CanvasRenderingContext2D): void {
  shade.globalCompositeOperation = 'source-over';
  shade.clearRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
  shade.fillStyle = 'rgb(6 4 12 / 88%)';
  shade.fillRect(0, 0, ROOM_WIDTH, ROOM_HEIGHT);
  shade.globalCompositeOperation = 'destination-out';

  // The screen's glow, strongest round it and down onto the keys.
  for (const [pad, alpha] of [
    [40, 0.22],
    [26, 0.28],
    [14, 0.32],
    [5, 0.4],
  ]) {
    shade.fillStyle = `rgb(0 0 0 / ${alpha})`;
    shade.fillRect(SCREEN.x - pad, SCREEN.y - pad * 0.6, SCREEN.w + pad * 2, SCREEN.h + pad * 1.7);
  }
  // The lamp's cone, from its shade down across the desk, and the pool of light where it lands.
  const [[mx1, my1], [mx2, my2]] = LAMP_MOUTH;
  for (const [spread, alpha] of [
    [70, 0.3],
    [30, 0.35],
  ]) {
    polyOn(shade, `rgb(0 0 0 / ${alpha})`, [
      [mx1, my1],
      [mx2, my2],
      [250 + spread, ROOM_HEIGHT],
      [10 - spread, ROOM_HEIGHT],
    ]);
  }
  for (const [rx, ry, alpha] of [
    [150, 52, 0.3],
    [105, 36, 0.35],
    [62, 22, 0.4],
  ]) {
    shade.fillStyle = `rgb(0 0 0 / ${alpha})`;
    shade.beginPath();
    shade.ellipse(118, 232, rx, ry, 0, 0, Math.PI * 2);
    shade.fill();
  }
  // Round the bulb, and the clock's digits.
  for (const r of [28, 14]) {
    shade.fillStyle = 'rgb(0 0 0 / 40%)';
    shade.beginPath();
    shade.ellipse(80, 80, r, r, 0, 0, Math.PI * 2);
    shade.fill();
  }
  shade.fillStyle = 'rgb(0 0 0 / 35%)';
  shade.fillRect(398, 110, 74, 34);

  ctx.drawImage(shade.canvas, 0, 0);

  // A warm tint where the lamp falls, a cold one from the screen.
  ctx.globalCompositeOperation = 'lighter';
  polyOn(ctx, 'rgb(255 160 70 / 7%)', [
    [mx1, my1],
    [mx2, my2],
    [280, ROOM_HEIGHT],
    [-20, ROOM_HEIGHT],
  ]);
  ctx.fillStyle = 'rgb(60 100 200 / 6%)';
  ctx.fillRect(SCREEN.x - 20, SCREEN.y + SCREEN.h, SCREEN.w + 40, ROOM_HEIGHT - SCREEN.y - SCREEN.h);
  ctx.globalCompositeOperation = 'source-over';
}

/** What glows on its own, over the dark: the bulb, the clock, the steam from the mug. */
function drawLights(ctx: CanvasRenderingContext2D, frame: DormFrame): void {
  rect(ctx, '#fff1bd', 70, 74, 18, 4);
  rect(ctx, '#ffffff', 76, 75, 8, 2);
  // 23:41, in red, the colon blinking.
  const clock = frame.clock ?? '23:41';
  const digits = frame.colon ? clock : clock.replace(':', ' ');
  drawText(ctx, digits, 435 - Math.floor(textWidth(clock, 2) / 2), 122, '#ff4b3e', 2);
  // Steam, drifting.
  const drift = Math.floor(frame.now / 300) % 3;
  ctx.fillStyle = 'rgb(220 220 230 / 35%)';
  for (let i = 0; i < 3; i++) {
    ctx.fillRect(424 + i * 7 + ((drift + i) % 2), 160 - i * 3 - drift, 2, 7);
  }
}

// ---------- The page on the screen ----------

function drawPage(ctx: CanvasRenderingContext2D, frame: DormFrame): void {
  const { x: X, y: Y, w: W, h: H } = SCREEN;
  ctx.save();
  ctx.beginPath();
  ctx.rect(X, Y, W, H);
  ctx.clip();

  rect(ctx, '#f6f8fb', X, Y, W, H);

  // The site's bar: logo, name, the pages, the account.
  rect(ctx, '#ffffff', X, Y, W, 13);
  rect(ctx, '#e1e5ec', X, Y + 13, W, 1);
  rect(ctx, '#1f78e0', X + 4, Y + 3, 6, 2);
  rect(ctx, '#1f78e0', X + 5, Y + 5, 6, 2);
  rect(ctx, '#22b3a5', X + 4, Y + 8, 7, 2);
  drawText(ctx, 'TaskStream', X + 14, Y + 4, '#1d64c8');
  drawText(ctx, 'Home', X + 96, Y + 4, '#6b7280');
  drawText(ctx, 'Your Assignments', X + 120, Y + 4, '#1d64c8');
  rect(ctx, '#1d64c8', X + 118, Y + 11, textWidth('Your Assignments') + 4, 2);
  drawText(ctx, 'Quizzes', X + 194, Y + 4, '#6b7280');
  rect(ctx, '#1f78e0', X + W - 14, Y + 3, 8, 8);
  rect(ctx, '#ffffff', X + W - 11, Y + 5, 2, 2);

  // The page's title, and what it lists.
  drawText(ctx, 'Your Assignments', X + 8, Y + 19, '#111827');
  drawText(ctx, 'Every lab, sheet and project from your course groups.', X + 8, Y + 27, '#4b5563');

  // The tabs, Upcoming chosen.
  rect(ctx, '#e7ebf2', X + 8, Y + 35, W - 16, 10);
  rect(ctx, '#5b9be8', X + 9, Y + 36, 62, 8);
  rect(ctx, '#d8e7fb', X + 10, Y + 37, 60, 6);
  drawText(ctx, frame.pastDue ? 'Upcoming 6' : 'Upcoming 7', X + 20, Y + 38, '#1d64c8');
  drawText(ctx, 'Finished 0', X + 84, Y + 38, '#6b7280');
  drawText(ctx, frame.pastDue ? 'Past Due 1' : 'Past Due 0', X + 148, Y + 38, frame.pastDue ? '#dc2626' : '#6b7280');
  drawText(ctx, 'Submitted 52', X + 206, Y + 38, '#6b7280');

  // The table's blue header.
  rect(ctx, '#1673d1', X + 8, Y + 48, W - 16, 10);
  drawText(ctx, 'Assignment', COLUMN.name, Y + 51, '#ffffff');
  drawText(ctx, 'Submit', COLUMN.submit + 2, Y + 51, '#ffffff');
  drawText(ctx, 'Due Date', COLUMN.due, Y + 51, '#ffffff');
  drawText(ctx, 'Status', COLUMN.status - 2, Y + 51, '#ffffff');

  ASSIGNMENTS.forEach((a, i) => drawRow(ctx, a, ROW_TOP + i * ROW_HEIGHT, i === 0 ? frame : null));

  if (frame.popup) {
    drawPopup(ctx);
  }
  if (frame.cursor) {
    drawCursor(ctx, frame.cursor.x, frame.cursor.y);
  }
  ctx.restore();
}

const URGENCY_COLOR = { late: '#dc2626', soon: '#c2410c', fine: '#15803d' } as const;

function drawRow(ctx: CanvasRenderingContext2D, a: Assignment, top: number, frame: DormFrame | null): void {
  // Past due: the project's row turns red.
  if (frame?.pastDue) {
    rect(ctx, '#fde2e2', SCREEN.x + 8, top, SCREEN.w - 16, ROW_HEIGHT - 1);
  }
  drawText(ctx, a.name, COLUMN.name, top + 3, '#111827');
  drawText(ctx, a.course, COLUMN.name, top + 10, '#6b7280');

  // Submit: a white button with a border; held down it darkens, then shows the upload's dots.
  const pressed = frame?.pressed ?? false;
  const loading = frame?.loading ?? false;
  const bx = COLUMN.submit;
  const by = top + 4;
  rect(ctx, pressed || loading ? '#93b8e8' : '#d1d5db', bx, by, BUTTON.w, BUTTON.h);
  rect(ctx, pressed ? '#d6e4f7' : '#ffffff', bx + 1, by + 1, BUTTON.w - 2, BUTTON.h - 2);
  if (loading && frame) {
    const dots = 1 + (Math.floor(frame.now / 250) % 3);
    for (let d = 0; d < dots; d++) {
      rect(ctx, '#1d64c8', bx + 9 + d * 4, by + 4, 2, 2);
    }
  } else {
    drawText(ctx, 'Submit', bx + 3, by + 3 + (pressed ? 1 : 0), '#111827');
  }

  drawText(ctx, a.due, COLUMN.due, top + 3, '#111827');
  // At the deadline the clock says 23:59, so the time left is none.
  const left = frame?.pastDue ? '! PAST DUE' : frame?.clock ? '! 0m left' : a.left;
  drawText(ctx, left, COLUMN.due, top + 10, URGENCY_COLOR[a.urgency]);

  // Status: the red "not done" mark, then a grey tick.
  rect(ctx, '#ef4444', COLUMN.status, top + 4, 10, 10);
  rect(ctx, '#ffffff', COLUMN.status + 3, top + 7, 4, 4);
  rect(ctx, '#ef4444', COLUMN.status + 4, top + 8, 2, 2);
  rect(ctx, '#c4c9d2', COLUMN.status + 14, top + 5, 8, 8);
  rect(ctx, '#ffffff', COLUMN.status + 15, top + 6, 6, 6);
  rect(ctx, '#9aa1ad', COLUMN.status + 16, top + 9, 1, 1);
  rect(ctx, '#9aa1ad', COLUMN.status + 17, top + 10, 1, 1);
  rect(ctx, '#9aa1ad', COLUMN.status + 18, top + 8, 1, 2);

  rect(ctx, '#e5e7eb', SCREEN.x + 8, top + 18, SCREEN.w - 16, 1);
}

/** The lines of the popup; the last is in red. */
export const POPUP_LINES = [
  'Online submission is closed for',
  'Programming II · Project.',
  'Hand it in at the Submission Office,',
  'basement level B-3, before 23:59.',
] as const;

function drawPopup(ctx: CanvasRenderingContext2D): void {
  const { x: X, y: Y, w: W, h: H } = SCREEN;
  rect(ctx, 'rgb(15 23 42 / 50%)', X, Y, W, H);
  const pw = 176;
  const ph = 70;
  const px = X + Math.round((W - pw) / 2);
  const py = Y + Math.round((H - ph) / 2);
  rect(ctx, 'rgb(0 0 0 / 30%)', px + 3, py + 3, pw, ph);
  rect(ctx, '#ffffff', px, py, pw, ph);
  rect(ctx, '#dc2626', px, py, pw, 12);
  drawText(ctx, '! Submission closed', px + 6, py + 4, '#ffffff');
  POPUP_LINES.forEach((line, i) =>
    drawText(ctx, line, px + 6, py + 18 + i * 8, i === POPUP_LINES.length - 1 ? '#b91c1c' : '#1f2937'),
  );
  rect(ctx, '#1673d1', px + pw - 26, py + ph - 14, 20, 10);
  drawText(ctx, 'OK', px + pw - 26 + Math.round((20 - textWidth('OK')) / 2), py + ph - 11, '#ffffff');
}

/** The mouse pointer, its tip at (x, y): '#' its black outline, 'o' its white inside. */
const CURSOR = [
  '#.......',
  '##......',
  '#o#.....',
  '#oo#....',
  '#ooo#...',
  '#oooo#..',
  '#ooooo#.',
  '#oooooo#',
  '#ooo####',
  '#o#o#...',
  '##.#o#..',
  '....##..',
];

function drawCursor(ctx: CanvasRenderingContext2D, x: number, y: number): void {
  CURSOR.forEach((row, dy) => {
    for (let dx = 0; dx < row.length; dx++) {
      if (row[dx] !== '.') {
        rect(ctx, row[dx] === '#' ? '#111111' : '#ffffff', x + dx, y + dy, 1, 1);
      }
    }
  });
}

// ---------- Helpers ----------

function rect(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, w: number, h: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function poly(ctx: CanvasRenderingContext2D, color: string, points: readonly (readonly [number, number])[]): void {
  polyOn(ctx, color, points);
}

function polyOn(ctx: CanvasRenderingContext2D, color: string, points: readonly (readonly [number, number])[]): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fill();
}

function clamp(t: number): number {
  return Math.min(1, Math.max(0, t));
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
}
