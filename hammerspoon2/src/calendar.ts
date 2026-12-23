import { currentJourney, updateJourney } from "./travel";

const nextEventItem = hs.menubar.create(true);

const shownCalendars = ["General"];

const maxTitleLength = 30;

const maxNoteLines = 10;

const maxNoteLineLength = 60;

const meetingLink =
  /^https:\/\/([\w-]+\.)*(zoom\.us|meet\.google\.com|teams\.microsoft\.com|teams\.live\.com|webex\.com|whereby\.com|facetime\.apple\.com)\//i;

let nextEvent: HSCalendarEvent | undefined;

const truncate = (text: string, maxLength: number) =>
  text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;

const nonBlankLines = (text: string | null) =>
  (text ?? "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

const formatTime = (date: Date) =>
  date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

const formatDay = (date: Date) =>
  date.toLocaleDateString([], {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

const formatUpcoming = (date: Date) =>
  date.toDateString() === new Date().toDateString()
    ? formatTime(date)
    : `${formatDay(date)}, ${formatTime(date)}`;

function timeUntil(date: Date, now: Date) {
  const minutes = Math.ceil((date.getTime() - now.getTime()) / 60_000);
  return minutes < 60 ? `in ${minutes}m` : `in ${Math.floor(minutes / 60)}h`;
}

function timeRange({ startDate, endDate }: HSCalendarEvent) {
  const start = `${formatDay(startDate)}, ${formatTime(startDate)}`;
  const sameDay = startDate.toDateString() === endDate.toDateString();
  const end = sameDay
    ? formatTime(endDate)
    : `${formatDay(endDate)}, ${formatTime(endDate)}`;
  return `${start} – ${end}`;
}

const findLinks = (text: string | null): string[] =>
  text?.match(/https?:\/\/[^\s<>"]*[^\s<>".,;:!?)\]]/gi) ?? [];

// macOS greys out menu items that have no action.
const keepEnabled = () => {};

const openCalendar = () => void hs.application.launchOrFocus("com.apple.iCal");

function addressOf({ location }: HSCalendarEvent) {
  const address = nonBlankLines(location).join(", ");
  return findLinks(address)[0] === address ? "" : address;
}

function locationItems(address: string): HSMenuItem[] {
  if (!address) return [];
  const url = `https://maps.apple.com/?q=${encodeURIComponent(address)}`;
  return [{ title: address, fn: () => void hs.urlevent.openURL(url) }];
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours}h ${minutes % 60}m` : `${minutes} min`;
}

function journeyItems(event: HSCalendarEvent): HSMenuItem[] {
  const journey = currentJourney();
  if (!journey) return [];
  const arrival = new Date(journey.arrival);
  const departure = new Date(journey.departure);
  const timing =
    arrival > event.startDate
      ? `Arrive at ${formatUpcoming(arrival)}`
      : `Leave by ${formatUpcoming(departure)}`;
  const address = addressOf(event);
  const url = `https://maps.apple.com/?daddr=${encodeURIComponent(address)}&dirflg=r`;
  const sameName = journey.destination.toLowerCase() === address.toLowerCase();
  const destination = sameName
    ? ""
    : ` to ${truncate(journey.destination, maxTitleLength)}`;
  return [
    {
      title: `${timing} · ${formatDuration(journey.minutes)} by public transport${destination}`,
      tooltip: journey.destination,
      fn: () => void hs.urlevent.openURL(url),
    },
  ];
}

function linkItems({ url, location, notes }: HSCalendarEvent): HSMenuItem[] {
  const links = [url, location, notes].flatMap(findLinks);
  const meeting = links.find((link) => meetingLink.test(link));
  const link = meeting ?? links[0];
  if (!link) return [];
  return [
    {
      title: meeting ? "Join meeting" : "Open link",
      tooltip: link,
      fn: () => void hs.urlevent.openURL(link),
    },
  ];
}

function noteItems(notes: string | null): HSMenuItem[] {
  const lines = nonBlankLines(notes);
  const shown = lines
    .slice(0, maxNoteLines)
    .map((line) => truncate(line, maxNoteLineLength));
  if (lines.length > maxNoteLines) shown.push("…");
  return shown.map((title) => ({
    title,
    tooltip: notes ?? "",
    fn: keepEnabled,
  }));
}

function eventMenu(event: HSCalendarEvent): HSMenuItem[] {
  const details = [...linkItems(event), ...noteItems(event.notes)];
  return [
    { title: event.title, fn: keepEnabled },
    { title: timeRange(event), fn: keepEnabled },
    ...locationItems(addressOf(event)),
    ...journeyItems(event),
    ...(details.length ? [{ title: "-" }, ...details] : []),
    { title: "-" },
    { title: "Open Calendar", fn: openCalendar },
  ];
}

function showNextEvent() {
  const now = new Date();
  const horizon = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  nextEvent = hs.eventkit
    .events(now, horizon)
    .filter(
      (e) =>
        !e.isAllDay &&
        e.status !== "canceled" &&
        e.startDate > now &&
        shownCalendars.includes(e.calendarTitle ?? ""),
    )
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())[0];
  if (!nextEvent) return nextEventItem.hide();
  nextEventItem.title = `${timeUntil(nextEvent.startDate, now)} at ${formatTime(nextEvent.startDate)} ${truncate(nextEvent.title, maxTitleLength)}`;
  nextEventItem.show();
  void updateJourney(addressOf(nextEvent), nextEvent.startDate);
}

nextEventItem.setClickCallback((button) => {
  if (button === "right" || !nextEvent) openCalendar();
  else nextEventItem.popUpMenu(eventMenu(nextEvent));
});

async function startNextEvent() {
  const granted =
    hs.permissions.checkCalendars() ||
    (await hs.permissions.requestCalendars());
  if (!granted) return;
  if (!hs.permissions.checkLocation()) void hs.permissions.requestLocation();
  showNextEvent();
  hs.power.on("systemDidWake", showNextEvent);
  hs.timer.doEvery(15, showNextEvent);
}

void startNextEvent();
