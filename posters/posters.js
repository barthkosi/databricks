// Every poster is drawn on an artboard 1400 units tall. The original design is
// 1000 units wide. Wider formats add `side` units on the left and the right.
const ARTBOARD_H = 1400;
const DESIGN_W = 1000;

const escapeText = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function text(lines, x, y, size, { leading = 1, anchor = "start", fill, weight = 500, tracking = -0.04, opacity = 1 }) {
  return lines
    .map((line, i) =>
      line
        ? `<text x="${x}" y="${y + i * size * leading}" font-size="${size}" font-weight="${weight}" letter-spacing="${size * tracking}" text-anchor="${anchor}" fill="${fill}" fill-opacity="${opacity}">${escapeText(line)}</text>`
        : "",
    )
    .join("");
}

// Width of "databricks" at size 1. Measured once the font is ready.
let wordmarkWidth = 4.6;

function measureWordmark() {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("font-family", "'Host Grotesk', system-ui, sans-serif");
  svg.innerHTML = text(["databricks"], 0, 100, 100, { fill: "#000000" });
  document.body.append(svg);
  wordmarkWidth = svg.firstChild.getBBox().width / 100;
  svg.remove();
}

// y is the text baseline.
function logo(v, x, y, { mark, fill, centered = false }) {
  if (!v.show) return "";
  const scale = v.size / 62;
  const w = CELL_W * 2 * scale;
  const gap = v.size * 0.24;
  const left = x + v.x - (centered ? (w + gap + wordmarkWidth * v.size) / 2 : 0);
  const base = y + v.y;
  return (
    brick(left + w / 2, base - (CELL_H * scale) / 2, 2, mark, { scale, as: REFERENCE_SHAPE }) +
    text(["databricks"], left + w + gap, base, v.size, { fill })
  );
}

// Copy blocks: controls and drawing share one shape.
function copyControls(lines, size, { weight = 500, tracking = -0.04, leading = 1, opacity = 1 } = {}) {
  const controls = { _collapsed: true };
  lines.forEach((line, i) => {
    controls[`line${i + 1}`] = { type: "text", default: line };
  });
  return {
    ...controls,
    size: [size, Math.round(size * 0.4), Math.round(size * 2), 1],
    weight: [weight, 300, 800, 10],
    tracking: [tracking, -0.1, 0.1, 0.005],
    leading: [leading, 0.8, 2, 0.01],
    opacity: [opacity, 0, 1, 0.01],
    x: [0, -500, 500, 1],
    y: [0, -700, 700, 1],
  };
}

const headlineControls = (lines, size, options) => copyControls(lines, size, options);
const bodyControls = (lines, size) => copyControls(lines, size, { weight: 400, tracking: -0.01, leading: 1.4, opacity: 0.85 });
const logoControls = (size) => ({ _collapsed: true, show: true, size: [size, 20, 160, 1], x: [0, -500, 500, 1], y: [0, -700, 700, 1] });

function copy(v, x, y, { fill, anchor }) {
  const lines = Object.keys(v)
    .filter((key) => key.startsWith("line"))
    .map((key) => v[key]);
  return text(lines, x + v.x, y + v.y, v.size, { ...v, fill, anchor });
}

const pickColors = (...names) => Object.fromEntries(names.map((name) => [name, COLORS[name]]));

