import { supabase } from '@/lib/supabase';

// YYYY-MM key in local time, for a given date (defaults to now).
export function monthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function previousMonthKey(date: Date = new Date()): string {
  return monthKey(new Date(date.getFullYear(), date.getMonth() - 1, 1));
}

// Writes/overwrites this month's running total. Safe to call on every dashboard
// load -- it's an upsert keyed on (user_id, month), so it just keeps updating
// today's snapshot as the month's spending changes. Once the calendar rolls
// into a new month, this stops touching the old row, freezing it for
// next month's "vs last month" comparison.
export async function recordMonthlySnapshot(userId: string, total: number): Promise<void> {
  await supabase
    .from('monthly_snapshots')
    .upsert({ user_id: userId, month: monthKey(), total }, { onConflict: 'user_id,month' });
}

// Returns last month's frozen total, or null if there isn't one yet
// (e.g. the first month using the app).
export async function getPreviousMonthTotal(userId: string): Promise<number | null> {
  const { data, error } = await supabase
    .from('monthly_snapshots')
    .select('total')
    .eq('user_id', userId)
    .eq('month', previousMonthKey())
    .maybeSingle();

  if (error || !data) return null;
  return data.total;
}

// Returns the last `count` months (oldest first, current month last) for the
// dashboard's spend-trend bars. Months with no snapshot yet (e.g. before the
// user started using the app) come back as total: null rather than 0, so the
// chart can skip/fade them instead of drawing a misleading zero-height bar.
export async function getRecentMonthlyTotals(
  userId: string,
  count = 6
): Promise<{ month: string; label: string; total: number | null }[]> {
  const now = new Date();
  const keys: { month: string; label: string; date: Date }[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push({ month: monthKey(d), label: d.toLocaleDateString('en-CA', { month: 'short' }).toUpperCase(), date: d });
  }

  const { data, error } = await supabase
    .from('monthly_snapshots')
    .select('month, total')
    .eq('user_id', userId)
    .in('month', keys.map((k) => k.month));

  const totals = new Map((data ?? []).map((row) => [row.month, row.total]));

  return keys.map((k) => ({
    month: k.month,
    label: k.label,
    total: error ? null : totals.get(k.month) ?? null,
  }));
}