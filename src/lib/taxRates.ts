// Canadian sales tax rates by province/territory, applied to subscription
// prices to show what's actually charged (most Canadian subscription
// billing shows a pre-tax price and adds tax at checkout). Rates combine
// GST + provincial tax where applicable into a single total rate.
// Review periodically -- provincial tax rates do change occasionally.

export type ProvinceCode =
  | 'ON' | 'BC' | 'AB' | 'SK' | 'MB' | 'QC'
  | 'NB' | 'NS' | 'PE' | 'NL' | 'YT' | 'NT' | 'NU';

export const PROVINCES: { code: ProvinceCode; name: string }[] = [
  { code: 'ON', name: 'Ontario' },
  { code: 'BC', name: 'British Columbia' },
  { code: 'AB', name: 'Alberta' },
  { code: 'SK', name: 'Saskatchewan' },
  { code: 'MB', name: 'Manitoba' },
  { code: 'QC', name: 'Quebec' },
  { code: 'NB', name: 'New Brunswick' },
  { code: 'NS', name: 'Nova Scotia' },
  { code: 'PE', name: 'Prince Edward Island' },
  { code: 'NL', name: 'Newfoundland and Labrador' },
  { code: 'YT', name: 'Yukon' },
  { code: 'NT', name: 'Northwest Territories' },
  { code: 'NU', name: 'Nunavut' },
];

const TAX_RATES: Record<ProvinceCode, { rate: number; label: string }> = {
  ON: { rate: 0.13, label: 'HST 13%' },
  BC: { rate: 0.12, label: 'GST + PST 12%' },
  AB: { rate: 0.05, label: 'GST 5%' },
  SK: { rate: 0.11, label: 'GST + PST 11%' },
  MB: { rate: 0.12, label: 'GST + PST 12%' },
  QC: { rate: 0.14975, label: 'GST + QST 14.975%' },
  NB: { rate: 0.15, label: 'HST 15%' },
  NS: { rate: 0.15, label: 'HST 15%' },
  PE: { rate: 0.15, label: 'HST 15%' },
  NL: { rate: 0.15, label: 'HST 15%' },
  YT: { rate: 0.05, label: 'GST 5%' },
  NT: { rate: 0.05, label: 'GST 5%' },
  NU: { rate: 0.05, label: 'GST 5%' },
};

export function withTax(price: number, province: ProvinceCode | null): number {
  if (!province) return price;
  return price * (1 + TAX_RATES[province].rate);
}

export function taxLabel(province: ProvinceCode | null): string | null {
  if (!province) return null;
  return TAX_RATES[province].label;
}

export function taxRate(province: ProvinceCode | null): number {
  if (!province) return 0;
  return TAX_RATES[province].rate;
}