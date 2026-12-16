const UTC_DATE_FORMATTER = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/**
 * Formats an ISO timestamp deterministically in UTC with a fixed en-US locale
 * so server SSR output and browser hydration match identically across timezones
 * and midnight boundaries.
 */
export function formatUtcDateLabel(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return "Unknown date";
  }
  return UTC_DATE_FORMATTER.format(parsed);
}
