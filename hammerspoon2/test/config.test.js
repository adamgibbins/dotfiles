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
  const launched = [];
  const openedURLs = [];
  const timers = [];
  const clock = { now: Date.now() };
  const menubarItem = {
    setClickCallback(fn) {
      this.click = fn;
    },
    popUpMenu(entries) {
      this.menu = entries;
    },
    show() {},
    hide() {},
  };
  let frontmost = null;

  const hs = {
    ipc: { start() {} },
    application: {
      frontmost: () => frontmost,
      matchingBundleID: (id) => running[id] ?? null,
      launchOrFocus: async (id) => launched.push(id),
      on: (event, listener) => {
        if (event === "didActivate") activationListeners.push(listener);
      },
    },
    hotkey: { bind: (_mods, key, pressed) => (hotkeys[key] = pressed) },
    screen: { all: () => [], primary: () => null, on() {} },
    windowfilter: { create: () => ({ on() {}, windows: () => [] }) },
    power: { on() {} },
    audiodevice: { allOutputDevices: () => [], on() {} },
    timer: {
      doEvery: (_seconds, fn) => {
        timers.push(fn);
        return { stop() {} };
      },
    },
    fs: { homeDirectory: () => "/home" },
    location: {
      get: () => ({
        latitude: 51.5,
        longitude: -0.1,
        timestamp: clock.now / 1000,
      }),
    },
    task: { runAsync: async () => ({ stdout: "null" }) },
    menubar: { create: () => menubarItem },
    eventkit: { events: () => [] },
    urlevent: { openURL: (url) => openedURLs.push(url) },
    spoons: { use: async () => ({}) },
    notify: { show() {} },
    permissions: {
      checkCalendars: () => true,
      checkLocation: () => true,
      requestNotifications: async () => true,
    },
  };

  return {
    hs,
    hotkeys,
    menubarItem,
    launched,
    openedURLs,
    clock,
    tick(minutes = 0) {
      clock.now += minutes * 60_000;
      timers.forEach((fn) => fn());
    },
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
function loadConfig(hs, clock) {
  const context = vm.createContext({ hs, console: { error() {} } });
  if (clock) {
    context.clock = clock;
    vm.runInContext("Date.now = () => clock.now", context);
  }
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

function clickEvent(details, button = "left") {
  const fake = createFakeHs();
  const startDate = new Date(Date.now() + 60 * 60_000);
  const event = {
    title: "Dentist",
    calendarTitle: "General",
    startDate,
    endDate: new Date(startDate.getTime() + 30 * 60_000),
    location: null,
    notes: null,
    url: null,
    ...details,
  };
  fake.hs.eventkit.events = () => [event];
  loadConfig(fake.hs);
  fake.menubarItem.click(button, []);
  const { menu } = fake.menubarItem;
  return {
    ...fake,
    menu,
    titles: menu?.map((entry) => entry.title),
    choose: (title) => menu.find((entry) => entry.title === title).fn(),
  };
}

test("clicking an event without details shows its full title and time", () => {
  const title = "A title much too long to fit in the menu bar";
  const { titles, launched, choose } = clickEvent({
    title,
    startDate: new Date(2099, 0, 5, 15, 30),
    endDate: new Date(2099, 0, 5, 16, 0),
  });
  assert.equal(titles.length, 2);
  assert.equal(titles[0], title);
  assert.match(titles[1], /30.* – .*00/);
  assert.deepEqual(launched, []);
  choose(titles[1]);
  assert.deepEqual(launched, ["com.apple.iCal"]);
});

test("an event ending on another day shows both dates", () => {
  const startDate = new Date(2099, 0, 5, 23, 0);
  const endDate = new Date(2099, 0, 6, 1, 0);
  const [, time] = clickEvent({ startDate, endDate }).titles;
  const [start, end] = time.split(" – ");
  assert.match(start, /5/);
  assert.match(end, /6/);
});

test("right-clicking opens Calendar without a menu", () => {
  const { menu, launched } = clickEvent({}, "right");
  assert.equal(menu, undefined);
  assert.deepEqual(launched, ["com.apple.iCal"]);
});

test("choosing the location opens it in Maps", () => {
  const { choose, openedURLs } = clickEvent({
    location: "Café & Bar\n12 High Street",
  });
  choose("Café & Bar, 12 High Street");
  assert.deepEqual(openedURLs, [
    "https://maps.apple.com/?q=Caf%C3%A9%20%26%20Bar%2C%2012%20High%20Street",
  ]);
});

for (const [name, details, label, url] of [
  [
    "a meeting link in the notes",
    {
      url: "https://example.com/agenda",
      notes: "Join: <https://us02web.zoom.us/j/123?pwd=abc>.",
    },
    "Join meeting",
    "https://us02web.zoom.us/j/123?pwd=abc",
  ],
  [
    "a meeting link as the location",
    { location: "https://meet.google.com/abc-defg-hij" },
    "Join meeting",
    "https://meet.google.com/abc-defg-hij",
  ],
  [
    "any other link",
    { notes: "See https://example.com/zoom.us." },
    "Open link",
    "https://example.com/zoom.us",
  ],
]) {
  test(`${name} can be opened as "${label}"`, () => {
    const { choose, openedURLs, titles } = clickEvent(details);
    choose(label);
    assert.deepEqual(openedURLs, [url]);
    assert.ok(!titles.includes(details.location));
  });
}

test("long notes are shortened, with the full text in a tooltip", () => {
  const rest = Array.from({ length: 8 }, (_, i) => `line ${i + 3}`);
  const notes = ["one", "", "x".repeat(100), ...rest, "hidden"].join("\n");
  const { menu, titles } = clickEvent({ notes });
  const shown = titles.slice(3);
  assert.deepEqual([...shown], ["one", `${"x".repeat(59)}…`, ...rest, "…"]);
  assert.equal(menu[3].tooltip, notes);
});

test("only lines without an action are greyed out", () => {
  const { menu } = clickEvent({ location: "Station", notes: "Platform 9" });
  const lines = menu.filter(({ title }) => title !== "-");
  const greyed = lines.filter((entry) => entry.disabled);
  assert.equal(greyed.length, 2);
  for (const entry of lines) assert.equal(!entry.fn, !!entry.disabled);
});

const settle = () => new Promise((resolve) => setImmediate(resolve));

async function planJourney({ arrivesLate = false, ...details } = {}) {
  const fake = createFakeHs();
  const startDate = new Date(2099, 0, 5, 12, 5);
  const event = {
    title: "Train",
    calendarTitle: "General",
    startDate,
    endDate: new Date(2099, 0, 5, 14, 27),
    location: "London Waterloo station",
    notes: null,
    url: null,
    ...details,
  };
  const calls = [];
  fake.hs.eventkit.events = () => [event];
  fake.hs.task.runAsync = async (_path, args) => {
    calls.push(args);
    return {
      stdout: JSON.stringify({
        destination: "London Waterloo Station",
        minutes: 75,
        departure: new Date(2099, 0, 5, 10, 45).getTime(),
        arrival: startDate.getTime() + (arrivesLate ? 5 : -5) * 60_000,
      }),
    };
  };
  const travelLine = () => {
    fake.menubarItem.click("left", []);
    return fake.menubarItem.menu.find((entry) => entry.title.includes("public transport"));
  };
  return { ...fake, event, calls, travelLine };
}

test("an event with a location shows when to leave", async () => {
  const { hs, event, calls, travelLine, openedURLs } = await planJourney();
  loadConfig(hs);
  assert.equal(travelLine(), undefined);
  await settle();

  const line = travelLine();
  assert.match(line.title, /^Leave by .*5.*45.* · 1h 15m by public transport$/);
  assert.deepEqual(
    [...calls[0]],
    ["51.5", "-0.1", String(event.startDate.getTime()), event.location],
  );
  line.fn();
  assert.deepEqual(openedURLs, [
    "https://maps.apple.com/?daddr=London%20Waterloo%20station&dirflg=r",
  ]);
});

test("a journey names a destination that differs from the location", async () => {
  const { hs, travelLine } = await planJourney({ location: "Waterloo" });
  loadConfig(hs);
  await settle();
  assert.match(travelLine().title, / to London Waterloo Station$/);
});

test("a journey that misses the start shows its arrival time", async () => {
  const { hs, travelLine } = await planJourney({ arrivesLate: true });
  loadConfig(hs);
  await settle();
  assert.match(travelLine().title, /^Arrive at .*10/);
});

test("a journey is looked up again only when the event changes", async () => {
  const { hs, event, calls, tick, travelLine } = await planJourney();
  loadConfig(hs);
  await settle();
  tick();
  await settle();
  assert.equal(calls.length, 1);

  event.location = "Euston";
  tick();
  assert.equal(travelLine(), undefined);
  await settle();
  assert.equal(calls.length, 2);
  assert.ok(travelLine());
});

for (const location of [null, "https://meet.google.com/abc-defg-hij"]) {
  test(`no journey is looked up for the location ${location}`, async () => {
    const { hs, calls } = await planJourney({ location });
    loadConfig(hs);
    await settle();
    assert.equal(calls.length, 0);
  });
}

test("no journey is looked up without location permission", async () => {
  const { hs, calls, travelLine } = await planJourney();
  hs.permissions.checkLocation = () => false;
  hs.permissions.requestLocation = async () => false;
  loadConfig(hs);
  await settle();
  assert.equal(calls.length, 0);
  assert.equal(travelLine(), undefined);
});

test("a failed lookup leaves the rest of the menu working", async () => {
  const { hs, travelLine, menubarItem } = await planJourney();
  hs.task.runAsync = async () => {
    throw new Error("offline");
  };
  loadConfig(hs);
  await settle();
  assert.equal(travelLine(), undefined);
  assert.ok(menubarItem.menu.length > 0);
});

test("a journey waits for a recent location", async () => {
  const { hs, calls, clock, tick } = await planJourney();
  const fix = { latitude: 51.5, longitude: -0.1, timestamp: 0 };
  hs.location.get = () => fix;
  loadConfig(hs, clock);
  await settle();
  assert.equal(calls.length, 0);

  fix.timestamp = clock.now / 1000;
  tick();
  await settle();
  assert.equal(calls.length, 1);
});

test("location requests slow down while no recent location arrives", async () => {
  const { hs, clock, tick } = await planJourney();
  let requests = 0;
  hs.location.get = () => {
    requests++;
    return null;
  };
  loadConfig(hs, clock);
  for (let i = 0; i < 40; i++) tick(0.25);
  assert.ok(requests <= 15, `${requests} requests in 10 minutes`);
});

test("a journey that cannot be refreshed disappears", async () => {
  const { hs, clock, tick, travelLine } = await planJourney();
  loadConfig(hs, clock);
  await settle();
  hs.task.runAsync = async () => {
    throw new Error("offline");
  };
  tick(16);
  await settle();
  assert.ok(travelLine());
  tick(20);
  await settle();
  assert.equal(travelLine(), undefined);
});

test("a slow lookup does not replace a newer one", async () => {
  const { hs, event, tick, travelLine } = await planJourney();
  const finish = [];
  hs.task.runAsync = () =>
    new Promise((resolve) =>
      finish.push((destination) =>
        resolve({
          stdout: JSON.stringify({
            destination,
            minutes: 5,
            departure: 0,
            arrival: 0,
          }),
        }),
      ),
    );
  loadConfig(hs);
  const { location } = event;
  event.location = "Euston";
  tick();
  event.location = location;
  tick();
  finish[2]("newer");
  await settle();
  finish[0]("older");
  await settle();
  assert.match(travelLine().title, /newer$/);
});

test("links containing long punctuation are found quickly", () => {
  const link = `https://example.com/${".".repeat(100_000)}x`;
  const started = performance.now();
  const { choose, openedURLs } = clickEvent({ notes: `${link}.` });
  choose("Open link");
  assert.deepEqual(openedURLs, [link]);
  assert.ok(performance.now() - started < 1000);
});
