import { apps } from "./apps";
import { hyper } from "./hyper";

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

for (const { bundleID, key } of apps) {
  if (key) hs.hotkey.bind(hyper, key, () => toggleApp(bundleID));
}
