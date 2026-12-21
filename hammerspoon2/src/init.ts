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


const apps = {
  a: "com.superlogical.rex",
  b: "org.mozilla.firefox",
  d: "dev.vencord.vesktop",
  e: "com.microsoft.VSCode",
  m: "com.fastmail.mac.Fastmail",
  n: "md.obsidian",
  o: "com.omnigroup.OmniFocus4",
  s: "com.spotify.client",
  t: "com.t3tools.t3code",
  w: "net.whatsapp.WhatsApp",
};

for (const [key, bundleID] of Object.entries(apps)) {
  hs.hotkey.bind(hyper, key, () => toggleApp(bundleID));
}

type Rect = { x: number; y: number; w: number; h: number };

const ultrawide = "C49RG9x";

const findUltrawide = () => hs.screen.all().find((s) => s.name === ultrawide);

const middle: Rect = { x: 1130, y: 0, w: 2860, h: 1409 };

const bottomLeft: Rect = { x: 0, y: 809, w: 1130, h: 600 };

const middleApps = [
  "com.superlogical.rex",
  "com.t3tools.t3code",
  "com.anthropic.claudefordesktop",
  "org.mozilla.firefox",
  "com.microsoft.VSCode",
  "com.fastmail.mac.Fastmail",
  "com.google.Chrome",
];

const ultrawidePlacements: Record<string, Rect> = {
  "com.spotify.client": { x: 3990, y: 809, w: 1130, h: 601 },
  "md.obsidian": { x: 3990, y: 0, w: 1130, h: 1409 },
  "com.omnigroup.OmniFocus4": { x: 3990, y: 0, w: 1130, h: 809 },
  "dev.vencord.vesktop": { x: 0, y: 0, w: 1130, h: 809 },
  "net.whatsapp.WhatsApp": bottomLeft,
  "org.whispersystems.signal-desktop": bottomLeft,
  "com.tinyspeck.slackmacgap": bottomLeft,
  ...Object.fromEntries(middleApps.map((id) => [id, middle])),
};

const allBundleIDs = Object.keys(ultrawidePlacements);

const fullScreenPlacements: Record<string, "fill"> = Object.fromEntries(
  allBundleIDs.map((id) => [id, "fill"]),
);

function activeLayout() {
  const screen = findUltrawide();
  if (screen) return { screen, placements: ultrawidePlacements };
  return { screen: hs.screen.primary(), placements: fullScreenPlacements };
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

function place(window: HSWindow, bundleID: string) {
  const { screen, placements } = activeLayout();
  const offset = placements[bundleID];
  if (!screen || !offset) return false;
  const { x, y, w, h } = screen.frame;
  const target =
    offset === "fill"
      ? new HSRect(x, y, w, h)
      : new HSRect(x + offset.x, y + offset.y, offset.w, offset.h);
  if (window.frame?.equals(target)) return false;
  window.frame = target;
  return true;
}

const filters = new Map<string, HSWindowFilter>();

for (const bundleID of allBundleIDs) {
  const filter = hs.windowfilter.create(bundleID);
  if (filter) filters.set(bundleID, filter);
}

for (const [bundleID, filter] of filters) {
  filter.on("windowCreated", (window) => {
    if (window && place(window, bundleID))
      flash(`Moved ${window.application?.name ?? "window"}`);
  });
}

function placeAll() {
  for (const [bundleID, filter] of filters) {
    filter.windows().forEach((window) => place(window, bundleID));
  }
}

hs.hotkey.bind(hyper, "r", placeAll);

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
      placeAll();
      flash("Arranged windows");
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
  const day = isToday ? "" : `${next.startDate.toLocaleDateString([], { weekday: "short" })} `;
  const time = next.startDate.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  nextEventItem.title = `${day}${time} ${truncate(next.title)}`;
  nextEventItem.show();
}

nextEventItem.setClickCallback(() => {
  void hs.application.launchOrFocus("com.apple.iCal");
});

hs.power.on("systemDidWake", showNextEvent);

showNextEvent();
hs.timer.doEvery(15, showNextEvent);
