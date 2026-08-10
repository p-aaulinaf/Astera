import { AddButton } from '@/components/add-button';
import { AppHeader } from '@/components/app-header';
import { Skeleton } from '@/components/skeleton';
import { SwipeableSubscriptionRow } from '@/components/swipeable-row';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { daysUntil, formatDateOnly, parseDateOnly, rollForwardIfPast, toCAD, toMonthlyCAD } from '@/lib/dates';
import { cancelReminder } from '@/lib/notifications';
import { getPriceTiers } from '@/lib/pricingTiers';
import { getLocalLogoAsset, getLogoOverrideColor } from '@/lib/subscriptionIcons';
import { convertExpiredTrials } from '@/lib/subscriptionMaintenance';
import { getMonthlyTotal } from '@/lib/subscriptionTotals';
import { supabase } from '@/lib/supabase';
import { ProvinceCode, withTax } from '@/lib/taxRates';
import { editorialGradient, Font, LP, editorialShared as shared } from '@/styles/editorial-theme';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Image, Pressable, RefreshControl, SectionList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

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
  notification_id: string | null;
};

const CATEGORY_COLORS: Record<string, string> = {
  Streaming: LP.chartGreen,
  Sports: '#8E2A3B',
  Music: LP.chartTeal,
  'Cloud Storage': '#5C7AA0',
  'AI Tools': LP.accent,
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
  Other: LP.textSecondary,
};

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

