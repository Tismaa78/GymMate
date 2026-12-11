import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { UserProfile } from '@/types';
import { formatSlotTime, getAvatarBgColor, getShortDayLabel } from '@/utils/helpers';
import { Palette, Radius } from '@/constants/designTokens';
import { Badge } from './Badge';

interface MemberCardProps {
  member: UserProfile;
  onPress: () => void;
  actionTitle?: string;
}

export const MemberCard: React.FC<MemberCardProps> = ({
  member,
  onPress,
  actionTitle = 'Voir le profil',
}) => {
  const initial = (member.displayName || 'S').charAt(0).toUpperCase();
  const avatarBg = getAvatarBgColor(member.uid || member.displayName);
  const sports = member.sports || [];
  const availability = member.availability || [];

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.82}>
      <View style={styles.topRow}>
        {member.photoUrl ? (
          <Image source={{ uri: member.photoUrl }} style={styles.avatarImage} />
        ) : (
          <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
        )}

        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>
              {member.displayName}
            </Text>
            {member.level ? <Badge level={member.level} /> : null}
          </View>
          <Text style={styles.cityText}>{member.city || 'Membre de la salle'}</Text>
        </View>
      </View>

      {member.goal ? (
        <Text style={styles.goalText} numberOfLines={1}>
          {member.goal}
        </Text>
      ) : null}

      {sports.length > 0 ? (
        <View style={styles.sportsRow}>
          {sports.slice(0, 3).map((sport, index) => (
            <View key={index} style={styles.sportChip}>
              <Text style={styles.sportChipText}>{sport}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.footerRow}>
        <Text style={styles.availabilityText} numberOfLines={1}>
          {availability.length > 0
            ? availability
                .slice(0, 2)
                .map(
                  (slot) =>
                    `${getShortDayLabel(slot.day)} ${formatSlotTime(
                      slot.startMinutes,
                      slot.endMinutes
                    )}`
                )
                .join(' · ')
            : 'Disponibilités à convenir'}
        </Text>
        <Text style={styles.actionText}>{actionTitle} →</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 16,
    marginVertical: 6,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.surfaceMuted,
  },
  avatarText: {
    color: Palette.white,
    fontSize: 18,
    fontWeight: '800',
  },
  identity: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: '800',
    color: Palette.ink,
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  cityText: {
    fontSize: 12,
    color: Palette.inkMuted,
    marginTop: 2,
    fontWeight: '500',
  },
  goalText: {
    fontSize: 13,
    color: Palette.inkSecondary,
    marginTop: 12,
    fontWeight: '500',
  },
  sportsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  sportChip: {
    backgroundColor: Palette.surfaceSubtle,
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  sportChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: Palette.inkSecondary,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: Palette.surfaceMuted,
    gap: 10,
  },
  availabilityText: {
    fontSize: 11,
    color: Palette.forest,
    fontWeight: '700',
    flex: 1,
  },
  actionText: {
    color: Palette.accent,
    fontSize: 12,
    fontWeight: '800',
  },
});
