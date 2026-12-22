const audioOutput = "Scarlett Solo USB";

hs.audiodevice.on("dev+", (device) => {
  if (device?.name === audioOutput && "setDefaultOutputDevice" in device) {
    device.setDefaultOutputDevice();
  }
});
