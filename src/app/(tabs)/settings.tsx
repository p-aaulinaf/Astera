import { AppHeader } from '@/components/app-header';
import { Skeleton } from '@/components/skeleton';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { getBillableSubscriptions, getMonthlyTotal } from '@/lib/subscriptionTotals';
import { supabase } from '@/lib/supabase';
import { PROVINCES, ProvinceCode } from '@/lib/taxRates';
import { shared } from '@/styles/shared';
import { Picker } from '@react-native-picker/picker';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { ReactNode, useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const FEEDBACK_EMAIL = 'optout@astera.com';

function initials(name: string): string {
  return name.trim().charAt(0).toUpperCase() || '?';
}

// A plain "label above, value below" row -- used everywhere on this screen instead
// of boxed inputs, since almost nothing here is a text field the user types into.
function InfoRow({ label, value, onPress, chevron = false }: { label: string; value: string; onPress?: () => void; chevron?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 }}
    >
      <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.small }}>{label}</ThemedText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <ThemedText style={{ color: Colors.text, fontSize: FontSize.input }}>{value}</ThemedText>
        {chevron && <ThemedText style={{ color: Colors.textSecondary, fontSize: 16 }}>›</ThemedText>}
      </View>
    </Pressable>
  );
}

function SectionGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View>
      <ThemedText style={[shared.sectionLabel, { marginBottom: 4 }]}>{title}</ThemedText>
      <View style={{ backgroundColor: Colors.cardBackground, borderRadius: Radius.md, paddingHorizontal: Spacing.md }}>
        {children}
      </View>
    </View>
  );
}

