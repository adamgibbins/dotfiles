// Hyper is provided by https://hyperkey.app/
const hyper = ["cmd", "alt", "ctrl", "shift"];

hs.ipc.start()

let previousFocus = null;

function toggleApp(bundleID) {
  const focused = hs.window.focusedWindow();
  const frontmost = hs.application.frontmost();
  if (frontmost && frontmost.bundleID === bundleID && previousFocus) {
    previousFocus.focus();
    previousFocus = focused;
  } else {
    previousFocus = focused;
    hs.application.launchOrFocus(bundleID);
  }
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
  w: "net.whatsapp.WhatsApp",
};

for (const [key, bundleID] of Object.entries(apps)) {
  hs.hotkey.bind(hyper, key, () => toggleApp(bundleID));
}

let circle = null;

function showMouse() {
  if (circle) circle.destroy();
  const size = 600;
  const { x, y } = hs.mouse.absolutePosition();
  const canvas = hs.canvas.create({ x: x - size / 2, y: y - size / 2, w: size, h: size });
  circle = canvas;
  canvas.level("screenSaver");
  canvas.ignoreMouseEvents(true);
  canvas.appendElements([
    {
      type: "circle",
      action: "stroke",
      center: { x: size / 2, y: size / 2 },
      radius: 290,
      strokeColor: { red: 1, green: 0, blue: 0, alpha: 1 },
      strokeWidth: 2,
    },
  ]);
  canvas.show();
  hs.canvas
    .animate({ duration: 0.5, curve: "easeOut" }, () => {
      canvas.setElementAttribute(0, "radius", 35);
      canvas.setElementAttribute(0, "strokeWidth", 6);
    })
    .then(() => hs.timer.doAfter(0.6, () => canvas.destroy(0.4)));
}

hs.hotkey.bind(hyper, "]", showMouse);

hs.permissions.requestNotifications().then((granted) => {
  if (granted) hs.notify.show("Hammerspoon", "Config loaded");
});
