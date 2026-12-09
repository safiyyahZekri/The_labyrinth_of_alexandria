/** How far a card leans towards the mouse, in degrees, at its edges. */
export const MAX_TILT = 8;

/**
 * Makes the maze browser follow the mouse. It sets CSS custom properties that the stylesheet
 * turns into the effects:
 *
 * - `--mx` / `--my` on the page: where the mouse is, so the torchlight clears the frosted glass
 *   around it;
 * - `--tilt-x` / `--tilt-y` on the card under the mouse: how far the card leans towards it.
 *
 * Only a mouse (or pen) drives it; touch has no hover. Updates are batched into one per frame,
 * and none of this goes through Angular, so moving the mouse never re-renders the page.
 *
 * @param page the page element: it receives the pointer events and `--mx` / `--my`
 * @returns a function that removes the listeners
 */
export function followPointer(page: HTMLElement): () => void {
  let frame = 0;
  let last: PointerEvent | null = null;
  let tilted: HTMLElement | null = null;

  const apply = () => {
    frame = 0;
    const event = last;
    if (!event) {
      return;
    }
    page.style.setProperty('--mx', `${event.clientX}px`);
    page.style.setProperty('--my', `${event.clientY}px`);

    const card = (event.target as Element | null)?.closest?.<HTMLElement>('.card') ?? null;
    if (tilted && tilted !== card) {
      resetTilt(tilted);
    }
    tilted = card;
    if (card) {
      const box = card.getBoundingClientRect();
      // -1 at the left or top edge, 1 at the right or bottom edge.
      const x = ((event.clientX - box.left) / box.width) * 2 - 1;
      const y = ((event.clientY - box.top) / box.height) * 2 - 1;
      card.style.setProperty('--tilt-x', `${(x * MAX_TILT).toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${(-y * MAX_TILT).toFixed(2)}deg`);
    }
  };

  const onMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') {
      return;
    }
    last = event;
    if (frame === 0) {
      frame = requestAnimationFrame(apply);
    }
  };

  const onLeave = () => {
    last = null;
    page.style.removeProperty('--mx');
    page.style.removeProperty('--my');
    if (tilted) {
      resetTilt(tilted);
      tilted = null;
    }
  };

  page.addEventListener('pointermove', onMove);
  page.addEventListener('pointerleave', onLeave);
  return () => {
    if (frame !== 0) {
      cancelAnimationFrame(frame);
    }
    page.removeEventListener('pointermove', onMove);
    page.removeEventListener('pointerleave', onLeave);
  };
}

function resetTilt(card: HTMLElement): void {
  card.style.removeProperty('--tilt-x');
  card.style.removeProperty('--tilt-y');
}
