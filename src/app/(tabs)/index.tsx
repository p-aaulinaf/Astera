import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { daysUntil, formatDateOnly, parseDateOnly, rollForwardIfPast, toCAD, toMonthlyCAD } from '@/lib/dates';
import { convertExpiredTrials } from '@/lib/subscriptionMaintenance';
import { supabase } from '@/lib/supabase';
import { ProvinceCode, withTax } from '@/lib/taxRates';
import { shared } from '@/styles/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { PieChart } from 'react-native-gifted-charts';

type Subscription = {
  id: string;
  name: string;
  cost: number;
  currency: string;
  frequency: string;
  next_charge_date: string;
  category: string;
  is_trial: boolean;
  trial_end_date: string | null;
  last_charged_date: string | null;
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

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

// Tells the person what actually matters right now, instead of leading with
// raw numbers -- "you have one payment today" beats a stat card as the very
// first thing you read.
function getContextualMessage(activeSubscriptions: { next_charge_date: string }[]): string {
  if (activeSubscriptions.length === 0) {
    return 'Add your first subscription to get started.';
  }

  const now = new Date();
  now.setHours(0, 0, 0, 0);

  const daysUntilList = activeSubscriptions.map((sub) => {
    const target = parseDateOnly(sub.next_charge_date);
    return Math.round((target.getTime() - now.getTime()) / 86400000);
  });

  const dueToday = daysUntilList.filter((d) => d === 0).length;
  const dueThisWeek = daysUntilList.filter((d) => d >= 0 && d <= 7).length;
  const soonest = Math.min(...daysUntilList.filter((d) => d >= 0));

  if (dueToday === 1) return 'You have one payment today.';
  if (dueToday > 1) return `You have ${dueToday} payments today.`;
  if (dueThisWeek >= 3) return `Heads up — ${dueThisWeek} subscriptions renew this week.`;
  if (Number.isFinite(soonest)) return `You're all caught up. Next payment in ${soonest} day${soonest === 1 ? '' : 's'}.`;
  return "You're all caught up.";
}

export default function DashboardScreen() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [firstName, setFirstName] = useState('');
  const [province, setProvince] = useState<ProvinceCode | null>(null);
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
    });
  }, []);

  // Only count real, currently-charging subscriptions in "this month"
  const billableSubscriptions = subscriptions.filter((sub) => !sub.is_trial);
  const monthlyTotalPreTax = billableSubscriptions.reduce(
    (sum, sub) => sum + toMonthlyCAD(sub.cost, sub.frequency, sub.currency),
    0
  );
  const monthlyTotal = withTax(monthlyTotalPreTax, province);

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

  const sevenDaysAgo = new Date();
  sevenDaysAgo.setHours(0, 0, 0, 0);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  const justCharged = subscriptions
    .filter((sub) => sub.last_charged_date)
    .filter((sub) => parseDateOnly(sub.last_charged_date!) >= sevenDaysAgo)
    .sort((a, b) => parseDateOnly(b.last_charged_date!).getTime() - parseDateOnly(a.last_charged_date!).getTime());

  const nextRenewal = subscriptions[0] ?? null;
  const restOfUpcoming = subscriptions.slice(1, 5);

  const categoryTotals: Record<string, number> = {};
  billableSubscriptions.forEach((sub) => {
    const monthly = withTax(toMonthlyCAD(sub.cost, sub.frequency, sub.currency), province);
    categoryTotals[sub.category] = (categoryTotals[sub.category] ?? 0) + monthly;
  });

  const chartData = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])
    .map(([category, value]) => ({
      value,
      color: CATEGORY_COLORS[category] ?? Colors.textSecondary,
      text: category,
    }));

  return (
    <ThemedView style={{ flex: 1, backgroundColor: Colors.background }}>
      <ScrollView
        contentContainerStyle={{ padding: Spacing.xl, gap: 24, paddingBottom: 60 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.accent} />}
      >
        <View>
          <ThemedText type="title" style={{ color: Colors.text, fontSize: 26 }}>
            {getGreeting()}{firstName ? `, ${firstName}` : ''}
          </ThemedText>
          <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.input, marginTop: 4 }}>
            {getContextualMessage(billableSubscriptions)}
          </ThemedText>
        </View>

        <View style={[shared.card, { paddingVertical: 24, gap: 4 }]}>
          <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
            You're spending
          </ThemedText>
          <ThemedText style={{ fontSize: 40, fontWeight: FontWeight.bold, lineHeight: 48, color: Colors.accent }}>
            ${monthlyTotal.toFixed(2)}
            <ThemedText style={{ fontSize: 16, fontWeight: FontWeight.regular, color: Colors.text }}> /mo</ThemedText>
          </ThemedText>
          <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
            across {billableSubscriptions.length} subscription{billableSubscriptions.length === 1 ? '' : 's'}
            {convertingTrials.length > 0 ? ` · ${convertingTrials.length} trial${convertingTrials.length === 1 ? '' : 's'} not yet charging` : ''}
          </ThemedText>
        </View>

        {justCharged.length > 0 && (
          <View style={shared.card}>
            <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>
              Just charged
            </ThemedText>
            <View style={{ gap: Spacing.sm }}>
              {justCharged.map((sub) => {
                const chargedDate = parseDateOnly(sub.last_charged_date!);
                const daysAgo = Math.round((new Date().setHours(0, 0, 0, 0) - chargedDate.getTime()) / 86400000);
                return (
                  <Pressable
                    key={sub.id}
                    style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
                    onPress={() => router.push(`/subscription/${sub.id}`)}
                  >
                    <ThemedText style={{ color: Colors.text }}>{sub.name}</ThemedText>
                    <View style={{ alignItems: 'flex-end' }}>
                      <ThemedText style={{ color: Colors.success, fontWeight: FontWeight.semibold }}>
                        ${withTax(toCAD(sub.cost, sub.currency), province).toFixed(2)}
                      </ThemedText>
                      <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                        {daysAgo === 0 ? 'today' : daysAgo === 1 ? 'yesterday' : `${daysAgo} days ago`}
                      </ThemedText>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        {nextRenewal && (
          <Pressable
            style={[shared.card, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}
            onPress={() => router.push(`/subscription/${nextRenewal.id}`)}
          >
            <View style={{ flex: 1 }}>
              <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text }}>
                {nextRenewal.is_trial ? `${nextRenewal.name} trial ends` : `${nextRenewal.name} renews`}{' '}
                {daysUntil(nextRenewal.next_charge_date)}
              </ThemedText>
              <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                ${withTax(toCAD(nextRenewal.cost, nextRenewal.currency), province).toFixed(2)} on{' '}
                {parseDateOnly(nextRenewal.next_charge_date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
              </ThemedText>
            </View>
          </Pressable>
        )}

        {!loading && chartData.length > 0 && (
          <View>
            <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>By category</ThemedText>
            <View style={[shared.card, { flexDirection: 'row', alignItems: 'center', gap: 20 }]}>
              <PieChart
                data={chartData}
                donut
                radius={85}
                innerRadius={55}
                centerLabelComponent={() => (
                  <ThemedText style={{ fontSize: FontSize.body, fontWeight: FontWeight.bold, color: Colors.text }}>
                    ${monthlyTotal.toFixed(0)}
                  </ThemedText>
                )}
              />
              <View style={{ flex: 1, gap: Spacing.sm }}>
                {chartData.map((item) => (
                  <View key={item.text} style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
                    <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: item.color }} />
                    <ThemedText style={{ flex: 1, fontSize: FontSize.small, color: Colors.text }}>
                      {item.text}
                    </ThemedText>
                    <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                      ${item.value.toFixed(0)}
                    </ThemedText>
                  </View>
                ))}
              </View>
            </View>
          </View>
        )}

        {trialAddOn > 0 && (
          <View>
            <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>
              Trial impact
            </ThemedText>
            <View style={shared.card}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                    Today
                  </ThemedText>
                  <ThemedText style={{ fontSize: 24, fontWeight: FontWeight.bold, color: Colors.accent }}>
                    ${Math.round(monthlyTotal)}
                    <ThemedText style={{ fontSize: FontSize.small, fontWeight: FontWeight.regular, color: Colors.textSecondary }}>
                      /mo
                    </ThemedText>
                  </ThemedText>
                </View>
                <ThemedText style={{ fontSize: 18, color: Colors.textSecondary, paddingHorizontal: Spacing.sm }}>
                  →
                </ThemedText>
                <View style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                    After trial{convertingTrials.length === 1 ? ' converts' : 's convert'}
                  </ThemedText>
                  <ThemedText style={{ fontSize: 24, fontWeight: FontWeight.bold, color: Colors.chartTeal }}>
                    ${Math.round(nextMonthTotal)}
                    <ThemedText style={{ fontSize: FontSize.small, fontWeight: FontWeight.regular, color: Colors.textSecondary }}>
                      /mo
                    </ThemedText>
                  </ThemedText>
                </View>
              </View>

              <ThemedText
                style={{
                  fontSize: FontSize.small,
                  color: Colors.textSecondary,
                  textAlign: 'center',
                  marginTop: Spacing.md,
                  paddingTop: Spacing.md,
                  borderTopWidth: 0.5,
                  borderTopColor: Colors.cardBorder,
                }}
              >
                {convertingTrials.length === 1 ? convertingTrials[0].name : `${convertingTrials.length} trials`}
                {' '}will add ${trialAddOn.toFixed(2)}/mo once{' '}
                {convertingTrials.length === 1 ? 'it converts' : 'they convert'} to a paid subscription
              </ThemedText>
            </View>
          </View>
        )}

        {restOfUpcoming.length > 0 && (
          <View>
            <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>Also upcoming</ThemedText>
            <View style={{ gap: Spacing.sm }}>
              {restOfUpcoming.map((item) => (
                <View key={item.id} style={shared.row}>
                  <ThemedText style={{ color: Colors.text }}>
                    {item.name}{item.is_trial ? ' (trial)' : ''}
                  </ThemedText>
                  <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.small }}>
                    {daysUntil(item.next_charge_date)}
                  </ThemedText>
                </View>
              ))}
            </View>
          </View>
        )}

        {!loading && subscriptions.length === 0 && (
          <ThemedText style={{ color: Colors.textSecondary, textAlign: 'center', marginTop: 20 }}>
            No subscriptions yet. Add one from the Subscriptions tab to see your spending here.
          </ThemedText>
        )}
      </ScrollView>
    </ThemedView>
  );
}