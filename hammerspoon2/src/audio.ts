const preferredOutput = "Scarlett Solo USB";

hs.audiodevice
  .allOutputDevices()
  .find((device) => device.name === preferredOutput)
  ?.setDefaultOutputDevice();

hs.audiodevice.on("dev+", (device) => {
  if (device?.name === preferredOutput && "setDefaultOutputDevice" in device) {
    device.setDefaultOutputDevice();
  }
});
