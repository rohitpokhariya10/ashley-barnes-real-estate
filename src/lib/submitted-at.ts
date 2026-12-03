/** Time zone used for the "Submitted" line in CRM notes (the agent is in San Antonio, TX). */
export const SUBMITTED_AT_TIME_ZONE = "America/Chicago";

/**
 * Individual date/time components only. ECMA-402 forbids combining `dateStyle` / `timeStyle`
 * with component options such as `timeZoneName` ("TypeError: Invalid option : option"),
 * so neither style option is used here.
 *
 * Output example: "Dec 3, 2026, 2:05 PM CST"
 */
export const SUBMITTED_AT_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZone: SUBMITTED_AT_TIME_ZONE,
  timeZoneName: "short",
};

/**
 * Formats the submission time for a CRM note. Never throws: if the runtime's Intl data
 * cannot format the date (missing ICU time zone data, invalid date, etc.), it falls back to
 * an ISO/UTC string so that formatting can never block a lead from being delivered.
 */
export function formatSubmittedAt(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-US", SUBMITTED_AT_FORMAT).format(date);
  } catch {
    try {
      return `${date.toISOString().replace(/\.\d{3}Z$/, "Z")} (UTC)`;
    } catch {
      return "Unknown";
    }
  }
}
