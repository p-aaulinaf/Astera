import { parseDateOnly } from '@/lib/dates';
import { supabase } from '@/lib/supabase';

// Any trial whose trial_end_date has passed should stop being treated as a
// trial -- in reality, the first real charge has almost certainly already
// happened. This corrects it both in the returned data (so the current
// screen shows it correctly right away) and persists the change in the
// database (so it's fixed for good, not just this one load).
export async function convertExpiredTrials<T extends {
  id: string;
  is_trial: boolean;
  trial_end_date: string | null;
  last_charged_date: string | null;
}>(subs: T[]): Promise<T[]> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const expiredIds: string[] = [];

  const corrected = subs.map((sub) => {
    if (sub.is_trial && sub.trial_end_date) {
      const endDate = parseDateOnly(sub.trial_end_date);
      if (endDate <= today) {
        expiredIds.push(sub.id);
        return { ...sub, is_trial: false, last_charged_date: sub.trial_end_date };
      }
    }
    return sub;
  });

  if (expiredIds.length > 0) {
    await supabase
      .from('subscriptions')
      .update({ is_trial: false })
      .in('id', expiredIds);
  }

  return corrected;
}