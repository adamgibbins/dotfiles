import { apps } from "./apps";
import { hyper } from "./hyper";

// Bundle IDs, most recently active first.
let recentApps: string[] = [];

function recordActive(app: HSApplication | null) {
  // Accessory apps, such as launchers, are not places to switch back to.
  if (!app?.bundleID || app.kind !== "standard") return;
  const { bundleID } = app;
  recentApps = [bundleID, ...recentApps.filter((id) => id !== bundleID)];
}

recordActive(hs.application.frontmost());
hs.application.on("didActivate", recordActive);

function focusPreviousApp(currentID: string) {
  for (const bundleID of recentApps) {
    if (bundleID === currentID) continue;
    const app = hs.application.matchingBundleID(bundleID);
    if (!app) continue;
    const window = app.focusedWindow ?? app.mainWindow;
    if (window) window.focus();
    else void hs.application.launchOrFocus(bundleID);
    return;
  }
}

function toggleApp(bundleID: string) {
  if (hs.application.frontmost()?.bundleID === bundleID) {
    focusPreviousApp(bundleID);
  } else {
    void hs.application.launchOrFocus(bundleID);
  }
}

for (const { bundleID, key } of apps) {
  if (key) hs.hotkey.bind(hyper, key, () => toggleApp(bundleID));
}
