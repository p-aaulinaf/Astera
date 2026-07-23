import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { PROVINCES, ProvinceCode } from '@/lib/taxRates';
import { shared } from '@/styles/shared';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, TextInput, View } from 'react-native';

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

export default function SignupScreen() {
  const [step, setStep] = useState(0);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState<Date | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [province, setProvince] = useState<ProvinceCode>('ON');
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
    }

    if (step === 3 && !email.trim()) {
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
          province,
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
    <ThemedView style={[shared.screen, { justifyContent: 'center' }]}>
      <View style={{ flexDirection: 'row', gap: 6, marginBottom: Spacing.xl }}>
        {STEPS.map((s, i) => (
          <View
            key={s}
            style={{
              flex: 1,
              height: 4,
              borderRadius: 2,
              backgroundColor: i <= step ? Colors.accent : Colors.cardBorder,
            }}
          />
        ))}
      </View>

      {step === 0 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, marginBottom: Spacing.lg }}>
            What's your name?
          </ThemedText>
          <TextInput
            placeholder="First name"
            placeholderTextColor={Colors.textSecondary}
            value={firstName}
            onChangeText={setFirstName}
            style={[shared.input, { marginBottom: Spacing.md }]}
          />
          <TextInput
            placeholder="Last name"
            placeholderTextColor={Colors.textSecondary}
            value={lastName}
            onChangeText={setLastName}
            style={shared.input}
          />
        </>
      )}

      {step === 1 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, marginBottom: Spacing.lg }}>
            What's your date of birth?
          </ThemedText>
          <Pressable style={shared.input} onPress={() => setShowDatePicker(true)}>
            <ThemedText style={{ color: dateOfBirth ? Colors.text : Colors.textSecondary }}>
              {dateOfBirth ? dateOfBirth.toDateString() : 'Select date of birth'}
            </ThemedText>
          </Pressable>
          {showDatePicker && (
            <DateTimePicker
              value={dateOfBirth ?? new Date(2000, 0, 1)}
              mode="date"
              maximumDate={new Date()}
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              textColor={Colors.text}
              onChange={(event, date) => {
                setShowDatePicker(Platform.OS === 'ios');
                if (date) setDateOfBirth(date);
              }}
            />
          )}
        </>
      )}

      {step === 2 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, marginBottom: Spacing.sm }}>
            What's your province?
          </ThemedText>
          <ThemedText style={{ color: Colors.textSecondary, fontSize: 13, marginBottom: Spacing.lg }}>
            This lets us show you subscription prices with the right sales tax for where you live.
          </ThemedText>
          {/* Fixed height matters here -- the picker wheel needs real room to
              render and respond to taps, unlike a single-line text input. */}
          <View style={{ backgroundColor: Colors.cardBackground, borderRadius: 8, height: 180, justifyContent: 'center' }}>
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
        </>
      )}

      {step === 3 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, marginBottom: Spacing.lg }}>
            What's your email?
          </ThemedText>
          <TextInput
            placeholder="Email"
            placeholderTextColor={Colors.textSecondary}
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            style={shared.input}
          />
        </>
      )}

      {step === 4 && (
        <>
          <ThemedText type="title" style={{ color: Colors.text, marginBottom: Spacing.lg }}>
            Create a password
          </ThemedText>
          <TextInput
            placeholder="Password"
            placeholderTextColor={Colors.textSecondary}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            style={shared.input}
          />
        </>
      )}

      {errorMsg ? <ThemedText style={[shared.errorText, { marginTop: Spacing.md }]}>{errorMsg}</ThemedText> : null}

      <View style={{ flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xl }}>
        <Pressable style={[shared.buttonOutline, { flex: 1 }]} onPress={goBack}>
          <ThemedText style={{ color: Colors.text }}>Back</ThemedText>
        </Pressable>
        <Pressable
          style={[shared.buttonPrimary, { flex: 1 }]}
          onPress={step === 4 ? handleSignup : goNext}
          disabled={loading}
        >
          <ThemedText style={shared.buttonPrimaryText}>
            {step === 4 ? (loading ? 'Creating...' : 'Sign Up') : 'Next'}
          </ThemedText>
        </Pressable>
      </View>

      <Pressable onPress={() => router.push('/(auth)/login')} style={{ marginTop: Spacing.lg }}>
        <ThemedText type="link" style={{ textAlign: 'center' }}>Already have an account? Log in</ThemedText>
      </Pressable>
    </ThemedView>
  );
}