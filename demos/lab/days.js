/* The days clock, with no THREE, so lab/check-lab.mjs asserts it as spec.js and the calendar props
 * run it. Dates are UTC calendar days ('2026-09-21'), so no time zone or daylight saving shifts a
 * page.
 *
 *   DAY                       seconds in a day
 *   TEAR_OFF_MAX_DAYS         the longest lapse a tear-off day calendar shows; longer is the month view
 *   clockFor(secs)            which clock shows a lapse: 'timer' under a day, 'calendarDay' up to
 *                             TEAR_OFF_MAX_DAYS, 'calendarMonth' beyond
 *   waitSecs(act)             a lapse act's real seconds: secs, else days × DAY, else null (the rules')
 *   waits(act)                it stands for real time: a lapse, or a run for secs or days
 *   lapseReal(secs)           seconds a lapse plays over: 6, longer for a lapse of many days
 *   START                     the calendars' default first day, fixed so bakes repeat
 *   dateAt(start, n)          { y, m (0-11), d, wd (0 Sunday) } n whole days after start
 *   monthDays(y, m)           days in that month, leap years included
 *   monthGrid(y, m)           6 weeks × 7 of day numbers, Sunday first, 0 outside the month
 *   dayPage(start, days)      the tear-off pad at days elapsed: { page, next, tear } (tear 0..1, across
 *                             the last TEAR of each day)
 *   monthPage(start, days)    the month view at days elapsed: { y, m, crossed: [{ d, k }], start, today,
 *                             next, tear } */

export const DAY = 86400;
export const TEAR_OFF_MAX_DAYS = 5;
export const START = '2026-09-21';
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const clockFor = (secs) => (!(secs >= DAY) ? 'timer' : secs <= TEAR_OFF_MAX_DAYS * DAY ? 'calendarDay' : 'calendarMonth');
export const waitSecs = (a) => (a.secs != null ? +a.secs : a.days != null ? +a.days * DAY : null);
export const waits = (a) => a.verb === 'lapse' || (a.verb === 'run' && waitSecs({ ...(a.args || {}), ...a }) != null);
export const lapseReal = (secs) => (secs >= DAY ? Math.min(12, Math.max(6, 1.5 * (secs / DAY))) : 6);

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const parse = (start) => { const [y, m, d] = String(start).split('-').map(Number); return Date.UTC(y, m - 1, d); };
export function dateAt(start, n) {
  const D = new Date(parse(start) + Math.floor(n) * DAY * 1000);
  return { y: D.getUTCFullYear(), m: D.getUTCMonth(), d: D.getUTCDate(), wd: D.getUTCDay() };
}
export const monthDays = (y, m) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
export function monthGrid(y, m) {
  const first = new Date(Date.UTC(y, m, 1)).getUTCDay(), n = monthDays(y, m);
  return Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, c) => { const d = w * 7 + c - first + 1; return d >= 1 && d <= n ? d : 0; }));
}

/** A page comes off as its day ends: across the last TEAR of each day the top page peels away,
 *  and at a whole number of days the next one is on top. */
export const TEAR = 0.6;
export function dayPage(start, days) {
  days = Math.max(0, days);
  const n = Math.floor(days), f = days - n;
  return { page: dateAt(start, n), next: dateAt(start, n + 1), tear: clamp01((f - (1 - TEAR)) / TEAR) };
}

/** Each day is crossed off as it ends (the stroke across X0..X1 of the day), and the page tears off
 *  across the rest of the day when that day closed its month. */
const X0 = 0.1, X1 = 0.5;
export function monthPage(start, days) {
  days = Math.max(0, days);
  const n = Math.floor(days), f = days - n;
  const cur = dateAt(start, n), s = dateAt(start, 0);
  const ends = cur.d === monthDays(cur.y, cur.m);
  const crossed = [];
  for (let i = n; i >= 0; i--) {
    const x = dateAt(start, i);
    if (x.m !== cur.m || x.y !== cur.y) break;
    const k = i < n ? 1 : clamp01((f - X0) / (X1 - X0));
    if (k > 0) crossed.push({ d: x.d, k });
  }
  const nx = dateAt(start, n + 1);
  return {
    y: cur.y, m: cur.m, crossed: crossed.reverse(),
    start: s.y === cur.y && s.m === cur.m ? s.d : 0, today: cur.d,
    next: { y: nx.y, m: nx.m }, tear: ends ? clamp01((f - X1) / (1 - X1)) : 0,
  };
}
