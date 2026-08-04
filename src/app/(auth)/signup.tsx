import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { PROVINCES, ProvinceCode } from '@/lib/taxRates';
import { shared } from '@/styles/shared';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Modal, Platform, Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const STEPS = ['name', 'birthday-province', 'email', 'password'] as const;

const SUBTITLES: Record<(typeof STEPS)[number], string> = {
  name: "We'll personalize your dashboard.",
  'birthday-province': "We'll calculate accurate taxes and confirm you're eligible.",
  email: "We'll send renewal reminders and receipts here.",
  password: 'Just one last step.',
};

function calculateAge(dob: Date): number {
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

const PROVINCE_NAME: Record<ProvinceCode, string> = Object.fromEntries(
  PROVINCES.map((p) => [p.code, p.name])
) as Record<ProvinceCode, string>;

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [province, setProvince] = useState<ProvinceCode | null>(null);
  const [showProvinceSheet, setShowProvinceSheet] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  function goNext() {
    setErrorMsg('');

    if (step === 0 && (!firstName.trim() || !lastName.trim())) {
      setErrorMsg('Please enter your first and last name.');
      return;
    }

    if (step === 1) {
      if (!dateOfBirth) {
        setErrorMsg('Please enter your date of birth.');
        return;
      }
      if (calculateAge(dateOfBirth) < 18) {
        setErrorMsg('You must be 18 or older to create an account.');
        return;
      }
      if (!province) {
        setErrorMsg('Please select your province.');
        return;
      }
    }

    if (step === 2 && !email.trim()) {
      setErrorMsg('Please enter your email.');
      return;
    }

    setStep((s) => s + 1);
  }

  function goBack() {
    setErrorMsg('');
    if (step === 0) {
      router.back();
    } else {
      setStep((s) => s - 1);
    }
  }

  async function handleSignup() {
    setErrorMsg('');

    if (!password || password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: firstName.trim(),
          last_name: lastName.trim(),
          date_of_birth: dateOfBirth?.toISOString().split('T')[0],
          province: province ?? 'ON',
        },
      },
    });
    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    router.replace('/');
  }

  return (
    <ThemedView style={{ flex: 1, backgroundColor: Colors.background }}>
      {/* Subtle 3-stop warm gradient across the whole screen, matching login --
          peach glow at top, easing to near-white, then white. */}
      <LinearGradient
        colors={['#F2D9C4', '#FBEEE3', Colors.background]}
        locations={[0, 0.45, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '65%' }}
        pointerEvents="none"
      />

      <View style={{ flex: 1, padding: Spacing.xl }}>
        {/* Logo bumped up ~30%, tighter gap to the step indicator -- one
            compressed hero unit instead of drifting in empty space. */}
        <View style={{ alignItems: 'center', marginTop: insets.top + 8 }}>
          <Image
            source={require('../../../assets/images/astera-logos/astera-icon-dark.png')}
            style={{ width: 88, height: 88 }}
            resizeMode="contain"
          />
        </View>

        <View style={{ marginTop: 12, marginBottom: 20 }}>
          <ThemedText style={{ fontSize: 12, color: Colors.textSecondary, textAlign: 'center', marginBottom: 6 }}>
            Step {step + 1} of {STEPS.length}
          </ThemedText>
          <View style={{ height: 4, backgroundColor: Colors.cardBorder, borderRadius: 2, overflow: 'hidden' }}>
            <View
              style={{
                height: '100%',
                width: `${((step + 1) / STEPS.length) * 100}%`,
                backgroundColor: Colors.accent,
                borderRadius: 2,
              }}
            />
          </View>
        </View>

        {step === 0 && (
          <>
            <ThemedText type="title" style={{ color: Colors.text }}>
              What's your name?
            </ThemedText>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: 14, marginTop: 4, marginBottom: 20 }}>
              {SUBTITLES.name}
            </ThemedText>

            <ThemedText style={{ color: Colors.text, fontSize: 14, fontWeight: FontWeight.semibold, marginBottom: 6 }}>
              First name
            </ThemedText>
            <TextInput
              placeholder="First name"
              placeholderTextColor={Colors.cardBorder}
              autoFocus
              value={firstName}
              onChangeText={setFirstName}
              style={[shared.input, { height: 54, marginBottom: Spacing.md }]}
            />
            <ThemedText style={{ color: Colors.text, fontSize: 14, fontWeight: FontWeight.semibold, marginBottom: 6 }}>
              Last name
            </ThemedText>
            <TextInput
              placeholder="Last name"
              placeholderTextColor={Colors.cardBorder}
              value={lastName}
              onChangeText={setLastName}
              style={[shared.input, { height: 54 }]}
            />
          </>
        )}

        {step === 1 && (
          <>
            <ThemedText type="title" style={{ color: Colors.text }}>
              Birthday & province
            </ThemedText>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: 14, marginTop: 4, marginBottom: 20 }}>
              {SUBTITLES['birthday-province']}
            </ThemedText>

            {/* Bottom sheet, matching Province -- keeps the page layout completely
                stable while open, instead of the picker pushing content down. */}
            <ThemedText style={{ color: Colors.text, fontSize: 14, fontWeight: FontWeight.semibold, marginBottom: 6 }}>
              Birthday
            </ThemedText>
            <Pressable
              style={[shared.input, { height: 54, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: Spacing.md }]}
              onPress={() => setShowDatePicker(true)}
            >
              <ThemedText style={{ color: dateOfBirth ? Colors.text : Colors.cardBorder }}>
                {dateOfBirth ? dateOfBirth.toDateString() : 'Select date of birth'}
              </ThemedText>
              <ThemedText style={{ color: Colors.textSecondary }}>›</ThemedText>
            </Pressable>

            <Modal visible={showDatePicker} transparent animationType="slide">
              <Pressable
                style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end' }}
                onPress={() => setShowDatePicker(false)}
              >
                <Pressable
                  style={{ backgroundColor: Colors.cardBackground, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}
                  onPress={(e) => e.stopPropagation()}
                >
                  <View style={{ padding: Spacing.lg, borderBottomWidth: 0.5, borderBottomColor: Colors.cardBorder, alignItems: 'center' }}>
                    <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text }}>Select birthday</ThemedText>
                  </View>
                  <DateTimePicker
                    value={dateOfBirth ?? new Date(2000, 0, 1)}
                    mode="date"
                    maximumDate={new Date()}
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    textColor={Colors.text}
                    onChange={(event, date) => {
                      if (date) setDateOfBirth(date);
                      if (Platform.OS === 'android') setShowDatePicker(false);
                    }}
                  />
                  <Pressable
                    onPress={() => setShowDatePicker(false)}
                    style={{ alignItems: 'center', paddingVertical: Spacing.md, borderTopWidth: 0.5, borderTopColor: Colors.cardBorder }}
                  >
                    <ThemedText style={{ color: Colors.accent, fontWeight: FontWeight.semibold }}>Done</ThemedText>
                  </Pressable>
                </Pressable>
              </Pressable>
            </Modal>

            <ThemedText style={{ color: Colors.text, fontSize: 14, fontWeight: FontWeight.semibold, marginBottom: 6 }}>
              Province
            </ThemedText>
            <Pressable
              style={[shared.input, { height: 54, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
              onPress={() => setShowProvinceSheet(true)}
            >
              <ThemedText style={{ color: province ? Colors.text : Colors.cardBorder }}>
                {province ? PROVINCE_NAME[province] : 'Select province'}
              </ThemedText>
              <ThemedText style={{ color: Colors.textSecondary }}>›</ThemedText>
            </Pressable>

            {dateOfBirth && province && (
              <ThemedText style={{ color: Colors.success, fontSize: 13, marginTop: Spacing.md }}>
                Great — we'll calculate your taxes accurately from day one.
              </ThemedText>
            )}

            {/* Province picker as a bottom sheet, not another permanently-open wheel */}
            <Modal visible={showProvinceSheet} transparent animationType="slide">
              <Pressable
                style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'flex-end' }}
                onPress={() => setShowProvinceSheet(false)}
              >
                <Pressable
                  style={{ backgroundColor: Colors.cardBackground, borderTopLeftRadius: 20, borderTopRightRadius: 20 }}
                  onPress={(e) => e.stopPropagation()}
                >
                  <View style={{ padding: Spacing.lg, borderBottomWidth: 0.5, borderBottomColor: Colors.cardBorder, alignItems: 'center' }}>
                    <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text }}>Select province</ThemedText>
                  </View>
                  <Picker
                    selectedValue={province ?? 'ON'}
                    onValueChange={(value) => setProvince(value as ProvinceCode)}
                    itemStyle={{ color: Colors.text }}
                  >
                    {PROVINCES.map((p) => (
                      <Picker.Item key={p.code} label={p.name} value={p.code} />
                    ))}
                  </Picker>
                  <Pressable
                    onPress={() => setShowProvinceSheet(false)}
                    style={{ alignItems: 'center', paddingVertical: Spacing.md, borderTopWidth: 0.5, borderTopColor: Colors.cardBorder }}
                  >
                    <ThemedText style={{ color: Colors.accent, fontWeight: FontWeight.semibold }}>Done</ThemedText>
                  </Pressable>
                </Pressable>
              </Pressable>
            </Modal>
          </>
        )}

        {step === 2 && (
          <>
            <ThemedText type="title" style={{ color: Colors.text }}>
              What's your email?
            </ThemedText>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: 14, marginTop: 4, marginBottom: 20 }}>
              {SUBTITLES.email}
            </ThemedText>
            <ThemedText style={{ color: Colors.text, fontSize: 14, fontWeight: FontWeight.semibold, marginBottom: 6 }}>
              Email
            </ThemedText>
            <TextInput
              placeholder="name@email.com"
              placeholderTextColor={Colors.cardBorder}
              autoFocus
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              style={[shared.input, { height: 54 }]}
            />
          </>
        )}

        {step === 3 && (
          <>
            <ThemedText type="title" style={{ color: Colors.text }}>
              Create a password
            </ThemedText>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: 14, marginTop: 4, marginBottom: 20 }}>
              {SUBTITLES.password}
            </ThemedText>
            <ThemedText style={{ color: Colors.text, fontSize: 14, fontWeight: FontWeight.semibold, marginBottom: 6 }}>
              Password
            </ThemedText>
            <TextInput
              placeholder="Password"
              placeholderTextColor={Colors.cardBorder}
              autoFocus
              secureTextEntry
              value={password}
              onChangeText={setPassword}
              style={[shared.input, { height: 54 }]}
            />
          </>
        )}

        {errorMsg ? <ThemedText style={[shared.errorText, { marginTop: Spacing.md }]}>{errorMsg}</ThemedText> : null}

        <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: 28 }}>
          <Pressable
            style={{
              flex: 1,
              height: 54,
              borderRadius: 16,
              borderWidth: 1,
              borderColor: '#E3E8EC',
              justifyContent: 'center',
              alignItems: 'center',
            }}
            onPress={goBack}
          >
            <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold }}>Back</ThemedText>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              {
                flex: 1,
                height: 54,
                borderRadius: 16,
                backgroundColor: Colors.accent,
                justifyContent: 'center',
                alignItems: 'center',
                opacity: pressed || loading ? 0.85 : 1,
              },
            ]}
            onPress={step === STEPS.length - 1 ? handleSignup : goNext}
            disabled={loading}
          >
            <ThemedText style={{ color: Colors.white, fontWeight: FontWeight.semibold, fontSize: FontSize.input }}>
              {step === STEPS.length - 1 ? (loading ? 'Creating...' : 'Create account') : 'Next'}
            </ThemedText>
          </Pressable>
        </View>

        <Pressable onPress={() => router.push('/(auth)/login')} style={{ marginTop: Spacing.lg }}>
          <ThemedText style={{ textAlign: 'center', color: Colors.textSecondary, fontSize: 13 }}>
            Already have an account?{'  '}
            <ThemedText style={{ color: Colors.accent, fontWeight: FontWeight.semibold, fontSize: 13 }}>Log in</ThemedText>
          </ThemedText>
        </Pressable>
      </View>
    </ThemedView>
  );
}