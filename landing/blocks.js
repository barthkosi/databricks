// Brick geometry, traced from the pink reference brick.
// A brick is n cells wide. One cell is 32 x 40 units at scale 1.
const CELL_W = 32;
const CELL_H = 40;
const STUD_INSET = 10;
const STUD_RADIUS = 1.5;

// The reference brick. The logo always uses it, posters can override it.
const REFERENCE_SHAPE = {
  corners: 6,
  studWidth: 18,
  studHeight: 11,
  gap: 0,
  shade: 0,
  shine: 0,
  outline: 0,
  outlineColor: "#121212",
};

// Set by the renderer before each poster is drawn.
let shape = REFERENCE_SHAPE;

const COLORS = {
  pink: "#e52f8b",
  blush: "#ffa8dc",
  red: "#e0200b",
  tomato: "#ff4f2b",
  orange: "#ff8a00",
  peach: "#ffc999",
  yellow: "#ffb800",
  cream: "#ffe08a",
  green: "#12b76a",
  blue: "#2f6bff",
  sky: "#5cc3ff",
  stone: "#e6e4df",
  ink: "#121212",
  white: "#ffffff",
};

// Seeded so every reload draws the same poster.
function createRandom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (random, list) => list[Math.floor(random() * list.length)];

function studX(n, i, width) {
  if (n === 1) return (CELL_W - width) / 2;
  return STUD_INSET + (i * (n * CELL_W - STUD_INSET * 2 - width)) / (n - 1);
}

// One continuous outline. The body starts at 0,0 and the studs rise above it.
function brickPath(n, studs, s) {
  const g = s.gap / 2;
  const right = n * CELL_W - g;
  const bottom = CELL_H - g;
  const r = s.corners;
  const q = STUD_RADIUS;
  let d = `M${g + r} ${g}`;
  for (let i = 0; i < n; i++) {
    if (!studs[i]) continue;
    const x = studX(n, i, s.studWidth);
    d += `H${x}V${g + q - s.studHeight}q0 ${-q} ${q} ${-q}h${s.studWidth - q * 2}q${q} 0 ${q} ${q}V${g}`;
  }
  return `${d}H${right - r}a${r} ${r} 0 0 1 ${r} ${r}V${bottom - r}a${r} ${r} 0 0 1 ${-r} ${r}H${g + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${g + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
}

// Flat light: a dark band along the base, a light band along the top and studs.
function brickLight(n, studs, s) {
  const g = s.gap / 2;
  const w = n * CELL_W - s.gap;
  const r = s.corners;
  const band = Math.max(r, 11);
  let out = "";
  if (s.shade > 0) {
    out += `<path d="M${g} ${CELL_H - g - band}h${w}v${band - r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - w}a${r} ${r} 0 0 1 ${-r} ${-r}Z" fill="#000000" fill-opacity="${s.shade}"/>`;
  }
  if (s.shine > 0) {
    let d = `M${g + r} ${g}h${w - 2 * r}v4h${2 * r - w}Z`;
    for (let i = 0; i < n; i++) {
      if (studs[i]) d += `M${studX(n, i, s.studWidth) + 3} ${g - s.studHeight + 2}h4v${s.studHeight - 2}h-4Z`;
    }
    out += `<path d="${d}" fill="#ffffff" fill-opacity="${s.shine}"/>`;
  }
  return out;
}

// Places a brick by the centre of its body. Studs point up at rotation 0.
function brick(cx, cy, n, color, { scale = 1, rotate = 0, studs = Array(n).fill(true), hollow, as = shape } = {}) {
  const transform = `transform="translate(${cx} ${cy}) rotate(${rotate}) scale(${scale}) translate(${(-n * CELL_W) / 2} ${-CELL_H / 2})"`;
  const d = brickPath(n, studs, as);
  if (hollow) return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${hollow}" ${transform}/>`;
  const stroke = as.outline > 0 ? ` stroke="${as.outlineColor}" stroke-width="${as.outline}"` : "";
  const light = brickLight(n, studs, as);
  if (!light) return `<path d="${d}" fill="${color}"${stroke} ${transform}/>`;
  return `<g ${transform}><path d="${d}" fill="${color}"${stroke}/>${light}</g>`;
}

// Fills every cell where has(col, row) is true with a wall of mixed bricks.
// Studs only show where nothing sits on top of them. flip hangs the wall from y.
// rise is its mirror image: row 0 stands on y and the wall grows up.
function wall({ x = 0, y = 0, cols, rows, scale, random, has, palette, sizes = [1, 2, 2, 2, 3, 4], flip = false, rise = false, digits }) {
  const filled = (c, r) => c >= 0 && c < cols && r >= 0 && r < rows && has(c, r);
  const painted = new Map();
  const rowCentre = (r) => y + (rise ? -1 : 1) * (r + 0.5) * CELL_H * scale;
  let bodies = "";
  let text = "";

  for (let r = 0; r < rows; r++) {
    let c = 0;
    while (c < cols) {
      if (!filled(c, r)) {
        c++;
        continue;
      }
      let run = 1;
      while (filled(c + run, r)) run++;
      let n = Math.min(pick(random, sizes), run);
      if (run - n === 1 && n < 4) n++;

      const near = new Set([painted.get(`${c - 1},${r}`)]);
      for (let i = 0; i < n; i++) near.add(painted.get(`${c + i},${r - 1}`));
      const options = palette(c + n / 2, r);
      const free = options.filter((color) => !near.has(color));
      const color = pick(random, free.length ? free : options);

      const studs = [];
      for (let i = 0; i < n; i++) {
        painted.set(`${c + i},${r}`, color);
        studs.push(!filled(c + i, flip || rise ? r + 1 : r - 1));
        if (digits) {
          // Drawn even when hidden, so the toggle never reshuffles the wall.
          const bit = random() > 0.5 ? 1 : 0;
          const tx = x + (c + i + 0.5) * CELL_W * scale;
          const ty = rowCentre(r) + digits.size * 0.35;
          if (digits.show) {
            text += `<text x="${tx}" y="${ty}" font-size="${digits.size}" font-weight="500" text-anchor="middle" fill="${digits.color}">${bit}</text>`;
          }
        }
      }
      const cx = x + (c + n / 2) * CELL_W * scale;
      const cy = rowCentre(r);
      bodies += brick(cx, cy, n, color, {
        scale,
        rotate: flip ? 180 : 0,
        studs: flip ? studs.reverse() : studs,
      });
      c += n;
    }
  }
  return bodies + text;
}

