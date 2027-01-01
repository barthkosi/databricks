// Connects DialKit to the posters: live controls, one poster at a time, PNG export.
const { createDialKit, createDialRoot } = window.DialKit;

// Artboard widths for a height of 1400. All posters always share one format.
const FORMATS = { "3:4": 1050, "4:5": 1120, "5:7": 1000 };
const FONT_FAMILY = "'Host Grotesk', system-ui, sans-serif";

const color = (value) => ({ type: "color", default: value, allowGradient: false });

// Replaces control defaults by dot path, in the format DialKit copies.
function applyDefaults(config, defaults = {}) {
  for (const [path, value] of Object.entries(defaults)) {
    const keys = path.split(".");
    const last = keys.pop();
    const folder = keys.reduce((node, key) => node?.[key], config);
    const control = folder?.[last];
    if (control === undefined) throw new Error(`Unknown control: ${path}`);
    if (Array.isArray(control)) folder[last] = [value, ...control.slice(1)];
    else if (typeof control === "object") folder[last] = { ...control, default: value };
    else folder[last] = value;
  }
  return config;
}

// Every default equals the original design, so an untouched panel changes nothing.
function panelConfig(poster) {
  const config = {
    exportPng: { type: "action", label: "Export PNG" },
    ...poster.controls,
    bricks: {
      _collapsed: true,
      corners: [REFERENCE_SHAPE.corners, 0, 12, 0.5],
      studWidth: [REFERENCE_SHAPE.studWidth, 8, 21, 0.5],
      studHeight: [REFERENCE_SHAPE.studHeight, 3, 20, 0.5],
      gap: [0, 0, 12, 0.5],
      shade: [0, 0, 0.6, 0.01],
      shine: [0, 0, 0.8, 0.01],
      outline: [0, 0, 6, 0.25],
      outlineColor: color(REFERENCE_SHAPE.outlineColor),
    },
    surface: {
      _collapsed: true,
      baseplate: [0, 0, 0.5, 0.01],
      baseplateSize: [50, 24, 140, 1],
      grain: [0, 0, 0.5, 0.01],
    },
    artwork: {
      _collapsed: true,
      scale: [1, 0.3, 3, 0.01],
      x: [0, -700, 700, 1],
      y: [0, -900, 900, 1],
      rotate: { type: "angle", default: 0 },
    },
    colors: {
      _collapsed: true,
      ...Object.fromEntries(Object.entries(poster.colors).map(([name, value]) => [name, color(value)])),
    },
  };
  return applyDefaults(structuredClone(config), poster.defaults);
}

const settings = createDialKit(
  "All posters",
  {
    format: {
      type: "select",
      default: "3:4",
      options: [
        { value: "3:4", label: "3:4 Instagram" },
        { value: "4:5", label: "4:5 Instagram" },
        { value: "5:7", label: "5:7 original" },
      ],
    },
    exportWidth: {
      type: "select",
      default: "1080",
      options: [
        { value: "1080", label: "1080 px" },
        { value: "2160", label: "2160 px" },
      ],
    },
    exportAll: { type: "action", label: `Export all ${POSTERS.length}` },
  },
  { id: "posters", persist: true, onAction: () => exportAll() },
);

const element = (poster) => document.getElementById(poster.id);
const values = {};
let open = null;
let openDial = null;

function createPosterDial(poster) {
  return createDialKit(poster.name, panelConfig(poster), {
    id: `poster-${poster.id}`,
    persist: true,
    onAction: () => exportOne(poster),
  });
}

function surface(poster, v, board) {
  const area = `x="${-board.side}" y="0" width="${board.width}" height="${ARTBOARD_H}"`;
  let behind = `<rect ${area} fill="${v.colors.background}"/>`;
  let above = "";
  if (v.surface.baseplate > 0) {
    const size = v.surface.baseplateSize;
    const id = `baseplate-${poster.id}`;
    behind += `<pattern id="${id}" x="500" y="0" width="${size}" height="${size}" patternUnits="userSpaceOnUse"><circle cx="${size / 2}" cy="${size / 2}" r="${size * 0.3}" fill="${v.colors.text}"/></pattern><rect ${area} fill="url(#${id})" opacity="${v.surface.baseplate}"/>`;
  }
  if (v.surface.grain > 0) {
    const id = `grain-${poster.id}`;
    above = `<filter id="${id}" ${area} filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="2" seed="4"/><feColorMatrix values="0 12 0 0 -5.5 0 12 0 0 -5.5 0 12 0 0 -5.5 0 0 0 0 1"/></filter><rect ${area} filter="url(#${id})" opacity="${v.surface.grain}"/>`;
  }
  return { behind, above };
}

