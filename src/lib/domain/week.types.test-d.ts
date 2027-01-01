// Checked by `npm run typecheck`, not by Vitest. Each directive below fails the
// build (TS2578) if the line under it starts compiling.
import { addDays, isoDate, weekDays, weekStartOf } from "./week";

// Never called: these lines exist only to be type-checked.
export function weekTypeProofs(): void {
  // @ts-expect-error a Date is not an IsoDate
  weekStartOf(new Date());
  // @ts-expect-error a bare string is not an IsoDate
  weekStartOf("2027-01-04");
  // @ts-expect-error a Date is not an IsoDate
  addDays(new Date(), 1);
  // @ts-expect-error a bare string is not an IsoDate
  weekDays("2027-01-04");

  weekStartOf(isoDate("2027-01-04"));
}