// Binary mosaic as a wall. It hangs from the top with the copy below, or with
// rise it stands on the bottom edge with the copy above.
function binaryWall({ id, name, rise }) {
  return {
    id,
    name,
    colors: {
      background: COLORS.white,
      text: COLORS.ink,
      digits: COLORS.ink,
      ...pickColors("pink", "blush", "orange", "peach", "stone", "yellow", "tomato"),
    },
    controls: {
      wall: {
        pattern: { type: "seed", default: 21 },
        columns: { type: "stepper", default: 25, min: 8, max: 40 },
        [rise ? "height" : "drop"]: [860, 200, 1400, 10],
        curve: [760, -800, 1600, 10],
        peak: [0.3, 0, 1, 0.01],
        roughness: [0.6, 0, 8, 0.1],
        showDigits: true,
        digitSize: [26, 10, 60, 1],
      },
      headline: headlineControls(["Ones, zeros", "and bricks"], 120),
      body: bodyControls(["Everything you store is small and plain.", "What you stack it into is up to you."], 34),
    },
    draw(v, C, { side, width }) {
      const s = v.wall;
      const depth = rise ? s.height : s.drop;
      const random = createRandom(s.pattern);
      const cols = s.columns;
      const scale = DESIGN_W / cols / CELL_W;
      const rowHeight = CELL_H * scale;
      const fill = width / DESIGN_W;
      const edge = Array.from({ length: cols }, (_, c) => {
        const x = (c + 0.5) / cols;
        return Math.round((depth - s.curve * (x - s.peak) ** 2) / rowHeight + (random() - 0.5) * s.roughness);
      });
      const top = rise ? 156 : 1074;
      return {
        art: wall({
          x: -side,
          y: rise ? ARTBOARD_H : 0,
          cols,
          rows: Math.ceil(ARTBOARD_H / rowHeight),
          scale: scale * fill,
          random,
          flip: !rise,
          rise,
          has: (c, r) => r < edge[c],
          palette: () => [C.pink, C.blush, C.blush, C.orange, C.peach, C.stone, C.stone, C.yellow, C.tomato],
          digits: { show: s.showDigits, size: s.digitSize * fill, color: C.digits },
        }),
        copy: copy(v.headline, 64 - side, top, { fill: C.text }) + copy(v.body, 64 - side, top + 200, { fill: C.text }),
      };
    },
  };
}
// draw(v, C, board) returns three layers: frame sits behind, art can be moved
// and scaled as a whole, copy sits on top.
const POSTERS = [
  // 1. Stacked cards become stacked bricks, frame handles become bricks.
  {
    id: "one-brick",
    name: "One brick",
    colors: {
      background: COLORS.white,
      text: COLORS.ink,
      logo: COLORS.pink,
      ...pickColors("pink", "sky", "green", "yellow"),
      handles: "#dedede",
      frame: "#ececec",
    },
    controls: {
      stack: {
        brickSize: [3.3, 1.5, 5, 0.05],
        studs: { type: "stepper", default: 4, min: 2, max: 6 },
        tilt: [1, 0, 6, 0.1],
        stagger: [1, 0, 8, 0.1],
        spacing: [0, 0, 60, 1],
        showLabels: true,
        labelSize: [46, 20, 90, 1],
        label1: { type: "text", default: "Collect" },
        label2: { type: "text", default: "Clean" },
        label3: { type: "text", default: "Connect" },
        label4: { type: "text", default: "Build" },
      },
      frame: { _collapsed: true, show: true, thickness: [12, 0, 40, 1], handleSize: [1.3, 0, 3, 0.05] },
      headline: headlineControls(["Every system", "starts with", "one brick"], 108),
      body: bodyControls(["Collect it, clean it, connect it.", "Then build on top."], 32),
      logo: logoControls(44),
    },
    draw(v, C, { side }) {
      const corners = [
        [76 - side, 76],
        [926 + side, 90],
        [912 + side, 1330],
        [150 - side, 1312],
      ];
      let frame = "";
      if (v.frame.show) {
        frame += `<path d="M${corners.map((p) => p.join(" ")).join("L")}Z" fill="none" stroke="${C.frame}" stroke-width="${v.frame.thickness}"/>`;
        corners.forEach(([x, y], i) => {
          frame += brick(x, y, 2, i === 3 ? C.yellow : C.handles, { scale: v.frame.handleSize });
        });
      }

      const s = v.stack;
      const layers = [
        [s.label1, C.pink, -2, -8],
        [s.label2, C.sky, 1.4, 10],
        [s.label3, C.green, -1.2, -6],
        [s.label4, C.yellow, 0, 0],
      ];
      const step = CELL_H * s.brickSize + s.spacing;
      let art = "";
      for (let i = layers.length - 1; i >= 0; i--) {
        const [label, color, lean, shift] = layers[i];
        const rotate = lean * s.tilt;
        const cx = 500 + shift * s.stagger;
        const cy = 818 + (i - 1.5) * step;
        const showStuds = i === 0 || s.spacing > 0;
        art += brick(cx, cy, s.studs, color, { scale: s.brickSize, rotate, studs: Array(s.studs).fill(showStuds) });
        if (s.showLabels) {
          const left = cx - (s.studs * CELL_W * s.brickSize) / 2 + 33.2;
          art += `<g transform="rotate(${rotate} ${cx} ${cy})">${text([label], left, cy + s.labelSize * 0.348, s.labelSize, { tracking: -0.02, fill: C.text })}</g>`;
        }
      }

      const centered = { fill: C.text, anchor: "middle" };
      return {
        frame,
        art,
        copy:
          copy(v.headline, 500, 222, centered) +
          copy(v.body, 500, 1148, centered) +
          logo(v.logo, 500, 1274, { mark: C.logo, fill: C.text, centered: true }),
      };
    },
  },

  // 2. Dashed network becomes a trail of single bricks.
  {
    id: "first-row",
    name: "First row",
    colors: {
      background: COLORS.pink,
      text: COLORS.ink,
      logo: COLORS.pink,
      card: COLORS.white,
      trail: COLORS.blush,
      ...pickColors("yellow", "sky", "orange"),
    },
    controls: {
      trail: {
        brickSize: [0.95, 0.3, 2.4, 0.05],
        spacing: [62, 30, 160, 1],
        clearance: [88, 0, 200, 1],
        nodeSize: [1.7, 0.5, 4, 0.05],
      },
      card: {
        width: [680, 500, 1000, 1],
        height: [700, 500, 1200, 1],
        corners: [24, 0, 80, 1],
      },
      headline: headlineControls(["A wall is only", "as good as", "its first row"], 96),
      body: bodyControls(["Good data sits flat, lines up and holds", "whatever you put on top of it."], 32),
      logo: logoControls(44),
    },
    draw(v, C, { side }) {
      const left = 84 - side;
      const right = 916 + side;
      const nodes = {
        tl: [left, 92, C.yellow],
        tr: [right, 92, C.sky],
        tm: [500, 236, C.orange],
        ml: [left, 700, C.sky],
        mr: [right, 700, C.yellow],
        bm: [500, 1176, C.yellow],
        bl: [left, 1318, C.orange],
        br: [right, 1318, C.sky],
      };
      const links = ["tl tm", "tr tm", "bm bl", "bm br", "tl ml", "ml bl", "tr mr", "mr br"];
      let art = "";
      for (const link of links) {
        const [a, b] = link.split(" ").map((key) => nodes[key]);
        const count = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / v.trail.spacing);
        for (let i = 1; i < count; i++) {
          const x = a[0] + (b[0] - a[0]) * (i / count);
          const y = a[1] + (b[1] - a[1]) * (i / count);
          const nearNode = [a, b].some(([nx, ny]) => Math.hypot(nx - x, ny - y) < v.trail.clearance);
          if (!nearNode) art += brick(x, y, 1, C.trail, { scale: v.trail.brickSize });
        }
      }
      for (const [x, y, color] of Object.values(nodes)) art += brick(x, y, 2, color, { scale: v.trail.nodeSize });

      const x = 500 - v.card.width / 2;
      const top = 700 - v.card.height / 2;
      const bottom = top + v.card.height;
      return {
        art,
        copy:
          `<rect x="${x}" y="${top}" width="${v.card.width}" height="${v.card.height}" rx="${v.card.corners}" fill="${C.card}"/>` +
          logo(v.logo, x + 48, top + 104, { mark: C.logo, fill: C.text }) +
          copy(v.headline, x + 48, bottom - 370, { fill: C.text }) +
          copy(v.body, x + 48, bottom - 100, { fill: C.text }),
      };
    },
  },

  // 3. Tissue cross section becomes rings of bricks with studs facing out.
  {
    id: "every-cell",
    name: "Every cell",
    colors: {
      background: COLORS.white,
      text: COLORS.ink,
      logo: COLORS.pink,
      ...pickColors("pink", "blush", "tomato", "orange", "peach", "yellow", "cream", "blue", "sky"),
    },
    controls: {
      rings: {
        pattern: { type: "seed", default: 11 },
        count: { type: "stepper", default: 12, min: 3, max: 18 },
        brickSize: [1.05, 0.5, 2.5, 0.01],
        growth: [0.035, 0, 0.15, 0.005],
        spacing: [3, 0, 40, 1],
        hole: [84, 40, 300, 1],
        centerX: [900, 0, 1000, 1],
        centerY: [190, 0, 1400, 1],
        showClusters: true,
      },
      headline: headlineControls(["Every cell", "in its place"], 112),
      logo: logoControls(44),
    },
    draw(v, C, { side }) {
      const s = v.rings;
      const random = createRandom(s.pattern);
      const cx = s.centerX + side;
      const cy = s.centerY;
      const clusters = s.showClusters
        ? [
            [560 + side, 400, 104],
            [800 + side, 720, 92],
            [330 + side, 150, 80],
          ]
        : [];
      const inCluster = (x, y) => clusters.some(([gx, gy, r]) => Math.hypot(x - gx, y - gy) < r + 26);
      const zones = [
        [C.pink, C.blush],
        [C.pink, C.tomato],
        [C.orange, C.yellow],
        [C.yellow, C.cream],
        [C.cream, C.yellow, C.peach],
        [C.yellow, C.cream],
        [C.cream, C.peach, C.orange],
        [C.orange, C.yellow],
        [C.tomato, C.orange],
        [C.tomato, C.pink],
        [C.orange, C.pink, C.blush],
        [C.pink, C.tomato, C.orange],
      ];
      let art = "";
      let radius = s.hole;
      for (let i = 0; i < s.count; i++) {
        const scale = s.brickSize + i * s.growth;
        art += ring({
          cx, cy, radius, scale, random,
          palette: zones[i % zones.length],
          sizes: i < 2 ? [1, 2] : [1, 2, 2, 3],
          skip: inCluster,
        });
        radius += (CELL_H + shape.studHeight) * scale + s.spacing;
      }
      for (const [x, y, r] of clusters) {
        const inner = r * 0.34;
        art += ring({ cx: x, cy: y, radius: inner, scale: r / 150, random, palette: [C.blue, C.sky], sizes: [1] });
        art += ring({ cx: x, cy: y, radius: inner + 54 * (r / 150), scale: r / 130, random, palette: [C.tomato, C.pink], sizes: [1, 2] });
      }
      return {
        art,
        copy:
          copy(v.headline, 64 - side, 1124, { fill: C.text }) +
          logo(v.logo, 64 - side, 1332, { mark: C.logo, fill: C.text }),
      };
    },
  },

  // 4. Branching coral becomes a branching stack.
  {
    id: "living-systems",
    name: "Living systems",
    colors: {
      background: COLORS.ink,
      text: COLORS.white,
      logo: COLORS.pink,
      ...pickColors("yellow", "cream", "orange", "tomato", "pink", "red"),
      back1: "#4a1220",
      back2: "#5c1712",
      back3: "#3d1526",
    },
    controls: {
      coral: {
        pattern: { type: "seed", default: 7 },
        brickSize: [1.25, 0.6, 2.5, 0.05],
        thickness: [1, 0.5, 1.8, 0.05],
        showBackground: true,
        backgroundSize: [0.78125, 0.5, 2, 0.05],
      },
      headline: headlineControls(["Small parts,", "living systems"], 92),
      logo: logoControls(44),
    },
    draw(v, C, { side }) {
      const s = v.coral;
      const inside = (segments) => (px, py) =>
        segments.some(([x1, y1, w1, x2, y2, w2]) => {
          const dx = x2 - x1;
          const dy = y2 - y1;
          const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
          return Math.hypot(px - x1 - dx * t, py - y1 - dy * t) < ((w1 + (w2 - w1) * t) / 2) * s.thickness;
        });
      const grow = (segments, scale, random, palette) => {
        const w = CELL_W * scale;
        const h = CELL_H * scale;
        const hit = inside(segments);
        return wall({
          x: side,
          cols: Math.ceil(DESIGN_W / w),
          rows: Math.ceil(ARTBOARD_H / h),
          scale, random,
          has: (c, r) => hit((c + 0.5) * w, (r + 0.5) * h),
          palette: (c, r) => palette((r * h) / ARTBOARD_H),
        });
      };
      // The background is grown even when hidden, so the toggle never reshuffles the front.
      const random = createRandom(s.pattern);
      const back = grow(
        [
          [470, 1300, 110, 520, 940, 74],
          [520, 940, 70, 470, 720, 48],
          [470, 720, 46, 500, 560, 36],
          [520, 940, 66, 610, 760, 46],
          [610, 760, 44, 600, 620, 36],
          [60, 900, 80, 50, 560, 44],
        ],
        s.backgroundSize,
        random,
        () => [C.back1, C.back2, C.back3],
      );
      const front = grow(
        [
          [640, 1420, 330, 800, 940, 210],
          [800, 940, 210, 850, 580, 160],
          [850, 600, 150, 740, 320, 90],
          [740, 320, 90, 720, 130, 66],
          [810, 860, 110, 690, 700, 74],
          [690, 700, 74, 680, 600, 50],
          [900, 760, 90, 985, 640, 74],
          [850, 600, 150, 960, 300, 110],
          [960, 300, 110, 960, -20, 90],
          [620, 1420, 320, 330, 1180, 190],
          [330, 1180, 190, 80, 1010, 130],
          [170, 1060, 110, 180, 820, 84],
          [180, 820, 84, 260, 680, 60],
          [360, 1180, 130, 400, 980, 84],
          [400, 980, 84, 370, 860, 60],
          [930, 1420, 150, 980, 1060, 100],
        ],
        s.brickSize,
        random,
        (t) => {
          if (t < 0.18) return [C.yellow, C.cream, C.orange];
          if (t < 0.36) return [C.orange, C.yellow, C.tomato];
          if (t < 0.58) return [C.tomato, C.orange, C.pink];
          if (t < 0.78) return [C.tomato, C.pink, C.red];
          return [C.red, C.pink, C.tomato];
        },
      );
      return {
        art: (s.showBackground ? back : "") + front,
        copy:
          logo(v.logo, 64 - side, 112, { mark: C.logo, fill: C.text }) +
          copy(v.headline, 64 - side, 246, { fill: C.text }),
      };
    },
  },

  // 5. Radial diagram: studs meet studs around a shared core.
  {
    id: "find-each-other",
    name: "Find each other",
    colors: {
      background: COLORS.white,
      text: COLORS.ink,
      core: COLORS.ink,
      ...pickColors("tomato", "green", "sky", "blush"),
      box: "#f0f0f0",
    },
    controls: {
      pieces: {
        spread: [1, 0.7, 1.5, 0.01],
        rotate: { type: "angle", default: 0 },
        coreSize: [1.7, 0, 4, 0.05],
        innerSize: [2.6, 0.5, 4, 0.05],
        cornerSize: [1.7, 0.5, 4, 0.05],
        outerSize: [2.2, 0.5, 4, 0.05],
        satelliteSize: [1.7, 0, 4, 0.05],
      },
      box: { _collapsed: true, show: true, corners: [28, 0, 80, 1], iconSize: [1.75, 0, 3, 0.05] },
      headline: headlineControls(["Pieces that", "find each other"], 104),
      subhead: headlineControls(["Bring in any source. It arrives", "as bricks that already fit."], 52, { leading: 1.1 }),
      body: bodyControls(["Tables, files, events and logs,", "all cut to the same size."], 32),
    },
    draw(v, C, { side }) {
      const s = v.pieces;
      const cx = 500;
      const cy = 636;
      const around = (distance, offset, n, color, scale, inward) =>
        [0, 90, 180, 270]
          .map((base) => {
            const a = base + offset + s.rotate;
            const rad = (a * Math.PI) / 180;
            const d = distance * s.spread;
            return brick(cx + Math.sin(rad) * d, cy - Math.cos(rad) * d, n, color, { scale, rotate: inward ? a + 180 : a });
          })
          .join("");
      const art =
        around(135, 0, 2, C.tomato, s.innerSize) +
        around(196, 45, 2, C.green, s.cornerSize) +
        around(302, 0, 2, C.sky, s.outerSize, true) +
        around(330, 45, 1, C.blush, s.satelliteSize, true) +
        brick(cx, cy + 8, 2, C.core, { scale: s.coreSize });

      const left = 64 - side;
      let words = copy(v.headline, 500, 148, { fill: C.text, anchor: "middle" });
      if (v.box.show) {
        words +=
          `<rect x="${left}" y="1032" width="${872 + side * 2}" height="304" rx="${v.box.corners}" fill="${C.box}"/>` +
          copy(v.subhead, left + 40, 1110, { fill: C.text }) +
          brick(left + 96, 1262, 2, C.sky, { scale: v.box.iconSize }) +
          copy(v.body, left + 180, 1246, { fill: C.text });
      }
      return { art, copy: words };
    },
  },

  // 6. Node network around a rosette.
  {
    id: "it-clicks",
    name: "It clicks",
    colors: {
      background: COLORS.white,
      text: COLORS.ink,
      ...pickColors("sky", "tomato", "green", "yellow", "pink", "blue"),
      frame: "#d4d4d4",
    },
    controls: {
      network: {
        radius: [300, 180, 420, 1],
        lines: [14, 0, 40, 1],
        nodeSize: [2.1, 0.5, 4, 0.05],
        jointSize: [1.7, 0, 4, 0.05],
        branchSize: [1.5, 0, 4, 0.05],
      },
      rosette: {
        petals: { type: "stepper", default: 8, min: 4, max: 16, step: 2 },
        distance: [118, 60, 220, 1],
        petalSize: [1.2, 0.3, 3, 0.05],
        coreSize: [1.06, 0.3, 2, 0.02],
        rotate: { type: "angle", default: 0 },
      },
      frame: { _collapsed: true, show: true, lines: [4, 0, 20, 1], handleSize: [1.5, 0, 3, 0.05] },
      headline: headlineControls(["It all clicks"], 140),
      body: bodyControls(["Connect one brick and the next one knows", "where to go. That is the whole idea."], 34),
    },
    draw(v, C, { side }) {
      const cx = 500;
      const cy = 500;
      const n = v.network;
      const s = v.rosette;
      const random = createRandom(3);
      const diagonals = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const compass = [[0, -1, 0], [1, 0, 90], [0, 1, 180], [-1, 0, 270]];

      let frame = "";
      if (v.frame.show) {
        frame += `<path d="M${180 - side} 92H${820 + side}M${180 - side} 1308H${820 + side}M${92 - side} 200V1200M${908 + side} 200V1200" stroke="${C.frame}" stroke-width="${v.frame.lines}" stroke-dasharray="36 44"/>`;
        for (const [x, y] of diagonals) {
          frame += brick(500 + x * (408 + side), 700 + y * 608, 2, C.tomato, { scale: v.frame.handleSize });
        }
      }

      const joint = n.radius / 2;
      const branch = (n.radius * 5) / 6;
      let art = `<path d="M${compass.map(([x, y]) => `${cx + x * n.radius} ${cy + y * n.radius}`).join("L")}Z" fill="none" stroke="${C.sky}" stroke-width="${n.lines}"/>`;
      for (const [x, y] of diagonals) {
        art += `<path d="M${cx + x * joint} ${cy + y * joint}L${cx + x * (branch - 4)} ${cy + y * (branch - 4)}" stroke="${C.sky}" stroke-width="${n.lines}"/>`;
        art += brick(cx + x * joint, cy + y * joint, 1, C.tomato, { scale: n.jointSize });
        art += brick(cx + x * branch, cy + y * branch, 2, C.green, { scale: n.branchSize });
      }
      for (const [x, y, rotate] of compass) {
        art += brick(cx + x * n.radius, cy + y * n.radius, 2, C.sky, { scale: n.nodeSize, rotate });
      }
      let rosette = "";
      for (let i = 0; i < s.petals; i++) {
        const a = (i * Math.PI * 2) / s.petals;
        rosette += brick(cx + Math.sin(a) * s.distance, cy - Math.cos(a) * s.distance, 2, i % 2 ? C.pink : C.yellow, {
          scale: s.petalSize,
          rotate: (i * 360) / s.petals,
        });
      }
      rosette += ring({ cx, cy, radius: 34, scale: s.coreSize, random, palette: [C.blue], sizes: [2] });
      art += s.rotate ? `<g transform="rotate(${s.rotate} ${cx} ${cy})">${rosette}</g>` : rosette;

      const centered = { fill: C.text, anchor: "middle" };
      return { frame, art, copy: copy(v.headline, 500, 1034, centered) + copy(v.body, 500, 1128, centered) };
    },
  },

  // 7. Binary mosaic becomes a hanging wall, studs facing the headline.
  binaryWall({ id: "ones-and-zeros", name: "Ones and zeros", rise: false }),

  // 8. Progress bars become brick rows on an empty plate.
  {
    id: "three-to-nine",
    name: "Three to nine",
    colors: {
      background: "#111213",
      text: COLORS.white,
      digits: COLORS.ink,
      empty: "#67676745",
      logo: COLORS.pink,
      ...pickColors("pink", "blush", "orange", "yellow", "sky", "stone", "tomato"),
      stone: "#d2cfc9",
    },
    defaults: {
      "bricks.corners": 0,
      "bricks.studHeight": 9,
      "bricks.shade": 0.22,
      "bricks.shine": 0.53,
      "bricks.outlineColor": "#f9f9f9",
      "surface.baseplateSize": 24,
    },
    controls: {
      rows: {
        today: { type: "stepper", default: 3, min: 0, max: 10 },
        friday: { type: "stepper", default: 9, min: 0, max: 10 },
        distance: [171, 110, 320, 1],
        showEmpty: true,
        emptyLine: [1.6, 0.5, 5, 0.1],
        showNumbers: true,
      },
      strip: {
        pattern: { type: "seed", default: 5 },
        rows: { type: "stepper", default: 3, min: 0, max: 10 },
        columns: { type: "stepper", default: 20, min: 8, max: 40 },
        showDigits: false,
        digitSize: [32, 10, 60, 1],
      },
      headline: headlineControls(["Three bricks today.", "Nine by Friday."], 88),
      logo: logoControls(72),
    },
    draw(v, C, { side, width }) {
      const scale = 2;
      const cell = CELL_W * scale;
      const left = 124;
      const split = (total, pieces) => {
        const out = [];
        for (const [size, color] of pieces) {
          const n = Math.min(size, total);
          if (n > 0) out.push([n, color]);
          total -= n;
        }
        return out;
      };
      const row = (y, count, pieces) => {
        let out = "";
        let c = 0;
        for (const [n, color] of split(count, pieces)) {
          out += brick(left + (c + n / 2) * cell, y, n, color, { scale });
          c += n;
        }
        for (; v.rows.showEmpty && c < 10; c++) {
          out += brick(left + (c + 0.5) * cell, y, 1, C.empty, { scale: scale * 0.94, hollow: v.rows.emptyLine });
        }
        return out + (v.rows.showNumbers ? text([String(count)], left + 10 * cell + 36, y + 26, 76, { fill: C.text }) : "");
      };

      const fill = width / DESIGN_W;
      const stripScale = (DESIGN_W / v.strip.columns / CELL_W) * fill;
      const strip = wall({
        x: -side,
        y: ARTBOARD_H - v.strip.rows * CELL_H * stripScale,
        cols: v.strip.columns,
        rows: v.strip.rows,
        scale: stripScale,
        random: createRandom(v.strip.pattern),
        has: () => true,
        palette: () => [C.pink, C.blush, C.orange, C.yellow, C.sky, C.stone, C.tomato],
        digits: { show: v.strip.showDigits, size: v.strip.digitSize * fill, color: C.digits },
      });
      return {
        frame: strip,
        art:
          row(704, v.rows.today, [[4, C.pink], [4, C.blush], [2, C.pink]]) +
          row(704 + v.rows.distance, v.rows.friday, [[4, C.yellow], [2, C.orange], [3, C.tomato], [1, C.pink]]),
        copy:
          logo(v.logo, 500, 176, { mark: C.logo, fill: C.text, centered: true }) +
          copy(v.headline, 500, 454, { fill: C.text, anchor: "middle" }),
      };
    },
  },

  // 9. Poster 7 turned over: the wall is built up from the bottom edge.
  binaryWall({ id: "ones-and-zeros-up", name: "Ones and zeros, up", rise: true }),
];

