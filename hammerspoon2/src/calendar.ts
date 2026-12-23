const nextEventItem = hs.menubar.create(true);

const shownCalendars = ["General"];

const maxTitleLength = 30;

const truncate = (text: string) =>
  text.length > maxTitleLength ? `${text.slice(0, maxTitleLength - 1)}…` : text;

function timeUntil(date: Date, now: Date) {
  const minutes = Math.ceil((date.getTime() - now.getTime()) / 60_000);
  return minutes < 60 ? `in ${minutes}m` : `in ${Math.floor(minutes / 60)}h`;
}

function showNextEvent() {
  const now = new Date();
  const horizon = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const next = hs.eventkit
    .events(now, horizon)
    .filter(
      (e) =>
        !e.isAllDay &&
        e.status !== "canceled" &&
        e.startDate > now &&
        shownCalendars.includes(e.calendarTitle ?? ""),
    )
    .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())[0];
  if (!next) return nextEventItem.hide();
  const time = next.startDate.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  nextEventItem.title = `${timeUntil(next.startDate, now)} at ${time} ${truncate(next.title)}`;
  nextEventItem.show();
}

nextEventItem.setClickCallback(() => {
  void hs.application.launchOrFocus("com.apple.iCal");
});

async function startNextEvent() {
  const granted =
    hs.permissions.checkCalendars() ||
    (await hs.permissions.requestCalendars());
  if (!granted) return;
  showNextEvent();
  hs.power.on("systemDidWake", showNextEvent);
  hs.timer.doEvery(15, showNextEvent);
}

void startNextEvent();
