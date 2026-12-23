import { hyper } from "./hyper";

const spoons2 = {
  source: "cmsj/Spoons2",
  ref: "59c179a0ffad418d9a58444a2e558e0dba4e32dd",
};

void hs.spoons.use("Caffeine", {
  ...spoons2,
  hotkeys: { toggle: [hyper, "c"] },
  start: true,
});

void hs.spoons.use("MouseCircle", {
  ...spoons2,
  hotkeys: { show: [hyper, "]"] },
});
