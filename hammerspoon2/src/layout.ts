import { type AppConfig, type Slot, apps, fill } from "./apps";
import { flash } from "./flash";
import { hyper } from "./hyper";

const ultrawide = "C49RG9x";

const findUltrawide = () => hs.screen.all().find((s) => s.name === ultrawide);

function activeLayout() {
  const screen = findUltrawide();
  if (screen) return { screen, usesSlots: true };
  return { screen: hs.screen.primary(), usesSlots: false };
}

function announce(text: string) {
  const { screen } = activeLayout();
  if (screen) flash(text, screen);
}

const frameTolerance = 2;

function framesMatch(a: HSRect, b: HSRect) {
  return (
    Math.abs(a.x - b.x) <= frameTolerance &&
    Math.abs(a.y - b.y) <= frameTolerance &&
    Math.abs(a.w - b.w) <= frameTolerance &&
    Math.abs(a.h - b.h) <= frameTolerance
  );
}

// Rounds edges rather than sizes, so adjacent slots meet and outer slots reach
// the screen edge.
function slotFrame(slot: Slot, screen: HSScreen) {
  const { x, y, w, h } = new HSRect(
    slot.x,
    slot.y,
    slot.w,
    slot.h,
  ).fromUnitRect(screen.frame);
  const left = Math.round(x);
  const top = Math.round(y);
  return new HSRect(
    left,
    top,
    Math.round(x + w) - left,
    Math.round(y + h) - top,
  );
}

function place(window: HSWindow, app: AppConfig) {
  if (!window.isStandard || window.isFullscreen || window.isMinimized) {
    return false;
  }
  const { screen, usesSlots } = activeLayout();
  if (!screen) return false;
  const target = slotFrame(usesSlots ? app.slot : fill, screen);
  if (window.frame && framesMatch(window.frame, target)) return false;
  window.frame = target;
  return true;
}

const filters = new Map<AppConfig, HSWindowFilter>();

for (const app of apps) {
  const filter = hs.windowfilter.create(app.bundleID);
  if (filter) filters.set(app, filter);
}

for (const [app, filter] of filters) {
  filter.on("windowCreated", (window) => {
    if (window && place(window, app))
      announce(`Moved ${window.application?.name ?? "window"}`);
  });
}

function placeAll() {
  let moved = 0;
  for (const [app, filter] of filters) {
    for (const window of filter.windows()) {
      if (place(window, app)) moved++;
    }
  }
  return moved;
}

hs.hotkey.bind(hyper, "r", () => {
  if (placeAll() > 0) announce("Arranged windows");
});

let readyTimer: HSTimer | null = null;

function placeWhenReady() {
  if (readyTimer) readyTimer.stop();
  let lastFrame = "";
  let stablePolls = 0;
  let polls = 0;
  const timer = hs.timer.doEvery(1, () => {
    const { screen } = activeLayout();
    const frame = screen ? JSON.stringify(screen.frame) : "";
    stablePolls = frame && frame === lastFrame ? stablePolls + 1 : 0;
    lastFrame = frame;
    if (stablePolls >= 3) {
      timer.stop();
      if (activeLayout().usesSlots && placeAll() > 0)
        announce("Arranged windows");
    } else if (++polls >= 60) {
      timer.stop();
    }
  });
  readyTimer = timer;
}

hs.screen.on("change", placeWhenReady);
hs.power.on("systemDidWake", placeWhenReady);
