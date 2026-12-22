// Hyper is provided by https://hyperkey.app/
const hyper = ["cmd", "alt", "ctrl", "shift"];

hs.ipc.start();

let activeWindow: HSWindow | null =
  hs.application.frontmost()?.focusedWindow ?? null;
let previousWindow: HSWindow | null = null;

hs.application.on("didActivate", (app) => {
  if (!app) return;
  if (activeWindow?.application?.bundleID !== app.bundleID) {
    previousWindow = activeWindow;
  }
  activeWindow = app.focusedWindow ?? app.mainWindow;
});

function toggleApp(bundleID: string) {
  if (hs.application.frontmost()?.bundleID === bundleID) {
    previousWindow?.focus();
    return;
  }
  void hs.application.launchOrFocus(bundleID);
}

// A slot is a rect in unit coordinates, relative to the screen frame.
type Slot = { x: number; y: number; w: number; h: number };

const fill: Slot = { x: 0, y: 0, w: 1, h: 1 };

const sideWidth = 0.22;
const topHeight = 0.57;
const slots = {
  middle: { x: sideWidth, y: 0, w: 1 - 2 * sideWidth, h: 1 },
  leftTop: { x: 0, y: 0, w: sideWidth, h: topHeight },
  leftBottom: { x: 0, y: topHeight, w: sideWidth, h: 1 - topHeight },
  rightFull: { x: 1 - sideWidth, y: 0, w: sideWidth, h: 1 },
  rightTop: { x: 1 - sideWidth, y: 0, w: sideWidth, h: topHeight },
  rightBottom: {
    x: 1 - sideWidth,
    y: topHeight,
    w: sideWidth,
    h: 1 - topHeight,
  },
};

type AppConfig = { bundleID: string; slot: Slot; key?: string };

const apps: AppConfig[] = [
  { bundleID: "com.superlogical.rex", key: "a", slot: slots.middle },
  { bundleID: "org.mozilla.firefox", key: "b", slot: slots.middle },
  { bundleID: "dev.vencord.vesktop", key: "d", slot: slots.leftTop },
  { bundleID: "com.microsoft.VSCode", key: "e", slot: slots.middle },
  { bundleID: "com.fastmail.mac.Fastmail", key: "m", slot: slots.middle },
  { bundleID: "md.obsidian", key: "n", slot: slots.rightFull },
  { bundleID: "com.omnigroup.OmniFocus4", key: "o", slot: slots.rightTop },
  { bundleID: "com.spotify.client", key: "s", slot: slots.rightBottom },
  { bundleID: "com.t3tools.t3code", key: "t", slot: slots.middle },
  { bundleID: "net.whatsapp.WhatsApp", key: "w", slot: slots.leftBottom },
  { bundleID: "com.anthropic.claudefordesktop", slot: slots.middle },
  { bundleID: "com.google.Chrome", slot: slots.middle },
  { bundleID: "org.whispersystems.signal-desktop", slot: slots.leftBottom },
  { bundleID: "com.tinyspeck.slackmacgap", slot: slots.leftBottom },
];

for (const { bundleID, key } of apps) {
  if (key) hs.hotkey.bind(hyper, key, () => toggleApp(bundleID));
}

const ultrawide = "C49RG9x";

const findUltrawide = () => hs.screen.all().find((s) => s.name === ultrawide);

function activeLayout() {
  const screen = findUltrawide();
  if (screen) return { screen, usesSlots: true };
  return { screen: hs.screen.primary(), usesSlots: false };
}

function flash(text: string) {
  const { screen } = activeLayout();
  if (!screen) return;
  const w = 300;
  const h = 56;
  const { x, y, w: sw, h: sh } = screen.frame;
  const canvas = hs.canvas.create({
    x: x + (sw - w) / 2,
    y: y + sh * 0.2,
    w,
    h,
  });
  canvas.level("screenSaver");
  canvas.ignoreMouseEvents(true);
  canvas.appendElements([
    {
      type: "rectangle",
      action: "fill",
      fillColor: { red: 0, green: 0, blue: 0, alpha: 0.8 },
      roundedRectRadii: 16,
    },
    {
      type: "text",
      text,
      textSize: 20,
      textColor: { red: 1, green: 1, blue: 1, alpha: 1 },
      textAlignment: "center",
      frame: { x: 0, y: 14, w, h: 30 },
    },
  ]);
  canvas.show(0.1);
  hs.timer.doAfter(0.6, () => canvas.destroy(0.3));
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

function place(window: HSWindow, app: AppConfig) {
  if (!window.isStandard || window.isFullscreen || window.isMinimized) {
    return false;
  }
  const { screen, usesSlots } = activeLayout();
  if (!screen) return false;
  const { x, y, w, h } = usesSlots ? app.slot : fill;
  const target = new HSRect(x, y, w, h).fromUnitRect(screen.frame).floor();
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
      flash(`Moved ${window.application?.name ?? "window"}`);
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
  if (placeAll() > 0) flash("Arranged windows");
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
      if (activeLayout().usesSlots && placeAll() > 0) flash("Arranged windows");
    } else if (++polls >= 60) {
      timer.stop();
    }
  });
  readyTimer = timer;
}

hs.screen.on("change", placeWhenReady);
hs.power.on("systemDidWake", placeWhenReady);

const audioOutput = "Scarlett Solo USB";

hs.audiodevice.on("dev+", (device) => {
  if (device?.name === audioOutput && "setDefaultOutputDevice" in device) {
    device.setDefaultOutputDevice();
  }
});

hs.spoons.use("MouseCircle", {
  source: "cmsj/Spoons2",
  hotkeys: { show: [hyper, "]"] },
});

hs.permissions.requestNotifications().then((granted) => {
  if (granted) hs.notify.show("Hammerspoon", "Config loaded");
});

const nextEventItem = hs.menubar.create();

const shownCalendars = ["General"];

const maxTitleLength = 30;

const truncate = (text: string) =>
  text.length > maxTitleLength ? `${text.slice(0, maxTitleLength - 1)}…` : text;

async function showNextEvent() {
  if (!hs.permissions.checkCalendars()) await hs.permissions.requestCalendars();
  const now = new Date();
  const horizon = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const next = hs.eventkit
    .events(now, horizon)
    .filter(
      (e) =>
        !e.isAllDay &&
        e.status !== "canceled" &&
        e.startDate > now &&
        shownCalendars.includes(e.calendarTitle ?? ""),
    )
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())[0];
  if (!next) return nextEventItem.hide();
  const isToday = next.startDate.toDateString() === now.toDateString();
  const day = isToday
    ? ""
    : `${next.startDate.toLocaleDateString([], { weekday: "short" })} `;
  const time = next.startDate.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  nextEventItem.title = `${day}${time} ${truncate(next.title)}`;
  nextEventItem.show();
}

nextEventItem.setClickCallback(() => {
  void hs.application.launchOrFocus("com.apple.iCal");
});

hs.power.on("systemDidWake", showNextEvent);

showNextEvent();
hs.timer.doEvery(15, showNextEvent);
