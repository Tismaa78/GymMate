import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Palette, Radius } from '@/constants/designTokens';
import { PrimaryButton } from './PrimaryButton';

interface EmptyStateProps {
  title: string;
  message: string;
  icon?: string;
  actionTitle?: string;
  onActionPress?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  message,
  actionTitle,
  onActionPress,
}) => {
  return (
    <View style={styles.container}>
      <View style={styles.accentRule} />
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      {actionTitle && onActionPress && (
        <PrimaryButton
          title={actionTitle}
          onPress={onActionPress}
          variant="outline"
          style={styles.button}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 24,
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    marginVertical: 14,
  },
  accentRule: {
    width: 28,
    height: 3,
    borderRadius: 2,
    backgroundColor: Palette.accent,
    marginBottom: 14,
  },
  title: {
    color: Palette.ink,
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  message: {
    color: Palette.inkMuted,
    fontSize: 13,
    marginTop: 6,
    lineHeight: 19,
  },
  button: {
    marginTop: 16,
    alignSelf: 'flex-start',
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
});
