const DAY_MS = 86_400_000;

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short' });
const monthDayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric' });
const fullDateFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const longDayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

// 0 for today, 1 for yesterday, and so on, in the user's time zone.
const calendarDaysAgo = (iso: string) => Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / DAY_MS);

const isThisYear = (date: Date) => date.getFullYear() === new Date().getFullYear();

// The same for every message sent on one calendar day, in the user's time zone.
export function dayKey(iso: string): string {
  const date = new Date(iso);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

// Under a message: "10:42 AM".
export const formatTime = (iso: string) => timeFormat.format(new Date(iso));

// In the chat list: the time for today, then "Yesterday", the weekday within a week, then the date.
export function formatListTime(iso: string): string {
  const days = calendarDaysAgo(iso);
  if (days <= 0) return formatTime(iso);
  if (days === 1) return 'Yesterday';
  if (days < 7) return weekdayFormat.format(new Date(iso));
  const date = new Date(iso);
  return (isThisYear(date) ? monthDayFormat : fullDateFormat).format(date);
}

// Above the first message of each day: "Today", "Yesterday", "Monday, Nov 24", or a date with the year.
export function formatDayLabel(iso: string): string {
  const days = calendarDaysAgo(iso);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  const date = new Date(iso);
  return (isThisYear(date) ? longDayFormat : fullDateFormat).format(date);
}

// "Priya Sharma" -> "Priya", for "Message Priya".
export const firstName = (realName: string) => realName.trim().split(/\s+/)[0] || realName;
