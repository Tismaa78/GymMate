import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TrainingSession } from '@/types';
import { formatSlotFull, getAvatarBgColor, isPastDate } from '@/utils/helpers';
import { Palette, Radius } from '@/constants/designTokens';
import { Badge } from './Badge';

interface SessionCardProps {
  session: TrainingSession;
  onOpenChat?: () => void;
  onCancel?: () => void;
  onMarkDone?: () => void;
  loading?: boolean;
}

export const SessionCard: React.FC<SessionCardProps> = ({
  session,
  onOpenChat,
  onCancel,
  onMarkDone,
  loading = false,
}) => {
  const partnerName = session.partner?.displayName || 'Partenaire';
  const initial = partnerName.charAt(0).toUpperCase();
  const avatarBg = getAvatarBgColor(session.partner?.uid || partnerName);
  const canMarkDone = session.status === 'planned' && isPastDate(session.endsAt);

  return (
    <View style={styles.card}>
      <View style={styles.header}>
        <View style={styles.partnerRow}>
          <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.partnerName}>{partnerName}</Text>
            <Text style={styles.metaText}>
              {session.sport} · {session.gymName || session.gymId}
            </Text>
          </View>
        </View>
        <Badge sessionStatus={session.status} />
      </View>

      <View style={styles.slotBox}>
        <Text style={styles.slotLabel}>HORAIRE (EUROPE/PARIS)</Text>
        <Text style={styles.slotText}>
          {formatSlotFull(session.startsAt, session.endsAt)}
        </Text>
      </View>

      <View style={styles.actionsRow}>
        {onOpenChat && (
          <TouchableOpacity
            style={styles.chatBtn}
            onPress={onOpenChat}
            disabled={loading}
            activeOpacity={0.8}
          >
            <Text style={styles.chatBtnText}>Discussion</Text>
          </TouchableOpacity>
        )}

        {session.status === 'planned' && onMarkDone && (
          <TouchableOpacity
            style={[
              styles.doneBtn,
              (!canMarkDone || loading) && styles.btnDisabled,
            ]}
            onPress={onMarkDone}
            disabled={!canMarkDone || loading}
            activeOpacity={0.8}
          >
            <Text style={styles.doneBtnText}>
              {canMarkDone ? 'Marquer terminée' : 'En attente de fin'}
            </Text>
          </TouchableOpacity>
        )}

        {session.status === 'planned' && onCancel && (
          <TouchableOpacity
            style={[styles.cancelBtn, loading && styles.btnDisabled]}
            onPress={onCancel}
            disabled={loading}
            activeOpacity={0.8}
          >
            <Text style={styles.cancelBtnText}>Annuler</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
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
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 8,
  },
  partnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Palette.white,
    fontSize: 16,
    fontWeight: '800',
  },
  partnerName: {
    fontSize: 15,
    fontWeight: '800',
    color: Palette.ink,
  },
  metaText: {
    fontSize: 12,
    fontWeight: '500',
    color: Palette.inkMuted,
    marginTop: 2,
  },
  slotBox: {
    backgroundColor: Palette.bg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  slotLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
    color: Palette.inkMuted,
    marginBottom: 2,
  },
  slotText: {
    fontSize: 13,
    fontWeight: '700',
    color: Palette.ink,
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 14,
    gap: 8,
  },
  chatBtn: {
    flex: 1,
    minWidth: 92,
    backgroundColor: Palette.ink,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
  },
  chatBtnText: {
    color: Palette.white,
    fontWeight: '700',
    fontSize: 12,
  },
  doneBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
    backgroundColor: Palette.forestSoft,
    borderWidth: 1,
    borderColor: Palette.forestBorder,
  },
  doneBtnText: {
    color: Palette.forest,
    fontWeight: '700',
    fontSize: 12,
  },
  cancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radius.md,
    alignItems: 'center',
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.crimsonBorder,
  },
  cancelBtnText: {
    color: Palette.crimson,
    fontWeight: '700',
    fontSize: 12,
  },
  btnDisabled: {
    opacity: 0.45,
  },
});
