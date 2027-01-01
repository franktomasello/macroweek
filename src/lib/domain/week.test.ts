import { describe, expect, it } from "vitest";

import {
  addDays,
  addWeeks,
  isIsoDate,
  isoDate,
  todayIn,
  weekDays,
  weekRange,
  weekStartOf,
} from "./week";

// npm test runs this file once per zone, each in its own process: reassigning
// TZ inside a Vitest thread is silently ignored. Values are
// getTimezoneOffset() on 2027-01-06.
const OFFSETS: Record<string, number> = {
  "America/Los_Angeles": 480,
  UTC: 0,
  "Pacific/Kiritimati": -840,
};
const zone = process.env.TZ ?? "unset";

describe("time zone", () => {
  it("runs in a known zone that actually took effect", () => {
    expect(Object.keys(OFFSETS), `unknown zone: ${zone}`).toContain(zone);
    expect(new Date(2027, 0, 6).getTimezoneOffset()).toBe(OFFSETS[zone]);
  });

  it.each([
    [0, 30],
    [23, 30],
  ])("gives the same Monday at %i:%i local", (hour, minute) => {
    const now = new Date(2027, 0, 6, hour, minute); // local wall time
    expect(todayIn(zone, now)).toBe("2027-01-06");
    expect(weekStartOf(todayIn(zone, now))).toBe("2027-01-04");
  });

  // Independent of the process zone: the argument decides the day.
  it.each([
    ["America/Los_Angeles", "2027-01-03"],
    ["UTC", "2027-01-04"],
    ["Pacific/Kiritimati", "2027-01-04"],
  ])("reads the day in the zone it is given (%s)", (timeZone, day) => {
    const now = new Date(Date.UTC(2027, 0, 4, 3, 0));
    expect(todayIn(timeZone, now)).toBe(day);
  });

  it("defaults to the current instant", () => {
    expect(isIsoDate(todayIn("UTC"))).toBe(true);
  });
});

describe("isoDate", () => {
  it("accepts a real calendar date", () => {
    expect(isoDate("2027-01-04")).toBe("2027-01-04");
    expect(isIsoDate("2028-02-29")).toBe(true);
  });

  it.each([
    "2027-02-30",
    "2027-02-29",
    "2027-13-01",
    "2027-1-4",
    "",
    "2027-01-04T00:00:00Z",
    " 2027-01-04",
    "2027-01-04\n",
    "0000-01-01", // Postgres has no year 0000
  ])("rejects %j", (value) => {
    expect(isIsoDate(value)).toBe(false);
    expect(() => isoDate(value)).toThrow(RangeError);
  });
});

describe("weekStartOf", () => {
  it.each([
    ["2027-01-04", "2027-01-04"], // Monday maps to itself
    ["2027-01-10", "2027-01-04"], // Sunday belongs to the week before
    ["2027-01-11", "2027-01-11"], // next Monday
    ["2027-01-01", "2026-12-28"], // year boundary
    ["2027-03-03", "2027-03-01"], // month boundary
  ])("maps %s to %s", (date, monday) => {
    expect(weekStartOf(isoDate(date))).toBe(monday);
  });
});

describe("arithmetic", () => {
  it.each([
    ["2027-02-28", 1, "2027-03-01"],
    ["2028-02-28", 1, "2028-02-29"],
    ["2027-01-01", -1, "2026-12-31"],
  ])("addDays(%s, %i) is %s", (date, n, expected) => {
    expect(addDays(isoDate(date), n)).toBe(expected);
  });

  it("addWeeks moves whole weeks in both directions", () => {
    expect(addWeeks(isoDate("2026-12-28"), 1)).toBe("2027-01-04");
    expect(addWeeks(isoDate("2027-01-04"), -1)).toBe("2026-12-28");
  });

  it("throws instead of returning a malformed date", () => {
    expect(() => addDays(isoDate("9999-12-31"), 1)).toThrow(RangeError);
    expect(() => addDays(isoDate("2027-01-04"), Number.NaN)).toThrow(
      RangeError,
    );
  });

  it.each([-0.5, 1.5, Number.POSITIVE_INFINITY])(
    "addDays refuses %s days",
    (n) => {
      expect(() => addDays(isoDate("2027-01-04"), n)).toThrow(RangeError);
    },
  );

  it("does not step back into year 0000", () => {
    expect(() => addDays(isoDate("0001-01-01"), -1)).toThrow(RangeError);
  });

  it("weekRange is half-open", () => {
    expect(weekRange(isoDate("2027-01-04"))).toEqual({
      gte: "2027-01-04",
      lt: "2027-01-11",
    });
  });
});

// US clocks change on Sunday 2027-03-14 and Sunday 2027-11-07.
describe("weekDays across a DST change", () => {
  it.each([
    [
      "2027-03-14",
      [
        "2027-03-08",
        "2027-03-09",
        "2027-03-10",
        "2027-03-11",
        "2027-03-12",
        "2027-03-13",
        "2027-03-14",
      ],
    ],
    [
      "2027-11-07",
      [
        "2027-11-01",
        "2027-11-02",
        "2027-11-03",
        "2027-11-04",
        "2027-11-05",
        "2027-11-06",
        "2027-11-07",
      ],
    ],
  ])("lists seven consecutive dates for the week of %s", (date, days) => {
    expect(weekDays(weekStartOf(isoDate(date)))).toEqual(days);
  });
});