// A closed ring of bricks with studs pointing outward. radius is the inner edge.
function ring({ cx, cy, radius, scale, random, palette, sizes, skip = () => false }) {
  const spans = [];
  let total = 0;
  while (total < Math.PI * 2) {
    const n = pick(random, sizes);
    const span = 2 * Math.atan((n * CELL_W * scale) / 2 / radius);
    if (total + span > Math.PI * 2 + span * 0.35) break;
    spans.push({ n, span });
    total += span;
  }
  const spread = (Math.PI * 2) / total;
  const fit = Math.min(1, spread);
  const middle = radius + (CELL_H * scale) / 2;
  let angle = 0;
  let last;
  let out = "";
  for (const { n, span } of spans) {
    const a = angle + (span * spread) / 2;
    angle += span * spread;
    const px = cx + Math.sin(a) * middle;
    const py = cy - Math.cos(a) * middle;
    const options = palette.filter((color) => color !== last);
    last = pick(random, options.length ? options : palette);
    if (skip(px, py)) continue;
    out += brick(px, py, n, last, { scale: scale * fit, rotate: (a * 180) / Math.PI });
  }
  return out;
}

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

const START_LETTERS = {
  S: ["01110", "10001", "10000", "01110", "00001", "10001", "01110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
};

function startGrid() {
  const rows = 7;
  const gap = 1;
  const letters = ["S", "T", "A", "R", "T"];
  const cols = letters.length * 5 + (letters.length - 1) * gap;
  const cells = Array.from({ length: rows }, () => Array(cols).fill(false));
  letters.forEach((letter, index) => {
    const origin = index * (5 + gap);
    START_LETTERS[letter].forEach((line, row) => {
      [...line].forEach((bit, col) => {
        if (bit === "1") cells[row][origin + col] = true;
      });
    });
  });
  return { cells, cols, rows };
}

function renderStartWord() {
  const host = document.getElementById("cta-start");
  if (!host) return;

  shape = LANDING_VALUES.bricks;
  const random = createRandom(7);
  const { cells, cols, rows } = startGrid();
  const scale = 1;
  const studHeight = shape.studHeight * scale;
  const width = cols * CELL_W * scale;
  const height = rows * CELL_H * scale + studHeight;
  const filled = (c, r) => r >= 0 && r < rows && c >= 0 && c < cols && cells[r][c];
  const painted = new Map();
  const palette = [
    LANDING_VALUES.colors.cyan,
    LANDING_VALUES.colors.cyan,
    LANDING_VALUES.colors.amber,
    LANDING_VALUES.colors.amber,
    LANDING_VALUES.colors.lilac,
    LANDING_VALUES.colors.lilac,
    LANDING_VALUES.colors.stone,
  ];
  let art = "";

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (!filled(c, r)) continue;
      const near = new Set([painted.get(`${c - 1},${r}`), painted.get(`${c},${r - 1}`)]);
      const free = palette.filter((color) => !near.has(color));
      const color = pick(random, free.length ? free : palette);
      painted.set(`${c},${r}`, color);
      const cx = (c + 0.5) * CELL_W * scale;
      const cy = studHeight + (r + 0.5) * CELL_H * scale;
      art += brick(cx, cy, 1, color, {
        scale,
        studs: [!filled(c, r - 1)],
      });
    }
  }

  host.innerHTML = `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">${art}</svg>`;
}

function renderLandingBricks(v) {
  const field = document.getElementById("brick-field");
  const hero = document.querySelector(".hero");
  const heroHeight = `${hero.getBoundingClientRect().height}px`;
  if (field.style.height !== heroHeight) field.style.height = heroHeight;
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

// Hardcoded wall defaults. These match the former tuning-panel values.
const LANDING_VALUES = {
  wall: {
    pattern: 21,
    centerGap: 48,
    sideHeight: 75,
    sideGap: 156,
    curve: 0.4,
    roughness: 1.6,
    showDigits: false,
    digitSize: 18,
  },
  size: {
    screenShare: 2,
    min: 26,
    max: 44,
  },
  bricks: {
    corners: 4.5,
    studWidth: 18,
    studHeight: 10.5,
    gap: 0,
    shade: 0,
    shine: 0.49,
    outline: 1,
    outlineColor: "#121212",
  },
  colors: {
    cyan: "#7ad8ec",
    amber: "#fbc165",
    lilac: "#bdb0fb",
    stone: "#d2cfc9",
    digits: "#292929",
  },
};

let frame = 0;
function schedule() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => renderLandingBricks(LANDING_VALUES));
}

const resize = new ResizeObserver(schedule);
resize.observe(document.getElementById("brick-field"));
resize.observe(document.querySelector(".hero"));
resize.observe(document.querySelector(".hero-content"));
document.fonts.ready.then(schedule);
renderStartWord();
