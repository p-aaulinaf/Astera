import { AppHeader } from '@/components/app-header';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Radius, Spacing } from '@/constants/theme';
import { toCAD, toMonthlyCAD } from '@/lib/dates';
import { getRecentMonthlyTotals } from '@/lib/monthlySnapshot';
import { getLocalLogoAsset, getLogoOverrideColor } from '@/lib/subscriptionIcons';
import { supabase } from '@/lib/supabase';
import { ProvinceCode, withTax } from '@/lib/taxRates';
import { editorialGradient, Font, LP } from '@/styles/editorial-theme';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Subscription = {
  id: string;
  name: string;
  cost: number;
  currency: string;
  frequency: string;
  category: string;
  domain: string | null;
  is_trial: boolean;
  is_active: boolean;
  cancelled_at: string | null;
  previous_cost: number | null;
  price_changed_at: string | null;
};

const FontSizeSmall = 12.5;

// Same category palette used everywhere else -- kept local per the app's existing
// convention (index.tsx, subscriptions.tsx, calendar.tsx, add.tsx all keep their
// own copy rather than sharing one, so this follows suit).
const CATEGORY_COLORS: Record<string, string> = {
  Streaming: LP.chartGreen,
  Sports: '#8E2A3B',
  Music: LP.chartTeal,
  'Cloud Storage': '#5C7AA0',
  'AI Tools': LP.accent,
  Productivity: '#4A7D63',
  'Creative Software': '#B25A3E',
  Gaming: '#3D5A80',
  Fitness: '#9a7a28',
  'Food Delivery': '#C08552',
  'Shopping & Memberships': '#8A7355',
  Automotive: '#5D5A66',
  Security: '#2E4756',
  Learning: '#7A6C4F',
  News: '#776a94',
  Finance: '#316C4D',
  'Smart Home': '#3D8A95',
  Dating: '#A85C6B',
  'Website & Hosting': '#55749c',
  Phone: '#8a7355',
  Membership: '#4a7d67',
  Software: LP.chartTeal,
  Shopping: '#8A7355',
  Other: LP.textSecondary,
};

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase();
}

function formatMoney(amount: number, decimals = 2): string {
  return amount.toLocaleString('en-CA', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

function Eyebrow({ children, color = LP.textSecondary }: { children: React.ReactNode; color?: string }) {
  return (
    <ThemedText
      style={{
        fontFamily: Font.monoMedium,
        fontSize: 10,
        letterSpacing: 1.4,
        textTransform: 'uppercase',
        color,
      }}
    >
      {children}
    </ThemedText>
  );
}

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
        backgroundColor: hasImage ? LP.cardBackground : overrideColor ?? CATEGORY_COLORS[sub.category] ?? LP.textSecondary,
        borderWidth: hasImage ? 0.5 : 0,
        borderColor: LP.cardBorder,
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
        <ThemedText style={{ fontFamily: Font.sansSemibold, color: LP.white, fontSize: 12 }}>
          {initials(sub.name)}
        </ThemedText>
      )}
    </View>
  );
}

// Whole months elapsed since a date, clamped at 0 -- used to turn "cancelled
// 4 months ago at $15/mo" into a concrete "$60 saved so far" rather than just
// restating the ongoing rate.
function monthsSince(dateString: string): number {
  const then = new Date(dateString);
  const now = new Date();
  const months = (now.getFullYear() - then.getFullYear()) * 12 + (now.getMonth() - then.getMonth());
  return Math.max(months, 0);
}

