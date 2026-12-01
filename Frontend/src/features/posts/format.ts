const DAY_MS = 86_400_000;

// Dates arrive as YYYY-MM-DD. Reading them as UTC keeps time zones from shifting them by a day.
const parseDay = (value: string) => new Date(`${value}T00:00:00Z`);

const plural = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;

// How long the job search took, in the unit that reads most naturally.
export function searchDuration(start: string, end: string): { label: string; days: number } {
  const days = Math.round((parseDay(end).getTime() - parseDay(start).getTime()) / DAY_MS);
  if (days === 0) return { label: 'Same day', days };
  if (days < 14) return { label: plural(days, 'day'), days };
  if (days < 60) return { label: plural(Math.round(days / 7), 'week'), days };
  if (days < 730) return { label: plural(Math.round(days / 30.44), 'month'), days };
  return { label: `${(days / 365.25).toFixed(1)} years`, days };
}

const dayFormat = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

// "2025-06-02" → "2 Jun 2025" (in the reader's language).
export const formatDay = (value: string) => dayFormat.format(parseDay(value));

// "yearsOfExperience" or "years_of_experience" -> "Years of experience"
export function formatDetailKey(key: string): string {
  const words = key
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .trim()
    .toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// A detail's value as text: lists joined with commas, true/false as Yes/No.
export function formatDetailValue(value: unknown): string {
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  return String(value);
}
