const SVG = 'http://www.w3.org/2000/svg';

/** One puff of the cloud, in pixels of the title's own (untilted) box. */
export interface Puff {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

/** A line of the title, in pixels of the title's own box. */
export interface LineBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The puffs of a cloud around the title's lines: round puffs spaced along the top and bottom of
 * each line, one at each end, and the lines' own boxes filled in, so together they make one
 * scalloped cloud that follows the title's staircase shape. Puff sizes vary in a fixed pattern,
 * so the cloud looks the same on every visit.
 */
export function cloudPuffs(lines: readonly LineBox[]): Puff[] {
  const puffs: Puff[] = [];
  let n = 0;
  const vary = () => [1, 0.82, 0.94, 0.76, 1.08, 0.88][n++ % 6];
  for (const line of lines) {
    const r = line.height * 0.5;
    const step = r * 1.15;
    const count = Math.max(2, Math.round(line.width / step));
    for (let i = 0; i <= count; i++) {
      const x = line.x + (line.width * i) / count;
      puffs.push({ x, y: line.y + line.height * 0.08, r: r * vary() });
      puffs.push({ x, y: line.y + line.height * 0.95, r: r * vary() });
    }
    puffs.push({ x: line.x - r * 0.7, y: line.y + line.height * 0.52, r: r * 1.15 });
    puffs.push({ x: line.x + line.width + r * 0.7, y: line.y + line.height * 0.52, r: r * 1.15 });
  }
  return puffs;
}

/**
 * Draws the cloud behind the title into the given <svg>, which lies over the title's box and
 * tilts with it. Called again when the window changes size, since the title's size follows it.
 */
export function drawTitleCloud(svg: SVGSVGElement, title: HTMLElement, lineEls: readonly HTMLElement[]): void {
  const lines: LineBox[] = lineEls.map((el) => ({
    x: el.offsetLeft,
    y: el.offsetTop,
    width: el.offsetWidth,
    height: el.offsetHeight,
  }));
  if (lines.every((l) => l.width === 0)) {
    return;
  }
  const puffs = cloudPuffs(lines);
  const outline = Math.max(4, title.offsetHeight * 0.025);

  svg.setAttribute('width', String(title.offsetWidth));
  svg.setAttribute('height', String(title.offsetHeight));
  svg.replaceChildren(group(puffs, lines, 'cloud-rim', outline), group(puffs, lines, 'cloud-fill', 0));
}

/** Every puff and line box as one group: drawn twice, stroked wide for the outline, then filled. */
function group(puffs: readonly Puff[], lines: readonly LineBox[], cls: string, stroke: number): SVGGElement {
  const g = document.createElementNS(SVG, 'g');
  g.setAttribute('class', cls);
  if (stroke > 0) {
    g.setAttribute('stroke-width', String(stroke * 2));
  }
  for (const p of puffs) {
    const c = document.createElementNS(SVG, 'circle');
    c.setAttribute('cx', p.x.toFixed(1));
    c.setAttribute('cy', p.y.toFixed(1));
    c.setAttribute('r', p.r.toFixed(1));
    g.appendChild(c);
  }
  for (const l of lines) {
    const rect = document.createElementNS(SVG, 'rect');
    rect.setAttribute('x', String(l.x));
    rect.setAttribute('y', String(l.y + l.height * 0.15));
    rect.setAttribute('width', String(l.width));
    rect.setAttribute('height', String(l.height * 0.75));
    g.appendChild(rect);
  }
  return g;
}
