import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { useAuth } from '@/contexts/AuthContext';
import { fetchGyms } from '@/services/profileService';
import { Gym } from '@/types';
import { PrimaryButton } from '@/components/PrimaryButton';
import { EmptyState } from '@/components/EmptyState';
import { Palette, Radius } from '@/constants/designTokens';
import { formatFirestoreError, km } from '@/utils/helpers';

interface CoordsState {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
}

export default function SelectGymScreen() {
  const router = useRouter();
  const { selectGym } = useAuth();

  const [gyms, setGyms] = useState<Gym[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGymId, setSelectedGymId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const [position, setPosition] = useState<CoordsState | null>(null);
  const [locLoading, setLocLoading] = useState(false);
  const [locInfo, setLocInfo] = useState<string | null>(null);

  const loadGyms = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchGyms();
      setGyms(data);
    } catch (err: any) {
      setLoadError(
        formatFirestoreError(err, 'Impossible de charger le catalogue des salles.')
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGyms();
  }, [loadGyms]);

  const handleUseLocation = async () => {
    setLocLoading(true);
    setLocInfo(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setLocInfo('Permission refusée. Recherche ta salle par nom ou par ville.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setPosition(pos.coords);
      setLocInfo('Classement indicatif à vol d’oiseau.');
    } catch {
      setLocInfo('Position indisponible. Recherche ta salle par ville.');
    } finally {
      setLocLoading(false);
    }
  };

  const sortedGyms: Gym[] = position
    ? gyms
        .map((g) => ({
          ...g,
          distance:
            typeof g.latitude === 'number' && typeof g.longitude === 'number'
              ? km(position.latitude, position.longitude, g.latitude, g.longitude)
              : undefined,
        }))
        .sort(
          (a, b) =>
            (a.distance ?? Number.MAX_SAFE_INTEGER) -
            (b.distance ?? Number.MAX_SAFE_INTEGER)
        )
    : gyms;

  const filteredGyms = sortedGyms.filter(
    (g) =>
      g.name.toLowerCase().includes(searchQuery.trim().toLowerCase()) ||
      g.city.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const handleConfirm = async () => {
    if (!selectedGymId || submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await selectGym(selectedGymId);
      router.replace('/(tabs)' as any);
    } catch (err: any) {
      setSubmitError(
        formatFirestoreError(err, 'Erreur lors de l’attribution de la salle.')
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.stepTitle}>ÉTAPE 2 SUR 2</Text>
        <Text style={styles.mainTitle}>Choisis ta salle</Text>
        <Text style={styles.subtitle}>
          Tu verras uniquement les membres inscrits dans cette salle.
        </Text>
      </View>

      <View style={styles.searchBox}>
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Rechercher par nom ou ville (Guyancourt, Paris…)"
          placeholderTextColor={Palette.inkMuted}
        />

        <TouchableOpacity
          style={[styles.locBtn, locLoading && styles.locBtnDisabled]}
          onPress={handleUseLocation}
          disabled={locLoading}
          activeOpacity={0.8}
        >
          {locLoading ? (
            <ActivityIndicator size="small" color={Palette.ink} />
          ) : (
            <Text style={styles.locBtnText}>Utiliser ma position</Text>
          )}
        </TouchableOpacity>
      </View>

      {locInfo && (
        <View style={styles.infoBox}>
          <Text style={styles.infoText}>{locInfo}</Text>
        </View>
      )}

      {submitError && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{submitError}</Text>
        </View>
      )}

      {loading ? (
        <View style={styles.loaderCenter}>
          <ActivityIndicator size="small" color={Palette.accent} />
        </View>
      ) : loadError ? (
        <View style={styles.stateWrapper}>
          <EmptyState
            title="Impossible de charger les salles"
            message={loadError}
            actionTitle="Réessayer"
            onActionPress={loadGyms}
          />
        </View>
      ) : (
        <FlatList
          data={filteredGyms}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              title="Aucune salle trouvée"
              message={
                searchQuery.trim()
                  ? 'Aucune salle ne correspond à cette recherche.'
                  : 'Aucune salle disponible dans le catalogue Firestore.'
              }
              actionTitle="Actualiser"
              onActionPress={loadGyms}
            />
          }
          renderItem={({ item }) => {
            const isSelected = selectedGymId === item.id;
            const hasDistance = typeof item.distance === 'number';
            return (
              <TouchableOpacity
                style={[styles.gymCard, isSelected && styles.gymCardSelected]}
                onPress={() => setSelectedGymId(item.id)}
                activeOpacity={0.82}
              >
                <View style={styles.radioRow}>
                  <View
                    style={[
                      styles.radioCircle,
                      isSelected && styles.radioCircleSelected,
                    ]}
                  >
                    {isSelected && <View style={styles.radioInner} />}
                  </View>
                  <View style={styles.gymInfo}>
                    <Text style={styles.gymName}>{item.name}</Text>
                    <Text style={styles.gymCity}>{item.city}</Text>
                    <Text style={styles.gymAddress}>{item.address}</Text>
                    {hasDistance && (
                      <Text style={styles.distanceText}>
                        {item.distance! < 0.05
                          ? '0 km'
                          : `${item.distance!.toFixed(1)} km`}{' '}
                        à vol d’oiseau
                      </Text>
                    )}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}

      <View style={styles.footer}>
        <PrimaryButton
          title="Confirmer ma salle"
          variant="accent"
          onPress={handleConfirm}
          disabled={!selectedGymId || submitting || loading}
          loading={submitting}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.bg,
    paddingTop: 20,
  },
  header: {
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  stepTitle: {
    color: Palette.accent,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  mainTitle: {
    color: Palette.ink,
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: -0.7,
    marginTop: 4,
  },
  subtitle: {
    color: Palette.inkMuted,
    fontSize: 13,
    marginTop: 4,
    lineHeight: 19,
  },
  searchBox: {
    paddingHorizontal: 20,
    marginBottom: 10,
    gap: 8,
  },
  searchInput: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Palette.ink,
    fontSize: 14,
  },
  locBtn: {
    backgroundColor: Palette.surfaceMuted,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingVertical: 10,
    alignItems: 'center',
  },
  locBtnDisabled: {
    opacity: 0.6,
  },
  locBtnText: {
    color: Palette.ink,
    fontWeight: '700',
    fontSize: 13,
  },
  infoBox: {
    marginHorizontal: 20,
    marginBottom: 8,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    padding: 10,
  },
  infoText: {
    color: Palette.inkSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  errorBox: {
    marginHorizontal: 20,
    backgroundColor: Palette.crimsonSoft,
    borderWidth: 1,
    borderColor: Palette.crimsonBorder,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 10,
  },
  errorText: {
    color: Palette.crimson,
    fontSize: 13,
    fontWeight: '600',
  },
  loaderCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stateWrapper: {
    paddingHorizontal: 20,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 104,
  },
  gymCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 16,
    marginBottom: 10,
    borderWidth: 1.5,
    borderColor: Palette.border,
  },
  gymCardSelected: {
    borderColor: Palette.accent,
    backgroundColor: Palette.accentSoft,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: Palette.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  radioCircleSelected: {
    borderColor: Palette.accent,
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: Palette.accent,
  },
  gymInfo: {
    flex: 1,
  },
  gymName: {
    color: Palette.ink,
    fontWeight: '800',
    fontSize: 15,
  },
  gymCity: {
    color: Palette.accentDark,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  gymAddress: {
    color: Palette.inkMuted,
    fontSize: 12,
    marginTop: 2,
  },
  distanceText: {
    color: Palette.forest,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 6,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: Palette.bg,
    padding: 16,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
  },
});
