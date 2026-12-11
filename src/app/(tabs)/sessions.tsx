import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { listUserSessions, updateSessionStatus } from '@/services/sessionService';
import { TrainingSession } from '@/types';
import { SessionCard } from '@/components/SessionCard';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Palette, Radius } from '@/constants/designTokens';
import { formatFirestoreError } from '@/utils/helpers';

export default function SessionsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [tabIndex, setTabIndex] = useState(0);
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const seqRef = useRef(0);
  const updatingRef = useRef<string | null>(null);

  const loadSessions = useCallback(async () => {
    const uid = user?.uid;
    if (!uid) {
      setSessions([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const seq = ++seqRef.current;
    setLoadError(null);
    try {
      const data = await listUserSessions(uid);
      if (seqRef.current !== seq) return;
      setSessions(data);
    } catch (err: any) {
      if (seqRef.current !== seq) return;
      setLoadError(
        formatFirestoreError(err, 'Impossible de charger tes séances.')
      );
    } finally {
      if (seqRef.current === seq) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [user?.uid]);

  useEffect(() => {
    setSessions([]);
    setLoadError(null);
    setFeedback(null);
    setLoading(true);
    loadSessions();
  }, [loadSessions]);

  useFocusEffect(
    useCallback(() => {
      if (user?.uid) {
        loadSessions();
      }
    }, [loadSessions, user?.uid])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadSessions();
  };

  const executeStatusChange = async (
    sessionId: string,
    newStatus: 'cancelled' | 'done'
  ) => {
    if (updatingRef.current === sessionId) return;
    updatingRef.current = sessionId;
    setActionLoadingId(sessionId);
    setFeedback(null);

    try {
      await updateSessionStatus(sessionId, newStatus);
      setFeedback({
        type: 'success',
        text:
          newStatus === 'cancelled'
            ? 'Séance annulée. La relation et la discussion restent ouvertes.'
            : 'Séance marquée comme terminée.',
      });
      await loadSessions();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        text: formatFirestoreError(
          err,
          'Impossible de mettre à jour cette séance.'
        ),
      });
    } finally {
      updatingRef.current = null;
      setActionLoadingId(null);
    }
  };

  const handleCancelSession = (sessionId: string) => {
    const msg =
      'Annuler cette séance ? Elle restera visible dans l’historique et le chat restera ouvert.';
    if (Platform.OS === 'web') {
      if (window.confirm(msg)) {
        executeStatusChange(sessionId, 'cancelled');
      }
      return;
    }

    Alert.alert('Annuler la séance', msg, [
      { text: 'Non', style: 'cancel' },
      {
        text: 'Annuler la séance',
        style: 'destructive',
        onPress: () => executeStatusChange(sessionId, 'cancelled'),
      },
    ]);
  };

  const handleMarkDone = (sessionId: string) => {
    executeStatusChange(sessionId, 'done');
  };

  const upcomingSessions = sessions.filter((s) => s.status === 'planned');
  const pastSessions = sessions.filter((s) => s.status !== 'planned');
  const currentList = tabIndex === 0 ? upcomingSessions : pastSessions;

  return (
    <View style={styles.container}>
      <Header title="Séances" subtitle="Planning d’entraînement" />

      <View style={styles.segmentContainer}>
        <SegmentedControl
          options={[
            `À venir (${upcomingSessions.length})`,
            `Historique (${pastSessions.length})`,
          ]}
          selectedIndex={tabIndex}
          onChange={setTabIndex}
        />
      </View>

      {feedback && (
        <View
          style={[
            styles.banner,
            feedback.type === 'success' ? styles.bannerSuccess : styles.bannerError,
          ]}
        >
          <Text
            style={[
              styles.bannerText,
              feedback.type === 'success'
                ? styles.bannerTextSuccess
                : styles.bannerTextError,
            ]}
          >
            {feedback.text}
          </Text>
        </View>
      )}

      {loading ? (
        <View style={styles.loaderCenter}>
          <ActivityIndicator size="small" color={Palette.accent} />
        </View>
      ) : loadError ? (
        <View style={styles.statePad}>
          <EmptyState
            title="Chargement impossible"
            message={loadError}
            actionTitle="Réessayer"
            onActionPress={loadSessions}
          />
        </View>
      ) : (
        <FlatList
          data={currentList}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Palette.ink}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={tabIndex === 0 ? 'Aucune séance à venir' : 'Historique vide'}
              message={
                tabIndex === 0
                  ? 'Les séances confirmées après acceptation s’affichent ici.'
                  : 'Les séances terminées ou annulées apparaîtront ici.'
              }
              actionTitle="Actualiser"
              onActionPress={loadSessions}
            />
          }
          renderItem={({ item }) => (
            <SessionCard
              session={item}
              loading={actionLoadingId === item.id}
              onOpenChat={() => router.push(`/chat/${item.relationId}` as any)}
              onCancel={
                item.status === 'planned'
                  ? () => handleCancelSession(item.id)
                  : undefined
              }
              onMarkDone={
                item.status === 'planned'
                  ? () => handleMarkDone(item.id)
                  : undefined
              }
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
  segmentContainer: {
    paddingHorizontal: 16,
    backgroundColor: Palette.bg,
    borderBottomWidth: 1,
    borderBottomColor: Palette.border,
  },
  banner: {
    marginHorizontal: 16,
    marginTop: 10,
    padding: 12,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  bannerSuccess: {
    backgroundColor: Palette.forestSoft,
    borderColor: Palette.forestBorder,
  },
  bannerError: {
    backgroundColor: Palette.crimsonSoft,
    borderColor: Palette.crimsonBorder,
  },
  bannerText: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
  },
  bannerTextSuccess: {
    color: Palette.forest,
  },
  bannerTextError: {
    color: Palette.crimson,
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
});
