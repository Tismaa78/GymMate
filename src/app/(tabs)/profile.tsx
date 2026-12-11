import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Picker from 'expo-image-picker';
import { useAuth } from '@/contexts/AuthContext';
import {
  fetchGymById,
  retrySavePhotoPath,
  uploadUserAvatar,
} from '@/services/profileService';
import { Gym } from '@/types';
import { Header } from '@/components/Header';
import { Badge } from '@/components/Badge';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Palette, Radius } from '@/constants/designTokens';
import {
  formatFirestoreError,
  formatSlotTime,
  getAvatarBgColor,
  getDayLabel,
} from '@/utils/helpers';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, logout, refreshProfile } = useAuth();

  const [gym, setGym] = useState<Gym | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const loggingOutRef = useRef(false);

  const [asset, setAsset] = useState<Picker.ImagePickerAsset | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoInfo, setPhotoInfo] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [pendingPhotoPath, setPendingPhotoPath] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setGym(null);
    if (profile?.gymId) {
      fetchGymById(profile.gymId)
        .then((current) => {
          if (active) setGym(current);
        })
        .catch(() => {
          if (active) setGym(null);
        });
    }
    return () => {
      active = false;
    };
  }, [profile?.gymId]);

  const handlePickImage = async (camera: boolean) => {
    setPhotoError(null);
    setPhotoInfo(null);
    try {
      if (camera) {
        const perm = await Picker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          setPhotoInfo('Caméra refusée. Tu peux choisir une image dans la galerie.');
          return;
        }
      } else {
        const perm = await Picker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setPhotoInfo('Accès à la galerie refusé.');
          return;
        }
      }

      const opts: Picker.ImagePickerOptions = {
        mediaTypes: ['images'] as 'images'[],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.7,
      };

      const result = camera
        ? await Picker.launchCameraAsync(opts)
        : await Picker.launchImageLibraryAsync(opts);

      if (!result.canceled && result.assets?.length) {
        setAsset(result.assets[0]);
        setPhotoInfo('Aperçu prêt. Confirme pour enregistrer la photo.');
      }
    } catch (err: any) {
      setPhotoError(err?.message || 'Impossible d’ouvrir la caméra ou la galerie.');
    }
  };

  const handleConfirmPhoto = async () => {
    if (!asset || !user?.uid) return;
    setPhotoLoading(true);
    setPhotoError(null);
    setPhotoInfo(null);
    try {
      const res = await uploadUserAvatar(user.uid, {
        uri: asset.uri,
        mimeType: asset.mimeType,
        fileSize: asset.fileSize,
      });
      await refreshProfile();
      setAsset(null);

      if (res.storageUploaded && !res.firestoreUpdated) {
        setPendingPhotoPath(res.photoPath);
        setPhotoError(
          'Fichier envoyé, mais la mise à jour Firestore a échoué. Réessaie.'
        );
      } else {
        setPendingPhotoPath(null);
        setPhotoInfo('Photo enregistrée.');
      }
    } catch (err: any) {
      setPhotoError(
        formatFirestoreError(err, 'Erreur lors de l’enregistrement de la photo.')
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const handleRetryPhotoPath = async () => {
    if (!pendingPhotoPath || !user?.uid) return;
    setPhotoLoading(true);
    setPhotoError(null);
    try {
      await retrySavePhotoPath(user.uid, pendingPhotoPath, profile?.photoUrl);
      await refreshProfile();
      setPendingPhotoPath(null);
      setPhotoInfo('Profil mis à jour.');
    } catch (err: any) {
      setPhotoError(
        formatFirestoreError(err, 'Échec de la mise à jour Firestore.')
      );
    } finally {
      setPhotoLoading(false);
    }
  };

  const executeLogout = async () => {
    if (loggingOutRef.current) return;
    loggingOutRef.current = true;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      router.replace('/(auth)/login' as any);
    } catch (err: any) {
      setLogoutError(
        err?.message || 'Impossible de terminer la déconnexion. Réessaie.'
      );
    } finally {
      loggingOutRef.current = false;
      setLoggingOut(false);
    }
  };

  const handleLogout = () => {
    const confirmText = 'Se déconnecter de ce compte ?';
    if (Platform.OS === 'web') {
      if (window.confirm(confirmText)) {
        executeLogout();
      }
      return;
    }

    Alert.alert('Déconnexion', confirmText, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Se déconnecter',
        style: 'destructive',
        onPress: executeLogout,
      },
    ]);
  };

  const initial = (profile?.displayName || 'S').charAt(0).toUpperCase();
  const avatarBg = getAvatarBgColor(profile?.uid || profile?.displayName);
  const displayedPhotoUri = asset?.uri || profile?.photoUrl || null;

  return (
    <View style={styles.container}>
      <Header title="Profil" subtitle={user?.email || 'Compte connecté'} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {logoutError && (
          <View style={styles.photoErrorBox}>
            <Text style={styles.photoErrorText}>{logoutError}</Text>
          </View>
        )}

        <View style={styles.profileHeaderCard}>
          <View style={styles.identityRow}>
            {displayedPhotoUri ? (
              <Image
                source={{ uri: displayedPhotoUri }}
                style={styles.avatarImageLarge}
              />
            ) : (
              <View style={[styles.avatarLarge, { backgroundColor: avatarBg }]}>
                <Text style={styles.avatarTextLarge}>{initial}</Text>
              </View>
            )}

            <View style={styles.identityInfo}>
              <Text style={styles.displayName}>
                {profile?.displayName || 'Sportif'}
              </Text>
              <Text style={styles.cityText}>{profile?.city || 'Membre'}</Text>
              <View style={styles.badgeRow}>
                {profile?.level ? <Badge level={profile.level} /> : null}
              </View>
            </View>
          </View>

          {asset && (
            <View style={styles.previewBadge}>
              <Text style={styles.previewBadgeText}>
                Aperçu local — en attente de confirmation
              </Text>
            </View>
          )}

          <View style={styles.photoBtnRow}>
            <TouchableOpacity
              style={styles.photoSourceBtn}
              onPress={() => handlePickImage(true)}
              disabled={photoLoading}
              activeOpacity={0.8}
            >
              <Text style={styles.photoSourceBtnText}>Prendre une photo</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.photoSourceBtn}
              onPress={() => handlePickImage(false)}
              disabled={photoLoading}
              activeOpacity={0.8}
            >
              <Text style={styles.photoSourceBtnText}>Galerie</Text>
            </TouchableOpacity>
          </View>

          {asset && (
            <View style={styles.confirmRow}>
              <TouchableOpacity
                style={styles.cancelPreviewBtn}
                onPress={() => {
                  setAsset(null);
                  setPhotoInfo('Aperçu annulé.');
                  setPhotoError(null);
                }}
                disabled={photoLoading}
              >
                <Text style={styles.cancelPreviewText}>Annuler</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.confirmPhotoBtn}
                onPress={handleConfirmPhoto}
                disabled={photoLoading}
              >
                {photoLoading ? (
                  <ActivityIndicator size="small" color={Palette.white} />
                ) : (
                  <Text style={styles.confirmPhotoText}>Confirmer la photo</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {pendingPhotoPath && !asset && (
            <TouchableOpacity
              style={styles.retryBtn}
              onPress={handleRetryPhotoPath}
              disabled={photoLoading}
            >
              <Text style={styles.retryBtnText}>
                Réessayer la mise à jour Firestore
              </Text>
            </TouchableOpacity>
          )}

          {photoInfo && (
            <View style={styles.photoInfoBox}>
              <Text style={styles.photoInfoText}>{photoInfo}</Text>
            </View>
          )}

          {photoError && (
            <View style={styles.photoErrorBox}>
              <Text style={styles.photoErrorText}>{photoError}</Text>
            </View>
          )}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>SALLE RATTACHÉE</Text>
          <Text style={styles.gymName}>
            {gym ? gym.name : profile?.gymId || 'Aucune salle'}
          </Text>
          {gym ? (
            <Text style={styles.gymCity}>
              {gym.city} — {gym.address}
            </Text>
          ) : null}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>OBJECTIF ET ACTIVITÉS</Text>
          <Text style={styles.goalText}>{profile?.goal || 'Non renseigné'}</Text>

          <View style={styles.sportsWrap}>
            {profile?.sports?.map((sport, i) => (
              <View key={i} style={styles.sportChip}>
                <Text style={styles.sportChipText}>{sport}</Text>
              </View>
            ))}
          </View>

          {profile?.bio ? (
            <View style={styles.bioBox}>
              <Text style={styles.bioText}>« {profile.bio} »</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>DISPONIBILITÉS</Text>
          {profile?.availability && profile.availability.length > 0 ? (
            profile.availability.map((slot, idx) => (
              <View key={idx} style={styles.slotRow}>
                <Text style={styles.slotDay}>{getDayLabel(slot.day)}</Text>
                <Text style={styles.slotTime}>
                  {formatSlotTime(slot.startMinutes, slot.endMinutes)}
                </Text>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>Aucun créneau renseigné</Text>
          )}

          <TouchableOpacity
            style={styles.editBtn}
            onPress={() => router.push('/(auth)/complete-profile' as any)}
            activeOpacity={0.8}
          >
            <Text style={styles.editBtnText}>Modifier mon profil</Text>
          </TouchableOpacity>
        </View>

        <PrimaryButton
          title="Se déconnecter"
          variant="danger"
          onPress={handleLogout}
          loading={loggingOut}
          disabled={loggingOut}
          style={styles.logoutBtn}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  profileHeaderCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  identityInfo: {
    flex: 1,
  },
  avatarLarge: {
    width: 68,
    height: 68,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarImageLarge: {
    width: 68,
    height: 68,
    borderRadius: Radius.md,
    backgroundColor: Palette.surfaceMuted,
  },
  avatarTextLarge: {
    color: Palette.white,
    fontSize: 28,
    fontWeight: '900',
  },
  displayName: {
    color: Palette.ink,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.4,
  },
  cityText: {
    color: Palette.inkMuted,
    fontSize: 13,
    marginTop: 2,
  },
  badgeRow: {
    marginTop: 7,
  },
  previewBadge: {
    marginTop: 12,
    backgroundColor: Palette.amberSoft,
    borderWidth: 1,
    borderColor: Palette.amberBorder,
    borderRadius: Radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  previewBadgeText: {
    color: Palette.amber,
    fontSize: 11,
    fontWeight: '700',
  },
  photoBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 14,
  },
  photoSourceBtn: {
    flex: 1,
    backgroundColor: Palette.bg,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingVertical: 9,
    alignItems: 'center',
  },
  photoSourceBtnText: {
    color: Palette.ink,
    fontWeight: '700',
    fontSize: 12,
  },
  confirmRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  cancelPreviewBtn: {
    flex: 1,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  cancelPreviewText: {
    color: Palette.inkSecondary,
    fontWeight: '700',
    fontSize: 12,
  },
  confirmPhotoBtn: {
    flex: 2,
    backgroundColor: Palette.accent,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmPhotoText: {
    color: Palette.white,
    fontWeight: '700',
    fontSize: 12,
  },
  retryBtn: {
    marginTop: 10,
    backgroundColor: Palette.amberSoft,
    borderWidth: 1,
    borderColor: Palette.amberBorder,
    borderRadius: Radius.md,
    paddingVertical: 9,
    alignItems: 'center',
  },
  retryBtnText: {
    color: Palette.amber,
    fontWeight: '700',
    fontSize: 12,
  },
  photoInfoBox: {
    marginTop: 10,
    backgroundColor: Palette.bg,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    padding: 10,
  },
  photoInfoText: {
    color: Palette.inkSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  photoErrorBox: {
    marginTop: 10,
    marginBottom: 8,
    backgroundColor: Palette.crimsonSoft,
    borderWidth: 1,
    borderColor: Palette.crimsonBorder,
    borderRadius: Radius.md,
    padding: 10,
  },
  photoErrorText: {
    color: Palette.crimson,
    fontSize: 12,
    fontWeight: '600',
  },
  sectionCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 18,
    marginBottom: 14,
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
  gymName: {
    color: Palette.ink,
    fontWeight: '800',
    fontSize: 16,
  },
  gymCity: {
    color: Palette.inkMuted,
    fontSize: 13,
    marginTop: 3,
  },
  goalText: {
    color: Palette.ink,
    fontWeight: '700',
    fontSize: 15,
  },
  sportsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  sportChip: {
    backgroundColor: Palette.surfaceSubtle,
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  sportChipText: {
    color: Palette.inkSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  bioBox: {
    marginTop: 12,
    paddingLeft: 12,
    paddingVertical: 4,
    borderLeftWidth: 2,
    borderLeftColor: Palette.accent,
  },
  bioText: {
    color: Palette.inkSecondary,
    fontSize: 13,
    lineHeight: 19,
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
  editBtn: {
    marginTop: 14,
    paddingVertical: 10,
    alignItems: 'center',
    backgroundColor: Palette.bg,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
  },
  editBtnText: {
    color: Palette.ink,
    fontWeight: '700',
    fontSize: 13,
  },
  logoutBtn: {
    marginTop: 8,
  },
});
