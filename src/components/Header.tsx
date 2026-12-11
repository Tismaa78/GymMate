import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Palette, Radius } from '@/constants/designTokens';

interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  rightAction?: React.ReactNode;
}

export const Header: React.FC<HeaderProps> = ({
  title,
  subtitle,
  showBack,
  onBack,
  rightAction,
}) => {
  return (
    <View style={styles.header}>
      {(showBack && onBack) || rightAction ? (
        <View style={styles.topRow}>
          {showBack && onBack ? (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={onBack}
              activeOpacity={0.7}
            >
              <Text style={styles.backIcon}>←</Text>
              <Text style={styles.backText}>Retour</Text>
            </TouchableOpacity>
          ) : null}
          {rightAction ? <View style={styles.rightContainer}>{rightAction}</View> : null}
        </View>
      ) : null}

      <View style={styles.titleBlock}>
        <Text style={styles.title}>{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    backgroundColor: Palette.bg,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: Radius.sm,
    gap: 5,
  },
  backIcon: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '700',
  },
  backText: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  rightContainer: {
    marginLeft: 'auto',
  },
  titleBlock: {
    gap: 3,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: Palette.ink,
    letterSpacing: -0.7,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '500',
    color: Palette.inkMuted,
  },
});
