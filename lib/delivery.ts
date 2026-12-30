// Delivery estimate shown on the buy page. Change the numbers here.
// Business days: Mon–Fri, minus US federal holidays (no mail).
export const PRINT_BUSINESS_DAYS = { min: 2, max: 4 };
export const SHIP_BUSINESS_DAYS = { min: 3, max: 5 };
/** Dates follow this time zone so the server and the buyer agree on "today". */
export const DELIVERY_TZ = "America/New_York";

/** Calendar date (y, m, d) for `now` in DELIVERY_TZ, as a UTC-midnight Date. */
function todayIn(tz: string, now: Date) {
  const [y, m, d] = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" })
    .format(now)
    .split("-")
    .map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

const nthWeekday = (y: number, month: number, weekday: number, n: number) => 1 + ((weekday - new Date(Date.UTC(y, month, 1)).getUTCDay() + 7) % 7) + (n - 1) * 7;

/** A US federal holiday, when there's no mail. One that falls on a Sunday is taken on the Monday. `d` is UTC midnight. */
export function isMailHoliday(d: Date): boolean {
  const y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate(), wd = d.getUTCDay();
  const fixed: [number, number][] = [[0, 1], [5, 19], [6, 4], [10, 11], [11, 25]]; // New Year, Juneteenth, July 4, Veterans, Christmas
  if (fixed.some(([fm, fd]) => m === fm && (day === fd || (wd === 1 && day === fd + 1)))) return true;
  if (wd === 1) {
    if ((m === 0 || m === 1) && day === nthWeekday(y, m, 1, 3)) return true; // MLK Day, Presidents' Day
    if (m === 4 && day + 7 > 31) return true; // Memorial Day
    if (m === 8 && day === nthWeekday(y, m, 1, 1)) return true; // Labor Day
    if (m === 9 && day === nthWeekday(y, m, 1, 2)) return true; // Columbus Day
  }
  return m === 10 && wd === 4 && day === nthWeekday(y, m, 4, 4); // Thanksgiving
}

export function addBusinessDays(start: Date, days: number) {
  const d = new Date(start);
  let left = days;
  while (left > 0) {
    d.setUTCDate(d.getUTCDate() + 1);
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6 && !isMailHoliday(d)) left--;
  }
  return d;
}

const fmt = (d: Date, opts: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", { timeZone: "UTC", ...opts });

/** "Nov 12–18", or "Nov 28–Dec 4" across months. */
export function deliveryRange(now: Date = new Date()) {
  const today = todayIn(DELIVERY_TZ, now);
  const from = addBusinessDays(today, PRINT_BUSINESS_DAYS.min + SHIP_BUSINESS_DAYS.min);
  const to = addBusinessDays(today, PRINT_BUSINESS_DAYS.max + SHIP_BUSINESS_DAYS.max);
  const sameMonth = from.getUTCMonth() === to.getUTCMonth();
  return `${fmt(from, { month: "short", day: "numeric" })}–${sameMonth ? fmt(to, { day: "numeric" }) : fmt(to, { month: "short", day: "numeric" })}`;
}

/** The two steps before it arrives, for the thank-you page: "Printed by Nov 12", then "Arrives Nov 13–18". */
export function deliverySteps(now: Date = new Date()) {
  const today = todayIn(DELIVERY_TZ, now);
  return {
    printedBy: fmt(addBusinessDays(today, PRINT_BUSINESS_DAYS.max), { weekday: "short", month: "short", day: "numeric" }),
    arrives: deliveryRange(now),
  };
}
