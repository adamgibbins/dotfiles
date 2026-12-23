type Journey = {
  destination: string;
  minutes: number;
  departure: number;
  arrival: number;
};

const transitTime = `${hs.fs.homeDirectory()}/.local/share/hammerspoon2/transit-time`;

const refreshInterval = 15 * 60_000;
const retryInterval = 60_000;
const maxJourneyAge = 30 * 60_000;
const maxLocationAge = 5 * 60_000;
const quickLocationAttempts = 4;

let journey: Journey | null = null;
let journeyFoundAt = 0;
let trip = "";
let nextLookup = 0;
let latestLookup = 0;
let locationAttempts = 0;

// hs.location.get() returns the previous fix and requests a new one, which a
// later call returns.
function recentLocation() {
  const location = hs.location.get();
  if (location && Date.now() - location.timestamp * 1000 <= maxLocationAge) {
    locationAttempts = 0;
    return location;
  }
  if (++locationAttempts >= quickLocationAttempts) {
    nextLookup = Date.now() + retryInterval;
  }
  return null;
}

export async function updateJourney(address: string, arriveBy: Date) {
  const wanted = `${arriveBy.getTime()} ${address}`;
  if (wanted !== trip) {
    trip = wanted;
    journey = null;
    nextLookup = 0;
    latestLookup++;
  }
  if (!address || Date.now() < nextLookup) return;
  if (!hs.permissions.checkLocation()) return;
  const origin = recentLocation();
  if (!origin) return;

  nextLookup = Date.now() + refreshInterval;
  const lookup = ++latestLookup;
  try {
    const { stdout } = await hs.task.runAsync(
      transitTime,
      [
        String(origin.latitude),
        String(origin.longitude),
        String(arriveBy.getTime()),
        address,
      ],
      { timeout: 30 },
    );
    if (lookup !== latestLookup) return;
    journey = JSON.parse(stdout);
    journeyFoundAt = Date.now();
  } catch (error) {
    const { message, stderr } = error as Error & { stderr?: string };
    console.error(
      `Public transport lookup failed: ${message} ${stderr ?? ""}`.trim(),
    );
    if (lookup === latestLookup) nextLookup = Date.now() + retryInterval;
  }
}

export const currentJourney = () =>
  Date.now() - journeyFoundAt <= maxJourneyAge ? journey : null;
