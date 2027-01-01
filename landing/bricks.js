// Landing page wall. It stands on the bottom edge, stops a set gap below the
// buttons and climbs both sides of the content, like poster 11.

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// Boxes of the visible content, relative to the wall. Text is measured by its
// glyphs, because the elements themselves are wider than what you see.
function contentBoxes(origin) {
  const range = document.createRange();
  const measure = (selector, asText) => {
    const element = document.querySelector(selector);
    if (asText) range.selectNodeContents(element);
    const rect = (asText ? range : element).getBoundingClientRect();
    return {
      left: rect.left - origin.left,
      right: rect.right - origin.left,
      bottom: rect.bottom - origin.top,
    };
  };
  return [measure(".hero-title", true), measure(".hero-description p", true), measure(".hero-actions", false)];
}

// Brick size follows the screen within limits. The column count follows from it,
// so the wall always spans the full width.
function brickGrid(width, size) {
  const target = clamp((width * size.screenShare) / 100, size.min, Math.max(size.min, size.max));
  const cols = Math.max(1, Math.round(width / target));
  return { cols, cell: width / cols };
}

// The number of rows in every column, and the y the wall stands on.
function wallProfile({ width, height, cols, cell, boxes, navBottom, studHeight, random, v }) {
  const rowHeight = (cell / CELL_W) * CELL_H;
  const buttons = boxes[boxes.length - 1];
  const centerTop = buttons.bottom + v.centerGap + studHeight;
  const centerRows = Math.max(1, Math.ceil((height - centerTop) / rowHeight));
  // The bottom row is cropped by the screen edge, which keeps the gap exact.
  const floor = centerTop + centerRows * rowHeight;
  const rowsUpTo = (y) => Math.floor((floor - y - studHeight) / rowHeight + 0.001);

  const left = Math.min(...boxes.map((box) => box.left)) - v.sideGap;
  const right = Math.max(...boxes.map((box) => box.right)) + v.sideGap;
  // The lowest content above a stretch of the wall decides how high it may go.
  const ceiling = (from, to) => {
    const above = boxes.filter((box) => to > box.left - v.sideGap && from < box.right + v.sideGap);
    return above.length ? Math.max(...above.map((box) => box.bottom)) + v.centerGap : null;
  };

  const highest = navBottom + 16;
  const level = buttons.bottom + v.centerGap;
  const sideTop = level + (v.sideHeight / 100) * (highest - level);

  const edge = Array.from({ length: cols }, (_, c) => {
    const jitter = (random() - 0.5) * v.roughness;
    const from = c * cell;
    const to = from + cell;
    const limit = ceiling(from, to);
    if (limit !== null) return Math.max(0, rowsUpTo(Math.max(limit, sideTop)));

    const onLeft = to <= left;
    const room = onLeft ? left : width - right;
    const distance = onLeft ? left - (from + to) / 2 : (from + to) / 2 - right;
    const progress = clamp(distance / room, 0, 1) ** v.curve;
    const start = onLeft ? ceiling(left, left + 1) : ceiling(right - 1, right);
    const base = Math.max(start ?? level, sideTop);
    const rows = Math.round(rowsUpTo(base + (sideTop - base) * progress) + jitter);
    return clamp(rows, 1, Math.max(1, rowsUpTo(highest)));
  });
  return { edge, floor };
}

function renderLandingBricks(v) {
  const field = document.getElementById("brick-field");
  const origin = field.getBoundingClientRect();
  const { width, height } = origin;
  if (!width || !height) return;

  shape = v.bricks;
  const random = createRandom(v.wall.pattern);
  const { cols, cell } = brickGrid(width, v.size);
  const scale = cell / CELL_W;
  const { edge, floor } = wallProfile({
    width,
    height,
    cols,
    cell,
    boxes: contentBoxes(origin),
    navBottom: document.querySelector(".nav").getBoundingClientRect().bottom - origin.top,
    studHeight: v.bricks.studHeight * scale,
    random,
    v: v.wall,
  });

  const C = v.colors;
  const art = wall({
    y: floor,
    cols,
    rows: Math.max(...edge),
    scale,
    random,
    rise: true,
    has: (c, r) => r < edge[c],
    palette: () => [C.cyan, C.cyan, C.amber, C.amber, C.lilac, C.lilac, C.stone],
    digits: { show: v.wall.showDigits, size: v.wall.digitSize * scale, color: C.digits },
  });

  field.innerHTML = `<svg viewBox="0 0 ${width} ${height}" font-family="'Host Grotesk', system-ui, sans-serif">${art}</svg>`;
}
