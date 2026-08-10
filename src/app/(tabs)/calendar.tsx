import { AppHeader } from '@/components/app-header';
import { SkeletonRow } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { formatDateOnly, parseDateOnly, rollForwardIfPast, toCAD } from '@/lib/dates';
import { getLocalLogoAsset, getLogoOverrideColor } from '@/lib/subscriptionIcons';
import { convertExpiredTrials } from '@/lib/subscriptionMaintenance';
import { supabase } from '@/lib/supabase';
import { ProvinceCode, withTax } from '@/lib/taxRates';
import { editorialGradient, Font, LP, editorialShared as shared } from '@/styles/editorial-theme';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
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

const WEEKDAY_LABELS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase();
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

// Small bordered square icon-button used for the month prev/next controls --
// matches the mock's nav buttons instead of plain "‹ ›" text floating next
// to the title.
function NavButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      hitSlop={8}
      style={{
        width: 32,
        height: 32,
        borderRadius: 10,
        borderWidth: 0.5,
        borderColor: LP.cardBorder,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ThemedText style={{ color: LP.textSecondary, fontFamily: Font.sans, fontSize: 14 }}>{label}</ThemedText>
    </Pressable>
  );
}

export default function CalendarScreen() {
  const insets = useSafeAreaInsets();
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

  const monthLabel = visibleMonth.toLocaleDateString('en-CA', { month: 'long' });
  const yearLabel = visibleMonth.getFullYear();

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

  // Real data for the subtitle under the month title, instead of a plain
  // "Calendar" label that just repeats the tab name.
  const monthCharges = useMemo(() => {
    return subscriptions.filter((sub) => {
      const d = parseDateOnly(sub.next_charge_date);
      return d.getFullYear() === visibleMonth.getFullYear() && d.getMonth() === visibleMonth.getMonth();
    });
  }, [subscriptions, visibleMonth]);

  const monthTotal = monthCharges.reduce((sum, sub) => sum + withTax(toCAD(sub.cost, sub.currency), province), 0);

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

  // Heaviest 7-day window over the next ~8 weeks -- a rolling scan rather than
  // fixed calendar weeks, so "Aug 9-14 is heaviest" reflects wherever charges
  // actually cluster, not just whichever Sun-Sat bucket they happen to fall in.
  // Only surfaces when 2+ renewals land in that window, same bar the mock's
  // copy implies ("Two renewals could move past payday" needs two).
  const heaviestWeek = useMemo(() => {
    let best: { start: Date; end: Date; total: number; count: number } | null = null;
    for (let i = 0; i < 56; i++) {
      const start = new Date(today);
      start.setDate(start.getDate() + i);
      const end = new Date(start);
      end.setDate(end.getDate() + 6);

      const inWindow = subscriptions.filter((sub) => {
        const d = parseDateOnly(sub.next_charge_date);
        return d >= start && d <= end;
      });
      if (inWindow.length < 2) continue;

      const total = inWindow.reduce((sum, sub) => sum + withTax(toCAD(sub.cost, sub.currency), province), 0);
      if (!best || total > best.total) {
        best = { start, end, total, count: inWindow.length };
      }
    }
    return best;
  }, [subscriptions, today, province]);

  return (
    <ThemedView style={{ flex: 1, backgroundColor: LP.background }}>
      <LinearGradient
        colors={editorialGradient}
        locations={[0, 0.3, 0.65, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '40%' }}
        pointerEvents="none"
      />
      <ScrollView contentContainerStyle={{ padding: Spacing.xl, paddingTop: insets.top + Spacing.xl, gap: 22, paddingBottom: 60 }}>
        <AppHeader />

        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
            <View style={{ gap: 8 }}>
              <ThemedText style={{ fontFamily: Font.monoMedium, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: LP.textSecondary }}>
                Charge calendar
              </ThemedText>
              <ThemedText style={{ fontFamily: Font.serif, fontSize: 30, lineHeight: 36, color: LP.text }}>
                {monthLabel} <ThemedText style={{ fontFamily: Font.serifItalic, fontSize: 30, lineHeight: 36, color: LP.text }}>{yearLabel}</ThemedText>
              </ThemedText>
            </View>
            <View style={{ flexDirection: 'row', gap: 7 }}>
              <NavButton label="‹" onPress={() => goToMonth(-1)} />
              <NavButton label="›" onPress={() => goToMonth(1)} />
            </View>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              paddingBottom: 16,
              marginTop: 14,
              borderBottomWidth: 0.5,
              borderBottomColor: LP.cardBorder,
            }}
          >
            <ThemedText style={{ fontFamily: Font.serif, fontSize: 24, lineHeight: 30, color: LP.text }}>
              ${monthTotal.toFixed(2)}
              <ThemedText style={{ fontFamily: Font.sans, fontSize: 11, color: LP.textSecondary }}>
                {' '}across {monthCharges.length} charge{monthCharges.length === 1 ? '' : 's'}
              </ThemedText>
            </ThemedText>
          </View>
        </View>

        <View>
          <View style={{ flexDirection: 'row', marginBottom: 6 }}>
            {WEEKDAY_LABELS.map((label, i) => (
              <View key={`${label}-${i}`} style={{ flex: 1, alignItems: 'center' }}>
                <ThemedText style={{ fontSize: 9, color: LP.textSecondary, fontFamily: Font.mono, letterSpacing: 1 }}>
                  {label}
                </ThemedText>
              </View>
            ))}
          </View>

          <View style={{ gap: 5 }}>
            {weeks.map((row, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 5 }}>
                {row.map((date, j) => {
                  if (!date) return <View key={j} style={{ flex: 1, aspectRatio: 1 }} />;
                  const key = formatDateOnly(date);
                  const charges = chargesByDay.get(key) ?? [];
                  const isToday = sameDay(date, today);
                  const isSelected = sameDay(date, selectedDate);

                  return (
                    <Pressable
                      key={j}
                      onPress={() => setSelectedDate(date)}
                      style={{
                        flex: 1,
                        aspectRatio: 1,
                        borderRadius: 10,
                        padding: 5,
                        backgroundColor: isSelected ? LP.accent : LP.cardBackground,
                        borderWidth: isToday ? 1.5 : 0.5,
                        borderColor: isToday ? LP.accent : LP.cardBorder,
                        justifyContent: 'space-between',
                      }}
                    >
                      <ThemedText
                        style={{
                          fontFamily: Font.mono,
                          fontSize: 11,
                          color: isSelected ? LP.white : LP.text,
                        }}
                      >
                        {date.getDate()}
                      </ThemedText>
                      {charges.length > 0 && (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2 }}>
                          {charges.slice(0, 4).map((c) => (
                            <View
                              key={c.id}
                              style={{
                                width: 4,
                                height: 4,
                                borderRadius: 2,
                                backgroundColor: isSelected ? LP.white : CATEGORY_COLORS[c.category] ?? LP.textSecondary,
                              }}
                            />
                          ))}
                        </View>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>

        <View
          style={{
            borderRadius: Radius.hero,
            backgroundColor: LP.cardBackground,
            borderWidth: 0.5,
            borderColor: LP.cardBorder,
            padding: Spacing.lg,
            gap: 14,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <ThemedText style={{ fontFamily: Font.monoMedium, fontSize: 10, letterSpacing: 1.4, textTransform: 'uppercase', color: LP.textSecondary }}>
              {sameDay(selectedDate, today)
                ? 'Today'
                : selectedDate.toLocaleDateString('en-CA', { weekday: 'long', month: 'short', day: 'numeric' })}
            </ThemedText>
            <ThemedText style={{ fontFamily: Font.serif, fontSize: 18, lineHeight: 24, color: LP.text }}>
              ${selectedCharges.reduce((sum, sub) => sum + withTax(toCAD(sub.cost, sub.currency), province), 0).toFixed(2)}
            </ThemedText>
          </View>

          {selectedCharges.length === 0 ? (
            <ThemedText style={{ fontFamily: Font.sans, fontSize: FontSize.small, color: LP.textSecondary }}>
              Nothing bills this day.
            </ThemedText>
          ) : (
            <View style={{ gap: 11 }}>
              {selectedCharges.map((sub) => (
                <Pressable
                  key={sub.id}
                  onPress={() => router.push(`/subscription/${sub.id}`)}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}
                >
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 8,
                      backgroundColor: getLocalLogoAsset(sub.name) ? LP.cardBackground : (sub.domain && !getLogoOverrideColor(sub.name)) ? LP.cardBackground : (getLogoOverrideColor(sub.name) ?? CATEGORY_COLORS[sub.category] ?? LP.textSecondary),
                      borderWidth: (getLocalLogoAsset(sub.name) || (sub.domain && !getLogoOverrideColor(sub.name))) ? 0.5 : 0,
                      borderColor: LP.cardBorder,
                      alignItems: 'center',
                      justifyContent: 'center',
                      overflow: 'hidden',
                    }}
                  >
                    {getLocalLogoAsset(sub.name) ? (
                      <Image source={getLocalLogoAsset(sub.name)!} style={{ width: 28 * 0.68, height: 28 * 0.68 }} resizeMode="contain" />
                    ) : (sub.domain && !getLogoOverrideColor(sub.name)) ? (
                      <Image
                        source={{ uri: `https://www.google.com/s2/favicons?domain=${sub.domain}&sz=128` }}
                        style={{ width: 28, height: 28 }}
                        resizeMode="cover"
                      />
                    ) : (
                      <ThemedText style={{ color: LP.white, fontFamily: Font.sansSemibold, fontSize: 11 }}>
                        {initials(sub.name)}
                      </ThemedText>
                    )}
                  </View>
                  <ThemedText style={{ flex: 1, fontFamily: Font.sansMedium, fontSize: 13, color: LP.text }} numberOfLines={1}>
                    {sub.name}{sub.is_trial ? ' (trial)' : ''}
                  </ThemedText>
                  <ThemedText style={{ fontFamily: Font.mono, fontSize: 12.5, color: LP.text }}>
                    ${withTax(toCAD(sub.cost, sub.currency), province).toFixed(2)}
                  </ThemedText>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {heaviestWeek && (
          <View
            style={{
              borderRadius: Radius.lg,
              backgroundColor: LP.accentSoft,
              borderWidth: 1,
              borderColor: LP.accentBorder,
              padding: Spacing.lg,
            }}
          >
            <ThemedText style={{ fontFamily: Font.serif, fontSize: 15, lineHeight: 21, color: LP.text }}>
              {heaviestWeek.start.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}–
              {heaviestWeek.end.toLocaleDateString('en-CA', { day: 'numeric' })} is your heaviest week at{' '}
              <ThemedText style={{ fontFamily: Font.serifItalic, fontSize: 15, lineHeight: 21, color: LP.accent }}>
                ${heaviestWeek.total.toFixed(2)}
              </ThemedText>
              . {heaviestWeek.count} renewals could move past payday.
            </ThemedText>
          </View>
        )}

        <View>
          <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>Upcoming renewals</ThemedText>
          <View style={{ gap: Spacing.sm }}>
            {loading ? (
              <>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </>
            ) : (
              <>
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
                      <ThemedText style={{ color: LP.text, fontFamily: Font.sansSemibold }}>
                        {sub.name}{sub.is_trial ? ' (trial)' : ''}
                      </ThemedText>
                      <ThemedText style={{ fontSize: FontSize.small, fontFamily: Font.mono, color: LP.textSecondary }}>
                        {parseDateOnly(sub.next_charge_date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
                      </ThemedText>
                    </View>
                    <ThemedText style={{ color: LP.accent, fontFamily: Font.mono }}>
                      ${withTax(toCAD(sub.cost, sub.currency), province).toFixed(2)}
                    </ThemedText>
                  </Pressable>
                ))}
                {upcoming.length === 0 && (
                  <ThemedText style={{ color: LP.textSecondary, fontFamily: Font.sans, textAlign: 'center', fontSize: FontSize.small, marginTop: Spacing.sm }}>
                    No upcoming charges.
                  </ThemedText>
                )}
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </ThemedView>
  );
}