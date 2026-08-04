import { Colors } from '@/constants/colors';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Image, Pressable, View } from 'react-native';

type AppHeaderProps = {
  // Hide the settings icon on the Account/Settings screen itself, since
  // linking a screen to itself serves no purpose.
  showSettingsIcon?: boolean;
};

// Shared top row for every main tab -- bell (left), wordmark (center), gear
// (right) -- so branding and navigation shortcuts live in exactly one place
// instead of being copy-pasted into each screen.
export function AppHeader({ showSettingsIcon = true }: AppHeaderProps) {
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
        {showSettingsIcon && (
          <Pressable hitSlop={10} onPress={() => router.push('/(tabs)/settings')}>
            <Ionicons name="settings-outline" size={22} color={Colors.text} />
          </Pressable>
        )}
      </View>
    </View>
  );
}