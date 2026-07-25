import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { formatDateOnly, parseDateOnly, rollForwardIfPast, toCAD } from '@/lib/dates';
import { getLocalLogoAsset, getLogoOverrideColor } from '@/lib/subscriptionIcons';
import { convertExpiredTrials } from '@/lib/subscriptionMaintenance';
import { supabase } from '@/lib/supabase';
import { ProvinceCode, withTax } from '@/lib/taxRates';
import { shared } from '@/styles/shared';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';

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

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase();
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export default function CalendarScreen() {
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [province, setProvince] = useState<ProvinceCode | null>(null);
  const [loading, setLoading] = useState(true);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(() => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    return now;
  });

  async function loadData() {
    setLoading(true);
    const { data: userData } = await supabase.auth.getUser();
    setProvince((userData.user?.user_metadata?.province as ProvinceCode) ?? null);

    const { data, error } = await supabase.from('subscriptions').select('*').eq('is_active', true);
    if (!error) {
      const trialsConverted = await convertExpiredTrials(data ?? []);
      const corrected = trialsConverted.map((sub) => ({
        ...sub,
        next_charge_date: formatDateOnly(rollForwardIfPast(sub.next_charge_date, sub.frequency)),
      }));
      setSubscriptions(corrected);
    }
    setLoading(false);
  }

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  const chargesByDay = useMemo(() => {
    const map = new Map<string, Subscription[]>();
    subscriptions.forEach((sub) => {
      const key = sub.next_charge_date;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(sub);
    });
    return map;
  }, [subscriptions]);

  const monthLabel = visibleMonth.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });

  const weeks = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(new Date(year, month, d));
    while (cells.length % 7 !== 0) cells.push(null);

    const rows: (Date | null)[][] = [];
    for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
    return rows;
  }, [visibleMonth]);

  function goToMonth(delta: number) {
    setVisibleMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  }

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const selectedKey = formatDateOnly(selectedDate);
  const selectedCharges = (chargesByDay.get(selectedKey) ?? []).sort((a, b) => b.cost - a.cost);

  const upcoming = subscriptions
    .filter((sub) => parseDateOnly(sub.next_charge_date) >= today)
    .sort((a, b) => parseDateOnly(a.next_charge_date).getTime() - parseDateOnly(b.next_charge_date).getTime())
    .slice(0, 8);

  return (
    <ThemedView style={{ flex: 1, backgroundColor: Colors.background }}>
      <ScrollView contentContainerStyle={{ padding: Spacing.xl, gap: Spacing.lg, paddingBottom: 60 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <ThemedText type="title" style={{ color: Colors.text, fontSize: 22 }}>
            {monthLabel}
          </ThemedText>
          <View style={{ flexDirection: 'row', gap: Spacing.sm }}>
            <Pressable
              onPress={() => goToMonth(-1)}
              style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.cardBackground, alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: Colors.cardBorder }}
            >
              <ThemedText style={{ color: Colors.text, fontSize: 16 }}>‹</ThemedText>
            </Pressable>
            <Pressable
              onPress={() => goToMonth(1)}
              style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.cardBackground, alignItems: 'center', justifyContent: 'center', borderWidth: 0.5, borderColor: Colors.cardBorder }}
            >
              <ThemedText style={{ color: Colors.text, fontSize: 16 }}>›</ThemedText>
            </Pressable>
          </View>
        </View>

        <View style={[shared.card, { padding: Spacing.md, gap: Spacing.sm }]}>
          <View style={{ flexDirection: 'row' }}>
            {WEEKDAY_LABELS.map((label, i) => (
              <View key={`${label}-${i}`} style={{ flex: 1, alignItems: 'center' }}>
                <ThemedText style={{ fontSize: 11, color: Colors.textSecondary, fontWeight: FontWeight.semibold }}>
                  {label}
                </ThemedText>
              </View>
            ))}
          </View>

          {weeks.map((row, i) => (
            <View key={i} style={{ flexDirection: 'row' }}>
              {row.map((date, j) => {
                if (!date) return <View key={j} style={{ flex: 1, aspectRatio: 1 }} />;
                const key = formatDateOnly(date);
                const charges = chargesByDay.get(key) ?? [];
                const isToday = sameDay(date, today);
                const isSelected = sameDay(date, selectedDate);
                const dotColor = charges.some((c) => !c.is_trial) ? Colors.accent : Colors.chartTeal;

                return (
                  <Pressable
                    key={j}
                    onPress={() => setSelectedDate(date)}
                    style={{ flex: 1, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <View
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 16,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isSelected ? Colors.accent : 'transparent',
                        borderWidth: isToday && !isSelected ? 1 : 0,
                        borderColor: Colors.accent,
                      }}
                    >
                      <ThemedText
                        style={{
                          fontSize: 13,
                          color: isSelected ? Colors.white : Colors.text,
                          fontWeight: isToday ? FontWeight.bold : FontWeight.regular,
                        }}
                      >
                        {date.getDate()}
                      </ThemedText>
                    </View>
                    <View
                      style={{
                        width: 4,
                        height: 4,
                        borderRadius: 2,
                        marginTop: 2,
                        backgroundColor: charges.length > 0 ? dotColor : 'transparent',
                      }}
                    />
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        <View>
          <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>
            {sameDay(selectedDate, today)
              ? 'Today'
              : selectedDate.toLocaleDateString('en-CA', { weekday: 'long', month: 'short', day: 'numeric' })}
          </ThemedText>

          {selectedCharges.length === 0 ? (
            <View style={[shared.card, { alignItems: 'center', paddingVertical: Spacing.lg }]}>
              <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.small }}>
                Nothing charging this day
              </ThemedText>
            </View>
          ) : (
            <View style={{ gap: Spacing.sm }}>
              {selectedCharges.map((sub) => (
                <Pressable key={sub.id} style={shared.row} onPress={() => router.push(`/subscription/${sub.id}`)}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, flex: 1 }}>
                    <View
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: 18,
                        backgroundColor: getLocalLogoAsset(sub.name) ? Colors.cardBackground : (sub.domain && !getLogoOverrideColor(sub.name)) ? Colors.cardBackground : (getLogoOverrideColor(sub.name) ?? CATEGORY_COLORS[sub.category] ?? Colors.textSecondary),
                        borderWidth: (getLocalLogoAsset(sub.name) || (sub.domain && !getLogoOverrideColor(sub.name))) ? 0.5 : 0,
                        borderColor: Colors.cardBorder,
                        alignItems: 'center',
                        justifyContent: 'center',
                        overflow: 'hidden',
                      }}
                    >
                      {getLocalLogoAsset(sub.name) ? (
                        <Image source={getLocalLogoAsset(sub.name)!} style={{ width: 36 * 0.68, height: 36 * 0.68 }} resizeMode="contain" />
                      ) : (sub.domain && !getLogoOverrideColor(sub.name)) ? (
                        <Image
                          source={{ uri: `https://www.google.com/s2/favicons?domain=${sub.domain}&sz=128` }}
                          style={{ width: 36, height: 36 }}
                          resizeMode="contain"
                        />
                      ) : (
                        <ThemedText style={{ color: Colors.white, fontWeight: FontWeight.semibold, fontSize: FontSize.small }}>
                          {initials(sub.name)}
                        </ThemedText>
                      )}
                    </View>
                    <View style={{ gap: 2, flex: 1 }}>
                      <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }}>
                        {sub.name}{sub.is_trial ? ' (trial)' : ''}
                      </ThemedText>
                      <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                        {sub.category}
                      </ThemedText>
                    </View>
                  </View>
                  <ThemedText style={{ color: Colors.accent, fontWeight: FontWeight.semibold }}>
                    ${withTax(toCAD(sub.cost, sub.currency), province).toFixed(2)}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View>
          <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>Coming up</ThemedText>
          <View style={{ gap: Spacing.sm }}>
            {upcoming.map((sub) => (
              <Pressable
                key={sub.id}
                style={[shared.row]}
                onPress={() => {
                  setSelectedDate(parseDateOnly(sub.next_charge_date));
                  setVisibleMonth(new Date(parseDateOnly(sub.next_charge_date).getFullYear(), parseDateOnly(sub.next_charge_date).getMonth(), 1));
                }}
              >
                <View style={{ gap: 2, flex: 1 }}>
                  <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }}>
                    {sub.name}{sub.is_trial ? ' (trial)' : ''}
                  </ThemedText>
                  <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                    {parseDateOnly(sub.next_charge_date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
                  </ThemedText>
                </View>
                <ThemedText style={{ color: Colors.accent, fontWeight: FontWeight.semibold }}>
                  ${withTax(toCAD(sub.cost, sub.currency), province).toFixed(2)}
                </ThemedText>
              </Pressable>
            ))}
            {!loading && upcoming.length === 0 && (
              <ThemedText style={{ color: Colors.textSecondary, textAlign: 'center', fontSize: FontSize.small, marginTop: Spacing.sm }}>
                No upcoming charges.
              </ThemedText>
            )}
          </View>
        </View>
      </ScrollView>
    </ThemedView>
  );
}