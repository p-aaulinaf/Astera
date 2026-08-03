import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { daysUntil, formatDateOnly, parseDateOnly, rollForwardIfPast, toCAD, toMonthlyCAD } from '@/lib/dates';
import { getPreviousMonthTotal, recordMonthlySnapshot } from '@/lib/monthlySnapshot';
import { getLocalLogoAsset, getLogoOverrideColor } from '@/lib/subscriptionIcons';
import { convertExpiredTrials } from '@/lib/subscriptionMaintenance';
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

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [firstName, setFirstName] = useState('');
  const [province, setProvince] = useState<ProvinceCode | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [previousMonthTotal, setPreviousMonthTotal] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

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

  // Only count real, currently-charging subscriptions in "this month"
  const billableSubscriptions = subscriptions.filter((sub) => !sub.is_trial);
  const monthlyTotalPreTax = billableSubscriptions.reduce(
    (sum, sub) => sum + toMonthlyCAD(sub.cost, sub.frequency, sub.currency),
    0
  );
  const monthlyTotal = withTax(monthlyTotalPreTax, province);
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

  const categoryBars = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([category, value]) => ({
      category,
      value,
      color: CATEGORY_COLORS[category] ?? Colors.textSecondary,
      pct: monthlyTotal > 0 ? (value / monthlyTotal) * 100 : 0,
    }));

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
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <ThemedText type="title" style={{ color: Colors.text, fontSize: 24 }}>
              {getGreeting()}{firstName ? `, ${firstName}` : ''}
            </ThemedText>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.small, fontWeight: FontWeight.semibold, marginTop: 2 }}>
              {new Date().toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })}
            </ThemedText>
          </View>
        </View>

        <View style={[shared.card, { paddingVertical: 24, gap: 14, borderRadius: Radius.hero }]}>
          <View style={{ gap: 4 }}>
            <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
              Monthly subscriptions
            </ThemedText>
            <ThemedText style={{ fontSize: 40, fontWeight: FontWeight.bold, lineHeight: 48, color: Colors.accent }}>
              ${formatMoney(monthlyTotal)}
              <ThemedText style={{ fontSize: 16, fontWeight: FontWeight.regular, color: Colors.text }}> /mo</ThemedText>
            </ThemedText>
            {previousMonthTotal !== null && (() => {
              const delta = monthlyTotal - previousMonthTotal;
              if (Math.abs(delta) < 0.01) {
                return (
                  <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                    No change from last month
                  </ThemedText>
                );
              }
              const isIncrease = delta > 0;
              const prevMonthName = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1)
                .toLocaleDateString('en-CA', { month: 'long' });
              return (
                <ThemedText
                  style={{
                    fontSize: FontSize.small,
                    fontWeight: FontWeight.semibold,
                    // An increase isn't an error, so it doesn't get alarm red -- only genuine
                    // savings (a decrease) earns the green. A spending increase is just a fact.
                    color: isIncrease ? Colors.textSecondary : Colors.success,
                  }}
                >
                  {isIncrease ? '+' : '-'}${formatMoney(Math.abs(delta))} vs {prevMonthName}
                </ThemedText>
              );
            })()}
          </View>

          <View
            style={{
              flexDirection: 'row',
              borderTopWidth: 0.5,
              borderTopColor: Colors.cardBorder,
              paddingTop: 14,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <ThemedText style={{ fontSize: FontSize.small, fontWeight: FontWeight.semibold, color: Colors.text }}>
                  {billableSubscriptions.length}
                </ThemedText>
                {allTrials.length > 0 && (
                  <View style={{ backgroundColor: Colors.background, paddingHorizontal: 6, paddingVertical: 1, borderRadius: Radius.sm }}>
                    <ThemedText style={{ fontSize: 10, color: Colors.textSecondary, fontWeight: FontWeight.semibold }}>
                      +{allTrials.length} trial{allTrials.length === 1 ? '' : 's'}
                    </ThemedText>
                  </View>
                )}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Ionicons name="checkmark-circle-outline" size={11} color={Colors.textSecondary} />
                <ThemedText style={{ fontSize: 11, color: Colors.textSecondary }}>Active</ThemedText>
              </View>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <ThemedText style={{ fontSize: FontSize.small, fontWeight: FontWeight.semibold, color: Colors.text }}>
                ${formatMoney(annualTotal, 0)}
              </ThemedText>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                <Ionicons name="calendar-outline" size={11} color={Colors.textSecondary} />
                <ThemedText style={{ fontSize: 11, color: Colors.textSecondary }}>Per year</ThemedText>
              </View>
            </View>
            {dueThisWeekTotal > 0 && (
              <View style={{ flex: 1, gap: 2 }}>
                <ThemedText style={{ fontSize: FontSize.small, fontWeight: FontWeight.semibold, color: Colors.text }}>
                  ${formatMoney(dueThisWeekTotal)}
                </ThemedText>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
                  <Ionicons name="card-outline" size={11} color={Colors.textSecondary} />
                  <ThemedText style={{ fontSize: 11, color: Colors.textSecondary }}>Due this week</ThemedText>
                </View>
              </View>
            )}
          </View>
        </View>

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
            <View style={{ flex: 1, gap: 2 }}>
              <ThemedText style={{ fontWeight: FontWeight.bold, color: Colors.text }}>
                Up next · {nextUp.name}{nextUp.is_trial ? ' (trial)' : ''}
              </ThemedText>
              <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                ${withTax(toCAD(nextUp.cost, nextUp.currency), province).toFixed(2)} · {daysUntil(nextUp.next_charge_date)}
              </ThemedText>
            </View>
          </Pressable>
        )}

        {dueToday.length > 0 && (
          <View style={{ gap: Spacing.sm }}>
            {dueToday.map((sub) => (
              <Pressable
                key={sub.id}
                onPress={() => router.push(`/subscription/${sub.id}`)}
                style={{
                  backgroundColor: '#FAECEA',
                  borderRadius: Radius.md,
                  borderLeftWidth: 3,
                  borderLeftColor: Colors.alert,
                  padding: Spacing.md,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: Spacing.md,
                }}
              >
                <SubAvatar sub={sub} size={28} />
                <View style={{ flex: 1, gap: 2 }}>
                  <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text }}>
                    Due today · {sub.name}
                  </ThemedText>
                  <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                    ${formatMoney(withTax(toCAD(sub.cost, sub.currency), province))} · {sub.category}
                  </ThemedText>
                </View>
                <ThemedText style={{ color: Colors.alert, fontSize: FontSize.small, fontWeight: FontWeight.semibold }}>
                  View ›
                </ThemedText>
              </Pressable>
            ))}
          </View>
        )}

        {trialEndingSoon.length > 0 && (
          <View style={{ gap: Spacing.sm }}>
            {trialEndingSoon.map((sub) => {
              const days = daysUntilCount(sub.trial_end_date ?? sub.next_charge_date);
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => router.push(`/subscription/${sub.id}`)}
                  style={{
                    backgroundColor: '#FAF3E8',
                    borderRadius: Radius.md,
                    borderLeftWidth: 3,
                    borderLeftColor: Colors.warning,
                    padding: Spacing.md,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: Spacing.md,
                  }}
                >
                  <SubAvatar sub={sub} size={28} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text }}>
                      {sub.name} trial ends in {days} day{days === 1 ? '' : 's'}
                    </ThemedText>
                    <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                      Becomes ${formatMoney(withTax(toCAD(sub.cost, sub.currency), province))}/mo · {sub.category}
                    </ThemedText>
                  </View>
                  <ThemedText style={{ color: Colors.warning, fontSize: FontSize.small, fontWeight: FontWeight.semibold }}>
                    View ›
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        )}

        {priceChanges.length > 0 && (
          <View style={{ gap: Spacing.sm }}>
            {priceChanges.map((sub) => {
              const newPrice = withTax(toCAD(sub.cost, sub.currency), province);
              const oldPrice = withTax(toCAD(sub.previous_cost!, sub.currency), province);
              const delta = newPrice - oldPrice;
              const isIncrease = delta > 0;
              const signalColor = isIncrease ? Colors.alert : Colors.success;
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => router.push(`/subscription/${sub.id}`)}
                  style={{
                    backgroundColor: isIncrease ? '#FBF4F2' : '#F3F8F5',
                    borderRadius: Radius.md,
                    borderLeftWidth: 3,
                    borderLeftColor: signalColor,
                    padding: Spacing.md,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: Spacing.md,
                  }}
                >
                  <SubAvatar sub={sub} size={28} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text }}>
                      {sub.name} is ${formatMoney(Math.abs(delta))} {isIncrease ? 'higher' : 'lower'} this month
                    </ThemedText>
                    <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                      ${formatMoney(oldPrice)} → ${formatMoney(newPrice)}/mo
                    </ThemedText>
                  </View>
                  <ThemedText style={{ color: signalColor, fontSize: FontSize.small, fontWeight: FontWeight.semibold }}>
                    View ›
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        )}

        {recentCharges.length > 0 && (
          <View style={{ gap: Spacing.sm }}>
            <ThemedText style={[shared.sectionLabel, { marginBottom: 2 }]}>Recent charges</ThemedText>
            {recentCharges.map((sub) => {
              const chargedDate = parseDateOnly(sub.last_charged_date!);
              const daysAgo = Math.round((new Date().setHours(0, 0, 0, 0) - chargedDate.getTime()) / 86400000);
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => router.push(`/subscription/${sub.id}`)}
                  style={{
                    backgroundColor: '#F1F4F7',
                    borderRadius: Radius.md,
                    borderLeftWidth: 3,
                    borderLeftColor: Colors.info,
                    padding: Spacing.md,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: Spacing.md,
                  }}
                >
                  <SubAvatar sub={sub} size={28} />
                  <View style={{ gap: 2, flex: 1 }}>
                    <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }}>{sub.name}</ThemedText>
                    <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                      {sub.category} · {daysAgo === 0 ? 'today' : daysAgo === 1 ? 'yesterday' : `${daysAgo} days ago`}
                    </ThemedText>
                  </View>
                  <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }}>
                    ${formatMoney(withTax(toCAD(sub.cost, sub.currency), province))}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        )}

        {!loading && categoryBars.length > 0 && (
          <View>
            <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>By category</ThemedText>
            <View style={[shared.card, { gap: Spacing.xs + 2 }]}>
              {categoryBars.map((item) => (
                <View key={item.category} style={{ gap: 4 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <ThemedText style={{ fontSize: FontSize.small, color: Colors.text, fontWeight: FontWeight.semibold }}>
                      {item.category}
                    </ThemedText>
                    <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                      ${formatMoney(item.value, 0)} · {item.pct.toFixed(0)}%
                    </ThemedText>
                  </View>
                  <View style={{ height: 10, borderRadius: 5, backgroundColor: Colors.cardBorder }}>
                    <View
                      style={{
                        height: 10,
                        borderRadius: 5,
                        width: `${Math.max(item.pct, 2)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {trialAddOn > 0 && (
          <View>
            <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>
              Trial impact
            </ThemedText>
            <Pressable
              onPress={() => router.push(`/subscription/${convertingTrials[0].id}`)}
              style={[shared.card, { gap: 4 }]}
            >
              <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                {convertingTrials.length === 1 ? convertingTrials[0].name : `${convertingTrials.length} trials`} trial
              </ThemedText>
              <ThemedText style={{ fontSize: 26, fontWeight: FontWeight.bold, lineHeight: 32, color: Colors.accent, marginTop: 2 }}>
                +${formatMoney(trialAddOn)}/mo
              </ThemedText>
              <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                when {convertingTrials.length === 1 ? 'it converts' : 'they convert'}
              </ThemedText>
              <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary, marginTop: 4 }}>
                Total: ${formatMoney(monthlyTotal)}/mo → ${formatMoney(nextMonthTotal)}/mo
                {convertingTrials.length === 1
                  ? ` · Ends ${parseDateOnly(convertingTrials[0].trial_end_date ?? convertingTrials[0].next_charge_date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}`
                  : ''}
              </ThemedText>
            </Pressable>
          </View>
        )}

        {comingUp.length > 0 && (
          <View>
            <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>Coming up</ThemedText>
            <View style={{ backgroundColor: Colors.cardBackground, borderRadius: Radius.md }}>
              {comingUp.map((item, i) => {
                const isLast = i === comingUp.length - 1;
                const daysAway = daysUntilCount(item.next_charge_date);
                const isSoon = daysAway <= 3;
                return (
                  <Pressable
                    key={item.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: Spacing.md,
                      padding: Spacing.md,
                      borderBottomWidth: isLast ? 0 : 0.5,
                      borderBottomColor: Colors.cardBorder,
                    }}
                    onPress={() => router.push(`/subscription/${item.id}`)}
                  >
                    <View>
                      <SubAvatar sub={item} size={28} />
                      <View
                        style={{
                          position: 'absolute',
                          bottom: -2,
                          right: -2,
                          width: 14,
                          height: 14,
                          borderRadius: 7,
                          backgroundColor: Colors.cardBackground,
                          borderWidth: 1,
                          borderColor: Colors.background,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name={categoryIcon(item.category)} size={8} color={Colors.textSecondary} />
                      </View>
                    </View>
                    <View style={{ gap: 2, flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }}>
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
                      <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                        {parseDateOnly(item.next_charge_date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })} · {daysUntil(item.next_charge_date)}
                      </ThemedText>
                    </View>
                    <ThemedText style={{ color: isSoon ? Colors.accent : Colors.text, fontWeight: FontWeight.semibold }}>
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

      <Pressable
        onPress={() => router.push('/subscription/add')}
        style={{
          position: 'absolute',
          bottom: Spacing.xl,
          right: Spacing.xl,
          width: 56,
          height: 56,
          borderRadius: 28,
          backgroundColor: Colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 3 },
          shadowOpacity: 0.2,
          shadowRadius: 6,
          elevation: 5,
        }}
      >
        <Ionicons name="add" size={28} color={Colors.white} />
      </Pressable>
    </ThemedView>
  );
}