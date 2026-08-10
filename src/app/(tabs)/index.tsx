import { AddButton } from '@/components/add-button';
import { AppHeader } from '@/components/app-header';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { daysUntil, formatDateOnly, parseDateOnly, rollForwardIfPast, toCAD, toMonthlyCAD } from '@/lib/dates';
import { getPreviousMonthTotal, recordMonthlySnapshot } from '@/lib/monthlySnapshot';
import { getLocalLogoAsset, getLogoOverrideColor } from '@/lib/subscriptionIcons';
import { convertExpiredTrials } from '@/lib/subscriptionMaintenance';
import { getBillableSubscriptions, getMonthlyTotal } from '@/lib/subscriptionTotals';
import { supabase } from '@/lib/supabase';
import { ProvinceCode, withTax } from '@/lib/taxRates';
import { shared } from '@/styles/shared';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

type Subscription = {
  id: string;
  name: string;
  cost: number;
  currency: string;
  frequency: string;
  next_charge_date: string;
  category: string;
  domain: string | null;
  is_trial: boolean;
  trial_end_date: string | null;
  last_charged_date: string | null;
  previous_cost: number | null;
  price_changed_at: string | null;
};

const CATEGORY_COLORS: Record<string, string> = {
  Streaming: Colors.chartGreen,
  Sports: '#8E2A3B',
  Music: Colors.chartTeal,
  'Cloud Storage': '#5C7AA0',
  'AI Tools': Colors.accent,
  Productivity: '#4A7D63',
  'Creative Software': '#B25A3E',
  Gaming: '#3D5A80',
  Fitness: '#6B9080',
  'Food Delivery': '#C08552',
  'Shopping & Memberships': '#8A7355',
  Automotive: '#5D5A66',
  Security: '#2E4756',
  Learning: '#7A6C4F',
  News: '#4A5859',
  Finance: '#316C4D',
  'Smart Home': '#3D8A95',
  Dating: '#A85C6B',
  'Website & Hosting': '#6B5B95',
  Phone: '#8a7355',
  Membership: '#4a7d63',
  Software: '#3d8a95',
  Shopping: '#8A7355',
  Other: Colors.textSecondary,
};

const CATEGORY_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  Streaming: 'tv-outline',
  Music: 'musical-notes-outline',
  Fitness: 'barbell-outline',
  'AI Tools': 'sparkles-outline',
  Gaming: 'game-controller-outline',
  'Cloud Storage': 'cloud-outline',
  Productivity: 'briefcase-outline',
  'Creative Software': 'color-palette-outline',
  'Food Delivery': 'fast-food-outline',
  'Shopping & Memberships': 'cart-outline',
  Automotive: 'car-outline',
  Security: 'shield-checkmark-outline',
  Learning: 'school-outline',
  News: 'newspaper-outline',
  Finance: 'cash-outline',
  'Smart Home': 'home-outline',
  Dating: 'heart-outline',
  'Website & Hosting': 'globe-outline',
  Sports: 'football-outline',
};

function categoryIcon(category: string): keyof typeof Ionicons.glyphMap {
  return CATEGORY_ICONS[category] ?? 'pricetag-outline';
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function daysUntilCount(dateString: string): number {
  const target = parseDateOnly(dateString);
  const now = new Date();
  target.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / 86400000);
}

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase();
}

