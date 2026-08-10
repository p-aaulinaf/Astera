import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { FontSize, Radius, Spacing } from '@/constants/theme';
import { computeNextChargeDate, daysUntil, formatDateOnly, parseDateOnly } from '@/lib/dates';
import { cancelReminder, scheduleRenewalReminder } from '@/lib/notifications';
import { getPriceTiers, PriceTier } from '@/lib/pricingTiers';
import { getLocalLogoAsset, getLogoOverrideColor } from '@/lib/subscriptionIcons';
import { supabase } from '@/lib/supabase';
import { Font, LP, editorialShared as shared } from '@/styles/editorial-theme';
import DateTimePicker from '@react-native-community/datetimepicker';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Image, Linking, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const FREQUENCIES = ['weekly', 'biweekly', 'monthly', 'quarterly', 'yearly'] as const;

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase();
}

function freqSuffix(frequency: string): string {
  if (frequency === 'weekly') return 'wk';
  if (frequency === 'biweekly') return '2wk';
  if (frequency === 'quarterly') return 'qtr';
  if (frequency === 'yearly') return 'yr';
  return 'mo';
}

export default function EditSubscriptionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [originalCost, setOriginalCost] = useState<number | null>(null);
  const [frequency, setFrequency] = useState<typeof FREQUENCIES[number]>('monthly');
  const [category, setCategory] = useState('');
  const [nextChargeDate, setNextChargeDate] = useState<Date>(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [domain, setDomain] = useState<string | null>(null);
  const [cancelUrl, setCancelUrl] = useState<string | null>(null);
  const [lastChargedDate, setLastChargedDate] = useState<string | null>(null);
  const [notificationId, setNotificationId] = useState<string | null>(null);
  const [availableTiers, setAvailableTiers] = useState<PriceTier[] | null>(null);
  const [selectedTierLabel, setSelectedTierLabel] = useState<string | null>(null);
  const [currency, setCurrency] = useState<'CAD' | 'USD'>('CAD');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    async function load() {
      const { data } = await supabase.from('subscriptions').select('*').eq('id', id).single();
      if (data) {
        setName(data.name);
        setCost(data.cost.toString());
        setOriginalCost(data.cost);
        setFrequency(data.frequency);
        setCategory(data.category);
        setNextChargeDate(parseDateOnly(data.next_charge_date));
        setDomain(data.domain ?? null);
        setCancelUrl(data.cancel_url ?? null);
        setCurrency(data.currency ?? 'CAD');
        setLastChargedDate(data.last_charged_date ?? null);
        setNotificationId(data.notification_id ?? null);

        const tiers = getPriceTiers(data.name);
        if (tiers) {
          setAvailableTiers(tiers);
          const matching = tiers.find((t) => t.price === data.cost);
          setSelectedTierLabel(matching?.label ?? null);
        }
      }
      setLoading(false);
    }
    load();
  }, [id]);

  function selectFrequency(newFrequency: typeof FREQUENCIES[number]) {
    setFrequency(newFrequency);
    // Recompute the next charge date using the last known charge as the anchor,
    // so switching frequency (e.g. Monthly -> Yearly) actually moves the date
    // forward correctly instead of leaving it unchanged.
    if (lastChargedDate) {
      const recalculated = computeNextChargeDate(parseDateOnly(lastChargedDate), newFrequency);
      setNextChargeDate(recalculated);
    }
  }

  function selectTier(tier: PriceTier) {
    setCost(tier.price.toString());
    setSelectedTierLabel(tier.label);
    setCurrency(tier.currency ?? 'CAD');
    if (FREQUENCIES.includes(tier.frequency as typeof FREQUENCIES[number])) {
      setFrequency(tier.frequency as typeof FREQUENCIES[number]);
    }
  }

  async function handleSave() {
    setErrorMsg('');
    if (!name || !cost) {
      setErrorMsg('Please fill in name and cost.');
      return;
    }

    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setSaving(false);
      setErrorMsg('You must be logged in.');
      return;
    }

    const { data: existing } = await supabase
      .from('subscriptions')
      .select('id, name')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .neq('id', id)
      .ilike('name', name);

    setSaving(false);

    if (existing && existing.length > 0) {
      Alert.alert(
        'Already tracking this subscription',
        `You already have an active subscription named ${existing[0].name}. Save this change anyway?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Save Anyway', onPress: actuallySave },
        ]
      );
      return;
    }

    actuallySave();
  }

  async function actuallySave() {
    setSaving(true);

    if (notificationId) {
      await cancelReminder(notificationId);
    }

    const chargeDateString = formatDateOnly(nextChargeDate);
    const newNotificationId = await scheduleRenewalReminder(id!, name, parseFloat(cost), chargeDateString);

    const newCost = parseFloat(cost);
    // Only stamp a price change when the cost has genuinely moved -- editing
    // other fields (name, category, date) without touching cost shouldn't
    // trigger a "price changed" alert on the dashboard.
    const costChanged = originalCost !== null && newCost !== originalCost;

    const { error } = await supabase
      .from('subscriptions')
      .update({
        name,
        cost: newCost,
        currency,
        frequency,
        category,
        next_charge_date: chargeDateString,
        notification_id: newNotificationId ?? null,
        updated_at: new Date().toISOString(),
        ...(costChanged ? { previous_cost: originalCost, price_changed_at: new Date().toISOString() } : {}),
      })
      .eq('id', id);

    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    router.back();
  }

  function handleOpenCancelLink() {
    if (cancelUrl) {
      Linking.openURL(cancelUrl);
    }
  }

  function confirmDelete() {
    Alert.alert('Delete subscription?', `Permanently remove ${name} and its history? This can't be undone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: handleDelete },
    ]);
  }

  async function handleDelete() {
    setSaving(true);
    if (notificationId) {
      await cancelReminder(notificationId);
    }
    // Soft-delete (see subscriptions.tsx quickDelete for why): keeps the row
    // so Insights can compute savings from cancellation instead of losing the
    // cost/category/frequency history the moment it's deleted.
    const { error } = await supabase
      .from('subscriptions')
      .update({ is_active: false, notification_id: null, cancelled_at: new Date().toISOString() })
      .eq('id', id);
    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    router.back();
  }

  function confirmPause() {
    Alert.alert(
      'Pause subscription?',
      `${name} won't count toward your totals or send reminders until you resume it. Your history stays intact.`,
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Pause', onPress: handlePause },
      ]
    );
  }

  async function handlePause() {
    setSaving(true);
    if (notificationId) {
      await cancelReminder(notificationId);
    }
    const { error } = await supabase
      .from('subscriptions')
      .update({ is_active: false, notification_id: null })
      .eq('id', id);
    setSaving(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    router.back();
  }

  if (loading) {
    return (
      <ThemedView style={[shared.screen, { justifyContent: 'center', alignItems: 'center' }]}>
        <ThemedText style={{ color: LP.textSecondary }}>Loading...</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={{ flex: 1, backgroundColor: LP.background }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: insets.top + Spacing.sm, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm }}>
        <Pressable onPress={() => router.back()}>
          <ThemedText style={{ fontSize: 18, color: LP.text }}>‹</ThemedText>
        </Pressable>
        <ThemedText style={{ fontFamily: Font.monoMedium, fontSize: 10, letterSpacing: 1.2, textTransform: 'uppercase', color: LP.textSecondary }}>
          Edit subscription
        </ThemedText>
        <View style={{ width: 18 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: Spacing.xl, paddingBottom: 100, gap: Spacing.md }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.md, paddingHorizontal: Spacing.xs }}>
          <View
            style={{
              width: 48,
              height: 48,
              borderRadius: 24,
              backgroundColor: getLocalLogoAsset(name) ? LP.white : (domain && !getLogoOverrideColor(name)) ? LP.white : (getLogoOverrideColor(name) ?? LP.accent),
              borderWidth: (getLocalLogoAsset(name) || (domain && !getLogoOverrideColor(name))) ? 0.5 : 0,
              borderColor: LP.cardBorder,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {getLocalLogoAsset(name) ? (
              <Image source={getLocalLogoAsset(name)!} style={{ width: 48 * 0.68, height: 48 * 0.68 }} resizeMode="contain" />
            ) : (domain && !getLogoOverrideColor(name)) ? (
              <Image
                source={{ uri: `https://www.google.com/s2/favicons?domain=${domain}&sz=128` }}
                style={{ width: 48, height: 48 }}
                resizeMode="cover"
              />
            ) : (
              <ThemedText style={{ color: LP.white, fontFamily: Font.sansSemibold }}>
                {initials(name || '?')}
              </ThemedText>
            )}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <ThemedText style={{ fontFamily: Font.sansSemibold, fontSize: 18, color: LP.text }}>
              {name}
            </ThemedText>
            {cost ? (
              <ThemedText style={{ fontFamily: Font.serif, fontSize: 26, color: LP.text }}>
                ${parseFloat(cost).toFixed(2)}
                <ThemedText style={{ fontFamily: Font.sans, fontSize: 13, color: LP.textSecondary }}>
                  {' '}/{freqSuffix(frequency)}
                </ThemedText>
              </ThemedText>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <View
                style={{
                  backgroundColor: LP.accentSoft,
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 10,
                }}
              >
                <ThemedText style={{ fontFamily: Font.mono, fontSize: 10, color: LP.accent }}>{category}</ThemedText>
              </View>
              <ThemedText style={{ fontFamily: Font.sans, fontSize: 12, color: LP.textSecondary }}>
                · Renews {parseDateOnly(formatDateOnly(nextChargeDate)).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
              </ThemedText>
            </View>
          </View>
        </View>

        {cancelUrl && (
          <Pressable
            style={[shared.card, { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm }]}
            onPress={handleOpenCancelLink}
          >
            <ThemedText style={{ color: LP.alert, fontFamily: Font.sansMedium }}>
              Cancel this subscription ↗
            </ThemedText>
          </Pressable>
        )}

        <View style={[shared.card, { gap: Spacing.md }]}>
          {!domain && (
            <View>
              <ThemedText style={[shared.sectionLabel, { marginBottom: 5 }]}>Subscription name</ThemedText>
              <TextInput
                placeholder="Subscription name"
                placeholderTextColor={LP.textSecondary}
                value={name}
                onChangeText={setName}
                style={shared.input}
              />
            </View>
          )}

          {availableTiers ? (
            <View>
              <ThemedText style={[shared.sectionLabel, { marginBottom: 5 }]}>Plan</ThemedText>
              <View style={{ gap: Spacing.xs }}>
                {availableTiers.map((tier) => {
                  const isSelected = selectedTierLabel === tier.label;
                  return (
                    <Pressable
                      key={tier.label}
                      onPress={() => selectTier(tier)}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        paddingVertical: 10,
                        paddingHorizontal: Spacing.md,
                        borderRadius: Radius.sm,
                        backgroundColor: isSelected ? LP.accentSoft : LP.background,
                        borderWidth: isSelected ? 1 : 0,
                        borderColor: LP.accent,
                      }}
                    >
                      <ThemedText style={{ color: LP.text, fontFamily: isSelected ? Font.sansSemibold : Font.sans, fontSize: FontSize.small }}>
                        {tier.label}{tier.estimated ? ' (est.)' : ''}
                      </ThemedText>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <ThemedText style={{ color: LP.text, fontFamily: Font.mono, fontSize: FontSize.small }}>
                          ${tier.price.toFixed(2)}
                        </ThemedText>
                        {isSelected && (
                          <ThemedText style={{ color: LP.accent, fontSize: FontSize.small, fontFamily: Font.sansSemibold }}>✓</ThemedText>
                        )}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : (
            <View>
              <ThemedText style={[shared.sectionLabel, { marginBottom: 5 }]}>Cost</ThemedText>
              <TextInput
                placeholder="Cost"
                placeholderTextColor={LP.textSecondary}
                value={cost}
                onChangeText={setCost}
                keyboardType="decimal-pad"
                style={shared.input}
              />
            </View>
          )}

          <View>
            <ThemedText style={[shared.sectionLabel, { marginBottom: 5 }]}>Billing frequency</ThemedText>
            {availableTiers ? (
              <ThemedText style={{ color: LP.text, fontFamily: Font.sans, fontSize: FontSize.input, textTransform: 'capitalize' }}>
                {frequency}
              </ThemedText>
            ) : (
              <View style={styles.freqGrid}>
                {FREQUENCIES.map((f) => (
                  <Pressable
                    key={f}
                    onPress={() => selectFrequency(f)}
                    style={[styles.freqTile, frequency === f && styles.freqTileActive]}
                  >
                    <ThemedText
                      style={{
                        color: frequency === f ? LP.white : LP.text,
                        fontSize: FontSize.small,
                        fontFamily: frequency === f ? Font.sansSemibold : Font.sans,
                        textTransform: 'capitalize',
                      }}
                    >
                      {f}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          <View>
            <ThemedText style={[shared.sectionLabel, { marginBottom: 5 }]}>Next charge date</ThemedText>
            <Pressable
              style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
              onPress={() => setShowDatePicker(!showDatePicker)}
            >
              <ThemedText style={{ color: LP.text, fontFamily: Font.sans, fontSize: FontSize.input }}>{nextChargeDate.toDateString()}</ThemedText>
              <ThemedText style={{ color: LP.textSecondary, fontSize: 18 }}>›</ThemedText>
            </Pressable>
          </View>

          {showDatePicker && (
            <DateTimePicker
              value={nextChargeDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              textColor={LP.text}
              onChange={(event, date) => {
                if (Platform.OS !== 'ios') setShowDatePicker(false);
                if (date) setNextChargeDate(date);
              }}
            />
          )}
        </View>

        {lastChargedDate && (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: Spacing.xs, paddingVertical: Spacing.xs }}>
            <View>
              <ThemedText style={{ fontFamily: Font.monoMedium, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: LP.textSecondary }}>Last charge</ThemedText>
              <ThemedText style={{ fontFamily: Font.mono, fontSize: 13, color: LP.text, marginTop: 2 }}>
                {parseDateOnly(lastChargedDate).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
              </ThemedText>
            </View>
            <ThemedText style={{ color: LP.textSecondary, fontSize: 14 }}>→</ThemedText>
            <View style={{ alignItems: 'flex-end' }}>
              <ThemedText style={{ fontFamily: Font.monoMedium, fontSize: 10, letterSpacing: 1, textTransform: 'uppercase', color: LP.textSecondary }}>Next charge</ThemedText>
              <ThemedText style={{ fontFamily: Font.mono, fontSize: 13, color: LP.accent, marginTop: 2 }}>
                {parseDateOnly(formatDateOnly(nextChargeDate)).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })} · {daysUntil(formatDateOnly(nextChargeDate))}
              </ThemedText>
            </View>
          </View>
        )}

        {errorMsg ? <ThemedText style={shared.errorText}>{errorMsg}</ThemedText> : null}
      </ScrollView>

      <View style={{ padding: Spacing.lg, gap: 2, borderTopWidth: 0.5, borderTopColor: LP.cardBorder, backgroundColor: LP.background }}>
        <Pressable style={[shared.buttonPrimary, { marginBottom: Spacing.sm }]} onPress={handleSave} disabled={saving}>
          <ThemedText style={shared.buttonPrimaryText}>{saving ? 'Saving...' : 'Save changes'}</ThemedText>
        </Pressable>
        <Pressable onPress={confirmPause} disabled={saving} style={{ paddingVertical: 10, alignItems: 'center' }}>
          <ThemedText style={{ color: LP.textSecondary, fontSize: FontSize.input, fontFamily: Font.sansMedium }}>
            Pause subscription
          </ThemedText>
        </Pressable>
        <Pressable onPress={confirmDelete} disabled={saving} style={{ paddingVertical: 8, alignItems: 'center' }}>
          <ThemedText style={{ color: LP.alert, fontSize: FontSize.small, fontFamily: Font.sansMedium }}>
            Delete subscription
          </ThemedText>
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = {
  freqGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: Spacing.sm,
  },
  freqTile: {
    width: '30%' as const,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: LP.background,
    alignItems: 'center' as const,
  },
  freqTileActive: { backgroundColor: LP.accent },
};