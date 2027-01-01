// Floating DialKit panel for the landing page wall.
const { createDialKit, createDialRoot } = window.DialKit;

const color = (value) => ({ type: "color", default: value, allowGradient: false });

const dial = createDialKit(
  "Landing bricks",
  {
    wall: {
      pattern: { type: "seed", default: 21 },
      // Pixels between the buttons and the wall below them.
      centerGap: [48, 0, 240, 1],
      // 0 is level with the center, 100 reaches the nav.
      sideHeight: [75, 0, 100, 1],
      sideGap: [156, 0, 200, 1],
      // 0 is a straight shaft, higher climbs later.
      curve: [0.4, 0, 3, 0.05],
      roughness: [1.6, 0, 8, 0.1],
      showDigits: false,
      digitSize: [18, 8, 32, 1],
    },
    size: {
      // Width of one stud as a percent of the screen, kept between min and max px.
      screenShare: [2, 1, 8, 0.1],
      min: [26, 12, 60, 1],
      max: [44, 20, 120, 1],
    },
    bricks: {
      _collapsed: true,
      corners: [4.5, 0, 12, 0.5],
      studWidth: [18, 8, 21, 0.5],
      studHeight: [10.5, 3, 20, 0.5],
      gap: [0, 0, 12, 0.5],
      shade: [0, 0, 0.6, 0.01],
      shine: [0.49, 0, 0.8, 0.01],
      outline: [1, 0, 6, 0.25],
      outlineColor: color("#121212"),
    },
    colors: {
      _collapsed: true,
      cyan: color("#7ad8ec"),
      amber: color("#fbc165"),
      lilac: color("#bdb0fb"),
      stone: color("#d2cfc9"),
      digits: color("#292929"),
    },
  },
  { id: "landing-wall", persist: true },
);

let frame = 0;
function schedule() {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => renderLandingBricks(dial.getValues()));
}

dial.subscribe(schedule);
createDialRoot({ mode: "popover", theme: "dark", position: "bottom-right", defaultOpen: false });

const resize = new ResizeObserver(schedule);
resize.observe(document.getElementById("brick-field"));
resize.observe(document.querySelector(".hero-content"));
document.fonts.ready.then(schedule);
