import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { formatDateOnly, parseDateOnly, rollForwardIfPast, toCAD } from '@/lib/dates';
import { getLocalLogoAsset, getLogoOverrideColor } from '@/lib/subscriptionIcons';
import { convertExpiredTrials } from '@/lib/subscriptionMaintenance';
import { supabase } from '@/lib/supabase';
import { ProvinceCode, withTax } from '@/lib/taxRates';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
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
  Other: Colors.textSecondary,
};

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase();
}

function daysUntilCount(dateString: string): number {
  const target = parseDateOnly(dateString);
  const now = new Date();
  target.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - now.getTime()) / 86400000);
}

function SubAvatar({ sub, size = 32 }: { sub: Pick<Subscription, 'name' | 'domain' | 'category'>; size?: number }) {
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

type NotificationItem = {
  id: string;
  sub: Subscription;
  color: string;
  title: string;
  subtitle: string;
};

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [province, setProvince] = useState<ProvinceCode | null>(null);

  async function loadData() {
    setLoading(true);
    const { data: userData } = await supabase.auth.getUser();
    setProvince((userData.user?.user_metadata?.province as ProvinceCode) ?? null);

    const { data, error } = await supabase.from('subscriptions').select('*').eq('is_active', true);
    if (error || !data) {
      setLoading(false);
      return;
    }

    const trialsConverted = await convertExpiredTrials(data);
    const subs: Subscription[] = trialsConverted.map((sub) => ({
      ...sub,
      next_charge_date: formatDateOnly(rollForwardIfPast(sub.next_charge_date, sub.frequency)),
    }));

    const now = new Date();
    const list: NotificationItem[] = [];

    // Due today
    subs
      .filter((sub) => daysUntilCount(sub.next_charge_date) === 0)
      .forEach((sub) => {
        list.push({
          id: `due-${sub.id}`,
          sub,
          color: Colors.alert,
          title: `${sub.name} charges today`,
          subtitle: `$${withTax(toCAD(sub.cost, sub.currency), province).toFixed(2)} · ${sub.category}`,
        });
      });

    // Trials ending soon (1-5 days out)
    subs
      .filter((sub) => sub.is_trial)
      .forEach((sub) => {
        const d = daysUntilCount(sub.trial_end_date ?? sub.next_charge_date);
        if (d >= 1 && d <= 5) {
          list.push({
            id: `trial-${sub.id}`,
            sub,
            color: Colors.warning,
            title: `${sub.name} trial ends in ${d} day${d === 1 ? '' : 's'}`,
            subtitle: `Becomes $${withTax(toCAD(sub.cost, sub.currency), province).toFixed(2)}/mo`,
          });
        }
      });

    // Recent price changes (within 14 days)
    subs
      .filter((sub) => sub.previous_cost !== null && sub.previous_cost !== sub.cost && sub.price_changed_at)
      .forEach((sub) => {
        const daysSince = Math.round((now.getTime() - new Date(sub.price_changed_at!).getTime()) / 86400000);
        if (daysSince >= 0 && daysSince <= 14) {
          const newPrice = withTax(toCAD(sub.cost, sub.currency), province);
          const oldPrice = withTax(toCAD(sub.previous_cost!, sub.currency), province);
          const isIncrease = newPrice > oldPrice;
          list.push({
            id: `price-${sub.id}`,
            sub,
            color: isIncrease ? Colors.alert : Colors.success,
            title: `${sub.name} is ${isIncrease ? 'more' : 'less'} expensive now`,
            subtitle: `$${oldPrice.toFixed(2)} → $${newPrice.toFixed(2)}/mo`,
          });
        }
      });

    setItems(list);
    setLoading(false);
  }

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  return (
    <ThemedView style={{ flex: 1, backgroundColor: Colors.background }}>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingTop: insets.top + Spacing.sm,
          paddingHorizontal: Spacing.lg,
          paddingBottom: Spacing.sm,
        }}
      >
        <Pressable onPress={() => router.back()}>
          <ThemedText style={{ fontSize: 18, color: Colors.text }}>‹</ThemedText>
        </Pressable>
        <ThemedText style={{ fontSize: 15, fontWeight: FontWeight.semibold, color: Colors.text }}>
          Notifications
        </ThemedText>
        <View style={{ width: 18 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: Spacing.xl, gap: Spacing.sm, paddingBottom: 60 }}>
        {!loading && items.length === 0 && (
          <View style={{ alignItems: 'center', marginTop: 60, gap: Spacing.sm }}>
            <ThemedText style={{ color: Colors.textSecondary }}>Nothing to flag right now.</ThemedText>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.small, textAlign: 'center' }}>
              You'll see renewals, trial deadlines, and price changes here.
            </ThemedText>
          </View>
        )}

        {items.map((item) => (
          <Pressable
            key={item.id}
            onPress={() => router.push(`/subscription/${item.sub.id}`)}
            style={{
              backgroundColor: Colors.cardBackground,
              borderRadius: Radius.md,
              borderLeftWidth: 3,
              borderLeftColor: item.color,
              padding: Spacing.md,
              flexDirection: 'row',
              alignItems: 'center',
              gap: Spacing.md,
            }}
          >
            <SubAvatar sub={item.sub} />
            <View style={{ flex: 1, gap: 2 }}>
              <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text }}>
                {item.title}
              </ThemedText>
              <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                {item.subtitle}
              </ThemedText>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </ThemedView>
  );
}