import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { shared } from '@/styles/shared';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

export default function SettingsScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setName(user?.user_metadata?.full_name ?? '');
      setEmail(user?.email ?? '');
    });
  }, []);

  async function saveName() {
    await supabase.auth.updateUser({ data: { full_name: name } });
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    router.replace('/(auth)/login');
  }

  return (
    <ThemedView style={shared.screen}>
      <ThemedText style={{ fontSize: 18, fontWeight: FontWeight.semibold, color: Colors.text }}>
        Settings
      </ThemedText>

      <View style={[shared.card, { gap: Spacing.md }]}>
        <View style={{ gap: Spacing.xs }}>
          <ThemedText style={shared.sectionLabel}>Display name</ThemedText>
          <TextInput
            placeholder="Your name"
            placeholderTextColor={Colors.textSecondary}
            value={name}
            onChangeText={setName}
            onBlur={saveName}
            style={shared.input}
          />
        </View>

        <View style={{ gap: Spacing.xs }}>
          <ThemedText style={shared.sectionLabel}>Email</ThemedText>
          <View style={[shared.input, { justifyContent: 'center' }]}>
            <ThemedText style={{ color: Colors.textSecondary, fontSize: FontSize.input }}>
              {email}
            </ThemedText>
          </View>
        </View>
      </View>

      <Pressable style={shared.buttonOutline} onPress={handleSignOut}>
        <ThemedText style={shared.buttonOutlineText}>Sign out</ThemedText>
      </Pressable>
    </ThemedView>
  );
}