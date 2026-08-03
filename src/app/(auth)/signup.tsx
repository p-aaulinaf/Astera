import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Radius, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { PROVINCES, ProvinceCode } from '@/lib/taxRates';
import { shared } from '@/styles/shared';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, Modal, Pressable, TextInput, View } from 'react-native';

const STEPS = ['name', 'dob', 'province', 'email', 'password'] as const;

function calculateAge(dob: Date): number {
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const monthDiff = today.getMonth() - dob.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// A real heuristic, not decorative -- length + character variety. Not a security
// guarantee, just useful live feedback while typing.
function passwordStrength(pw: string): { label: string; color: string } | null {
  if (!pw) return null;
  let score = 0;
  if (pw.length >= 8) score++;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { label: 'Weak', color: Colors.alert };
  if (score <= 3) return { label: 'Good', color: Colors.warning };
  return { label: 'Strong', color: Colors.success };
}

export default function SignupScreen() {
  const [step, setStep] = useState(0);
  const [complete, setComplete] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const lastNameRef = useRef<TextInput>(null);
  const [dateOfBirth, setDateOfBirth] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [province, setProvince] = useState<ProvinceCode>('ON');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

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
    }

    if (step === 3 && !EMAIL_RE.test(email.trim())) {
      setErrorMsg('Please enter a valid email address.');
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
          province,
        },
      },
    });
    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }
    setComplete(true);
  }

  if (complete) {
    return (
      <ThemedView style={{ flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', padding: Spacing.xl }}>
        <LinearGradient
          colors={['#F2DDC4', '#F7E7D8', '#FBF3EC', 'rgba(251, 243, 236, 0)']}
          locations={[0, 0.3, 0.65, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '55%' }}
          pointerEvents="none"
        />
        <Image
          source={require('../../../assets/images/astera-logos/astera-logo-dark.png')}
          style={{ width: 110, height: 110, marginBottom: Spacing.xl }}
          resizeMode="contain"
        />
        <ThemedText type="title" style={{ fontSize: 26, fontWeight: FontWeight.bold, color: Colors.text, textAlign: 'center' }}>
          Welcome to Astera
        </ThemedText>
        <ThemedText style={{ fontSize: FontSize.input, color: Colors.textSecondary, textAlign: 'center', marginTop: 8, marginBottom: Spacing.xxl }}>
          Your dashboard is ready.
        </ThemedText>
        <Pressable
          style={[shared.buttonPrimary, { width: '100%', height: 54, borderRadius: Radius.lg, justifyContent: 'center' }]}
          onPress={() => router.replace('/')}
        >
          <ThemedText style={[shared.buttonPrimaryText, { fontWeight: FontWeight.semibold }]}>Continue</ThemedText>
        </Pressable>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={{ flex: 1, backgroundColor: Colors.background, justifyContent: 'center', padding: Spacing.xl }}>
      <Image
        source={require('../../../assets/images/astera-logos/astera-logo-dark.png')}
        style={{ width: 44, height: 44, alignSelf: 'center', marginBottom: Spacing.lg }}
        resizeMode="contain"
      />

      <View style={{ flexDirection: 'row', gap: 6, marginBottom: Spacing.xl }}>
        {STEPS.map((s, i) => (
          <View
            key={s}
            style={{
              flex: 1,
              height: 6,
              borderRadius: 3,
              backgroundColor: i <= step ? Colors.accent : Colors.cardBorder,
            }}
          />
        ))}
      </View>

      {step === 0 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, fontSize: 26, fontWeight: FontWeight.bold, lineHeight: 32 }}>
            What's your name?
          </ThemedText>
          <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.input, marginTop: 6, marginBottom: Spacing.lg }}>
            Let's personalize your Astera experience.
          </ThemedText>
          <TextInput
            placeholder="First name"
            placeholderTextColor={Colors.textSecondary}
            autoCapitalize="words"
            returnKeyType="next"
            value={firstName}
            onChangeText={setFirstName}
            onSubmitEditing={() => lastNameRef.current?.focus()}
            style={[shared.input, { marginBottom: Spacing.md, height: 56, borderRadius: Radius.md }]}
          />
          <TextInput
            ref={lastNameRef}
            placeholder="Last name"
            placeholderTextColor={Colors.textSecondary}
            autoCapitalize="words"
            returnKeyType="done"
            value={lastName}
            onChangeText={setLastName}
            onSubmitEditing={goNext}
            style={[shared.input, { height: 56, borderRadius: Radius.md }]}
          />
        </>
      )}

      {step === 1 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, fontSize: 26, fontWeight: FontWeight.bold, lineHeight: 32 }}>
            What's your date of birth?
          </ThemedText>
          <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.input, marginTop: 6, marginBottom: Spacing.lg }}>
            Used only to confirm eligibility.
          </ThemedText>
          <Pressable
            style={[shared.input, { height: 56, borderRadius: Radius.md, justifyContent: 'center', flexDirection: 'row', alignItems: 'center' }]}
            onPress={() => setShowDatePicker(true)}
          >
            <ThemedText style={{ color: dateOfBirth ? Colors.text : Colors.textSecondary, flex: 1 }}>
              {dateOfBirth ? dateOfBirth.toDateString() : 'Select date of birth'}
            </ThemedText>
            <Ionicons name="calendar-outline" size={18} color={Colors.textSecondary} />
          </Pressable>

          {/* Bottom-sheet style date picker instead of an inline text field --
              tap opens a modal sheet with the wheel picker and a Done button. */}
          <Modal visible={showDatePicker} transparent animationType="slide" onRequestClose={() => setShowDatePicker(false)}>
            <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' }} onPress={() => setShowDatePicker(false)} />
            <View style={{ backgroundColor: Colors.cardBackground, borderTopLeftRadius: Radius.hero, borderTopRightRadius: Radius.hero, paddingBottom: Spacing.xl }}>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', padding: Spacing.md }}>
                <Pressable onPress={() => setShowDatePicker(false)}>
                  <ThemedText style={{ color: Colors.accent, fontWeight: FontWeight.semibold, fontSize: FontSize.input }}>Done</ThemedText>
                </Pressable>
              </View>
              <View style={{ alignItems: 'center' }}>
                <DateTimePicker
                  value={dateOfBirth ?? new Date(2000, 0, 1)}
                  mode="date"
                  maximumDate={new Date()}
                  display="spinner"
                  textColor={Colors.text}
                  style={{ width: 320, alignSelf: 'center' }}
                  onChange={(event, date) => {
                    if (date) setDateOfBirth(date);
                  }}
                />
              </View>
            </View>
          </Modal>
        </>
      )}

      {step === 2 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, fontSize: 26, fontWeight: FontWeight.bold, lineHeight: 32 }}>
            Where do you live?
          </ThemedText>
          <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.input, marginTop: 6, marginBottom: Spacing.lg }}>
            We'll automatically calculate taxes on subscriptions.
          </ThemedText>
          <View style={[shared.card, { padding: Spacing.sm }]}>
            <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary, paddingHorizontal: Spacing.sm, paddingTop: Spacing.xs }}>
              Province
            </ThemedText>
            {/* Fixed height matters here -- the picker wheel needs real room to
                render and respond to taps, unlike a single-line text input. */}
            <View style={{ height: 170, justifyContent: 'center' }}>
              <Picker
                selectedValue={province}
                onValueChange={(value) => setProvince(value as ProvinceCode)}
                style={{ color: Colors.text }}
                itemStyle={{ color: Colors.text }}
              >
                {PROVINCES.map((p) => (
                  <Picker.Item key={p.code} label={p.name} value={p.code} />
                ))}
              </Picker>
            </View>
          </View>
        </>
      )}

      {step === 3 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, fontSize: 26, fontWeight: FontWeight.bold, lineHeight: 32 }}>
            What's your email?
          </ThemedText>
          <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.input, marginTop: 6, marginBottom: Spacing.lg }}>
            We'll send receipts and secure your account.
          </ThemedText>
          <View style={{ position: 'relative', justifyContent: 'center' }}>
            <TextInput
              placeholder="Email"
              placeholderTextColor={Colors.textSecondary}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              style={[shared.input, { height: 56, borderRadius: Radius.md, paddingRight: 40 }]}
            />
            {EMAIL_RE.test(email.trim()) && (
              <Ionicons
                name="checkmark-circle"
                size={22}
                color={Colors.success}
                style={{ position: 'absolute', right: Spacing.md }}
              />
            )}
          </View>
        </>
      )}

      {step === 4 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, fontSize: 26, fontWeight: FontWeight.bold, lineHeight: 32 }}>
            Create a password
          </ThemedText>
          <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.input, marginTop: 6, marginBottom: Spacing.lg }}>
            Create a secure password to protect your data.
          </ThemedText>
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.cardBackground, borderRadius: Radius.md, borderWidth: 1, borderColor: Colors.cardBorder, height: 56, paddingHorizontal: Spacing.md }}>
            <TextInput
              placeholder="Password"
              placeholderTextColor={Colors.textSecondary}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              style={{ flex: 1, fontSize: FontSize.input, color: Colors.text }}
            />
            <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={8}>
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={Colors.textSecondary} />
            </Pressable>
          </View>
          {passwordStrength(password) && (
            <ThemedText style={{ fontSize: FontSize.small, color: passwordStrength(password)!.color, fontWeight: FontWeight.semibold, marginTop: 6 }}>
              {passwordStrength(password)!.label}
            </ThemedText>
          )}
        </>
      )}

      {errorMsg ? <ThemedText style={[shared.errorText, { marginTop: Spacing.md }]}>{errorMsg}</ThemedText> : null}

      <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xl }}>
        <Pressable
          onPress={goBack}
          style={[shared.buttonOutline, { flex: 1, height: 52, borderRadius: Radius.lg, justifyContent: 'center' }]}
        >
          <ThemedText style={{ color: Colors.text, fontWeight: FontWeight.semibold, textAlign: 'center' }}>Back</ThemedText>
        </Pressable>
        <Pressable
          style={[shared.buttonPrimary, { flex: 1, height: 52, borderRadius: Radius.lg, justifyContent: 'center' }]}
          onPress={step === 4 ? handleSignup : goNext}
          disabled={loading}
        >
          <ThemedText style={[shared.buttonPrimaryText, { fontWeight: FontWeight.semibold, textAlign: 'center' }]}>
            {step === 4 ? (loading ? 'Creating...' : 'Sign Up') : 'Next'}
          </ThemedText>
        </Pressable>
      </View>

      <Pressable onPress={() => router.push('/(auth)/login')} style={{ marginTop: Spacing.lg }}>
        <ThemedText style={{ textAlign: 'center', fontSize: FontSize.small, color: Colors.textSecondary }}>
          Already have an account?{' '}
          <ThemedText style={{ color: Colors.accent, fontWeight: FontWeight.semibold }}>Log in</ThemedText>
        </ThemedText>
      </Pressable>
    </ThemedView>
  );
}