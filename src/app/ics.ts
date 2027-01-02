/** A date for somebody's own calendar, as a file any phone understands. `ring` is how many minutes before it the phone should go off by itself. */
export function toCalendar({ id, title, about = "", at, minutes = 60, ring }: { id: string; title: string; about?: string; at: string; minutes?: number; ring?: number }) {
  const z = (d: Date) => d.toISOString().replace(/[-:]|\.\d+/g, "");
  const t = (s: string) => s.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
  const from = new Date(at);
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Moon Squad//EN", "BEGIN:VEVENT", `UID:${id}@moonsquad`, `DTSTAMP:${z(new Date())}`, `DTSTART:${z(from)}`, `DTEND:${z(new Date(+from + minutes * 60_000))}`, `SUMMARY:${t(title)}`, `DESCRIPTION:${t(about)}`,
    ...(ring === undefined ? [] : ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t(title)}`, `TRIGGER:-PT${ring}M`, "END:VALARM"]), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  a.download = "moon-squad.ics";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
