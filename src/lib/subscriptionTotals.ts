import { toMonthlyCAD } from '@/lib/dates';
import { ProvinceCode, withTax } from '@/lib/taxRates';

// Single shared definition of "what counts toward the monthly total" -- trials
// excluded, since they aren't actually charging anything yet. Both the
// Dashboard and Subscriptions screens previously computed this independently
// and disagreed (Subscriptions counted trials, Dashboard didn't), showing two
// different numbers under the same "/mo" label. This is now the only place
// that logic lives.
type BillableInput = {
  cost: number;
  frequency: string;
  currency: string;
  is_trial: boolean;
};

export function getBillableSubscriptions<T extends BillableInput>(subs: T[]): T[] {
  return subs.filter((sub) => !sub.is_trial);
}

export function getMonthlyTotal<T extends BillableInput>(subs: T[], province: ProvinceCode | null): number {
  const billable = getBillableSubscriptions(subs);
  const preTax = billable.reduce((sum, sub) => sum + toMonthlyCAD(sub.cost, sub.frequency, sub.currency), 0);
  return withTax(preTax, province);
}