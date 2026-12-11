import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { fetchGymById, listGymMembers } from '@/services/profileService';
import { Gym, UserProfile } from '@/types';
import { MemberCard } from '@/components/MemberCard';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Palette, Radius } from '@/constants/designTokens';
import { formatFirestoreError } from '@/utils/helpers';

const SPORT_FILTERS = ['Tous', 'Musculation', 'Crossfit', 'Fitness', 'Cardio', 'Course', 'Yoga'];

export default function DiscoverScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();

  const [members, setMembers] = useState<UserProfile[]>([]);
  const [gym, setGym] = useState<Gym | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSport, setSelectedSport] = useState('Tous');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const seqRef = useRef(0);

  const loadData = useCallback(async () => {
    const uid = user?.uid;
    const gymId = profile?.gymId;
    if (!uid || !gymId) {
      setMembers([]);
      setGym(null);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const seq = ++seqRef.current;
    setErrorMessage(null);

    try {
      const [currentGym, membersList] = await Promise.all([
        fetchGymById(gymId),
        listGymMembers(gymId, uid),
      ]);
      if (seqRef.current !== seq) return;
      setGym(currentGym);
      setMembers(membersList);
    } catch (err: any) {
      if (seqRef.current !== seq) return;
      setMembers([]);
      setErrorMessage(
        formatFirestoreError(err, 'Impossible de charger les membres de ta salle.')
      );
    } finally {
      if (seqRef.current === seq) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [profile?.gymId, user?.uid]);

  useEffect(() => {
    setMembers([]);
    setGym(null);
    setErrorMessage(null);
    setLoading(true);
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      if (user?.uid && profile?.gymId) {
        loadData();
      }
    }, [loadData, profile?.gymId, user?.uid])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const filteredMembers = members.filter((m) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      m.displayName.toLowerCase().includes(q) ||
      m.sports.some((s) => s.toLowerCase().includes(q)) ||
      m.goal.toLowerCase().includes(q);

    const matchesSport =
      selectedSport === 'Tous' ||
      m.sports.some((s) => s.toLowerCase() === selectedSport.toLowerCase());

    return matchesQuery && matchesSport;
  });

  return (
    <View style={styles.container}>
      <Header
        title="Découvrir"
        subtitle={gym ? `${gym.name} · ${gym.city}` : 'Membres de ta salle'}
      />

      <View style={styles.filterSection}>
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Rechercher un nom, un sport ou un objectif…"
          placeholderTextColor={Palette.inkMuted}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.sportsScroll}
        >
          {SPORT_FILTERS.map((sport) => {
            const isSelected = selectedSport === sport;
            return (
              <TouchableOpacity
                key={sport}
                style={[styles.filterChip, isSelected && styles.filterChipSelected]}
                onPress={() => setSelectedSport(sport)}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isSelected && styles.filterChipTextSelected,
                  ]}
                >
                  {sport}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loaderCenter}>
          <ActivityIndicator size="small" color={Palette.accent} />
        </View>
      ) : errorMessage ? (
        <View style={styles.statePad}>
          <EmptyState
            title="Chargement impossible"
            message={errorMessage}
            actionTitle="Réessayer"
            onActionPress={loadData}
          />
        </View>
      ) : (
        <FlatList
          data={filteredMembers}
          keyExtractor={(item) => item.uid}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Palette.ink}
            />
          }
          ListHeaderComponent={
            filteredMembers.length > 0 ? (
              <View style={styles.listHeader}>
                <Text style={styles.listHeaderTitle}>
                  {filteredMembers.length}{' '}
                  {filteredMembers.length > 1 ? 'MEMBRES DANS TA SALLE' : 'MEMBRE DANS TA SALLE'}
                </Text>
              </View>
            ) : null
          }
          ListEmptyComponent={
            <EmptyState
              title="Aucun membre affiché"
              message={
                searchQuery.trim() || selectedSport !== 'Tous'
                  ? 'Aucun membre ne correspond à ces filtres.'
                  : 'Personne d’autre n’est encore inscrit dans ta salle.'
              }
              actionTitle="Actualiser"
              onActionPress={loadData}
            />
          }
          renderItem={({ item }) => (
            <MemberCard
              member={item}
              onPress={() => router.push(`/member/${item.uid}` as any)}
              actionTitle="Voir la fiche"
            />
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  filterSection: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
    backgroundColor: Palette.bg,
  },
  searchInput: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    height: 42,
    fontSize: 14,
    color: Palette.ink,
    marginBottom: 10,
  },
  sportsScroll: {
    gap: 6,
    paddingBottom: 2,
  },
  filterChip: {
    backgroundColor: Palette.surface,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  filterChipSelected: {
    backgroundColor: Palette.ink,
    borderColor: Palette.ink,
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: Palette.inkSecondary,
  },
  filterChipTextSelected: {
    color: Palette.white,
    fontWeight: '700',
  },
  loaderCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  statePad: {
    paddingHorizontal: 16,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 28,
    paddingTop: 8,
  },
  listHeader: {
    marginVertical: 6,
  },
  listHeaderTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.inkMuted,
    letterSpacing: 0.8,
  },
});