// Adds thousands separators -- "$1052" reads as unfinished, "$1,052" reads as real money.
function formatMoney(amount: number, decimals = 2): string {
  return amount.toLocaleString('en-CA', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

// Small uppercase, letter-spaced caption used for section labels and the "smart insight" /
// "needs attention" style eyebrow text throughout the redesign -- Manrope semibold standing
// in for what the mock used a mono face for.
function Eyebrow({ children, color = Colors.textSecondary }: { children: React.ReactNode; color?: string }) {
  return (
    <ThemedText
      style={{
        fontSize: 10,
        fontWeight: FontWeight.semibold,
        letterSpacing: 1.2,
        textTransform: 'uppercase',
        color,
      }}
    >
      {children}
    </ThemedText>
  );
}

// A small circular logo/initial avatar reused across dashboard rows so charges,
// renewals, and upcoming items all read consistently instead of as plain text rows.
function SubAvatar({ sub, size = 30 }: { sub: Pick<Subscription, 'name' | 'domain' | 'category'>; size?: number }) {
  const localLogo = getLocalLogoAsset(sub.name);
  const overrideColor = getLogoOverrideColor(sub.name);
  const useDomainImage = Boolean(sub.domain) && !overrideColor && !localLogo;
  const hasImage = Boolean(localLogo) || useDomainImage;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: hasImage ? Colors.cardBackground : overrideColor ?? CATEGORY_COLORS[sub.category] ?? Colors.textSecondary,
        borderWidth: hasImage ? 0.5 : 0,
        borderColor: Colors.cardBorder,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {localLogo ? (
        <Image source={localLogo} style={{ width: size * 0.68, height: size * 0.68 }} resizeMode="contain" />
      ) : useDomainImage ? (
        <Image
          source={{ uri: `https://www.google.com/s2/favicons?domain=${sub.domain}&sz=128` }}
          style={{ width: size, height: size }}
          resizeMode="cover"
        />
      ) : (
        <ThemedText style={{ color: Colors.white, fontWeight: FontWeight.semibold, fontSize: FontSize.small }}>
          {initials(sub.name)}
        </ThemedText>
      )}
    </View>
  );
}

// Approximate length of one billing cycle in days, used only to compute how far
// through the current cycle we are for the ring visual -- not for date math.
function cycleDays(frequency: string): number {
  if (frequency === 'weekly') return 7;
  if (frequency === 'biweekly') return 14;
  if (frequency === 'quarterly') return 91;
  if (frequency === 'yearly') return 365;
  return 30; // monthly
}

// The app's signature visual: a radial countdown ring showing how far through
// its billing cycle the next upcoming subscription is. Distinct from the plain
// avatar/list treatment used everywhere else on the dashboard on purpose --
// this is the one recognizable brand element, not another card.
function RenewalRing({ daysLeft, cycleLength, color, size = 68 }: { daysLeft: number; cycleLength: number; color: string; size?: number }) {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(Math.max(1 - daysLeft / cycleLength, 0), 1);
  const dashOffset = circumference * (1 - progress);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={Colors.cardBorder} strokeWidth={strokeWidth} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <ThemedText style={{ fontSize: 19, fontWeight: FontWeight.bold, color: Colors.text }}>{daysLeft}</ThemedText>
        <ThemedText style={{ fontSize: 9, color: Colors.textSecondary }}>day{daysLeft === 1 ? '' : 's'}</ThemedText>
      </View>
    </View>
  );
}

type CategorySlice = { category: string; value: number; color: string; pct: number };

// "Where it goes" donut -- a segmented ring built the same way as the renewal ring
// (stacked strokes with a dash offset per segment) rather than a true conic-gradient,
// since RN has no direct equivalent. Tapping a legend row updates the center label.
function CategoryDonut({
  slices,
  selected,
  onSelect,
  size = 100,
}: {
  slices: CategorySlice[];
  selected: number;
  onSelect: (i: number) => void;
  size?: number;
}) {
  const strokeWidth = 13;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;
  const sel = slices[selected] ?? slices[0];

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={Colors.cardBorder} strokeWidth={strokeWidth} fill="none" />
        {slices.map((s, i) => {
          const segmentLength = (s.pct / 100) * circumference;
          const dashArray = `${segmentLength} ${circumference - segmentLength}`;
          const dashOffset = circumference * (1 - cumulative / 100) + segmentLength - circumference;
          cumulative += s.pct;
          return (
            <Circle
              key={s.category}
              cx={size / 2}
              cy={size / 2}
              r={radius}
              stroke={s.color}
              strokeWidth={strokeWidth}
              fill="none"
              strokeDasharray={dashArray}
              strokeDashoffset={dashOffset}
              opacity={i === selected ? 1 : 0.55}
              rotation="-90"
              origin={`${size / 2}, ${size / 2}`}
            />
          );
        })}
      </Svg>
      <Pressable
        onPress={() => onSelect(selected)}
        style={{ position: 'absolute', alignItems: 'center', justifyContent: 'center' }}
      >
        <ThemedText style={{ fontSize: 15, fontWeight: FontWeight.bold, color: Colors.text }}>
          ${formatMoney(sel?.value ?? 0, 0)}
        </ThemedText>
        <ThemedText style={{ fontSize: 8, letterSpacing: 0.8, textTransform: 'uppercase', color: Colors.textSecondary, marginTop: 2 }}>
          {sel?.category ?? ''}
        </ThemedText>
      </Pressable>
    </View>
  );
}

