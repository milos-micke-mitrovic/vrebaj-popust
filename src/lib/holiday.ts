/**
 * New Year decorations run from 15 December through 14 January (Serbian New Year), Belgrade time.
 * Returns the year to greet, or null outside the season.
 */
export function holidayYear(now: Date = new Date()): number | null {
  const [year, month, day] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Belgrade" }).format(now).split("-").map(Number);
  if (month === 12 && day >= 15) return year + 1;
  if (month === 1 && day <= 14) return year;
  return null;
}
