// Utilities for working with date-only values (YYYY-MM-DD) without timezone shift bugs.
// Using new Date(dateString) or .toISOString() on a date-only string causes off-by-one
// errors in timezones behind UTC, because it parses/serializes as UTC midnight rather
// than local midnight. These helpers always work in local time.

export function parseDateOnly(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function daysUntil(dateString: string): string {
  const target = parseDateOnly(dateString);
  const now = new Date();
  target.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  const diff = Math.round((target.getTime() - now.getTime()) / 86400000);
  if (diff === 0) return 'today';
  if (diff === 1) return 'tomorrow';
  if (diff < 0) return 'overdue';
  return `in ${diff} days`;
}

export function addInterval(date: Date, frequency: string): Date {
  const result = new Date(date);
  if (frequency === 'weekly') {
    result.setDate(result.getDate() + 7);
  } else if (frequency === 'biweekly') {
    result.setDate(result.getDate() + 14);
  } else if (frequency === 'quarterly') {
    result.setMonth(result.getMonth() + 3);
  } else if (frequency === 'yearly') {
    result.setFullYear(result.getFullYear() + 1);
  } else {
    // monthly (and used as the ~30-day trial length too)
    result.setMonth(result.getMonth() + 1);
  }
  return result;
}

// Given a known past charge date, keeps advancing by the billing interval until
// it lands on a real upcoming date. Fixes the case where someone enters a charge
// date from months ago on a monthly subscription -- a single addInterval() would
// still land in the past and incorrectly show as "overdue".
export function computeNextChargeDate(anchorDate: Date, frequency: string): Date {
  let next = addInterval(anchorDate, frequency);
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  let safety = 0;
  while (next < now && safety < 1000) {
    next = addInterval(next, frequency);
    safety++;
  }
  return next;
}

// If a stored next_charge_date has already passed, rolls it forward by the billing
// frequency until it lands on a genuine future date. Unlike computeNextChargeDate
// (used at creation time from a known past anchor), this leaves already-future
// dates untouched -- it only catches up dates that are stale.
export function rollForwardIfPast(dateString: string, frequency: string): Date {
  let date = parseDateOnly(dateString);
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  let safety = 0;
  while (date < now && safety < 1000) {
    date = addInterval(date, frequency);
    safety++;
  }
  return date;
}

// Converts any billing frequency's cost into its monthly-equivalent value,
// so totals across different billing cycles can be summed meaningfully.
export function toMonthly(cost: number, frequency: string): number {
  if (frequency === 'weekly') return cost * 4.33;
  if (frequency === 'biweekly') return cost * 2.1667;
  if (frequency === 'quarterly') return cost / 3;
  if (frequency === 'yearly') return cost / 12;
  return cost; // monthly
}

// Rough USD->CAD conversion for combining totals across currencies. This is a
// static estimate, not a live exchange rate -- revisit periodically, same as
// the catalogue pricing data.
const USD_TO_CAD_RATE = 1.36;

export function toCAD(cost: number, currency: string): number {
  return currency === 'USD' ? cost * USD_TO_CAD_RATE : cost;
}

export function toMonthlyCAD(cost: number, frequency: string, currency: string): number {
  return toMonthly(toCAD(cost, currency), frequency);
}