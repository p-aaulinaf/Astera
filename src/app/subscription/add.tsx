import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { computeNextChargeDate, formatDateOnly } from '@/lib/dates';
import { scheduleRenewalReminder } from '@/lib/notifications';
import { getPriceTiers, PriceTier } from '@/lib/pricingTiers';
import { supabase } from '@/lib/supabase';
import { shared } from '@/styles/shared';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, FlatList, Image, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type CatalogueItem = {
  id: string;
  name: string;
  category: string;
  default_price: number;
  default_frequency: string;
  cancel_url: string | null;
  domain: string | null;
};

const CATEGORIES = [
  'Streaming', 'Sports', 'Music', 'Cloud Storage', 'AI Tools', 'Productivity',
  'Creative Software', 'Gaming', 'Fitness', 'Food Delivery', 'Shopping & Memberships',
  'Automotive', 'Security', 'Learning', 'News', 'Finance', 'Smart Home', 'Dating',
  'Website & Hosting', 'Phone', 'Other',
];
const FREQUENCIES = ['weekly', 'biweekly', 'monthly', 'quarterly', 'yearly'] as const;

const POPULAR_SERVICES = new Set([
  'Netflix', 'Spotify', 'Disney+', 'Amazon Prime', 'YouTube Premium', 'ChatGPT',
  'Apple Music', 'Crave', 'Xbox Game Pass', 'PlayStation Plus', 'iCloud+',
  'Google One', 'Microsoft 365', 'Adobe Creative Cloud Pro', 'Uber One',
  'DashPass', 'Costco', 'Amazon Music Unlimited', 'Nintendo Switch Online',
]);

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase();
}

// Guesses a likely company domain from a typed name, e.g. "Planet Fitness" -> "planetfitness.com".
// This is a heuristic, not a lookup -- it works for a lot of consumer brands but won't always
// be right, which is why the field stays editable rather than locked.
function guessDomain(name: string): string {
  const slug = name.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  return slug ? `${slug}.com` : '';
}

