import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { listUserChats } from '@/services/chatService';
import { listUserRelations } from '@/services/requestService';
import { Chat, Relation } from '@/types';
import { EmptyState } from '@/components/EmptyState';
import { Header } from '@/components/Header';
import { Palette, Radius } from '@/constants/designTokens';
import {
  formatChatTime,
  formatFirestoreError,
  getAvatarBgColor,
} from '@/utils/helpers';

export default function MessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [relations, setRelations] = useState<Relation[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const seqRef = useRef(0);

  const loadData = useCallback(async () => {
    const uid = user?.uid;
    if (!uid) {
      setRelations([]);
      setChats([]);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const seq = ++seqRef.current;
    setLoadError(null);
    try {
      const [rels, chatList] = await Promise.all([
        listUserRelations(uid),
        listUserChats(uid),
      ]);
      if (seqRef.current !== seq) return;
      setRelations(rels);
      setChats(chatList);
    } catch (err: any) {
      if (seqRef.current !== seq) return;
      setLoadError(
        formatFirestoreError(
          err,
          'Impossible de charger tes relations et conversations.'
        )
      );
    } finally {
      if (seqRef.current === seq) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [user?.uid]);

  useEffect(() => {
    setRelations([]);
    setChats([]);
    setLoadError(null);
    setLoading(true);
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      if (user?.uid) {
        loadData();
      }
    }, [loadData, user?.uid])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  return (
    <View style={styles.container}>
      <Header title="Messages" subtitle="Relations et conversations" />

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
            onActionPress={loadData}
          />
        </View>
      ) : (
        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Palette.ink}
            />
          }
          ListHeaderComponent={
            <View>
              <View style={styles.relationsSection}>
                <Text style={styles.sectionTitle}>
                  MES RELATIONS ({relations.length})
                </Text>
                {relations.length === 0 ? (
                  <View style={styles.emptyRelationsBox}>
                    <Text style={styles.emptyRelationsText}>
                      Aucune relation active. Une relation est créée dès qu’une demande est
                      acceptée.
                    </Text>
                  </View>
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.relationsScroll}
                  >
                    {relations.map((rel) => {
                      const partnerName = rel.partner?.displayName || 'Partenaire';
                      const initial = partnerName.charAt(0).toUpperCase();
                      const bg = getAvatarBgColor(rel.partner?.uid || partnerName);
                      return (
                        <View key={rel.id} style={styles.relationCard}>
                          <View style={[styles.relAvatar, { backgroundColor: bg }]}>
                            <Text style={styles.relAvatarText}>{initial}</Text>
                          </View>
                          <Text style={styles.relName} numberOfLines={1}>
                            {partnerName}
                          </Text>
                          <TouchableOpacity
                            style={styles.relChatBtn}
                            onPress={() => router.push(`/chat/${rel.id}` as any)}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.relChatBtnText}>Ouvrir</Text>
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </ScrollView>
                )}
              </View>

              <Text style={styles.sectionTitle}>
                MES CONVERSATIONS ({chats.length})
              </Text>
            </View>
          }
          ListEmptyComponent={
            <EmptyState
              title="Aucune conversation"
              message="Le chat s’ouvre automatiquement après acceptation d’une demande de séance."
              actionTitle="Actualiser"
              onActionPress={loadData}
            />
          }
          renderItem={({ item }) => {
            const partnerName = item.partner?.displayName || 'Partenaire';
            const initial = partnerName.charAt(0).toUpperCase();
            const avatarBg = getAvatarBgColor(item.partner?.uid || partnerName);

            return (
              <TouchableOpacity
                style={styles.chatRow}
                onPress={() => router.push(`/chat/${item.id}` as any)}
                activeOpacity={0.8}
              >
                <View style={[styles.avatar, { backgroundColor: avatarBg }]}>
                  <Text style={styles.avatarText}>{initial}</Text>
                </View>

                <View style={styles.chatContent}>
                  <View style={styles.chatHeader}>
                    <Text style={styles.partnerName}>{partnerName}</Text>
                    <Text style={styles.timeText}>
                      {formatChatTime(item.updatedAt || item.createdAt)}
                    </Text>
                  </View>
                  <Text style={styles.lastMsgText} numberOfLines={1}>
                    {item.lastMessage || 'Aucun message pour le moment'}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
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
    paddingTop: 14,
    paddingBottom: 28,
  },
  relationsSection: {
    marginBottom: 20,
  },
  sectionTitle: {
    color: Palette.inkMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  emptyRelationsBox: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.lg,
    padding: 14,
  },
  emptyRelationsText: {
    color: Palette.inkMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  relationsScroll: {
    gap: 10,
    paddingBottom: 4,
  },
  relationCard: {
    width: 126,
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
  },
  relAvatar: {
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  relAvatarText: {
    color: Palette.white,
    fontWeight: '800',
    fontSize: 16,
  },
  relName: {
    color: Palette.ink,
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  relChatBtn: {
    backgroundColor: Palette.ink,
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: Radius.sm,
    width: '100%',
    alignItems: 'center',
  },
  relChatBtnText: {
    color: Palette.white,
    fontSize: 11,
    fontWeight: '700',
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surface,
    padding: 14,
    borderRadius: Radius.lg,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Palette.border,
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Palette.white,
    fontWeight: '800',
    fontSize: 17,
  },
  chatContent: {
    flex: 1,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  partnerName: {
    color: Palette.ink,
    fontWeight: '800',
    fontSize: 15,
  },
  timeText: {
    color: Palette.inkMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  lastMsgText: {
    color: Palette.inkSecondary,
    fontSize: 13,
  },
});