export default function SubscriptionsScreen() {
  const insets = useSafeAreaInsets();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pausedSubscriptions, setPausedSubscriptions] = useState<Subscription[]>([]);
  const [viewMode, setViewMode] = useState<'upcoming' | 'trials' | 'all'>('upcoming');
  const [province, setProvince] = useState<ProvinceCode | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setProvince((user?.user_metadata?.province as ProvinceCode) ?? null);
    });
  }, []);

  async function loadSubscriptions() {
    setLoading(true);
    const { data, error } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('is_active', true)
      .order('name', { ascending: true });

    if (!error) {
      const trialsConverted = await convertExpiredTrials(data ?? []);
      // Correct any stale next_charge_date values to their real upcoming date before display
      const corrected = trialsConverted.map((sub) => ({
        ...sub,
        next_charge_date: formatDateOnly(rollForwardIfPast(sub.next_charge_date, sub.frequency)),
      }));
      setSubscriptions(corrected);
    }

    const { data: pausedData } = await supabase
      .from('subscriptions')
      .select('*')
      .eq('is_active', false)
      .is('cancelled_at', null)
      .order('name', { ascending: true });
    setPausedSubscriptions(pausedData ?? []);

    setLoading(false);
  }

  async function quickPause(sub: Subscription) {
    if (sub.notification_id) {
      await cancelReminder(sub.notification_id);
    }
    await supabase
      .from('subscriptions')
      .update({ is_active: false, notification_id: null })
      .eq('id', sub.id);
    loadSubscriptions();
  }

  function confirmQuickDelete(sub: Subscription) {
    Alert.alert('Delete subscription?', `Permanently remove ${sub.name} and its history? This can't be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => quickDelete(sub) },
    ]);
  }

  async function quickDelete(sub: Subscription) {
    if (sub.notification_id) {
      await cancelReminder(sub.notification_id);
    }
    // Soft-delete: keep the row (cost/category/frequency intact) and stamp
    // cancelled_at, instead of an actual DELETE. This is what lets Insights
    // compute "you've saved $X by cancelling" -- a hard delete would destroy
    // the exact history needed for that math.
    await supabase
      .from('subscriptions')
      .update({ is_active: false, notification_id: null, cancelled_at: new Date().toISOString() })
      .eq('id', sub.id);
    loadSubscriptions();
  }

  async function resumeSubscription(sub: Subscription) {
    const resumedDate = formatDateOnly(rollForwardIfPast(sub.next_charge_date, sub.frequency));
    await supabase
      .from('subscriptions')
      .update({ is_active: true, next_charge_date: resumedDate })
      .eq('id', sub.id);
    loadSubscriptions();
  }

  useFocusEffect(
    useCallback(() => {
      loadSubscriptions();
    }, [])
  );

  async function onRefresh() {
    setRefreshing(true);
    await loadSubscriptions();
    setRefreshing(false);
  }

  // Same definition used on Home now -- trials excluded, via the shared helper.
  // This was previously computed independently here and included trials,
  // which is why this screen and Home showed two different numbers.
  const monthlyTotal = getMonthlyTotal(subscriptions, province);

  // Real savings detection: for any active monthly subscription that also has a
  // yearly tier in our curated pricing data, compute what switching would actually
  // save. Not a guess -- same math already used on the Add-subscription screen.
  const savingsOpportunity = useMemo(() => {
    let total = 0;
    let count = 0;
    for (const sub of subscriptions) {
      if (sub.is_trial || sub.frequency !== 'monthly') continue;
      const tiers = getPriceTiers(sub.name);
      if (!tiers) continue;
      const monthlyTier = tiers.find((t) => t.frequency === 'monthly');
      const yearlyTier = tiers.find((t) => t.frequency === 'yearly');
      if (!monthlyTier || !yearlyTier) continue;
      const yearlySavings = monthlyTier.price * 12 - yearlyTier.price;
      if (yearlySavings > 0.01) {
        total += yearlySavings / 12;
        count += 1;
      }
    }
    return { monthlyTotal: total, count };
  }, [subscriptions]);

  const nextPayment = subscriptions.length
    ? subscriptions.reduce((soonest, sub) =>
        parseDateOnly(sub.next_charge_date) < parseDateOnly(soonest.next_charge_date) ? sub : soonest
      )
    : null;

  const upcomingSubscriptions = subscriptions
    .filter((sub) => daysUntilCount(sub.next_charge_date) <= 7)
    .sort((a, b) => parseDateOnly(a.next_charge_date).getTime() - parseDateOnly(b.next_charge_date).getTime());

  const trialSubscriptions = subscriptions
    .filter((sub) => sub.is_trial)
    .sort((a, b) => parseDateOnly(a.next_charge_date).getTime() - parseDateOnly(b.next_charge_date).getTime());

  const grouped: Record<string, Subscription[]> = {};
  subscriptions.forEach((sub) => {
    if (!grouped[sub.category]) grouped[sub.category] = [];
    grouped[sub.category].push(sub);
  });

  // Rotating hero insight -- all of these are real, computed values, never fabricated.
  // Picks one candidate per calendar day (stable within a session, changes daily)
  // rather than randomly flickering between them on every render.
  const heroInsight = useMemo(() => {
    const candidates: { text: string; color: string }[] = [];

    if (savingsOpportunity.count > 0) {
      candidates.push({
        text: `You could save $${savingsOpportunity.monthlyTotal.toFixed(2)}/mo switching to annual`,
        color: LP.success,
      });
    }

    const trialEndingSoon = trialSubscriptions.filter((sub) => daysUntilCount(sub.next_charge_date) <= 5);
    if (trialEndingSoon.length > 0) {
      candidates.push({
        text: `${trialEndingSoon.length} trial${trialEndingSoon.length === 1 ? '' : 's'} ending soon`,
        color: LP.warning,
      });
    }

    // Billable-only (trials excluded), matching how monthlyTotal itself is now
    // defined -- otherwise this percentage wouldn't add up against the hero number.
    const billableGrouped: Record<string, typeof subscriptions> = {};
    subscriptions.filter((s) => !s.is_trial).forEach((s) => {
      if (!billableGrouped[s.category]) billableGrouped[s.category] = [];
      billableGrouped[s.category].push(s);
    });
    const categoryTotals = Object.entries(billableGrouped).map(([category, items]) => ({
      category,
      total: items.reduce((sum, s) => sum + toMonthlyCAD(s.cost, s.frequency, s.currency), 0),
    }));
    const largestCategory = categoryTotals.sort((a, b) => b.total - a.total)[0];
    const billableMonthlyPreTax = categoryTotals.reduce((sum, c) => sum + c.total, 0);
    if (largestCategory && billableMonthlyPreTax > 0) {
      const pct = Math.round((largestCategory.total / billableMonthlyPreTax) * 100);
      candidates.push({
        text: `${largestCategory.category} is your largest category (${pct}%)`,
        color: LP.textSecondary,
      });
    }

    if (monthlyTotal > 0) {
      candidates.push({
        text: `That's $${(monthlyTotal * 12).toFixed(0)}/year across ${subscriptions.length} subscriptions`,
        color: LP.textSecondary,
      });
    }

    if (candidates.length === 0) return null;
    const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000);
    return candidates[dayOfYear % candidates.length];
  }, [subscriptions, savingsOpportunity, monthlyTotal]);

  const sections = Object.entries(grouped)
    .sort((a, b) => b[1].length - a[1].length)
    .map(([category, items]) => ({ title: category, data: items }));

  function renderPausedSection() {
    if (pausedSubscriptions.length === 0) return null;
    return (
      <View style={{ marginTop: Spacing.lg }}>
        <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>
          Paused ({pausedSubscriptions.length})
        </ThemedText>
        <View style={{ gap: Spacing.sm }}>
          {pausedSubscriptions.map((sub) => (
            <View key={sub.id} style={[shared.row, { opacity: 0.6 }]}>
              <View style={{ flex: 1 }}>
                <ThemedText style={{ fontSize: FontSize.input, fontFamily: Font.sansSemibold, color: LP.text }}>
                  {sub.name}
                </ThemedText>
                <ThemedText style={{ fontFamily: Font.mono, fontSize: FontSize.small, color: LP.textSecondary }}>
                  ${sub.cost.toFixed(2)} / {sub.frequency}
                </ThemedText>
              </View>
              <Pressable
                onPress={() => resumeSubscription(sub)}
                style={{ paddingVertical: 6, paddingHorizontal: 12, borderRadius: Radius.pill, backgroundColor: LP.accent }}
              >
                <ThemedText style={{ color: LP.white, fontSize: FontSize.small, fontFamily: Font.sansMedium }}>
                  Resume
                </ThemedText>
              </Pressable>
            </View>
          ))}
        </View>
      </View>
    );
  }

  return (
    <ThemedView style={{ flex: 1, backgroundColor: LP.background }}>
      <LinearGradient
        colors={editorialGradient}
        locations={[0, 0.3, 0.65, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '36%' }}
        pointerEvents="none"
      />
      <View style={[shared.screen, { paddingBottom: 0, paddingTop: insets.top + Spacing.xxl + Spacing.sm, backgroundColor: 'transparent' }]}>
      <View style={{ marginBottom: Spacing.xl }}>
        <AppHeader />
      </View>
      {loading ? (
        <View style={{ alignItems: 'center', gap: 8 }}>
          <Skeleton width={90} height={12} />
          <Skeleton width={160} height={38} />
          <Skeleton width={120} height={12} />
        </View>
      ) : (
      <View style={{ alignItems: 'center' }}>
        <ThemedText style={{ fontFamily: Font.monoMedium, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: LP.textSecondary }}>
          Subscriptions
        </ThemedText>
        <ThemedText style={{ fontFamily: Font.serif, fontSize: 46, lineHeight: 50, letterSpacing: -0.4, color: LP.text, marginTop: 4 }}>
          ${monthlyTotal.toFixed(2)}
          <ThemedText style={{ fontFamily: Font.sans, fontSize: 14, color: LP.textSecondary }}> /mo</ThemedText>
        </ThemedText>
        <ThemedText style={{ fontFamily: Font.sans, fontSize: FontSize.small, color: LP.textSecondary, marginTop: 2 }}>
          {subscriptions.length} active{trialSubscriptions.length ? ` · ${trialSubscriptions.length} trial${trialSubscriptions.length === 1 ? '' : 's'}` : ''}
        </ThemedText>
        {heroInsight && (
          <View
            style={{
              marginTop: Spacing.sm,
              backgroundColor: LP.accentSoft,
              paddingVertical: 6,
              paddingHorizontal: Spacing.md,
              borderRadius: Radius.pill,
            }}
          >
            <ThemedText style={{ fontFamily: Font.sansMedium, fontSize: FontSize.small, color: heroInsight.color }}>
              {heroInsight.text}
            </ThemedText>
          </View>
        )}
      </View>
      )}

      {nextPayment && (
        <Pressable
          style={[shared.card, { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, marginTop: Spacing.md }]}
          onPress={() => router.push(`/subscription/${nextPayment.id}`)}
        >
          <View style={{ flex: 1 }}>
            <ThemedText style={{ fontFamily: Font.monoMedium, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: LP.textSecondary }}>
              Next payment
            </ThemedText>
            <ThemedText style={{ fontFamily: Font.sansMedium, fontSize: FontSize.input, color: LP.text, marginTop: 3 }}>
              {nextPayment.name} · ${withTax(toCAD(nextPayment.cost, nextPayment.currency), province).toFixed(2)}
            </ThemedText>
          </View>
          <View style={{ alignItems: 'flex-end', flexDirection: 'row', gap: 4 }}>
            <View style={{ alignItems: 'flex-end', minWidth: 78 }}>
              <ThemedText style={{ fontFamily: Font.sansMedium, fontSize: FontSize.small, color: LP.accent }}>
                {daysUntil(nextPayment.next_charge_date)}
              </ThemedText>
              <ThemedText style={{ fontFamily: Font.mono, fontSize: FontSize.small, color: LP.textSecondary }}>
                {parseDateOnly(nextPayment.next_charge_date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
              </ThemedText>
            </View>
            <ThemedText style={{ fontSize: 18, color: LP.textSecondary, marginLeft: 2 }}>›</ThemedText>
          </View>
        </Pressable>
      )}

      {!loading && subscriptions.length === 0 && (
        <ThemedText style={{ fontFamily: Font.sans, color: LP.textSecondary, textAlign: 'center', marginTop: 40 }}>
          No subscriptions yet. Tap + Add to get started.
        </ThemedText>
      )}

      {subscriptions.length > 0 && (
        <View
          style={{
            flexDirection: 'row',
            borderBottomWidth: 1,
            borderBottomColor: LP.cardBorder,
            marginTop: Spacing.md,
          }}
        >
          {(['upcoming', 'trials', 'all'] as const).map((mode) => {
            const isActive = viewMode === mode;
            return (
              <Pressable
                key={mode}
                onPress={() => setViewMode(mode)}
                style={{
                  flex: 1,
                  paddingVertical: 14,
                  paddingHorizontal: Spacing.sm,
                  alignItems: 'center',
                  borderBottomWidth: 2,
                  borderBottomColor: isActive ? LP.accent : 'transparent',
                  marginBottom: -1,
                }}
              >
                <ThemedText
                  style={{
                    fontFamily: isActive ? Font.sansSemibold : Font.sans,
                    color: isActive ? LP.text : LP.textSecondary,
                    fontSize: FontSize.small,
                  }}
                >
                  {mode === 'upcoming' ? 'Upcoming' : mode === 'trials' ? `Trials${trialSubscriptions.length ? ` (${trialSubscriptions.length})` : ''}` : 'All'}
                </ThemedText>
              </Pressable>
            );
          })}
        </View>
      )}

      {viewMode === 'upcoming' && subscriptions.length > 0 && upcomingSubscriptions.length === 0 && (
        <ThemedText style={{ fontFamily: Font.sans, color: LP.textSecondary, textAlign: 'center', marginTop: 40 }}>
          Nothing due in the next 7 days.
        </ThemedText>
      )}

      {viewMode === 'trials' && trialSubscriptions.length === 0 && (
        <ThemedText style={{ fontFamily: Font.sans, color: LP.textSecondary, textAlign: 'center', marginTop: 40 }}>
          No active free trials right now.
        </ThemedText>
      )}

      {viewMode === 'trials' ? (
        <FlatList
          data={trialSubscriptions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingTop: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={LP.accent} />}
          renderItem={({ item }) => (
            <SwipeableSubscriptionRow onDelete={() => confirmQuickDelete(item)}>
              <Pressable onPress={() => router.push(`/subscription/${item.id}`)}>
                <View style={[shared.row, { borderWidth: 1, borderColor: LP.accent }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, flex: 1 }}>
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        backgroundColor: getLocalLogoAsset(item.name) ? LP.cardBackground : (item.domain && !getLogoOverrideColor(item.name)) ? LP.cardBackground : (getLogoOverrideColor(item.name) ?? CATEGORY_COLORS[item.category] ?? LP.textSecondary),
                        borderWidth: (getLocalLogoAsset(item.name) || (item.domain && !getLogoOverrideColor(item.name))) ? 0.5 : 0,
                        borderColor: LP.cardBorder,
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {getLocalLogoAsset(item.name) ? (
                        <Image source={getLocalLogoAsset(item.name)!} style={{ width: 40 * 0.68, height: 40 * 0.68 }} resizeMode="contain" />
                      ) : (item.domain && !getLogoOverrideColor(item.name)) ? (
                        <Image
                          source={{ uri: `https://www.google.com/s2/favicons?domain=${item.domain}&sz=128` }}
                          style={{ width: 40, height: 40 }}
                          resizeMode="cover"
                        />
                      ) : (
                        <ThemedText style={{ color: LP.white, fontFamily: Font.sansSemibold, fontSize: FontSize.body }}>
                          {initials(item.name)}
                        </ThemedText>
                      )}
                    </View>
                    <View style={{ gap: 2, flex: 1 }}>
                      <ThemedText numberOfLines={1} style={{ fontSize: FontSize.input, fontFamily: Font.sansSemibold, color: LP.text }}>
                        {item.name}
                      </ThemedText>
                      <ThemedText style={{ fontSize: FontSize.small, color: LP.accent, fontFamily: Font.sansMedium }}>
                        Trial ends {daysUntil(item.next_charge_date)}
                      </ThemedText>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end', minWidth: 78 }}>
                    <ThemedText style={{ fontSize: FontSize.input, fontFamily: Font.mono, color: LP.text }}>
                      ${withTax(toCAD(item.cost, item.currency), province).toFixed(2)}
                    </ThemedText>
                    <ThemedText style={{ fontSize: FontSize.small, fontFamily: Font.sans, color: LP.textSecondary }}>
                      Converts {parseDateOnly(item.next_charge_date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
                    </ThemedText>
                  </View>
                </View>
              </Pressable>
            </SwipeableSubscriptionRow>
          )}
        />
      ) : viewMode === 'upcoming' ? (
        <FlatList
          data={upcomingSubscriptions}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingTop: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.sm }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={LP.accent} />}
          ListFooterComponent={renderPausedSection}
          renderItem={({ item }) => (
            <SwipeableSubscriptionRow onPause={() => quickPause(item)} onDelete={() => confirmQuickDelete(item)}>
              <Pressable onPress={() => router.push(`/subscription/${item.id}`)}>
                <View style={[shared.row]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, flex: 1 }}>
                    <View
                      style={{
                        width: 40,
                        height: 40,
                        borderRadius: 20,
                        backgroundColor: getLocalLogoAsset(item.name) ? LP.cardBackground : (item.domain && !getLogoOverrideColor(item.name)) ? LP.cardBackground : (getLogoOverrideColor(item.name) ?? CATEGORY_COLORS[item.category] ?? LP.textSecondary),
                        borderWidth: (getLocalLogoAsset(item.name) || (item.domain && !getLogoOverrideColor(item.name))) ? 0.5 : 0,
                        borderColor: LP.cardBorder,
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {getLocalLogoAsset(item.name) ? (
                        <Image source={getLocalLogoAsset(item.name)!} style={{ width: 40 * 0.68, height: 40 * 0.68 }} resizeMode="contain" />
                      ) : (item.domain && !getLogoOverrideColor(item.name)) ? (
                        <Image
                          source={{ uri: `https://www.google.com/s2/favicons?domain=${item.domain}&sz=128` }}
                          style={{ width: 40, height: 40 }}
                          resizeMode="cover"
                        />
                      ) : (
                        <ThemedText style={{ color: LP.white, fontFamily: Font.sansSemibold, fontSize: FontSize.body }}>
                          {initials(item.name)}
                        </ThemedText>
                      )}
                    </View>
                    <View style={{ gap: 2, flex: 1 }}>
                      <ThemedText numberOfLines={1} style={{ fontSize: FontSize.input, fontFamily: Font.sansSemibold, color: LP.text }}>
                        {item.name}
                      </ThemedText>
                      <ThemedText style={{ fontFamily: Font.sans, fontSize: FontSize.small, color: LP.textSecondary }}>
                        {daysUntil(item.next_charge_date)}
                      </ThemedText>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end', minWidth: 78 }}>
                    <ThemedText style={{ fontSize: FontSize.input, fontFamily: Font.mono, color: LP.text }}>
                      ${withTax(toCAD(item.cost, item.currency), province).toFixed(2)}
                    </ThemedText>
                    <ThemedText style={{ fontFamily: Font.mono, fontSize: FontSize.small, color: LP.textSecondary }}>
                      {parseDateOnly(item.next_charge_date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
                    </ThemedText>
                  </View>
                </View>
              </Pressable>
            </SwipeableSubscriptionRow>
          )}
        />
      ) : (
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingTop: Spacing.lg, paddingBottom: Spacing.xl, gap: Spacing.xs }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={LP.accent} />}
        ListFooterComponent={renderPausedSection}
        renderSectionHeader={({ section }) => (
          <ThemedText
            style={{
              fontFamily: Font.monoMedium,
              fontSize: 10,
              letterSpacing: 1.2,
              textTransform: 'uppercase',
              color: LP.textSecondary,
              marginBottom: Spacing.sm,
              marginTop: Spacing.md,
            }}
          >
            {section.title}
          </ThemedText>
        )}
        renderItem={({ item }) => (
          <SwipeableSubscriptionRow onPause={() => quickPause(item)} onDelete={() => confirmQuickDelete(item)}>
            <Pressable onPress={() => router.push(`/subscription/${item.id}`)}>
              <View style={[shared.row, { marginBottom: Spacing.sm }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, flex: 1 }}>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      borderRadius: 20,
                      backgroundColor: getLocalLogoAsset(item.name) ? LP.cardBackground : (item.domain && !getLogoOverrideColor(item.name)) ? LP.cardBackground : (getLogoOverrideColor(item.name) ?? CATEGORY_COLORS[item.category] ?? LP.textSecondary),
                      borderWidth: (getLocalLogoAsset(item.name) || (item.domain && !getLogoOverrideColor(item.name))) ? 0.5 : 0,
                      borderColor: LP.cardBorder,
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {getLocalLogoAsset(item.name) ? (
                      <Image source={getLocalLogoAsset(item.name)!} style={{ width: 40 * 0.68, height: 40 * 0.68 }} resizeMode="contain" />
                    ) : (item.domain && !getLogoOverrideColor(item.name)) ? (
                      <Image
                        source={{ uri: `https://www.google.com/s2/favicons?domain=${item.domain}&sz=128` }}
                        style={{ width: 40, height: 40 }}
                        resizeMode="cover"
                      />
                    ) : (
                      <ThemedText style={{ color: LP.white, fontFamily: Font.sansSemibold, fontSize: FontSize.body }}>
                        {initials(item.name)}
                      </ThemedText>
                    )}
                  </View>
                  <View style={{ gap: 2, flex: 1 }}>
                    <ThemedText numberOfLines={1} style={{ fontSize: FontSize.input, fontFamily: Font.sansSemibold, color: LP.text }}>
                      {item.name}
                    </ThemedText>
                    <ThemedText style={{ fontFamily: Font.sans, fontSize: FontSize.small, color: LP.textSecondary }}>
                      {daysUntil(item.next_charge_date)}
                    </ThemedText>
                    {item.last_charged_date && (() => {
                      const chargedDate = parseDateOnly(item.last_charged_date);
                      const daysAgo = Math.round((new Date().setHours(0, 0, 0, 0) - chargedDate.getTime()) / 86400000);
                      if (daysAgo < 0 || daysAgo > 7) return null;
                      return (
                        <ThemedText style={{ fontSize: 11, fontFamily: Font.sansMedium, color: LP.success }}>
                          Charged {daysAgo === 0 ? 'today' : daysAgo === 1 ? 'yesterday' : `${daysAgo}d ago`}
                        </ThemedText>
                      );
                    })()}
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end', minWidth: 78 }}>
                  <ThemedText style={{ fontSize: FontSize.input, fontFamily: Font.mono, color: LP.text }}>
                    ${withTax(toCAD(item.cost, item.currency), province).toFixed(2)}
                  </ThemedText>
                  <ThemedText style={{ fontFamily: Font.mono, fontSize: FontSize.small, color: LP.textSecondary }}>
                    {parseDateOnly(item.next_charge_date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
                  </ThemedText>
                </View>
              </View>
            </Pressable>
          </SwipeableSubscriptionRow>
        )}
      />
      )}
      </View>

      <AddButton />
    </ThemedView>
  );
}