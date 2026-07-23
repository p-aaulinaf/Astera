import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { shared } from '@/styles/shared';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput } from 'react-native';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleLogin() {
    setLoading(true);
    setErrorMsg('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    router.replace('/');
  }

  return (
    <ThemedView style={[shared.screen, { justifyContent: 'center' }]}>
      <ThemedText type="title" style={{ color: Colors.text, marginBottom: Spacing.xl }}>
        Welcome back
      </ThemedText>

      <TextInput
        placeholder="Email"
        placeholderTextColor={Colors.textSecondary}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
        style={[shared.input, { marginBottom: Spacing.md }]}
      />

      <TextInput
        placeholder="Password"
        placeholderTextColor={Colors.textSecondary}
        secureTextEntry
        value={password}
        onChangeText={setPassword}
        style={shared.input}
      />

      {errorMsg ? <ThemedText style={[shared.errorText, { marginTop: Spacing.md }]}>{errorMsg}</ThemedText> : null}

      <Pressable
        style={[shared.buttonPrimary, { marginTop: Spacing.xl }]}
        onPress={handleLogin}
        disabled={loading}
      >
        <ThemedText style={shared.buttonPrimaryText}>
          {loading ? 'Logging in...' : 'Log in'}
        </ThemedText>
      </Pressable>

      <Pressable onPress={() => router.push('/(auth)/signup')} style={{ marginTop: Spacing.lg }}>
        <ThemedText type="link" style={{ textAlign: 'center', color: Colors.accent  }}>
          Don't have an account? Sign up
        </ThemedText>
      </Pressable>
    </ThemedView>
  );
}