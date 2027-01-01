// All week math lives here. Weeks start on Monday (ISO 8601, the same rule as
// Postgres date_trunc('week', ...)), and there is no week-start option.
//
// Calendar days are strings, never Date objects. The Dates below are only
// carriers anchored at UTC midnight, so neither the host zone nor a DST change
// can move the arithmetic. todayIn is the one place a real time zone is read.

declare const isoDateBrand: unique symbol;

/** A calendar date with no time zone, always YYYY-MM-DD. */
export type IsoDate = string & { readonly [isoDateBrand]: true };

// Year 0000 is left out: Postgres rejects it.
const SHAPE = /^(?!0000)\d{4}-\d{2}-\d{2}$/;

const atUtcMidnight = (date: string): Date => new Date(`${date}T00:00:00Z`);

const format = (d: Date): string =>
  [
    String(d.getUTCFullYear()).padStart(4, "0"),
    String(d.getUTCMonth() + 1).padStart(2, "0"),
    String(d.getUTCDate()).padStart(2, "0"),
  ].join("-");

/** True only for a real date: 2027-02-30 has the shape but does not exist. */
export function isIsoDate(value: string): value is IsoDate {
  return SHAPE.test(value) && format(atUtcMidnight(value)) === value;
}

/** The way in for untrusted strings (URLs, forms, database rows). */
export function isoDate(value: string): IsoDate {
  if (!isIsoDate(value)) {
    throw new RangeError(`Not a YYYY-MM-DD date: ${JSON.stringify(value)}`);
  }
  return value;
}

/** Today's calendar date in an IANA time zone. Throws on an unknown zone. */
export function todayIn(timeZone: string, now: Date = new Date()): IsoDate {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";

  return isoDate(`${part("year")}-${part("month")}-${part("day")}`);
}

export function addDays(date: IsoDate, n: number): IsoDate {
  if (!Number.isInteger(n)) {
    throw new RangeError(`Not a whole number of days: ${n}`);
  }
  const d = atUtcMidnight(date);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDate(format(d));
}

/** The Monday of the week that contains the date. */
export function weekStartOf(date: IsoDate): IsoDate {
  const daysSinceMonday = (atUtcMidnight(date).getUTCDay() + 6) % 7;
  return addDays(date, -daysSinceMonday);
}

export function addWeeks(weekStart: IsoDate, n: number): IsoDate {
  return addDays(weekStart, n * 7);
}

/** Monday through Sunday. */
export function weekDays(
  weekStart: IsoDate,
): readonly [IsoDate, IsoDate, IsoDate, IsoDate, IsoDate, IsoDate, IsoDate] {
  return [
    weekStart,
    addDays(weekStart, 1),
    addDays(weekStart, 2),
    addDays(weekStart, 3),
    addDays(weekStart, 4),
    addDays(weekStart, 5),
    addDays(weekStart, 6),
  ];
}

/** Half-open bounds for the rows of one week: gte <= date < lt. */
export function weekRange(weekStart: IsoDate): { gte: IsoDate; lt: IsoDate } {
  return { gte: weekStart, lt: addWeeks(weekStart, 1) };
}
