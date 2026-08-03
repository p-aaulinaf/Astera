import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { shared } from '@/styles/shared';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [resetSent, setResetSent] = useState(false);

  async function handleLogin() {
    setLoading(true);
    setErrorMsg('');
    setResetSent(false);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    router.replace('/');
  }

  // Sends a real reset email via Supabase. Note: the link in that email currently
  // has nowhere to land -- there's no screen yet wired up to catch the deep link
  // and let someone set a new password. That's a separate follow-up, not covered
  // by this change; this only covers the "request a reset" half of the flow.
  async function handleForgotPassword() {
    if (!email) {
      setErrorMsg('Enter your email above, then tap "Forgot password?"');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: 'subtrackca://reset-password',
    });
    setLoading(false);
    if (error) {
      setErrorMsg(error.message);
    } else {
      setResetSent(true);
    }
  }

  return (
    <ThemedView style={{ flex: 1, backgroundColor: Colors.background }}>
      {/* Subtle warm glow behind the hero section only -- ambient, not decorative */}
      <LinearGradient
        colors={['#F6EAE0', 'rgba(246, 234, 224, 0)']}
        locations={[0, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '30%' }}
        pointerEvents="none"
      />
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={{ flexGrow: 1, padding: Spacing.xl, paddingBottom: insets.bottom + Spacing.xl }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Hero: logo, wordmark, tagline as one tightly-grouped unit, sitting a
              fixed distance below the safe area rather than centered in empty space */}
          <View style={{ alignItems: 'center', marginTop: insets.top + 60, marginBottom: 40 }}>
            <Image
              source={require('../../../assets/images/astera-logos/astera-logo-dark.png')}
              style={{ width: 200, height: 134 }}
              resizeMode="contain"
            />
            
            <ThemedText style={{ fontSize: 16, color: Colors.textSecondary, textAlign: 'center', marginTop: 6 }}>
              Stay ahead of every renewal.
            </ThemedText>
          </View>

          <ThemedText style={{ color: Colors.text, fontSize: 15, fontWeight: FontWeight.semibold, marginBottom: 8 }}>
            Email address
          </ThemedText>
          <TextInput
            placeholder="paulina@email.com"
            placeholderTextColor={Colors.cardBorder}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            onFocus={() => setEmailFocused(true)}
            onBlur={() => setEmailFocused(false)}
            style={[
              shared.input,
              {
                marginBottom: Spacing.md,
                height: 54,
                borderRadius: 16,
                borderColor: emailFocused ? Colors.accent : '#E3E8EC',
                borderWidth: emailFocused ? 1.5 : 1,
              },
            ]}
          />

          <ThemedText style={{ color: Colors.text, fontSize: 15, fontWeight: FontWeight.semibold, marginBottom: 8 }}>
            Password
          </ThemedText>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: Colors.cardBackground,
              borderRadius: 16,
              borderWidth: passwordFocused ? 1.5 : 1,
              borderColor: passwordFocused ? Colors.accent : '#E3E8EC',
              height: 54,
              paddingHorizontal: Spacing.md,
            }}
          >
            <TextInput
              placeholder="••••••••"
              placeholderTextColor={Colors.cardBorder}
              secureTextEntry={!showPassword}
              value={password}
              onChangeText={setPassword}
              onFocus={() => setPasswordFocused(true)}
              onBlur={() => setPasswordFocused(false)}
              style={{ flex: 1, fontSize: FontSize.input, color: Colors.text }}
            />
            <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={10} style={{ marginLeft: 10 }}>
              <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={22} color={Colors.textSecondary} />
            </Pressable>
          </View>

          <Pressable onPress={handleForgotPassword} disabled={loading} style={{ alignSelf: 'flex-end', marginTop: 8 }}>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.small, fontWeight: FontWeight.semibold }}>
              Forgot password?
            </ThemedText>
          </Pressable>

          {resetSent ? (
            <ThemedText style={{ color: Colors.success, fontSize: FontSize.small, marginTop: Spacing.md }}>
              Check your email for a reset link.
            </ThemedText>
          ) : null}

          {errorMsg ? (
            <ThemedText style={[shared.errorText, { fontSize: FontSize.small, marginTop: Spacing.md }]}>
              {errorMsg}
            </ThemedText>
          ) : null}

          <Pressable
            onPress={handleLogin}
            disabled={loading}
            style={({ pressed }) => [
              {
                marginTop: Spacing.xl,
                height: 54,
                borderRadius: 16,
                justifyContent: 'center',
                alignItems: 'center',
                backgroundColor: Colors.accent,
                opacity: pressed || loading ? 0.85 : 1,
              },
            ]}
          >
            <ThemedText style={{ color: Colors.white, fontSize: FontSize.input, fontWeight: FontWeight.semibold }}>
              {loading ? 'Logging in...' : 'Log in'}
            </ThemedText>
          </Pressable>

          <Pressable onPress={() => router.push('/(auth)/signup')} style={{ marginTop: Spacing.xl, alignItems: 'center' }}>
            <ThemedText style={{ fontSize: FontSize.small, color: Colors.textSecondary }}>
              New to Astera?
            </ThemedText>
            <ThemedText style={{ fontSize: FontSize.input, color: Colors.accent, fontWeight: FontWeight.semibold, marginTop: 2 }}>
              Create an account
            </ThemedText>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}