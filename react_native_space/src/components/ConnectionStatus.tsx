import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated, Pressable } from 'react-native';
import { COLORS } from '../theme/colors';

interface Props {
  connected: boolean;
  accent?: string;
  onPress?: () => void;
}

export function ConnectionStatus({ connected, accent, onPress }: Props) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!connected) {
      const animation = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.4, duration: 1000, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 1000, useNativeDriver: true }),
        ]),
      );
      animation.start();
      return () => animation.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [connected, pulseAnim]);

  const dotColor = connected ? (accent ?? COLORS.driverAccent) : COLORS.textTertiary;
  const label = connected ? 'Connected' : 'Tap to connect';

  const Container = onPress && !connected ? Pressable : View;
  const containerProps = onPress && !connected ? { onPress } : {};

  return (
    <Container style={styles.container} {...containerProps}>
      <Animated.View style={[styles.dot, { backgroundColor: dotColor, opacity: connected ? 1 : pulseAnim }]} />
      <Text style={styles.text}>{label}</Text>
    </Container>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(44,44,46,0.85)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  text: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '500',
  },
});
