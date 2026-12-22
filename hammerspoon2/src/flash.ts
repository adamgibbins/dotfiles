let current: { canvas: HSCanvas; timer: HSTimer } | null = null;

export function flash(text: string, screen: HSScreen) {
  if (current) {
    current.timer.stop();
    current.canvas.destroy();
  }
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
  const timer = hs.timer.doAfter(0.6, () => {
    canvas.destroy(0.3);
    current = null;
  });
  current = { canvas, timer };
}