export default function InsightsScreen() {
  const insets = useSafeAreaInsets();
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [province, setProvince] = useState<ProvinceCode | null>(null);
  const [history, setHistory] = useState<{ month: string; label: string; total: number | null }[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function loadData() {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    const uid = user?.id ?? null;
    setProvince((user?.user_metadata?.province as ProvinceCode) ?? null);

    // Unlike Home/Subscriptions/Calendar, this screen intentionally pulls
    // every row (not just is_active) -- paused and cancelled subscriptions
    // are exactly what the savings insight is built from.
    const { data, error } = await supabase.from('subscriptions').select('*');
    if (!error) setSubscriptions(data ?? []);

    if (uid) {
      const rows = await getRecentMonthlyTotals(uid, 12);
      setHistory(rows);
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

  const activeSubs = subscriptions.filter((s) => s.is_active);
  const pausedSubs = subscriptions.filter((s) => !s.is_active && !s.cancelled_at);
  const cancelledSubs = subscriptions.filter((s) => !s.is_active && s.cancelled_at);

  function monthlyRate(sub: Subscription): number {
    return withTax(toMonthlyCAD(sub.cost, sub.frequency, sub.currency), province);
  }

  // The reward-loop number: total actually saved to date across every
  // cancelled subscription, not just the ongoing monthly rate. A sub
  // cancelled 6 months ago at $15/mo reads as "$90 saved," not "$15/mo."
  const totalSavedToDate = cancelledSubs.reduce((sum, sub) => sum + monthlyRate(sub) * monthsSince(sub.cancelled_at!), 0);
  const cancelledMonthlyRate = cancelledSubs.reduce((sum, sub) => sum + monthlyRate(sub), 0);
  const pausedMonthlyRate = pausedSubs.reduce((sum, sub) => sum + monthlyRate(sub), 0);

  // Overlap detection: active subscriptions (trials included -- a duplicate
  // is a duplicate whether or not one leg of it is still a free trial) grouped
  // by category, keeping only categories with 2+ services.
  const categoryGroups = new Map<string, Subscription[]>();
  activeSubs.forEach((sub) => {
    if (!categoryGroups.has(sub.category)) categoryGroups.set(sub.category, []);
    categoryGroups.get(sub.category)!.push(sub);
  });
  const overlaps = Array.from(categoryGroups.entries())
    .filter(([, subs]) => subs.length >= 2)
    .map(([category, subs]) => ({
      category,
      subs,
      combinedMonthly: subs.reduce((sum, s) => sum + monthlyRate(s), 0),
    }))
    .sort((a, b) => b.combinedMonthly - a.combinedMonthly);

  // Recent price changes -- same underlying fields Home's "Needs attention"
  // uses, just without the 14-day window, since this is a look-back list
  // rather than a time-sensitive alert.
  const priceChanges = activeSubs
    .filter((s) => s.previous_cost !== null && s.previous_cost !== s.cost && s.price_changed_at)
    .sort((a, b) => new Date(b.price_changed_at!).getTime() - new Date(a.price_changed_at!).getTime())
    .slice(0, 6);

  const withData = history.filter((m) => m.total !== null) as { month: string; label: string; total: number }[];
  const trendMax = Math.max(...withData.map((m) => m.total), 0.01);
  const lastIndex = history.length - 1;

  return (
    <ThemedView style={{ flex: 1, backgroundColor: LP.background }}>
      <LinearGradient
        colors={editorialGradient}
        locations={[0, 0.3, 0.65, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '55%' }}
        pointerEvents="none"
      />
      <ScrollView
        contentContainerStyle={{ padding: Spacing.xl, paddingTop: insets.top + Spacing.xl, gap: 24, paddingBottom: 60 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={LP.accent} />}
      >
        <View style={{ gap: 12 }}>
          <AppHeader />
          <View style={{ gap: 6 }}>
            <Eyebrow>Insights</Eyebrow>
            <ThemedText style={{ fontFamily: Font.serif, fontSize: 28, lineHeight: 34, letterSpacing: -0.2, color: LP.text }}>
              The full picture
            </ThemedText>
          </View>
        </View>

        {/* Reward loop: what cancelling has actually saved, not just a rate */}
        {loading ? (
          <View style={{ backgroundColor: LP.cardBackground, borderWidth: 0.5, borderColor: LP.cardBorder, borderRadius: Radius.hero, padding: Spacing.lg, gap: 10 }}>
            <Skeleton width={140} height={12} />
            <Skeleton width={180} height={40} />
          </View>
        ) : cancelledSubs.length > 0 ? (
          <View
            style={{
              backgroundColor: LP.successSoft,
              borderWidth: 1,
              borderColor: 'rgba(47,143,111,0.28)',
              borderRadius: Radius.hero,
              padding: Spacing.lg,
              gap: 6,
            }}
          >
            <Eyebrow color={LP.success}>Saved by cancelling</Eyebrow>
            <ThemedText style={{ fontFamily: Font.serif, fontSize: 42, lineHeight: 46, letterSpacing: -0.4, color: LP.text }}>
              ${formatMoney(totalSavedToDate, 0)}
            </ThemedText>
            <ThemedText style={{ fontFamily: Font.sans, fontSize: FontSizeSmall, color: LP.textSecondary }}>
              from {cancelledSubs.length} cancelled subscription{cancelledSubs.length === 1 ? '' : 's'} · ${formatMoney(cancelledMonthlyRate)}/mo no longer charging
            </ThemedText>
            {pausedMonthlyRate > 0 && (
              <ThemedText style={{ fontFamily: Font.sans, fontSize: FontSizeSmall, color: LP.accent, marginTop: 2 }}>
                + ${formatMoney(pausedMonthlyRate)}/mo still paused, not yet cancelled
              </ThemedText>
            )}
          </View>
        ) : pausedMonthlyRate > 0 ? (
          <View
            style={{
              backgroundColor: LP.accentSoft,
              borderWidth: 1,
              borderColor: LP.accentBorder,
              borderRadius: Radius.hero,
              padding: Spacing.lg,
              gap: 6,
            }}
          >
            <Eyebrow color={LP.accent}>Currently paused</Eyebrow>
            <ThemedText style={{ fontFamily: Font.serif, fontSize: 32, lineHeight: 38, color: LP.text }}>
              ${formatMoney(pausedMonthlyRate)}/mo
            </ThemedText>
            <ThemedText style={{ fontFamily: Font.sans, fontSize: FontSizeSmall, color: LP.textSecondary }}>
              from {pausedSubs.length} paused subscription{pausedSubs.length === 1 ? '' : 's'} -- cancel instead of pause to start banking this as savings.
            </ThemedText>
          </View>
        ) : null}

        {/* 12-month trend */}
        {!loading && withData.length >= 2 && (
          <View>
            <Eyebrow>Spend over the last year</Eyebrow>
            <View
              style={{
                backgroundColor: LP.cardBackground,
                borderWidth: 0.5,
                borderColor: LP.cardBorder,
                borderRadius: Radius.hero,
                padding: Spacing.lg,
                marginTop: Spacing.sm,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 64 }}>
                {history.map((m, i) => {
                  const isCurrent = i === lastIndex;
                  const heightPct = m.total !== null ? Math.max((m.total / trendMax) * 100, 6) : 0;
                  return (
                    <View
                      key={m.month}
                      style={{
                        flex: 1,
                        height: m.total !== null ? `${heightPct}%` : 3,
                        borderRadius: 2,
                        backgroundColor: m.total === null ? LP.cardBorder : isCurrent ? LP.accent : 'rgba(16,21,19,0.14)',
                      }}
                    />
                  );
                })}
              </View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
                {history.map((m, i) => (
                  <ThemedText
                    key={m.month}
                    style={{
                      fontFamily: Font.mono,
                      fontSize: 8,
                      letterSpacing: 0.5,
                      color: i === lastIndex ? LP.accent : LP.textSecondary,
                      opacity: i % 2 === 0 || i === lastIndex ? 1 : 0,
                    }}
                  >
                    {m.label}
                  </ThemedText>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Overlap detection */}
        {!loading && overlaps.length > 0 && (
          <View style={{ gap: Spacing.sm }}>
            <Eyebrow>Overlapping categories</Eyebrow>
            {overlaps.map((group) => (
              <View
                key={group.category}
                style={{
                  backgroundColor: LP.cardBackground,
                  borderWidth: 0.5,
                  borderColor: LP.cardBorder,
                  borderRadius: Radius.lg,
                  padding: Spacing.md,
                  gap: 10,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <ThemedText style={{ fontFamily: Font.sansSemibold, fontSize: 14, color: LP.text }}>
                    {group.category} · {group.subs.length}
                  </ThemedText>
                  <ThemedText style={{ fontFamily: Font.mono, fontSize: 13, color: LP.accent }}>
                    ${formatMoney(group.combinedMonthly)}/mo
                  </ThemedText>
                </View>
                <View style={{ gap: 6 }}>
                  {group.subs.map((sub) => (
                    <Pressable
                      key={sub.id}
                      onPress={() => router.push(`/subscription/${sub.id}`)}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                    >
                      <SubAvatar sub={sub} size={22} />
                      <ThemedText style={{ fontFamily: Font.sans, fontSize: 12.5, color: LP.textSecondary, flex: 1 }} numberOfLines={1}>
                        {sub.name}{sub.is_trial ? ' (trial)' : ''}
                      </ThemedText>
                      <ThemedText style={{ fontFamily: Font.mono, fontSize: 12, color: LP.textSecondary }}>
                        ${formatMoney(monthlyRate(sub))}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Recent price changes */}
        {!loading && priceChanges.length > 0 && (
          <View style={{ gap: Spacing.sm }}>
            <Eyebrow>Price changes</Eyebrow>
            {priceChanges.map((sub) => {
              const newPrice = withTax(toCAD(sub.cost, sub.currency), province);
              const oldPrice = withTax(toCAD(sub.previous_cost!, sub.currency), province);
              const isIncrease = newPrice > oldPrice;
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => router.push(`/subscription/${sub.id}`)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: Spacing.md,
                    padding: Spacing.md,
                    borderRadius: Radius.lg,
                    backgroundColor: LP.cardBackground,
                    borderWidth: 0.5,
                    borderColor: LP.cardBorder,
                  }}
                >
                  <SubAvatar sub={sub} size={30} />
                  <View style={{ flex: 1, gap: 3 }}>
                    <ThemedText style={{ fontFamily: Font.sansMedium, fontSize: 13, color: LP.text }}>
                      {sub.name}
                    </ThemedText>
                    <ThemedText style={{ fontFamily: Font.mono, fontSize: 11.5, color: LP.textSecondary }}>
                      ${formatMoney(oldPrice)} → ${formatMoney(newPrice)}/mo
                    </ThemedText>
                  </View>
                  <ThemedText style={{ fontFamily: Font.sansMedium, fontSize: 12, color: isIncrease ? LP.alert : LP.success }}>
                    {isIncrease ? '↑' : '↓'} ${formatMoney(Math.abs(newPrice - oldPrice))}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        )}

        {!loading && overlaps.length === 0 && priceChanges.length === 0 && cancelledSubs.length === 0 && pausedSubs.length === 0 && (
          <ThemedText style={{ fontFamily: Font.sans, color: LP.textSecondary, textAlign: 'center', marginTop: 20 }}>
            Nothing to flag yet -- check back as you add more history.
          </ThemedText>
        )}
      </ScrollView>
    </ThemedView>
  );
}