// Versions reuse another poster's drawing and controls with their own defaults.
const versionOf = (source, { id, name, defaults }) => ({
  ...POSTERS.find((poster) => poster.id === source),
  id,
  name,
  defaults,
});

// Outlined bricks with a light edge.
const SOFT_SHAPE = {
  "bricks.corners": 4.5,
  "bricks.studWidth": 18,
  "bricks.studHeight": 10.5,
  "bricks.gap": 0,
  "bricks.shade": 0,
  "bricks.shine": 0.49,
  "bricks.outline": 1,
  "bricks.outlineColor": "#121212",
};

// The same bricks in cyan, lilac and amber, with dark gray text.
const SOFT_BRICKS = {
  ...SOFT_SHAPE,
  "colors.text": "#292929",
  "colors.pink": "#7ad8ec",
  "colors.blush": "#7ad8ec",
  "colors.tomato": "#bdb0fb",
  "colors.orange": "#fbc165",
  "colors.peach": "#bdb0fb",
  "colors.yellow": "#fbc165",
};

POSTERS.push(
  // 10. Poster 3 with a wider hole, no clusters and the soft bricks.
  versionOf("every-cell", {
    id: "persistent-memory",
    name: "Persistent memory",
    defaults: {
      ...SOFT_BRICKS,
      "rings.brickSize": 1.04,
      "rings.hole": 125,
      "rings.centerY": 23,
      "rings.showClusters": false,
      "headline.line1": "Persistent",
      "headline.line2": "Agent Memory",
      "headline.size": 100,
      "headline.x": -20,
      "logo.x": -23,
      "logo.y": -9,
      "colors.logo": "#987ef2",
      "colors.cream": "#7ad8ec",
      "colors.blue": "#7ad8ec",
      "colors.sky": "#ffb19a",
    },
  }),
  // 11. Poster 9 with the soft bricks.
  versionOf("ones-and-zeros-up", {
    id: "ones-and-zeros-soft",
    name: "Ones and zeros, soft",
    defaults: { ...SOFT_BRICKS, "colors.digits": "#292929" },
  }),
  // 12. Poster 8 with the soft bricks. Colors are spread so neighbours differ.
  versionOf("three-to-nine", {
    id: "three-to-nine-soft",
    name: "Three to nine, soft",
    defaults: {
      ...SOFT_SHAPE,
      "colors.logo": "#987ef2",
      "colors.pink": "#7ad8ec",
      "colors.orange": "#7ad8ec",
      "colors.blush": "#fbc165",
      "colors.yellow": "#fbc165",
      "colors.sky": "#bdb0fb",
      "colors.tomato": "#bdb0fb",
    },
  }),
);
