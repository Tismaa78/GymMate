import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { Palette, Radius } from '@/constants/designTokens';

interface PrimaryButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'accent' | 'secondary' | 'danger' | 'outline';
  loading?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
}

export const PrimaryButton: React.FC<PrimaryButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  textStyle,
}) => {
  let buttonStyle: ViewStyle = styles.primary;
  let textColor: string = Palette.white;

  if (variant === 'accent') {
    buttonStyle = styles.accent;
    textColor = Palette.white;
  } else if (variant === 'secondary') {
    buttonStyle = styles.secondary;
    textColor = Palette.ink;
  } else if (variant === 'danger') {
    buttonStyle = styles.danger;
    textColor = Palette.crimson;
  } else if (variant === 'outline') {
    buttonStyle = styles.outline;
    textColor = Palette.ink;
  }

  return (
    <TouchableOpacity
      style={[
        styles.button,
        buttonStyle,
        (disabled || loading) && styles.disabled,
        style,
      ]}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.78}
    >
      {loading ? (
        <ActivityIndicator color={textColor} size="small" />
      ) : (
        <Text style={[styles.text, { color: textColor }, textStyle]}>{title}</Text>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: {
    backgroundColor: Palette.ink,
  },
  accent: {
    backgroundColor: Palette.accent,
  },
  secondary: {
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  danger: {
    backgroundColor: Palette.crimsonSoft,
    borderWidth: 1,
    borderColor: Palette.crimsonBorder,
  },
  outline: {
    backgroundColor: Palette.surface,
    borderWidth: 1.5,
    borderColor: Palette.ink,
  },
  disabled: {
    opacity: 0.45,
  },
  text: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
});
