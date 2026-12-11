import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TrainingRequest } from '@/types';
import { formatSlotFull, getAvatarBgColor, isPastDate } from '@/utils/helpers';
import { Palette, Radius } from '@/constants/designTokens';
import { Badge } from './Badge';

interface RequestCardProps {
  request: TrainingRequest;
  isReceived: boolean;
  onAccept?: () => void;
  onReject?: () => void;
  onOpenChat?: () => void;
  onProposeNewSlot?: () => void;
  loading?: boolean;
}

export const RequestCard: React.FC<RequestCardProps> = ({
  request,
  isReceived,
  onAccept,
  onReject,
  onOpenChat,
  onProposeNewSlot,
  loading = false,
}) => {
  const partnerName = request.otherUser?.displayName || 'Membre';
  const initial = partnerName.charAt(0).toUpperCase();
  const avatarBg = getAvatarBgColor(request.otherUser?.uid || partnerName);
  const expired = request.status === 'pending' && isPastDate(request.startsAt);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.partnerInfo}>
          <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
            <Text style={styles.avatarText}>{initial}</Text>
          </View>
          <View>
            <Text style={styles.partnerName}>{partnerName}</Text>
            <Text style={styles.sportText}>{request.sport}</Text>
          </View>
        </View>

        {expired ? (
          <Badge label="Expirée" />
        ) : (
          <Badge requestStatus={request.status} />
        )}
      </View>

      <View style={styles.slotBox}>
        <Text style={styles.slotLabel}>CRÉNEAU</Text>
        <Text style={styles.slotText}>
          {formatSlotFull(request.startsAt, request.endsAt)}
        </Text>
      </View>

      {request.message ? (
        <View style={styles.messageBox}>
          <Text style={styles.messageQuote}>« {request.message} »</Text>
        </View>
      ) : null}

      {expired && (
        <View style={styles.expiredBox}>
          <Text style={styles.expiredText}>
            Ce créneau est passé et ne peut plus être accepté.
          </Text>
          {onProposeNewSlot && (
            <TouchableOpacity
              style={styles.newSlotBtn}
              onPress={onProposeNewSlot}
              activeOpacity={0.8}
            >
              <Text style={styles.newSlotBtnText}>Proposer un autre créneau</Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {isReceived && request.status === 'pending' && !expired && onAccept && onReject && (
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.btn, styles.btnReject, loading && styles.btnDisabled]}
            onPress={onReject}
            disabled={loading}
            activeOpacity={0.8}
          >
            <Text style={styles.btnRejectText}>Refuser</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.btn, styles.btnAccept, loading && styles.btnDisabled]}
            onPress={onAccept}
            disabled={loading}
            activeOpacity={0.8}
          >
            {loading ? (
              <ActivityIndicator size="small" color={Palette.white} />
            ) : (
              <Text style={styles.btnAcceptText}>Accepter</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {request.status === 'accepted' && onOpenChat && (
        <TouchableOpacity
          style={styles.chatBtn}
          onPress={onOpenChat}
          activeOpacity={0.8}
        >
          <Text style={styles.chatBtnText}>Ouvrir la discussion →</Text>
        </TouchableOpacity>
      )}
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  partnerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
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
  sportText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.inkMuted,
    marginTop: 1,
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
  messageBox: {
    paddingLeft: 12,
    paddingVertical: 4,
    marginTop: 10,
    borderLeftWidth: 2,
    borderLeftColor: Palette.accent,
  },
  messageQuote: {
    fontSize: 13,
    color: Palette.inkSecondary,
    lineHeight: 19,
  },
  expiredBox: {
    marginTop: 12,
    backgroundColor: Palette.amberSoft,
    borderWidth: 1,
    borderColor: Palette.amberBorder,
    borderRadius: Radius.md,
    padding: 12,
    gap: 8,
  },
  expiredText: {
    color: Palette.amber,
    fontSize: 12,
    fontWeight: '600',
  },
  newSlotBtn: {
    alignSelf: 'flex-start',
    backgroundColor: Palette.ink,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
  },
  newSlotBtnText: {
    color: Palette.white,
    fontSize: 12,
    fontWeight: '700',
  },
  actionsRow: {
    flexDirection: 'row',
    marginTop: 14,
    gap: 10,
  },
  btn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnDisabled: {
    opacity: 0.55,
  },
  btnReject: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  btnRejectText: {
    color: Palette.ink,
    fontWeight: '700',
    fontSize: 13,
  },
  btnAccept: {
    backgroundColor: Palette.accent,
  },
  btnAcceptText: {
    color: Palette.white,
    fontWeight: '700',
    fontSize: 13,
  },
  chatBtn: {
    marginTop: 12,
    paddingVertical: 10,
    borderRadius: Radius.md,
    backgroundColor: Palette.surfaceSubtle,
    borderWidth: 1,
    borderColor: Palette.border,
    alignItems: 'center',
  },
  chatBtnText: {
    color: Palette.ink,
    fontWeight: '700',
    fontSize: 13,
  },
});
