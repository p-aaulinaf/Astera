import { ThemedText } from '@/components/themed-text';
import { Colors } from '@/constants/colors';
import { FontSize, FontWeight } from '@/constants/theme';
import { Animated, Pressable, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';

type SwipeableSubscriptionRowProps = {
  children: React.ReactNode;
  onPause?: () => void; // omit for trials -- pausing a free trial has no billing to pause
  onDelete: () => void;
};

// Wraps a subscription row with swipe-left actions (Pause, Delete), so routine
// cleanup doesn't require opening the full Edit screen every time.
export function SwipeableSubscriptionRow({ children, onPause, onDelete }: SwipeableSubscriptionRowProps) {
  function renderRightActions(progress: Animated.AnimatedInterpolation<number>) {
    return (
      <View style={{ flexDirection: 'row', height: '100%' }}>
        {onPause && (
          <Pressable
            onPress={onPause}
            style={{
              backgroundColor: Colors.textSecondary,
              justifyContent: 'center',
              alignItems: 'center',
              width: 72,
            }}
          >
            <ThemedText style={{ color: Colors.white, fontSize: FontSize.small, fontWeight: FontWeight.semibold }}>
              Pause
            </ThemedText>
          </Pressable>
        )}
        <Pressable
          onPress={onDelete}
          style={{
            backgroundColor: Colors.alert,
            justifyContent: 'center',
            alignItems: 'center',
            width: 72,
          }}
        >
          <ThemedText style={{ color: Colors.white, fontSize: FontSize.small, fontWeight: FontWeight.semibold }}>
            Delete
          </ThemedText>
        </Pressable>
      </View>
    );
  }

  return (
    <Swipeable renderRightActions={renderRightActions} overshootRight={false}>
      {children}
    </Swipeable>
  );
}