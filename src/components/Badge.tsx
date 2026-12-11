import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { LevelType, RequestStatus, SessionStatus } from '@/types';
import { getLevelLabel } from '@/utils/helpers';
import { Palette, Radius } from '@/constants/designTokens';

interface BadgeProps {
  level?: LevelType;
  requestStatus?: RequestStatus;
  sessionStatus?: SessionStatus;
  label?: string;
}

export const Badge: React.FC<BadgeProps> = ({
  level,
  requestStatus,
  sessionStatus,
  label,
}) => {
  let text = label || '';
  let bg: string = Palette.surfaceMuted;
  let textColor: string = Palette.inkSecondary;
  let borderColor: string = Palette.border;

  if (level) {
    text = getLevelLabel(level);
    if (level === 'beginner') {
      bg = Palette.forestSoft;
      textColor = Palette.forest;
      borderColor = Palette.forestBorder;
    } else if (level === 'intermediate') {
      bg = Palette.surfaceSubtle;
      textColor = Palette.ink;
      borderColor = Palette.borderStrong;
    } else {
      bg = Palette.accentSoft;
      textColor = Palette.accentDark;
      borderColor = Palette.accentBorder;
    }
  } else if (requestStatus === 'pending') {
    text = 'En attente';
    bg = Palette.amberSoft;
    textColor = Palette.amber;
    borderColor = Palette.amberBorder;
  } else if (requestStatus === 'accepted') {
    text = 'Acceptée';
    bg = Palette.forestSoft;
    textColor = Palette.forest;
    borderColor = Palette.forestBorder;
  } else if (requestStatus === 'rejected') {
    text = 'Refusée';
    bg = Palette.crimsonSoft;
    textColor = Palette.crimson;
    borderColor = Palette.crimsonBorder;
  } else if (sessionStatus === 'planned') {
    text = 'Planifiée';
    bg = Palette.accentSoft;
    textColor = Palette.accentDark;
    borderColor = Palette.accentBorder;
  } else if (sessionStatus === 'done') {
    text = 'Terminée';
    bg = Palette.forestSoft;
    textColor = Palette.forest;
    borderColor = Palette.forestBorder;
  } else if (sessionStatus === 'cancelled') {
    text = 'Annulée';
    bg = Palette.surfaceMuted;
    textColor = Palette.inkMuted;
    borderColor = Palette.border;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg, borderColor }]}>
      <Text style={[styles.text, { color: textColor }]}>{text}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
