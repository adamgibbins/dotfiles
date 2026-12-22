const nextEventItem = hs.menubar.create();

const shownCalendars = ["General"];

const maxTitleLength = 30;

const truncate = (text: string) =>
  text.length > maxTitleLength ? `${text.slice(0, maxTitleLength - 1)}…` : text;

async function showNextEvent() {
  if (!hs.permissions.checkCalendars()) await hs.permissions.requestCalendars();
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
  const isToday = next.startDate.toDateString() === now.toDateString();
  const day = isToday
    ? ""
    : `${next.startDate.toLocaleDateString([], { weekday: "short" })} `;
  const time = next.startDate.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  nextEventItem.title = `${day}${time} ${truncate(next.title)}`;
  nextEventItem.show();
}

nextEventItem.setClickCallback(() => {
  void hs.application.launchOrFocus("com.apple.iCal");
});

hs.power.on("systemDidWake", showNextEvent);

showNextEvent();
hs.timer.doEvery(15, showNextEvent);
