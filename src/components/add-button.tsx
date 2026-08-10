import { Colors } from '@/constants/colors';
import { BottomTabInset } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// One floating Add button, used identically on every tab that needs it.
// Previously Home and Subscriptions each had their own -- 56px with an icon
// vs 50px with a text "+", and both sat a flat 20px from the screen bottom,
// meaning they floated UNDER the tab bar on devices with a home indicator
// rather than above it. BottomTabInset (already defined but only ever used by
// the dead Explore screen) plus the safe-area bottom inset fixes that.
export function AddButton() {
  const insets = useSafeAreaInsets();

  return (
    <Pressable
      onPress={() => router.push('/subscription/add')}
      style={{
        position: 'absolute',
        bottom: insets.bottom + BottomTabInset,
        right: 20,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: Colors.accent,
        alignItems: 'center',
        justifyContent: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 6,
        elevation: 5,
      }}
    >
      <Ionicons name="add" size={28} color={Colors.white} />
    </Pressable>
  );
}