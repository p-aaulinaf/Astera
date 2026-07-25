import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { computeNextChargeDate, daysUntil, formatDateOnly, parseDateOnly } from '@/lib/dates';
import { cancelReminder, scheduleRenewalReminder } from '@/lib/notifications';
import { getPriceTiers, PriceTier } from '@/lib/pricingTiers';
import { getLocalLogoAsset, getLogoOverrideColor } from '@/lib/subscriptionIcons';
import { supabase } from '@/lib/supabase';
import { shared } from '@/styles/shared';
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
    const { error } = await supabase.from('subscriptions').delete().eq('id', id);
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
        <ThemedText style={{ color: Colors.textSecondary }}>Loading...</ThemedText>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={{ flex: 1, backgroundColor: Colors.background }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: insets.top + Spacing.sm, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm }}>
        <Pressable onPress={() => router.back()}>
          <ThemedText style={{ fontSize: 18, color: Colors.text }}>‹</ThemedText>
        </Pressable>
        <ThemedText style={{ fontSize: 15, fontWeight: FontWeight.semibold, color: Colors.text }}>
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
              backgroundColor: getLocalLogoAsset(name) ? Colors.white : (domain && !getLogoOverrideColor(name)) ? Colors.white : (getLogoOverrideColor(name) ?? Colors.accent),
              borderWidth: (getLocalLogoAsset(name) || (domain && !getLogoOverrideColor(name))) ? 0.5 : 0,
              borderColor: Colors.cardBorder,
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
              <ThemedText style={{ color: Colors.white, fontWeight: FontWeight.semibold }}>
                {initials(name || '?')}
              </ThemedText>
            )}
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <ThemedText style={{ fontSize: 20, fontWeight: FontWeight.bold, color: Colors.text }}>
              {name}
            </ThemedText>
            {cost ? (
              <ThemedText style={{ fontSize: 22, fontWeight: FontWeight.bold, color: Colors.accent }}>
                ${parseFloat(cost).toFixed(2)}
                <ThemedText style={{ fontSize: 13, fontWeight: FontWeight.regular, color: Colors.textSecondary }}>
                  {' '}/{freqSuffix(frequency)}
                </ThemedText>
              </ThemedText>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
              <View
                style={{
                  backgroundColor: '#f3e6d8',
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 10,
                }}
              >
                <ThemedText style={{ fontSize: 11, color: Colors.accent }}>{category}</ThemedText>
              </View>
              <ThemedText style={{ fontSize: 12, color: Colors.textSecondary }}>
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
            <ThemedText style={{ color: Colors.alert, fontWeight: FontWeight.semibold }}>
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
                placeholderTextColor={Colors.textSecondary}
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
                        backgroundColor: isSelected ? '#F5E8DF' : Colors.background,
                        borderWidth: isSelected ? 1 : 0,
                        borderColor: Colors.accent,
                      }}
                    >
                      <ThemedText style={{ color: Colors.text, fontWeight: isSelected ? FontWeight.semibold : FontWeight.regular, fontSize: FontSize.small }}>
                        {tier.label}{tier.estimated ? ' (est.)' : ''}
                      </ThemedText>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <ThemedText style={{ color: Colors.text, fontWeight: isSelected ? FontWeight.semibold : FontWeight.regular, fontSize: FontSize.small }}>
                          ${tier.price.toFixed(2)}
                        </ThemedText>
                        {isSelected && (
                          <ThemedText style={{ color: Colors.accent, fontSize: FontSize.small, fontWeight: FontWeight.bold }}>✓</ThemedText>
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
                placeholderTextColor={Colors.textSecondary}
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
              <ThemedText style={{ color: Colors.text, fontSize: FontSize.input, textTransform: 'capitalize' }}>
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
                        color: frequency === f ? Colors.white : Colors.text,
                        fontSize: FontSize.small,
                        fontWeight: frequency === f ? FontWeight.semibold : FontWeight.regular,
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
              <ThemedText style={{ color: Colors.text, fontSize: FontSize.input }}>{nextChargeDate.toDateString()}</ThemedText>
              <ThemedText style={{ color: Colors.textSecondary, fontSize: 18 }}>›</ThemedText>
            </Pressable>
          </View>

          {showDatePicker && (
            <DateTimePicker
              value={nextChargeDate}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              textColor={Colors.text}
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
              <ThemedText style={{ fontSize: 11, color: Colors.textSecondary }}>Last charge</ThemedText>
              <ThemedText style={{ fontSize: 13, fontWeight: FontWeight.semibold, color: Colors.text }}>
                {parseDateOnly(lastChargedDate).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
              </ThemedText>
            </View>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: 14 }}>→</ThemedText>
            <View style={{ alignItems: 'flex-end' }}>
              <ThemedText style={{ fontSize: 11, color: Colors.textSecondary }}>Next charge</ThemedText>
              <ThemedText style={{ fontSize: 13, fontWeight: FontWeight.semibold, color: Colors.accent }}>
                {parseDateOnly(formatDateOnly(nextChargeDate)).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })} · {daysUntil(formatDateOnly(nextChargeDate))}
              </ThemedText>
            </View>
          </View>
        )}

        {errorMsg ? <ThemedText style={shared.errorText}>{errorMsg}</ThemedText> : null}
      </ScrollView>

      <View style={{ padding: Spacing.lg, gap: 2, borderTopWidth: 0.5, borderTopColor: Colors.cardBorder, backgroundColor: Colors.background }}>
        <Pressable style={[shared.buttonPrimary, { marginBottom: Spacing.sm }]} onPress={handleSave} disabled={saving}>
          <ThemedText style={shared.buttonPrimaryText}>{saving ? 'Saving...' : 'Save changes'}</ThemedText>
        </Pressable>
        <Pressable onPress={confirmPause} disabled={saving} style={{ paddingVertical: 10, alignItems: 'center' }}>
          <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.input, fontWeight: FontWeight.semibold }}>
            Pause subscription
          </ThemedText>
        </Pressable>
        <Pressable onPress={confirmDelete} disabled={saving} style={{ paddingVertical: 8, alignItems: 'center' }}>
          <ThemedText style={{ color: Colors.alert, fontSize: FontSize.small, fontWeight: FontWeight.semibold }}>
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
    backgroundColor: Colors.background,
    alignItems: 'center' as const,
  },
  freqTileActive: { backgroundColor: Colors.accent },
};