function render(poster) {
  const v = values[poster.id];
  const width = FORMATS[settings.values.format];
  const board = { width, side: (width - DESIGN_W) / 2 };
  shape = v.bricks;
  const { frame = "", art, copy: words } = poster.draw(v, v.colors, board);
  const { scale, x, y, rotate } = v.artwork;
  const moved = scale !== 1 || x || y || rotate;
  const artwork = moved
    ? `<g transform="translate(${500 + x} ${700 + y}) rotate(${rotate}) scale(${scale}) translate(-500 -700)">${art}</g>`
    : art;
  const { behind, above } = surface(poster, v, board);
  element(poster).innerHTML =
    `<svg viewBox="${-board.side} 0 ${width} ${ARTBOARD_H}" role="img" aria-label="${poster.name} poster" font-family="${FONT_FAMILY}">${behind}${frame}${artwork}${words}${above}</svg>`;
}

function renderAll() {
  document.documentElement.style.setProperty("--artboard-width", FORMATS[settings.values.format]);
  POSTERS.forEach(render);
}

// Single view. The address holds the open poster, so back and reload both work.
function showFromAddress() {
  const next = POSTERS.find((poster) => `#${poster.id}` === location.hash) ?? null;
  if (next === open) return;
  const previous = open;
  open = next;

  openDial?.destroy();
  openDial = null;
  POSTERS.forEach((poster) => element(poster).classList.toggle("is-open", poster === open));
  document.body.dataset.view = open ? "single" : "all";
  document.querySelector(".pager").hidden = !open;

  if (!open) {
    if (previous) element(previous).scrollIntoView({ block: "center" });
    return;
  }
  const index = POSTERS.indexOf(open);
  const at = (step) => `#${POSTERS[(index + step + POSTERS.length) % POSTERS.length].id}`;
  document.getElementById("previous").href = at(-1);
  document.getElementById("next").href = at(1);
  document.getElementById("count").textContent = `${index + 1} / ${POSTERS.length}`;
  window.scrollTo(0, 0);

  const poster = open;
  openDial = createPosterDial(poster);
  openDial.subscribe((current) => {
    values[poster.id] = current;
    render(poster);
  });
}

document.addEventListener("keydown", (event) => {
  const typing = event.target.closest("#dials, input, textarea, [contenteditable]");
  if (!open || typing || event.metaKey || event.ctrlKey || event.altKey) return;
  if (event.key === "ArrowLeft") document.getElementById("previous").click();
  if (event.key === "ArrowRight") document.getElementById("next").click();
  if (event.key === "Escape") location.hash = "";
});

// Export. An SVG drawn to a canvas cannot load web fonts, so the font is embedded.
let embeddedFont;

function toDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function loadFont() {
  const get = async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Font request failed: ${response.status}`);
    return response;
  };
  let css = await (await get(document.getElementById("poster-font").href)).text();
  const urls = [...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map((match) => match[1]))];
  for (const url of urls) css = css.replaceAll(url, await toDataUrl(await (await get(url)).blob()));
  return css;
}

async function toPng(poster) {
  embeddedFont ??= loadFont();
  let css;
  try {
    css = await embeddedFont;
  } catch (error) {
    embeddedFont = undefined;
    throw error;
  }
  const width = Number(settings.values.exportWidth);
  const height = Math.round((width * ARTBOARD_H) / FORMATS[settings.values.format]);
  const svg = element(poster).querySelector("svg").cloneNode(true);
  svg.setAttribute("width", width);
  svg.setAttribute("height", height);
  const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
  style.textContent = `${css} text { text-rendering: geometricPrecision; }`;
  svg.prepend(style);

  const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: "image/svg+xml" }));
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d").drawImage(image, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
    const number = String(POSTERS.indexOf(poster) + 1).padStart(2, "0");
    return { blob, name: `databricks-${number}-${poster.id}-${width}x${height}.png` };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function download(poster) {
  const { blob, name } = await toPng(poster);
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

async function exportOne(poster) {
  try {
    await download(poster);
  } catch (error) {
    console.error(error);
    alert(`Export failed. ${error.message}`);
  }
}

async function exportAll() {
  try {
    for (const poster of POSTERS) {
      await download(poster);
      // Browsers drop downloads that start at the same moment.
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  } catch (error) {
    console.error(error);
    alert(`Export failed. ${error.message}`);
  }
}

async function start() {
  await Promise.allSettled([400, 500].map((weight) => document.fonts.load(`${weight} 44px 'Host Grotesk'`)));
  measureWordmark();
  // Read each poster's saved values, then release its panel until it is opened.
  for (const poster of POSTERS) {
    const dial = createPosterDial(poster);
    values[poster.id] = dial.getValues();
    dial.destroy();
  }
  settings.subscribe(renderAll);
  createDialRoot({ target: document.getElementById("dials"), mode: "inline", theme: "dark" });
  window.addEventListener("hashchange", showFromAddress);
  showFromAddress();
  document.body.dataset.ready = "true";
}

start();
