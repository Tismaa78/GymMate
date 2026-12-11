import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { fetchProfile } from '@/services/profileService';
import { fetchRelationBetweenUsers } from '@/services/requestService';
import { Relation, UserProfile } from '@/types';
import { Header } from '@/components/Header';
import { Badge } from '@/components/Badge';
import { PrimaryButton } from '@/components/PrimaryButton';
import { EmptyState } from '@/components/EmptyState';
import { Palette, Radius } from '@/constants/designTokens';
import {
  formatFirestoreError,
  formatSlotTime,
  getAvatarBgColor,
  getDayLabel,
} from '@/utils/helpers';

type LoadState = 'loading' | 'loaded' | 'not_found' | 'permission_denied' | 'error';

export default function MemberDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, profile } = useAuth();

  const [member, setMember] = useState<UserProfile | null>(null);
  const [existingRelation, setExistingRelation] = useState<Relation | null>(null);
  const [state, setState] = useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const loadMember = useCallback(async () => {
    if (!id || !user?.uid) {
      setState('not_found');
      return;
    }

    setState('loading');
    setErrorMessage(null);
    setMember(null);
    setExistingRelation(null);

    try {
      const data = await fetchProfile(id);
      if (!data) {
        setState('not_found');
        return;
      }
      if (profile?.gymId && data.gymId !== profile.gymId && data.uid !== user.uid) {
        setState('permission_denied');
        return;
      }

      setMember(data);

      if (data.uid !== user.uid) {
        try {
          const rel = await fetchRelationBetweenUsers(user.uid, data.uid);
          setExistingRelation(rel);
        } catch {
          setExistingRelation(null);
        }
      }

      setState('loaded');
    } catch (err: any) {
      if (err?.code === 'permission-denied') {
        setState('permission_denied');
      } else {
        setState('error');
        setErrorMessage(
          formatFirestoreError(err, 'Impossible de charger cette fiche.')
        );
      }
    }
  }, [id, profile?.gymId, user?.uid]);

  useEffect(() => {
    loadMember();
  }, [loadMember]);

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)' as any);
    }
  };

  if (state === 'loading') {
    return (
      <View style={styles.loaderCenter}>
        <ActivityIndicator size="small" color={Palette.accent} />
      </View>
    );
  }

  if (state === 'permission_denied') {
    return (
      <View style={styles.container}>
        <Header title="Accès refusé" showBack onBack={handleBack} />
        <View style={styles.statePad}>
          <EmptyState
            title="Profil non autorisé"
            message="Ce membre n’appartient pas à ta salle. Firebase refuse la lecture de ce profil."
            actionTitle="Retour à Découvrir"
            onActionPress={() => router.replace('/(tabs)' as any)}
          />
        </View>
      </View>
    );
  }

  if (state === 'not_found' || !member) {
    return (
      <View style={styles.container}>
        <Header title="Membre introuvable" showBack onBack={handleBack} />
        <View style={styles.statePad}>
          <EmptyState
            title="Profil introuvable"
            message="Cet identifiant ne correspond à aucun membre accessible."
            actionTitle="Retour à Découvrir"
            onActionPress={() => router.replace('/(tabs)' as any)}
          />
        </View>
      </View>
    );
  }

  if (state === 'error') {
    return (
      <View style={styles.container}>
        <Header title="Erreur" showBack onBack={handleBack} />
        <View style={styles.statePad}>
          <EmptyState
            title="Erreur réseau"
            message={errorMessage || 'Impossible de lire ce profil.'}
            actionTitle="Réessayer"
            onActionPress={loadMember}
          />
        </View>
      </View>
    );
  }

  const isSelf = member.uid === user?.uid;
  const initial = (member.displayName || 'S').charAt(0).toUpperCase();
  const avatarBg = getAvatarBgColor(member.uid || member.displayName);

  return (
    <View style={styles.container}>
      <Header
        title={member.displayName}
        subtitle={member.city || 'Membre de ta salle'}
        showBack
        onBack={handleBack}
      />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.cardHeader}>
          {member.photoUrl ? (
            <Image source={{ uri: member.photoUrl }} style={styles.avatarImage} />
          ) : (
            <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
          )}
          <View style={styles.headerMeta}>
            <Text style={styles.name}>{member.displayName}</Text>
            <View style={{ marginTop: 6 }}>
              <Badge level={member.level} />
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>OBJECTIF</Text>
          <Text style={styles.goalText}>{member.goal}</Text>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>ACTIVITÉS PRATIQUÉES</Text>
          <View style={styles.sportsWrap}>
            {member.sports?.map((sport, idx) => (
              <View key={idx} style={styles.sportChip}>
                <Text style={styles.sportChipText}>{sport}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>DISPONIBILITÉS</Text>
          {member.availability && member.availability.length > 0 ? (
            member.availability.map((slot, idx) => (
              <View key={idx} style={styles.slotRow}>
                <Text style={styles.slotDay}>{getDayLabel(slot.day)}</Text>
                <Text style={styles.slotTime}>
                  {formatSlotTime(slot.startMinutes, slot.endMinutes)}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>Aucune disponibilité renseignée</Text>
          )}
        </View>

        {member.bio ? (
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>PRÉSENTATION</Text>
            <Text style={styles.bioText}>« {member.bio} »</Text>
          </View>
        ) : null}

        {!isSelf && (
          <PrimaryButton
            title={`Proposer une séance à ${member.displayName}`}
            variant="accent"
            onPress={() =>
              router.push({
                pathname: '/request/new',
                params: { targetUserId: member.uid },
              } as any)
            }
            style={styles.actionBtn}
          />
        )}

        {!isSelf && existingRelation ? (
          <PrimaryButton
            title={`Ouvrir la discussion avec ${member.displayName}`}
            variant="outline"
            onPress={() => router.push(`/chat/${existingRelation.id}` as any)}
            style={styles.actionBtn}
          />
        ) : !isSelf ? (
          <View style={styles.chatNotice}>
            <Text style={styles.chatNoticeText}>
              La discussion avec {member.displayName} s’ouvrira dès qu’une proposition de
              séance sera acceptée.
            </Text>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  loaderCenter: {
    flex: 1,
    backgroundColor: Palette.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statePad: {
    paddingHorizontal: 16,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  cardHeader: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  headerMeta: {
    flex: 1,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImage: {
    width: 64,
    height: 64,
    borderRadius: Radius.md,
    backgroundColor: Palette.surfaceMuted,
  },
  avatarText: {
    color: Palette.white,
    fontSize: 26,
    fontWeight: '900',
  },
  name: {
    color: Palette.ink,
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  sectionCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 18,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  sectionTitle: {
    color: Palette.inkMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  goalText: {
    color: Palette.ink,
    fontWeight: '700',
    fontSize: 15,
  },
  sportsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  sportChip: {
    backgroundColor: Palette.surfaceSubtle,
    paddingVertical: 6,
    paddingHorizontal: 11,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  sportChipText: {
    color: Palette.inkSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  slotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: Palette.surfaceMuted,
  },
  slotDay: {
    color: Palette.ink,
    fontWeight: '600',
    fontSize: 13,
  },
  slotTime: {
    color: Palette.forest,
    fontWeight: '700',
    fontSize: 13,
  },
  emptyText: {
    color: Palette.inkMuted,
    fontSize: 13,
  },
  bioText: {
    color: Palette.inkSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  actionBtn: {
    marginTop: 8,
  },
  chatNotice: {
    marginTop: 12,
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    padding: 12,
  },
  chatNoticeText: {
    color: Palette.inkSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
});
