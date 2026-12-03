import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { SUBMITTED_AT_FORMAT, SUBMITTED_AT_TIME_ZONE, formatSubmittedAt } from "../src/lib/submitted-at.ts";

const RealDateTimeFormat = Intl.DateTimeFormat;

describe("formatSubmittedAt (CRM note timestamp)", () => {
  afterEach(() => {
    Intl.DateTimeFormat = RealDateTimeFormat;
  });

  // Regression: dateStyle/timeStyle + timeZoneName threw "TypeError: Invalid option : option"
  // inside noteDetails() and crashed lead submission.
  it("uses options that Intl.DateTimeFormat accepts", () => {
    assert.doesNotThrow(() => new Intl.DateTimeFormat("en-US", SUBMITTED_AT_FORMAT));
    assert.doesNotThrow(() => formatSubmittedAt());
  });

  it("never mixes dateStyle/timeStyle with individual date/time components", () => {
    const usesStyle = "dateStyle" in SUBMITTED_AT_FORMAT || "timeStyle" in SUBMITTED_AT_FORMAT;
    const components = ["weekday", "era", "year", "month", "day", "dayPeriod", "hour", "minute", "second",
      "fractionalSecondDigits", "timeZoneName"].filter((key) => key in SUBMITTED_AT_FORMAT);
    assert.ok(!(usesStyle && components.length > 0), `style options combined with: ${components.join(", ")}`);
  });

  it("formats in America/Chicago, standard and daylight time", () => {
    assert.equal(SUBMITTED_AT_FORMAT.timeZone, "America/Chicago");
    assert.equal(SUBMITTED_AT_TIME_ZONE, "America/Chicago");
    // 2026-01-15 20:05 UTC = 2:05 PM CST (UTC-6)
    assert.equal(formatSubmittedAt(new Date("2026-01-15T20:05:00Z")), "Jan 15, 2026, 2:05 PM CST");
    // 2026-07-04 17:30 UTC = 12:30 PM CDT (UTC-5)
    assert.equal(formatSubmittedAt(new Date("2026-07-04T17:30:00Z")), "Jul 4, 2026, 12:30 PM CDT");
  });

  it("falls back to UTC instead of throwing when Intl cannot format", () => {
    Intl.DateTimeFormat = function () {
      throw new TypeError("Invalid option : option");
    } as unknown as typeof Intl.DateTimeFormat;
    assert.equal(formatSubmittedAt(new Date("2026-01-15T20:05:00.123Z")), "2026-01-15T20:05:00Z (UTC)");
  });

  it("does not throw for an invalid date", () => {
    assert.doesNotThrow(() => formatSubmittedAt(new Date(Number.NaN)));
    assert.equal(typeof formatSubmittedAt(new Date(Number.NaN)), "string");
  });
});
