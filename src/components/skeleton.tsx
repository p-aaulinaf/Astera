import { Colors } from '@/constants/colors';
import { useEffect, useRef } from 'react';
import { Animated, View, ViewStyle } from 'react-native';

type SkeletonProps = {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: ViewStyle;
};

// A plain placeholder shape with a slow opacity pulse, used everywhere data
// is still loading -- replaces the previous behaviour of rendering the real
// layout with zeroed-out values ($0.00, "0 active") and then snapping to the
// real numbers once Supabase responds. That flash is the first thing a new
// user sees on a cold start, and a wrong number reads worse than no number.
export function Skeleton({ width = '100%', height = 16, radius = 6, style }: SkeletonProps) {
  const opacity = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.8, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.4, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius: radius,
          backgroundColor: Colors.cardBorder,
          opacity,
        },
        style,
      ]}
    />
  );
}

// A skeleton shaped like a standard subscription row (avatar circle, two text
// lines, right-aligned amount) -- reused wherever a real row would go.
export function SkeletonRow() {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        borderRadius: 10,
        backgroundColor: Colors.cardBackground,
      }}
    >
      <Skeleton width={40} height={40} radius={20} />
      <View style={{ flex: 1, gap: 6 }}>
        <Skeleton width="60%" height={14} />
        <Skeleton width="35%" height={11} />
      </View>
      <Skeleton width={50} height={14} />
    </View>
  );
}