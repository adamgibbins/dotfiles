// Compiles the config and runs it the way Hammerspoon does, against a fake hs.
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { after, before, test } = require("node:test");
const vm = require("node:vm");

let buildDir;

before(() => {
  buildDir = fs.mkdtempSync(path.join(os.tmpdir(), "hammerspoon2-"));
  const project = path.join(__dirname, "..");
  execFileSync("tsc", ["-p", project, "--outDir", buildDir], {
    stdio: "inherit",
  });
});

after(() => fs.rmSync(buildDir, { recursive: true, force: true }));

function createFakeHs() {
  const hotkeys = {};
  const running = {};
  const activationListeners = [];
  const menubarItem = { setClickCallback() {}, show() {}, hide() {} };
  let frontmost = null;

  const hs = {
    ipc: { start() {} },
    application: {
      frontmost: () => frontmost,
      matchingBundleID: (id) => running[id] ?? null,
      launchOrFocus: async () => true,
      on: (event, listener) => {
        if (event === "didActivate") activationListeners.push(listener);
      },
    },
    hotkey: { bind: (_mods, key, pressed) => (hotkeys[key] = pressed) },
    screen: { all: () => [], primary: () => null, on() {} },
    windowfilter: { create: () => ({ on() {}, windows: () => [] }) },
    power: { on() {} },
    audiodevice: { allOutputDevices: () => [], on() {} },
    timer: { doEvery: () => ({ stop() {} }) },
    menubar: { create: () => menubarItem },
    eventkit: { events: () => [] },
    spoons: { use: async () => ({}) },
    notify: { show() {} },
    permissions: {
      checkCalendars: () => true,
      requestNotifications: async () => true,
    },
  };

  return {
    hs,
    hotkeys,
    menubarItem,
    launch(bundleID) {
      const app = { bundleID, kind: "standard", focusedWindow: null };
      running[bundleID] = app;
      return app;
    },
    quit: (app) => delete running[app.bundleID],
    activate(app) {
      frontmost = app;
      for (const listener of activationListeners) listener(app);
    },
  };
}

// Modules get a CommonJS wrapper. init.js runs as a plain script without one.
function loadConfig(hs) {
  const context = vm.createContext({ hs });
  const cache = {};
  context.require = (id) => {
    const file = path.join(buildDir, `${id}.js`);
    if (!cache[file]) {
      const module = (cache[file] = { exports: {} });
      const source = fs.readFileSync(file, "utf8");
      vm.runInContext(`(function(module,exports,require){${source}\n})`, context, {
        filename: file,
      })(module, module.exports, context.require);
    }
    return cache[file].exports;
  };
  const init = path.join(buildDir, "init.js");
  vm.runInContext(fs.readFileSync(init, "utf8"), context, { filename: init });
}

function createWindow() {
  const window = { focusCount: 0, focus: () => window.focusCount++ };
  return window;
}

test("config loads and binds hotkeys", () => {
  const { hs, hotkeys } = createFakeHs();
  loadConfig(hs);
  assert.ok(hotkeys.b);
  assert.ok(hotkeys.r);
});

test("toggling the frontmost app focuses the previous app's current window", () => {
  const fake = createFakeHs();
  loadConfig(fake.hs);
  const firefox = fake.launch("org.mozilla.firefox");
  const obsidian = fake.launch("md.obsidian");
  const oldWindow = (firefox.focusedWindow = createWindow());
  fake.activate(firefox);
  const newWindow = (firefox.focusedWindow = createWindow());
  fake.activate(obsidian);

  fake.hotkeys.n();

  assert.equal(oldWindow.focusCount, 0);
  assert.equal(newWindow.focusCount, 1);
});

test("toggling the frontmost app skips apps that have quit", () => {
  const fake = createFakeHs();
  loadConfig(fake.hs);
  const spotify = fake.launch("com.spotify.client");
  const obsidian = fake.launch("md.obsidian");
  const firefox = fake.launch("org.mozilla.firefox");
  spotify.focusedWindow = createWindow();
  for (const app of [spotify, obsidian, firefox]) fake.activate(app);
  fake.quit(obsidian);

  fake.hotkeys.b();

  assert.equal(spotify.focusedWindow.focusCount, 1);
});

for (const [minutes, expected] of [
  [45, "in 45m"],
  [60, "in 1h"],
  [119, "in 1h"],
  [26 * 60, "in 26h"],
]) {
  test(`an event ${minutes} minutes away shows as "${expected}"`, () => {
    const { hs, menubarItem } = createFakeHs();
    let startDate;
    hs.eventkit.events = (from) => {
      startDate = new Date(from.getTime() + minutes * 60_000);
      return [{ title: "Dentist", calendarTitle: "General", startDate }];
    };
    loadConfig(hs);
    const time = startDate.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
    assert.equal(menubarItem.title, `${expected} at ${time} Dentist`);
  });
}
