import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import {
  listReceivedRequests,
  listSentRequests,
  respondToTrainingRequest,
} from '@/services/requestService';
import { TrainingRequest } from '@/types';
import { RequestCard } from '@/components/RequestCard';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { SegmentedControl } from '@/components/SegmentedControl';
import { Palette, Radius } from '@/constants/designTokens';
import { formatFirestoreError, getPairId } from '@/utils/helpers';

export default function RequestsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const { user } = useAuth();

  const [tabIndex, setTabIndex] = useState(params.tab === 'sent' ? 1 : 0);
  const [receivedRequests, setReceivedRequests] = useState<TrainingRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<TrainingRequest[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const seqRef = useRef(0);
  const respondingRef = useRef<string | null>(null);

  useEffect(() => {
    if (params.tab === 'sent') {
      setTabIndex(1);
    } else if (params.tab === 'received') {
      setTabIndex(0);
    }
  }, [params.tab]);

  const loadRequests = useCallback(async () => {
    const uid = user?.uid;
    if (!uid) {
      setReceivedRequests([]);
      setSentRequests([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const seq = ++seqRef.current;
    setLoadError(null);
    try {
      const [received, sent] = await Promise.all([
        listReceivedRequests(uid),
        listSentRequests(uid),
      ]);
      if (seqRef.current !== seq) return;
      setReceivedRequests(received);
      setSentRequests(sent);
    } catch (err: any) {
      if (seqRef.current !== seq) return;
      setLoadError(
        formatFirestoreError(err, 'Impossible de charger les demandes.')
      );
    } finally {
      if (seqRef.current === seq) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [user?.uid]);

  useEffect(() => {
    setReceivedRequests([]);
    setSentRequests([]);
    setFeedbackBanner(null);
    setLoadError(null);
    setLoading(true);
    loadRequests();
  }, [loadRequests]);

  useFocusEffect(
    useCallback(() => {
      if (user?.uid) {
        loadRequests();
      }
    }, [loadRequests, user?.uid])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadRequests();
  };

  const handleRespond = async (requestId: string, status: 'accepted' | 'rejected') => {
    if (!user?.uid || respondingRef.current === requestId) return;
    respondingRef.current = requestId;
    setActionLoadingId(requestId);
    setFeedbackBanner(null);

    try {
      const res = await respondToTrainingRequest(requestId, status, user.uid);
      if (res.outcome === 'already_processed') {
        setFeedbackBanner({
          type: 'info',
          text: 'Demande déjà traitée. Aucune séance en double n’a été créée.',
        });
      } else if (res.outcome === 'accepted') {
        setFeedbackBanner({
          type: 'success',
          text: 'Demande acceptée. La séance est planifiée et la discussion est ouverte.',
        });
      } else {
        setFeedbackBanner({
          type: 'info',
          text: 'Demande refusée.',
        });
      }
      await loadRequests();
    } catch (err: any) {
      setFeedbackBanner({
        type: 'error',
        text: formatFirestoreError(
          err,
          'Impossible de traiter cette demande. Réessaie.'
        ),
      });
    } finally {
      respondingRef.current = null;
      setActionLoadingId(null);
    }
  };

  const handleOpenExistingChat = (item: TrainingRequest) => {
    if (item.status !== 'accepted') return;
    const pairId = getPairId(item.senderId, item.receiverId);
    if (pairId) {
      router.push(`/chat/${pairId}` as any);
    }
  };

  const handleProposeNewSlot = (item: TrainingRequest) => {
    if (!user?.uid) return;
    const otherUid = item.senderId === user.uid ? item.receiverId : item.senderId;
    router.push({
      pathname: '/request/new',
      params: { targetUserId: otherUid },
    } as any);
  };

  const currentList = tabIndex === 0 ? receivedRequests : sentRequests;

  return (
    <View style={styles.container}>
      <Header title="Demandes" subtitle="Propositions d’entraînement" />

      <View style={styles.segmentContainer}>
        <SegmentedControl
          options={[
            `Reçues (${receivedRequests.length})`,
            `Envoyées (${sentRequests.length})`,
          ]}
          selectedIndex={tabIndex}
          onChange={setTabIndex}
        />
      </View>

      {feedbackBanner && (
        <View
          style={[
            styles.banner,
            feedbackBanner.type === 'success' && styles.bannerSuccess,
            feedbackBanner.type === 'error' && styles.bannerError,
            feedbackBanner.type === 'info' && styles.bannerInfo,
          ]}
        >
          <Text
            style={[
              styles.bannerText,
              feedbackBanner.type === 'success' && styles.bannerTextSuccess,
              feedbackBanner.type === 'error' && styles.bannerTextError,
              feedbackBanner.type === 'info' && styles.bannerTextInfo,
            ]}
          >
            {feedbackBanner.text}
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
            onActionPress={loadRequests}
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
              title={tabIndex === 0 ? 'Aucune demande reçue' : 'Aucune demande envoyée'}
              message={
                tabIndex === 0
                  ? 'Les propositions envoyées par les membres de ta salle apparaîtront ici.'
                  : 'Ouvre la fiche d’un membre dans Découvrir pour proposer une séance.'
              }
              actionTitle="Actualiser"
              onActionPress={loadRequests}
            />
          }
          renderItem={({ item }) => (
            <RequestCard
              request={item}
              isReceived={tabIndex === 0}
              loading={actionLoadingId === item.id}
              onAccept={
                tabIndex === 0 ? () => handleRespond(item.id, 'accepted') : undefined
              }
              onReject={
                tabIndex === 0 ? () => handleRespond(item.id, 'rejected') : undefined
              }
              onOpenChat={
                item.status === 'accepted'
                  ? () => handleOpenExistingChat(item)
                  : undefined
              }
              onProposeNewSlot={() => handleProposeNewSlot(item)}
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
  bannerInfo: {
    backgroundColor: Palette.surface,
    borderColor: Palette.borderStrong,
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
  bannerTextInfo: {
    color: Palette.ink,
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
