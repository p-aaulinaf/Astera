import { ThemedText } from '@/components/themed-text';
import { Colors } from '@/constants/colors';
import { FontWeight } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';

type AppHeaderProps = {
  // Hide the avatar on the Account/Settings screen itself, since
  // linking a screen to itself serves no purpose.
  showAvatar?: boolean;
};

function initials(name: string) {
  return name.trim().charAt(0).toUpperCase();
}

// Shared top row for every main tab -- bell (left), wordmark (center), initials
// avatar (right, links to Settings) -- so branding and navigation shortcuts live
// in exactly one place instead of being copy-pasted into each screen.
export function AppHeader({ showAvatar = true }: AppHeaderProps) {
  const [firstName, setFirstName] = useState('');

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setFirstName(user?.user_metadata?.full_name ?? '');
    });
  }, []);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        <Pressable hitSlop={10} onPress={() => router.push('/notifications')}>
          <Ionicons name="notifications-outline" size={22} color={Colors.text} />
        </Pressable>
      </View>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <Image
          source={require('../../assets/images/astera-logos/astera-wordmark-dark.png')}
          style={{ width: 96, height: 24 }}
          resizeMode="contain"
        />
      </View>
      <View style={{ flex: 1, alignItems: 'flex-end' }}>
        {showAvatar && firstName ? (
          <Pressable
            hitSlop={10}
            onPress={() => router.push('/(tabs)/settings')}
            style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              backgroundColor: Colors.cardBackground,
              borderWidth: 0.5,
              borderColor: Colors.cardBorder,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ThemedText style={{ fontWeight: FontWeight.semibold, color: Colors.text, fontSize: 13 }}>
              {initials(firstName)}
            </ThemedText>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}