// Hammerspoon evaluates init.js without a CommonJS `exports` object. An import
// or export here would make tsc emit code that needs one.
declare function require(path: string): unknown;

hs.ipc.start();

require("./switcher");
require("./layout");
require("./audio");
require("./calendar");
require("./spoons");

hs.permissions.requestNotifications().then((granted) => {
  if (granted) hs.notify.show("Hammerspoon", "Config loaded");
});