export default function AddSubscriptionScreen() {
  const insets = useSafeAreaInsets();
  const [catalogue, setCatalogue] = useState<CatalogueItem[]>([]);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerFilter, setPickerFilter] = useState<string>('All');
  const [selected, setSelected] = useState<CatalogueItem | null>(null);
  const [isOther, setIsOther] = useState(false);

  const [name, setName] = useState('');
  const [cost, setCost] = useState('');
  const [frequency, setFrequency] = useState<typeof FREQUENCIES[number]>('monthly');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [anchorDate, setAnchorDate] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [isTrial, setIsTrial] = useState(false);
  const [availableTiers, setAvailableTiers] = useState<PriceTier[] | null>(null);
  const [selectedTierLabel, setSelectedTierLabel] = useState<string | null>(null);
  const [currency, setCurrency] = useState<'CAD' | 'USD'>('CAD');
  const [isEstimate, setIsEstimate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [customDomain, setCustomDomain] = useState('');
  const [domainEdited, setDomainEdited] = useState(false);

  useEffect(() => {
    supabase.from('catalogue').select('*').order('name').then(({ data }) => setCatalogue(data ?? []));
  }, []);

  const availableCategories = Array.from(new Set(catalogue.map((c) => c.category))).sort();
  const filterChips = ['All', 'Popular', ...availableCategories];

  let filteredCatalogue = catalogue;
  if (pickerFilter === 'Popular') {
    filteredCatalogue = catalogue.filter((c) => POPULAR_SERVICES.has(c.name));
  } else if (pickerFilter !== 'All') {
    filteredCatalogue = catalogue.filter((c) => c.category === pickerFilter);
  }
  if (pickerSearch) {
    filteredCatalogue = filteredCatalogue.filter((c) =>
      c.name.toLowerCase().includes(pickerSearch.toLowerCase())
    );
  }

  function resetTierState() {
    setAvailableTiers(null);
    setSelectedTierLabel(null);
    setCurrency('CAD');
    setIsEstimate(false);
  }

  function selectCatalogueItem(item: CatalogueItem) {
    setSelected(item);
    setIsOther(false);
    setName(item.name);
    setFrequency(item.default_frequency as typeof FREQUENCIES[number]);
    setCategory(item.category);
    setPickerSearch('');

    const tiers = getPriceTiers(item.name);
    if (tiers) {
      setAvailableTiers(tiers);
      setCost('');
      setSelectedTierLabel(null);
    } else {
      setAvailableTiers(null);
      setCost(item.default_price?.toString() ?? '');
    }
  }

  function selectTier(tier: PriceTier) {
    setCost(tier.price.toString());
    setSelectedTierLabel(tier.label);
    setCurrency(tier.currency ?? 'CAD');
    setIsEstimate(!!tier.estimated);

    if (tier.frequency === 'variable') {
      setAvailableTiers(null);
      setFrequency('monthly');
    } else if (FREQUENCIES.includes(tier.frequency as typeof FREQUENCIES[number])) {
      setFrequency(tier.frequency as typeof FREQUENCIES[number]);
    }
  }

  function selectOther() {
    setSelected(null);
    setIsOther(true);
    setName('');
    setCost('');
    setCustomDomain('');
    setDomainEdited(false);
    resetTierState();
    setPickerSearch('');
  }

  function changeSelection() {
    setSelected(null);
    setIsOther(false);
    setName('');
    setCost('');
    setCustomDomain('');
    setDomainEdited(false);
    resetTierState();
  }

  async function handleSave() {
    setErrorMsg('');
    if (!name || !cost || !anchorDate) {
      setErrorMsg('Please fill in name, cost, and date.');
      return;
    }

    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setErrorMsg('You must be logged in.');
      setSaving(false);
      return;
    }

    let duplicateQuery = supabase
      .from('subscriptions')
      .select('id, name')
      .eq('user_id', user.id)
      .eq('is_active', true);

    duplicateQuery = selected?.id
      ? duplicateQuery.eq('catalogue_id', selected.id)
      : duplicateQuery.ilike('name', name);

    const { data: existing } = await duplicateQuery;
    setSaving(false);

    if (existing && existing.length > 0) {
      Alert.alert(
        'Already tracking this subscription',
        `You already have an active subscription for ${existing[0].name}. Add it again anyway?`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Add Anyway', onPress: () => actuallySave(user.id) },
        ]
      );
      return;
    }

    actuallySave(user.id);
  }

  async function actuallySave(userId: string) {
    setSaving(true);
    const computedChargeDate = computeNextChargeDate(anchorDate!, frequency);
    const chargeDateString = formatDateOnly(computedChargeDate);

    const { data: inserted, error } = await supabase
      .from('subscriptions')
      .insert({
        user_id: userId,
        catalogue_id: selected?.id ?? null,
        name,
        cost: parseFloat(cost),
        currency,
        frequency,
        next_charge_date: chargeDateString,
        category,
        cancel_url: selected?.cancel_url ?? null,
        domain: selected?.domain ?? (isOther ? (customDomain.trim() || null) : null),
        is_trial: isTrial,
        trial_end_date: isTrial ? chargeDateString : null,
        last_charged_date: isTrial ? null : formatDateOnly(anchorDate!),
      })
      .select()
      .single();

    if (error) {
      setSaving(false);
      setErrorMsg(error.message);
      return;
    }

    const notificationId = await scheduleRenewalReminder(
      inserted.id,
      isTrial ? `${name} (trial)` : name,
      parseFloat(cost),
      chargeDateString,
      isTrial ? 3 : 2
    );
    if (notificationId) {
      await supabase.from('subscriptions').update({ notification_id: notificationId }).eq('id', inserted.id);
    }

    setSaving(false);
    router.back();
  }

  const hasSelection = selected || isOther;

  if (!hasSelection) {
    return (
      <ThemedView style={{ flex: 1, backgroundColor: Colors.background }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: insets.top + Spacing.sm, paddingHorizontal: Spacing.lg, paddingBottom: Spacing.sm }}>
          <Pressable onPress={() => router.back()}>
            <ThemedText style={{ fontSize: 18, color: Colors.text }}>‹</ThemedText>
          </Pressable>
          <ThemedText style={{ fontSize: 15, fontWeight: FontWeight.semibold, color: Colors.text }}>
            Add subscription
          </ThemedText>
          <View style={{ width: 18 }} />
        </View>

        <View style={{ paddingHorizontal: Spacing.xl, paddingBottom: Spacing.sm }}>
          <TextInput
            placeholder="Search..."
            placeholderTextColor={Colors.textSecondary}
            value={pickerSearch}
            onChangeText={setPickerSearch}
            style={shared.input}
            autoFocus
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ height: 50, flexGrow: 0, marginBottom: Spacing.sm }}
          contentContainerStyle={{ paddingHorizontal: Spacing.xl, gap: Spacing.sm, alignItems: 'center' }}
        >
          {filterChips.map((chip) => {
            const isActive = pickerFilter === chip;
            const isPopular = chip === 'Popular';

            // Copper's complementary hue (opposite side of the color wheel) --
            // makes Popular visually distinct from the plain white/copper chips.
            const complementaryBlue = '#3E6E94';

            let backgroundColor = Colors.cardBackground;
            let textColor = Colors.text;
            if (isPopular) {
              backgroundColor = complementaryBlue;
              textColor = Colors.white;
            } else if (isActive) {
              backgroundColor = Colors.accent;
              textColor = Colors.white;
            }
            if (isActive && isPopular) {
              // Selected Popular gets a ring instead of changing color, so it never
              // gets confused with the plain copper "active" state of other chips
              backgroundColor = complementaryBlue;
            }

            return (
              <Pressable
                key={chip}
                onPress={() => setPickerFilter(chip)}
                style={{
                  height: 34,
                  alignItems: 'center',
                  justifyContent: 'center',
                  paddingHorizontal: 14,
                  borderRadius: Radius.pill,
                  backgroundColor,
                  borderWidth: isActive && isPopular ? 2 : 0,
                  borderColor: Colors.white,
                  opacity: isActive ? 1 : 0.45,
                }}
              >
                <ThemedText style={{ fontSize: FontSize.small, color: textColor, fontWeight: isActive || isPopular ? FontWeight.semibold : FontWeight.regular }}>
                  {chip}
                </ThemedText>
              </Pressable>
            );
          })}
        </ScrollView>

        <FlatList
          data={filteredCatalogue}
          keyExtractor={(item) => item.id}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: Spacing.xl }}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item }) => (
            <Pressable style={styles.catalogueRow} onPress={() => selectCatalogueItem(item)}>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: item.domain ? Colors.cardBackground : Colors.accent,
                  borderWidth: item.domain ? 0.5 : 0,
                  borderColor: Colors.cardBorder,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: Spacing.md,
                }}
              >
                {item.domain ? (
                  <Image
                    source={{ uri: `https://www.google.com/s2/favicons?domain=${item.domain}&sz=64` }}
                    style={{ width: 18, height: 18 }}
                    resizeMode="contain"
                  />
                ) : (
                  <ThemedText style={{ color: Colors.white, fontSize: FontSize.small, fontWeight: FontWeight.semibold }}>
                    {item.name.charAt(0).toUpperCase()}
                  </ThemedText>
                )}
              </View>
              <View style={{ flex: 1 }}>
                <ThemedText style={{ color: Colors.text }}>{item.name}</ThemedText>
                <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                  {item.category}
                </ThemedText>
              </View>
            </Pressable>
          )}
          ListFooterComponent={
            <Pressable
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                padding: Spacing.md,
                marginTop: Spacing.sm,
                marginBottom: Spacing.xl,
              }}
              onPress={selectOther}
            >
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: Colors.cardBorder,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginRight: Spacing.md,
                }}
              >
                <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.body }}>+</ThemedText>
              </View>
              <ThemedText style={{ color: Colors.textSecondary }}>Other / Not listed</ThemedText>
            </Pressable>
          }
        />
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
          Add subscription
        </ThemedText>
        <View style={{ width: 18 }} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: Spacing.xl, paddingBottom: 100, gap: Spacing.lg }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[shared.card, { flexDirection: 'row', alignItems: 'center', gap: Spacing.md }]}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              backgroundColor: selected?.domain ? Colors.white : Colors.accent,
              borderWidth: selected?.domain ? 0.5 : 0,
              borderColor: Colors.cardBorder,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {selected?.domain ? (
              <Image
                source={{ uri: `https://www.google.com/s2/favicons?domain=${selected.domain}&sz=128` }}
                style={{ width: 24, height: 24 }}
                resizeMode="contain"
              />
            ) : (
              <ThemedText style={{ color: Colors.white, fontWeight: FontWeight.semibold }}>
                {initials(isOther ? 'Custom' : name)}
              </ThemedText>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <ThemedText style={{ fontSize: FontSize.input, fontWeight: FontWeight.semibold, color: Colors.text }}>
              {isOther ? 'Custom subscription' : name}
            </ThemedText>
            {!isOther && (
              <View
                style={{
                  alignSelf: 'flex-start',
                  backgroundColor: '#f3e6d8',
                  paddingHorizontal: 8,
                  paddingVertical: 2,
                  borderRadius: 10,
                  marginTop: 2,
                }}
              >
                <ThemedText style={{ fontSize: 11, color: Colors.accent }}>{category}</ThemedText>
              </View>
            )}
          </View>
          <Pressable onPress={changeSelection}>
            <ThemedText style={{ color: Colors.accent, fontSize: FontSize.small }}>Change</ThemedText>
          </Pressable>
        </View>

        {hasSelection && (
          <>
            {isOther && (
              <>
                <TextInput
                  placeholder="Subscription name"
                  placeholderTextColor={Colors.textSecondary}
                  value={name}
                  onChangeText={(text) => {
                    setName(text);
                    if (!domainEdited) setCustomDomain(guessDomain(text));
                  }}
                  style={shared.input}
                />
                <View style={{ gap: Spacing.xs, marginTop: Spacing.md }}>
                  <ThemedText style={shared.sectionLabel}>Website (for logo)</ThemedText>
                  <TextInput
                    placeholder="e.g. netflix.com"
                    placeholderTextColor={Colors.textSecondary}
                    value={customDomain}
                    onChangeText={(text) => {
                      setCustomDomain(text);
                      setDomainEdited(true);
                    }}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="url"
                    style={shared.input}
                  />
                  <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                    We guess this from the name -- fix it if it's wrong, or clear it to skip the logo.
                  </ThemedText>
                </View>
              </>
            )}

            {availableTiers ? (
              <View>
                <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>Choose a plan</ThemedText>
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
                          padding: Spacing.md,
                          borderRadius: Radius.md,
                          backgroundColor: isSelected ? Colors.accent : Colors.cardBackground,
                        }}
                      >
                        <ThemedText style={{ color: isSelected ? Colors.white : Colors.text, fontWeight: FontWeight.semibold, fontSize: FontSize.small }}>
                          {tier.label}{tier.estimated ? ' (est.)' : ''}
                        </ThemedText>
                        <ThemedText style={{ color: isSelected ? Colors.white : Colors.accent, fontWeight: FontWeight.semibold, fontSize: FontSize.small }}>
                          ${tier.price.toFixed(2)} {tier.currency}
                        </ThemedText>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ) : (
              <TextInput
                placeholder="Cost (e.g. 16.99)"
                placeholderTextColor={Colors.textSecondary}
                value={cost}
                onChangeText={setCost}
                keyboardType="decimal-pad"
                style={shared.input}
              />
            )}

            {isEstimate && (
              <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary, marginTop: -Spacing.sm }}>
                This price is an estimate — adjust it above if your actual charge differs.
              </ThemedText>
            )}

            <View style={[shared.card, { padding: 0 }]}>
              <Picker selectedValue={category} onValueChange={setCategory} style={{ color: Colors.text }}
              itemStyle={{ color: Colors.text }}>
                {CATEGORIES.map((c) => (
                  <Picker.Item key={c} label={c} value={c} />
                ))}
              </Picker>
            </View>

            <View>
              <ThemedText style={[shared.sectionLabel, { marginBottom: Spacing.sm }]}>Billing frequency</ThemedText>
              {availableTiers && !isTrial ? (
                <View style={[shared.input, { justifyContent: 'center' }]}>
                  <ThemedText style={{ color: Colors.text, textTransform: 'capitalize' }}>
                    {frequency} — set by the selected plan
                  </ThemedText>
                </View>
              ) : (
                <View style={styles.freqGrid}>
                  {FREQUENCIES.map((f) => (
                    <Pressable
                      key={f}
                      onPress={() => setFrequency(f)}
                      style={[styles.freqTile, frequency === f && styles.freqTileActive]}
                    >
                      <ThemedText style={{ color: frequency === f ? Colors.white : Colors.text, fontSize: FontSize.small, fontWeight: frequency === f ? FontWeight.semibold : FontWeight.regular, textTransform: 'capitalize' }}>
                        {f}
                      </ThemedText>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            <View style={[shared.card, { gap: Spacing.md }]}>
              <Pressable
                style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
                onPress={() => setIsTrial(!isTrial)}
              >
                <View
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 4,
                    backgroundColor: isTrial ? Colors.accent : Colors.cardBackground,
                    borderWidth: 1,
                    borderColor: isTrial ? Colors.accent : Colors.cardBorder,
                  }}
                />
                <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold, flex: 1 }}>
                  This is a free trial
                  {isTrial && anchorDate ? ` — starts ${anchorDate.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}` : ''}
                </ThemedText>
              </Pressable>

              <View style={{ gap: Spacing.xs }}>
                <ThemedText style={shared.sectionLabel}>
                  {isTrial ? 'Free trial starts on' : 'Date you were charged'}
                </ThemedText>
                <Pressable style={shared.input} onPress={() => setShowDatePicker(!showDatePicker)}>
                  <ThemedText style={{ color: Colors.text }}>
                    {anchorDate ? anchorDate.toDateString() : 'Select date'}
                  </ThemedText>
                </Pressable>
              </View>

              {anchorDate && (
                <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
                  {isTrial
                    ? `Converts to $${cost || '0.00'} on ${computeNextChargeDate(anchorDate, frequency).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}`
                    : `Next charge on ${computeNextChargeDate(anchorDate, frequency).toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' })}`}
                </ThemedText>
              )}
            </View>

            {showDatePicker && (
              <View style={[shared.card, { padding: 0, alignItems: 'center' }]}>
                <DateTimePicker
                  value={anchorDate ?? new Date()}
                  mode="date"
                  display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              textColor={Colors.text}
                  onChange={(event, date) => {
                    if (Platform.OS !== 'ios') setShowDatePicker(false);
                    if (date) setAnchorDate(date);
                  }}
                />
              </View>
            )}

            {errorMsg ? <ThemedText style={shared.errorText}>{errorMsg}</ThemedText> : null}
          </>
        )}
      </ScrollView>

      {hasSelection && (
        <View style={{ padding: Spacing.lg, borderTopWidth: 0.5, borderTopColor: Colors.cardBorder, backgroundColor: Colors.background }}>
          <Pressable style={shared.buttonPrimary} onPress={handleSave} disabled={saving}>
            <ThemedText style={shared.buttonPrimaryText}>
              {saving ? 'Saving...' : 'Save subscription'}
            </ThemedText>
          </Pressable>
        </View>
      )}
    </ThemedView>
  );
}

const styles = {
  catalogueRow: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    padding: 14,
    borderBottomWidth: 0.5 as const,
    borderBottomColor: Colors.cardBorder,
  },
  freqGrid: {
    flexDirection: 'row' as const,
    flexWrap: 'wrap' as const,
    gap: Spacing.sm,
  },
  freqTile: {
    width: '30%' as const,
    paddingVertical: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: Colors.cardBackground,
    alignItems: 'center' as const,
  },
  freqTileActive: { backgroundColor: Colors.accent },
};