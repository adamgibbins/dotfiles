// A slot is a rect in unit coordinates, relative to the screen frame.
export type Slot = { x: number; y: number; w: number; h: number };

export const fill: Slot = { x: 0, y: 0, w: 1, h: 1 };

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

export type AppConfig = { bundleID: string; slot: Slot; key?: string };

export const apps: AppConfig[] = [
  { bundleID: "com.superlogical.rex", key: "a", slot: slots.middle },
  { bundleID: "net.imput.helium", key: "b", slot: slots.middle },
  { bundleID: "dev.vencord.vesktop", key: "d", slot: slots.leftTop },
  { bundleID: "com.microsoft.VSCode", key: "e", slot: slots.middle },
  { bundleID: "io.robbie.HomeAssistant", key: "h", slot: slots.middle },
  { bundleID: "com.fastmail.mac.Fastmail", key: "m", slot: slots.middle },
  { bundleID: "md.obsidian", key: "n", slot: slots.rightFull },
  { bundleID: "com.omnigroup.OmniFocus4", key: "o", slot: slots.rightTop },
  { bundleID: "com.spotify.client", key: "s", slot: slots.rightBottom },
  { bundleID: "com.t3tools.t3code", key: "t", slot: slots.middle },
  { bundleID: "net.whatsapp.WhatsApp", key: "w", slot: slots.leftBottom },
  { bundleID: "com.anthropic.claudefordesktop", slot: slots.middle },
  { bundleID: "com.apple.Safari", slot: slots.middle },
  { bundleID: "com.google.Chrome", slot: slots.middle },
  { bundleID: "io.readwise.read", slot: slots.middle },
  { bundleID: "org.mozilla.firefox", slot: slots.middle },
  { bundleID: "org.whispersystems.signal-desktop", slot: slots.leftBottom },
  { bundleID: "com.tinyspeck.slackmacgap", slot: slots.leftBottom },
];
