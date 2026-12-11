import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import {
  generateMessageId,
  sendChatMessage,
  subscribeToMessages,
  verifyChatAccess,
} from '@/services/chatService';
import { fetchProfile } from '@/services/profileService';
import { ChatMessage, UserProfile } from '@/types';
import { Header } from '@/components/Header';
import { ChatMessageBubble } from '@/components/ChatMessageBubble';
import { EmptyState } from '@/components/EmptyState';
import { Palette, Radius } from '@/constants/designTokens';
import { formatFirestoreError } from '@/utils/helpers';

type AccessState =
  | 'loading'
  | 'authorized'
  | 'not_found'
  | 'permission_denied'
  | 'network_error';

export default function ChatConversationScreen() {
  const { id: chatId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [accessState, setAccessState] = useState<AccessState>('loading');
  const [accessError, setAccessError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [partner, setPartner] = useState<UserProfile | null>(null);
  const [draftText, setDraftText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<string | null>(null);

  const sendingRef = useRef(false);
  const pendingMessageIdRef = useRef<string | null>(null);
  const unsubRef = useRef<(() => void) | null>(null);
  const accessSeqRef = useRef(0);
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const cleanupSubscription = useCallback(() => {
    if (unsubRef.current) {
      unsubRef.current();
      unsubRef.current = null;
    }
  }, []);

  const initializeChat = useCallback(async () => {
    cleanupSubscription();
    setMessages([]);
    setPartner(null);
    setSendError(null);
    setStreamError(null);
    pendingMessageIdRef.current = null;

    const uid = user?.uid;
    if (!chatId || !uid) {
      setAccessState('not_found');
      return;
    }

    const seq = ++accessSeqRef.current;
    setAccessState('loading');
    setAccessError(null);

    const check = await verifyChatAccess(chatId, uid);
    if (accessSeqRef.current !== seq) return;

    if (check.status === 'not_found') {
      setAccessState('not_found');
      return;
    }
    if (check.status === 'permission_denied') {
      setAccessState('permission_denied');
      return;
    }
    if (check.status === 'network_error') {
      setAccessError(check.message);
      setAccessState('network_error');
      return;
    }

    setAccessState('authorized');

    if (check.partnerId) {
      fetchProfile(check.partnerId)
        .then((p) => {
          if (accessSeqRef.current === seq) {
            setPartner(p);
          }
        })
        .catch(() => {
          // Nom générique affiché si le profil est indisponible
        });
    }

    unsubRef.current = subscribeToMessages(
      chatId,
      (chronologicalMessages) => {
        if (accessSeqRef.current !== seq) return;
        setStreamError(null);
        setMessages(chronologicalMessages);
      },
      (err) => {
        if (accessSeqRef.current !== seq) return;
        if (err?.code === 'permission-denied') {
          cleanupSubscription();
          setMessages([]);
          setAccessState('permission_denied');
        } else {
          setStreamError(
            formatFirestoreError(err, 'Connexion temps réel interrompue.')
          );
        }
      }
    );
  }, [chatId, cleanupSubscription, user?.uid]);

  useEffect(() => {
    initializeChat();
    return () => {
      accessSeqRef.current += 1;
      cleanupSubscription();
      setMessages([]);
    };
  }, [initializeChat, cleanupSubscription]);

  const handleSend = async () => {
    if (sendingRef.current || accessState !== 'authorized') return;
    const cleanText = draftText.trim();
    if (!cleanText || !chatId || !user?.uid) return;
    if (cleanText.length > 1000) {
      setSendError('1 000 caractères maximum.');
      return;
    }

    setSendError(null);
    if (!pendingMessageIdRef.current) {
      pendingMessageIdRef.current = generateMessageId(chatId);
    }

    sendingRef.current = true;
    setSending(true);
    try {
      await sendChatMessage(
        chatId,
        user.uid,
        cleanText,
        pendingMessageIdRef.current
      );
      setDraftText('');
      pendingMessageIdRef.current = null;
    } catch (err: any) {
      setSendError(
        formatFirestoreError(
          err,
          'Envoi impossible. Ton brouillon est conservé pour réessayer.'
        )
      );
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/messages' as any);
    }
  };

  if (accessState === 'loading') {
    return (
      <View style={styles.loaderCenter}>
        <ActivityIndicator size="small" color={Palette.accent} />
        <Text style={styles.loadingLabel}>Ouverture de la conversation…</Text>
      </View>
    );
  }

  if (accessState === 'not_found') {
    return (
      <View style={styles.container}>
        <Header title="Conversation introuvable" showBack onBack={handleBack} />
        <View style={styles.statePad}>
          <EmptyState
            title="Conversation inexistante"
            message="Un chat s’ouvre uniquement après acceptation d’une demande de séance."
            actionTitle="Retour aux messages"
            onActionPress={() => router.replace('/(tabs)/messages' as any)}
          />
        </View>
      </View>
    );
  }

  if (accessState === 'permission_denied') {
    return (
      <View style={styles.container}>
        <Header title="Accès refusé" showBack onBack={handleBack} />
        <View style={styles.statePad}>
          <EmptyState
            title="Conversation non autorisée"
            message="Tu ne fais pas partie de cette relation. Firebase bloque la lecture et l’écriture."
            actionTitle="Retour aux messages"
            onActionPress={() => router.replace('/(tabs)/messages' as any)}
          />
        </View>
      </View>
    );
  }

  if (accessState === 'network_error') {
    return (
      <View style={styles.container}>
        <Header title="Erreur réseau" showBack onBack={handleBack} />
        <View style={styles.statePad}>
          <EmptyState
            title="Connexion impossible"
            message={accessError || 'Vérifie ta connexion puis réessaie.'}
            actionTitle="Réessayer"
            onActionPress={initializeChat}
          />
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      style={styles.container}
    >
      <Header
        title={partner?.displayName || 'Partenaire'}
        subtitle="Discussion directe"
        showBack
        onBack={handleBack}
      />

      {streamError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{streamError}</Text>
        </View>
      )}

      {sendError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorBannerText}>{sendError}</Text>
        </View>
      )}

      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        ListEmptyComponent={
          <EmptyState
            title="Aucun message"
            message="Écris un premier message pour convenir du rendez-vous à la salle."
          />
        }
        renderItem={({ item }) => (
          <ChatMessageBubble message={item} isMe={item.senderId === user?.uid} />
        )}
      />

      <View style={styles.inputContainer}>
        <TextInput
          style={styles.input}
          value={draftText}
          onChangeText={(value) => {
            setDraftText(value);
            pendingMessageIdRef.current = null;
          }}
          placeholder="Écrire un message…"
          placeholderTextColor={Palette.inkMuted}
          multiline
          maxLength={1000}
        />
        <TouchableOpacity
          style={[
            styles.sendBtn,
            (!draftText.trim() || sending) && styles.sendBtnDisabled,
          ]}
          onPress={handleSend}
          disabled={!draftText.trim() || sending}
          activeOpacity={0.8}
        >
          {sending ? (
            <ActivityIndicator size="small" color={Palette.white} />
          ) : (
            <Text style={styles.sendIcon}>Envoyer</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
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
    gap: 10,
  },
  loadingLabel: {
    color: Palette.inkMuted,
    fontSize: 13,
  },
  statePad: {
    paddingHorizontal: 16,
  },
  errorBanner: {
    backgroundColor: Palette.crimsonSoft,
    borderBottomWidth: 1,
    borderBottomColor: Palette.crimsonBorder,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  errorBannerText: {
    color: Palette.crimson,
    fontSize: 12,
    fontWeight: '600',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexGrow: 1,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: Palette.surface,
    borderTopWidth: 1,
    borderTopColor: Palette.border,
    gap: 8,
  },
  input: {
    flex: 1,
    backgroundColor: Palette.bg,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: Palette.ink,
    fontSize: 14,
    maxHeight: 100,
  },
  sendBtn: {
    backgroundColor: Palette.accent,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
  sendIcon: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '700',
  },
});