// Unified shape for the "Needs attention" list -- due-today, trial-ending-soon, and
// price-change items all render identically (tag pill + line + chevron) instead of
// as three visually distinct banner styles.
type AttentionItem = {
  id: string;
  sub: Subscription;
  tag: string;
  tagColor: string;
  text: string;
};

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [firstName, setFirstName] = useState('');
  const [province, setProvince] = useState<ProvinceCode | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [previousMonthTotal, setPreviousMonthTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [insightOpen, setInsightOpen] = useState(true);
  const [selectedCat, setSelectedCat] = useState(0);

  async function loadData() {
    setLoading(true);
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('is_active', true);

    if (!error) {
      const trialsConverted = await convertExpiredTrials(data ?? []);
      // Correct any stale next_charge_date values to their real upcoming date before display
      const corrected = trialsConverted.map((sub) => ({
        ...sub,
        next_charge_date: formatDateOnly(rollForwardIfPast(sub.next_charge_date, sub.frequency)),
      }));
      corrected.sort((a, b) => a.next_charge_date.localeCompare(b.next_charge_date));
      setSubscriptions(corrected);
    }
    setLoading(false);
  }

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setFirstName(user?.user_metadata?.full_name ?? '');
      setProvince((user?.user_metadata?.province as ProvinceCode) ?? null);
      setUserId(user?.id ?? null);
    });
  }, []);

  // Only count real, currently-charging subscriptions in "this month" --
  // this definition now lives in one shared place (lib/subscriptionTotals),
  // used identically here and on the Subscriptions screen.
  const billableSubscriptions = getBillableSubscriptions(subscriptions);
  const monthlyTotal = getMonthlyTotal(subscriptions, province);
  const annualTotal = monthlyTotal * 12;
  const allTrials = subscriptions.filter((sub) => sub.is_trial);

  // Keep this month's snapshot current, and pull last month's frozen total
  // for the "vs last month" comparison. Skips while data hasn't loaded yet
  // so an empty/zero total never overwrites a real recorded month.
  useEffect(() => {
    if (!userId || loading) return;
    recordMonthlySnapshot(userId, monthlyTotal);
    getPreviousMonthTotal(userId).then(setPreviousMonthTotal);
  }, [userId, loading, monthlyTotal]);

  // Trials converting within the next ~35 days will become real charges next month
  const now = new Date();
  const horizon = new Date(now);
  horizon.setDate(horizon.getDate() + 35);

  const convertingTrials = subscriptions.filter((sub) => {
    if (!sub.is_trial) return false;
    const endDate = parseDateOnly(sub.trial_end_date ?? sub.next_charge_date);
    return endDate <= horizon;
  });

  const trialAddOnPreTax = convertingTrials.reduce(
    (sum, sub) => sum + toMonthlyCAD(sub.cost, sub.frequency, sub.currency),
    0
  );
  const trialAddOn = withTax(trialAddOnPreTax, province);
  const nextMonthTotal = monthlyTotal + trialAddOn;

  // Due today gets its own alert treatment; due this week (excluding today) feeds the summary card
  const dueToday = subscriptions.filter((sub) => daysUntilCount(sub.next_charge_date) === 0);
  const dueTodayIds = new Set(dueToday.map((sub) => sub.id));

  // Trials ending in the next few days get their own banner, distinct from the
  // cost-impact framing in "Trial impact" -- this is about the deadline, not the
  // dollar amount. Anything already shown in "Due today" is skipped here.
  const trialEndingSoon = subscriptions.filter((sub) => {
    if (!sub.is_trial || dueTodayIds.has(sub.id)) return false;
    const d = daysUntilCount(sub.trial_end_date ?? sub.next_charge_date);
    return d >= 1 && d <= 5;
  });

  // A price change stays flagged for 14 days after it was recorded, then quietly
  // ages out -- old news stops being worth a banner.
  const priceChanges = subscriptions.filter((sub) => {
    if (sub.previous_cost === null || sub.previous_cost === sub.cost || !sub.price_changed_at) return false;
    const daysSinceChange = Math.round((now.getTime() - new Date(sub.price_changed_at).getTime()) / 86400000);
    return daysSinceChange >= 0 && daysSinceChange <= 14;
  });

  // Merge the three alert kinds into one "Needs attention" list, in priority order:
  // due today, then trials about to convert, then recent price moves.
  const attentionItems: AttentionItem[] = [
    ...dueToday.map((sub) => ({
      id: `today-${sub.id}`,
      sub,
      tag: 'Due today',
      tagColor: Colors.alert,
      text: `$${formatMoney(withTax(toCAD(sub.cost, sub.currency), province))} · ${sub.category}`,
    })),
    ...trialEndingSoon.map((sub) => {
      const days = daysUntilCount(sub.trial_end_date ?? sub.next_charge_date);
      return {
        id: `trial-${sub.id}`,
        sub,
        tag: `Trial ends in ${days} day${days === 1 ? '' : 's'}`,
        tagColor: Colors.warning,
        text: `Becomes $${formatMoney(withTax(toCAD(sub.cost, sub.currency), province))}/mo`,
      };
    }),
    ...priceChanges.map((sub) => {
      const newPrice = withTax(toCAD(sub.cost, sub.currency), province);
      const oldPrice = withTax(toCAD(sub.previous_cost!, sub.currency), province);
      const isIncrease = newPrice > oldPrice;
      return {
        id: `price-${sub.id}`,
        sub,
        tag: 'Price changed',
        tagColor: isIncrease ? Colors.alert : Colors.success,
        text: `$${formatMoney(oldPrice)} → $${formatMoney(newPrice)}/mo`,
      };
    }),
  ];

  const dueThisWeekTotal = subscriptions
    .filter((sub) => {
      const d = daysUntilCount(sub.next_charge_date);
      return d >= 0 && d <= 7;
    })
    .reduce((sum, sub) => sum + withTax(toCAD(sub.cost, sub.currency), province), 0);

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const recentCharges = subscriptions
    .filter((sub) => sub.last_charged_date)
    .filter((sub) => parseDateOnly(sub.last_charged_date!) >= sevenDaysAgo)
    .sort((a, b) => parseDateOnly(b.last_charged_date!).getTime() - parseDateOnly(a.last_charged_date!).getTime())
    .slice(0, 3);

  // "Coming up" excludes anything due today, since that's already covered by the alert card above
  const upcomingAfterToday = subscriptions.filter((sub) => daysUntilCount(sub.next_charge_date) > 0);
  const nextUp = upcomingAfterToday[0] ?? null;
  // The "Up next" ring banner only renders when nothing's due today. If it's not
  // rendering, nextUp needs to stay in this list instead of vanishing entirely.
  const showNextUpBanner = dueToday.length === 0 && nextUp !== null;
  const comingUp = showNextUpBanner ? upcomingAfterToday.slice(1, 5) : upcomingAfterToday.slice(0, 4);

  const categoryTotals: Record<string, number> = {};
  billableSubscriptions.forEach((sub) => {
    const monthly = withTax(toMonthlyCAD(sub.cost, sub.frequency, sub.currency), province);
    categoryTotals[sub.category] = (categoryTotals[sub.category] ?? 0) + monthly;
  });

  const categoryBars: CategorySlice[] = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([category, value]) => ({
      category,
      value,
      color: CATEGORY_COLORS[category] ?? Colors.textSecondary,
      pct: monthlyTotal > 0 ? (value / monthlyTotal) * 100 : 0,
    }));

  const monthDelta = previousMonthTotal !== null ? monthlyTotal - previousMonthTotal : null;
  const prevMonthName = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1).toLocaleDateString('en-CA', {
    month: 'long',
  });

  return (
    <ThemedView style={{ flex: 1, backgroundColor: Colors.background }}>
      <LinearGradient
        colors={['#F2DDC4', '#F7E7D8', '#FBF3EC', 'rgba(251, 243, 236, 0)']}
        locations={[0, 0.3, 0.65, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '66%' }}
        pointerEvents="none"
      />
      <ScrollView
        contentContainerStyle={{ padding: Spacing.xl, paddingTop: insets.top + Spacing.xl, gap: 24, paddingBottom: 60 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        <View style={{ gap: 22 }}>
          <AppHeader />

          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 }}>
            <View style={{ gap: 6 }}>
              <Eyebrow>{new Date().toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })}</Eyebrow>
              <ThemedText type="title" style={{ color: Colors.text, fontSize: 26, lineHeight: 31 }}>
                {getGreeting()}
                {firstName ? `,\n${firstName}` : ''}
              </ThemedText>
            </View>
            {firstName ? (
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  flexShrink: 0,
                  backgroundColor: Colors.cardBackground,
                  borderWidth: 0.5,
                  borderColor: Colors.cardBorder,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text }}>
                  {initials(firstName)}
                </ThemedText>
              </View>
            ) : null}
          </View>
        </View>

        {loading ? (
          <View style={[shared.card, { paddingVertical: 24, gap: 14, borderRadius: Radius.hero }]}>
            <View style={{ gap: 8 }}>
              <Skeleton width={140} height={12} />
              <Skeleton width={180} height={40} />
            </View>
            <View style={{ flexDirection: 'row', borderTopWidth: 0.5, borderTopColor: Colors.cardBorder, paddingTop: 14, gap: 20 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton width={30} height={14} />
                <Skeleton width={50} height={11} />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton width={50} height={14} />
                <Skeleton width={60} height={11} />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Skeleton width={40} height={14} />
                <Skeleton width={70} height={11} />
              </View>
            </View>
          </View>
        ) : (
          <View style={[shared.card, { paddingVertical: 24, gap: 16, borderRadius: Radius.hero }]}>
            <View style={{ gap: 6 }}>
              <Eyebrow>Monthly subscriptions · CAD</Eyebrow>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 4 }}>
                <ThemedText style={{ fontSize: 42, fontWeight: FontWeight.bold, lineHeight: 46, color: Colors.text }}>
                  ${formatMoney(monthlyTotal)}
                </ThemedText>
                {monthDelta !== null && Math.abs(monthDelta) >= 0.01 && (
                  <View
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 999,
                      backgroundColor: monthDelta > 0 ? '#FAECEA' : '#F3F8F5',
                      marginBottom: 6,
                    }}
                  >
                    <ThemedText
                      style={{
                        fontSize: 11,
                        fontWeight: FontWeight.semibold,
                        color: monthDelta > 0 ? Colors.alert : Colors.success,
                      }}
                    >
                      {monthDelta > 0 ? '↑' : '↓'} ${formatMoney(Math.abs(monthDelta))}
                    </ThemedText>
                  </View>
                )}
              </View>
              <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                {monthDelta === null
                  ? ' '
                  : Math.abs(monthDelta) < 0.01
                  ? 'No change from last month'
                  : `vs ${prevMonthName}`}
              </ThemedText>
            </View>

            <View style={{ flexDirection: 'row', borderTopWidth: 0.5, borderTopColor: Colors.cardBorder, paddingTop: 16 }}>
              <View style={{ flex: 1, gap: 4, paddingRight: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <ThemedText style={{ fontSize: 20, fontWeight: FontWeight.bold, color: Colors.text }}>
                    {billableSubscriptions.length}
                  </ThemedText>
                </View>
                <ThemedText style={{ fontSize: 10.5, color: Colors.textSecondary, lineHeight: 14 }}>
                  active
                  {allTrials.length > 0 ? `\n${allTrials.length} in trial` : ''}
                </ThemedText>
              </View>
              <View style={{ flex: 1, gap: 4, paddingHorizontal: 12, borderLeftWidth: 0.5, borderLeftColor: Colors.cardBorder }}>
                <ThemedText style={{ fontSize: 20, fontWeight: FontWeight.bold, color: Colors.text }}>
                  ${formatMoney(annualTotal, 0)}
                </ThemedText>
                <ThemedText style={{ fontSize: 10.5, color: Colors.textSecondary, lineHeight: 14 }}>
                  per year{'\n'}projected
                </ThemedText>
              </View>
              <View style={{ flex: 1, gap: 4, paddingLeft: 12, borderLeftWidth: 0.5, borderLeftColor: Colors.cardBorder }}>
                <ThemedText style={{ fontSize: 20, fontWeight: FontWeight.bold, color: Colors.text }}>
                  ${formatMoney(dueThisWeekTotal)}
                </ThemedText>
                <ThemedText style={{ fontSize: 10.5, color: Colors.textSecondary, lineHeight: 14 }}>
                  due in{'\n'}next 7 days
                </ThemedText>
              </View>
            </View>
          </View>
        )}

        {insightOpen && trialAddOn > 0 && (
          <View
            style={{
              borderRadius: Radius.hero,
              padding: Spacing.lg,
              backgroundColor: '#FBF3EC',
              borderWidth: 0.5,
              borderColor: Colors.cardBorder,
              gap: 14,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.accent }} />
                <Eyebrow color={Colors.accent}>Smart insight</Eyebrow>
              </View>
              <Pressable onPress={() => setInsightOpen(false)}>
                <Ionicons name="close" size={16} color={Colors.textSecondary} />
              </Pressable>
            </View>
            <ThemedText style={{ fontSize: 15, lineHeight: 21, color: Colors.text }}>
              {convertingTrials.length === 1 ? convertingTrials[0].name : `${convertingTrials.length} trials`}{' '}
              {convertingTrials.length === 1 ? 'converts' : 'convert'} to a paid plan soon, adding{' '}
              <ThemedText style={{ fontWeight: FontWeight.bold, color: Colors.accent }}>
                ${formatMoney(trialAddOn)}/mo
              </ThemedText>
              {' '}(${formatMoney(monthlyTotal)} → ${formatMoney(nextMonthTotal)}/mo).
            </ThemedText>
            <Pressable
              onPress={() => router.push(`/subscription/${convertingTrials[0].id}`)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}
            >
              <ThemedText style={{ fontSize: FontSize.small, fontWeight: FontWeight.semibold, color: Colors.accent }}>
                Review {convertingTrials.length === 1 ? 'it' : 'them'}
              </ThemedText>
              <Ionicons name="chevron-forward" size={13} color={Colors.accent} />
            </Pressable>
          </View>
        )}

        {showNextUpBanner && nextUp && (
          <Pressable
            onPress={() => router.push(`/subscription/${nextUp.id}`)}
            style={{
              backgroundColor: Colors.cardBackground,
              borderRadius: Radius.hero,
              padding: Spacing.lg,
              flexDirection: 'row',
              alignItems: 'center',
              gap: Spacing.md,
              borderWidth: 0.5,
              borderColor: Colors.cardBorder,
            }}
          >
            <RenewalRing
              daysLeft={daysUntilCount(nextUp.next_charge_date)}
              cycleLength={cycleDays(nextUp.frequency)}
              color={nextUp.is_trial ? Colors.warning : Colors.accent}
            />
            <View style={{ flex: 1, gap: 6 }}>
              <Eyebrow>Up next</Eyebrow>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <SubAvatar sub={nextUp} size={28} />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text }}>
                    {nextUp.name}{nextUp.is_trial ? ' (trial)' : ''}
                  </ThemedText>
                  <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                    {daysUntil(nextUp.next_charge_date)}
                  </ThemedText>
                </View>
              </View>
              <ThemedText style={{ fontSize: 18, fontWeight: FontWeight.bold, color: Colors.text }}>
                ${formatMoney(withTax(toCAD(nextUp.cost, nextUp.currency), province))}
              </ThemedText>
            </View>
          </Pressable>
        )}

        {attentionItems.length > 0 && (
          <View style={{ gap: Spacing.sm }}>
            <Eyebrow>Needs attention</Eyebrow>
            {attentionItems.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => router.push(`/subscription/${item.sub.id}`)}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: Spacing.md,
                  padding: Spacing.md,
                  borderRadius: Radius.md,
                  backgroundColor: Colors.cardBackground,
                  borderWidth: 0.5,
                  borderColor: Colors.cardBorder,
                }}
              >
                <SubAvatar sub={item.sub} size={32} />
                <View style={{ flex: 1, gap: 4 }}>
                  <Eyebrow color={item.tagColor}>{item.tag}</Eyebrow>
                  <ThemedText style={{ fontSize: FontSize.small, color: Colors.text }}>
                    {item.sub.name} · {item.text}
                  </ThemedText>
                </View>
                <Ionicons name="chevron-forward" size={15} color={Colors.textSecondary} />
              </Pressable>
            ))}
          </View>
        )}

        {!loading && categoryBars.length > 0 && (
          <View>
            <Eyebrow>Where it goes</Eyebrow>
            <View
              style={[
                shared.card,
                { flexDirection: 'row', alignItems: 'center', gap: Spacing.lg, marginTop: Spacing.sm },
              ]}
            >
              <CategoryDonut slices={categoryBars} selected={selectedCat} onSelect={setSelectedCat} />
              <View style={{ flex: 1, gap: 9 }}>
                {categoryBars.map((item, i) => (
                  <Pressable
                    key={item.category}
                    onPress={() => setSelectedCat(i)}
                    style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0, flex: 1 }}>
                      <View
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 2,
                          backgroundColor: item.color,
                          opacity: i === selectedCat ? 1 : 0.5,
                        }}
                      />
                      <ThemedText
                        style={{
                          fontSize: 12,
                          color: Colors.text,
                          fontWeight: i === selectedCat ? FontWeight.semibold : FontWeight.regular,
                        }}
                        numberOfLines={1}
                      >
                        {item.category}
                      </ThemedText>
                    </View>
                    <ThemedText style={{ fontSize: 11, color: Colors.textSecondary }}>
                      {item.pct.toFixed(0)}%
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        )}

        {recentCharges.length > 0 && (
          <View>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: Spacing.sm }}>
              <Eyebrow>Recent charges</Eyebrow>
            </View>
            <View style={{ backgroundColor: Colors.cardBackground, borderRadius: Radius.md }}>
              {recentCharges.map((sub, i) => {
                const chargedDate = parseDateOnly(sub.last_charged_date!);
                const daysAgo = Math.round((new Date().setHours(0, 0, 0, 0) - chargedDate.getTime()) / 86400000);
                const isLast = i === recentCharges.length - 1;
                return (
                  <Pressable
                    key={sub.id}
                    onPress={() => router.push(`/subscription/${sub.id}`)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: Spacing.md,
                      padding: Spacing.md,
                      borderBottomWidth: isLast ? 0 : 0.5,
                      borderBottomColor: Colors.cardBorder,
                    }}
                  >
                    <SubAvatar sub={sub} size={32} />
                    <View style={{ gap: 2, flex: 1 }}>
                      <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }}>{sub.name}</ThemedText>
                      <ThemedText style={{ fontSize: 10.5, color: Colors.textSecondary }}>
                        {daysAgo === 0 ? 'today' : daysAgo === 1 ? 'yesterday' : `${daysAgo} days ago`}
                      </ThemedText>
                    </View>
                    <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }}>
                      ${formatMoney(withTax(toCAD(sub.cost, sub.currency), province))}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {comingUp.length > 0 && (
          <View>
            <Eyebrow>Coming up</Eyebrow>
            <View style={{ gap: Spacing.sm, marginTop: Spacing.sm }}>
              {comingUp.map((item) => {
                const chargeDate = parseDateOnly(item.next_charge_date);
                const dayNum = chargeDate.getDate();
                const monLabel = chargeDate.toLocaleDateString('en-CA', { month: 'short' }).toUpperCase();
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => router.push(`/subscription/${item.id}`)}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: Spacing.md,
                      padding: Spacing.md,
                      borderRadius: Radius.md,
                      backgroundColor: Colors.cardBackground,
                      borderWidth: 0.5,
                      borderColor: Colors.cardBorder,
                    }}
                  >
                    <View style={{ width: 34, alignItems: 'center' }}>
                      <ThemedText style={{ fontSize: 16, fontWeight: FontWeight.bold, color: Colors.text }}>
                        {dayNum}
                      </ThemedText>
                      <ThemedText style={{ fontSize: 9, letterSpacing: 0.8, color: Colors.textSecondary, marginTop: 2 }}>
                        {monLabel}
                      </ThemedText>
                    </View>
                    <View style={{ width: 1, height: 26, backgroundColor: Colors.cardBorder }} />
                    <SubAvatar sub={item} size={28} />
                    <View style={{ flex: 1, gap: 2, minWidth: 0 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }} numberOfLines={1}>
                          {item.name}
                        </ThemedText>
                        {item.is_trial && (
                          <View style={{ backgroundColor: Colors.background, paddingHorizontal: 6, paddingVertical: 1, borderRadius: Radius.sm }}>
                            <ThemedText style={{ fontSize: 10, color: Colors.textSecondary, fontWeight: FontWeight.semibold }}>
                              Trial
                            </ThemedText>
                          </View>
                        )}
                      </View>
                      <ThemedText style={{ fontSize: 10.5, color: Colors.textSecondary }}>
                        {item.frequency === 'yearly' ? 'Annual' : item.frequency === 'monthly' ? 'Monthly' : item.frequency}
                      </ThemedText>
                    </View>
                    <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }}>
                      ${formatMoney(withTax(toCAD(item.cost, item.currency), province))}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {!loading && subscriptions.length === 0 && (
          <ThemedText style={{ color: Colors.textSecondary, textAlign: 'center', marginTop: 20 }}>
            No subscriptions yet. Add one from the Subscriptions tab to see your spending here.
          </ThemedText>
        )}
      </ScrollView>

      <AddButton />
    </ThemedView>
  );
}