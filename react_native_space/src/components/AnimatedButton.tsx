import React, { useCallback, useRef } from 'react';
import { Animated, Pressable, Text, StyleSheet, ActivityIndicator, type StyleProp, type ViewStyle, type TextStyle } from 'react-native';

interface Props {
  title: string;
  onPress: () => void;
  backgroundColor?: string;
  textColor?: string;
  disabled?: boolean;
  loading?: boolean;
  outline?: boolean;
  outlineColor?: string;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  accessibilityLabel?: string;
}

export function AnimatedButton({
  title,
  onPress,
  backgroundColor = '#007AFF',
  textColor = '#fff',
  disabled = false,
  loading = false,
  outline = false,
  outlineColor,
  style,
  textStyle,
  accessibilityLabel,
}: Props) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 0.97,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim]);

  const borderColor = outlineColor ?? backgroundColor;

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, style]}>
      <Pressable
        onPress={disabled || loading ? undefined : onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.button,
          outline
            ? { backgroundColor: 'transparent', borderWidth: 1.5, borderColor }
            : { backgroundColor },
          disabled && styles.disabled,
        ]}
        accessibilityLabel={accessibilityLabel ?? title}
        accessibilityRole="button"
      >
        {loading ? (
          <ActivityIndicator color={outline ? borderColor : textColor} />
        ) : (
          <Text
            style={[
              styles.text,
              { color: outline ? borderColor : textColor },
              textStyle,
            ]}
          >
            {title}
          </Text>
        )}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 52,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  text: {
    fontSize: 16,
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.5,
  },
});