function Divider() {
  return <View style={{ height: 0.5, backgroundColor: Colors.cardBorder }} />;
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const [name, setName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [email, setEmail] = useState('');
  const [memberSince, setMemberSince] = useState<Date | null>(null);
  const [province, setProvince] = useState<ProvinceCode | null>(null);
  const [showProvincePicker, setShowProvincePicker] = useState(false);
  const [subscriptionCount, setSubscriptionCount] = useState(0);
  const [monthlyTotal, setMonthlyTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }
    setName(user.user_metadata?.full_name ?? '');
    setEmail(user.email ?? '');
    const userProvince = (user.user_metadata?.province as ProvinceCode) ?? null;
    setProvince(userProvince);
    if (user.created_at) setMemberSince(new Date(user.created_at));

    const { data: subs } = await supabase.from('subscriptions').select('*').eq('is_active', true);
    if (subs) {
      // Same shared definition used on Home and Subscriptions -- this screen
      // previously counted trials in subscriptionCount but excluded them from
      // monthlyTotal, so its own two numbers didn't agree with each other.
      const billable = getBillableSubscriptions(subs);
      setSubscriptionCount(billable.length);
      setMonthlyTotal(getMonthlyTotal(subs, userProvince));
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  async function saveName() {
    await supabase.auth.updateUser({ data: { full_name: draftName } });
    setName(draftName);
    setEditingName(false);
  }

  async function saveProvince(value: ProvinceCode) {
    setProvince(value);
    await supabase.auth.updateUser({ data: { province: value } });
    setShowProvincePicker(false);
    loadData();
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace('/(auth)/login');
  }

  async function sendFeedback() {
    const url = `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent('Astera Feedback')}`;
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert('No email app found', `You can reach us directly at ${FEEDBACK_EMAIL}`);
      }
    } catch {
      // Some simulators/devices have no mail client configured at all -- fail
      // gracefully instead of crashing to an uncaught promise rejection.
      Alert.alert('No email app found', `You can reach us directly at ${FEEDBACK_EMAIL}`);
    }
  }

  const provinceLabel = PROVINCES.find((p) => p.code === province)?.name ?? 'Not set';
  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <ThemedView style={{ flex: 1, backgroundColor: Colors.background }}>
      <LinearGradient
        colors={['#F2DDC4', '#F7E7D8', '#FBF3EC', 'rgba(251, 243, 236, 0)']}
        locations={[0, 0.3, 0.65, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '40%' }}
        pointerEvents="none"
      />
      <ScrollView contentContainerStyle={{ padding: Spacing.xl, paddingTop: insets.top + Spacing.xl, gap: Spacing.xxl, paddingBottom: 60 }}>
        <AppHeader showSettingsIcon={false} />
        {/* Profile header -- the missing anchor every other screen had and this one didn't */}
        {loading ? (
          <View style={{ alignItems: 'center', gap: 8 }}>
            <Skeleton width={70} height={12} />
            <Skeleton width={56} height={56} radius={28} />
            <Skeleton width={140} height={20} />
            <Skeleton width={160} height={12} />
            <Skeleton width={180} height={12} />
          </View>
        ) : (
        <View style={{ alignItems: 'center' }}>
          <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary, marginBottom: Spacing.sm }}>
            Account
          </ThemedText>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: Colors.accent,
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: Spacing.sm,
            }}
          >
            <ThemedText style={{ color: Colors.white, fontSize: 22, fontWeight: FontWeight.bold }}>
              {initials(name || email)}
            </ThemedText>
          </View>
          <ThemedText style={{ fontSize: 22, fontWeight: FontWeight.bold, color: Colors.text, textAlign: 'center' }}>
            {name || 'Add your name'}
          </ThemedText>
          <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary, textAlign: 'center' }}>{email}</ThemedText>
          <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary, marginTop: 2, textAlign: 'center' }}>
            {subscriptionCount} active · ${monthlyTotal.toFixed(2)}/mo · ${(monthlyTotal * 12).toFixed(0)}/yr
          </ThemedText>
          {memberSince && (
            <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary, textAlign: 'center' }}>
              Member since {memberSince.toLocaleDateString('en-CA', { month: 'short', year: 'numeric' })}
            </ThemedText>
          )}
        </View>
        )}

        <SectionGroup title="Profile">
          {editingName ? (
            <View style={{ paddingVertical: 12, gap: Spacing.sm }}>
              <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.small }}>Display name</ThemedText>
              <TextInput
                autoFocus
                value={draftName}
                onChangeText={setDraftName}
                onSubmitEditing={saveName}
                onBlur={saveName}
                placeholder="Your name"
                placeholderTextColor={Colors.textSecondary}
                style={{ fontSize: FontSize.input, color: Colors.text, paddingVertical: 4 }}
              />
            </View>
          ) : (
            <InfoRow
              label="Display name"
              value={name || 'Add name'}
              chevron
              onPress={() => {
                setDraftName(name);
                setEditingName(true);
              }}
            />
          )}
          <Divider />
          <InfoRow label="Email" value={email} />
        </SectionGroup>

        <SectionGroup title="Preferences">
          <InfoRow
            label="Tax region"
            value={provinceLabel}
            chevron
            onPress={() => setShowProvincePicker(!showProvincePicker)}
          />
          {showProvincePicker && (
            <View style={{ marginBottom: Spacing.sm }}>
              <Picker
                selectedValue={province}
                onValueChange={(value) => saveProvince(value as ProvinceCode)}
                style={{ color: Colors.text }}
                itemStyle={{ color: Colors.text }}
              >
                {PROVINCES.map((p) => (
                  <Picker.Item key={p.code} label={p.name} value={p.code} />
                ))}
              </Picker>
            </View>
          )}
        </SectionGroup>

        <SectionGroup title="Support">
          <InfoRow label="Send feedback" value="" chevron onPress={sendFeedback} />
        </SectionGroup>

        <SectionGroup title="About">
          <InfoRow label="Version" value={appVersion} />
        </SectionGroup>

        <View style={{ gap: Spacing.xs }}>
          <ThemedText style={[shared.sectionLabel, { marginBottom: 4 }]}>Account</ThemedText>
          <Pressable onPress={handleSignOut} style={{ paddingVertical: 10, alignItems: 'center' }}>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.input, fontWeight: FontWeight.semibold }}>
              Sign out
            </ThemedText>
          </Pressable>
        </View>
      </ScrollView>
    </ThemedView>
  );
}