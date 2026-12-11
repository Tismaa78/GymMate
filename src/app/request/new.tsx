import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { fetchGymById, fetchProfile } from '@/services/profileService';
import { createTrainingRequest, generateRequestId } from '@/services/requestService';
import { Gym, UserProfile } from '@/types';
import { Header } from '@/components/Header';
import { PrimaryButton } from '@/components/PrimaryButton';
import { EmptyState } from '@/components/EmptyState';
import { Palette, Radius } from '@/constants/designTokens';
import {
  formatFirestoreError,
  formatSlotFull,
  minutesToHHMM,
  PARIS_TIME_ZONE,
  parseTimeToMinutes,
} from '@/utils/helpers';

const ALLOWED_SPORTS = [
  'Musculation',
  'Fitness',
  'Remise en forme',
  'Crossfit',
  'Cardio',
  'Course',
  'Yoga',
];

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDatePlusDays(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return formatYMD(d);
}

function parseYMD(value: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const test = new Date(year, month - 1, day);
  if (
    test.getFullYear() !== year ||
    test.getMonth() !== month - 1 ||
    test.getDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

export default function NewRequestScreen() {
  const { targetUserId } = useLocalSearchParams<{ targetUserId: string }>();
  const router = useRouter();
  const { user, profile } = useAuth();

  const [targetUser, setTargetUser] = useState<UserProfile | null>(null);
  const [gym, setGym] = useState<Gym | null>(null);
  const [loadingUser, setLoadingUser] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedSport, setSelectedSport] = useState<string>('Musculation');
  const [dateText, setDateText] = useState<string>(() => getDatePlusDays(1));
  const [startTimeText, setStartTimeText] = useState<string>('18:00');
  const [endTimeText, setEndTimeText] = useState<string>('19:00');
  const [message, setMessage] = useState<string>('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const submittingRef = useRef(false);
  const pendingRequestIdRef = useRef<string | null>(null);

  const resetPendingId = () => {
    pendingRequestIdRef.current = null;
  };

  const loadTarget = useCallback(async () => {
    if (!targetUserId || !user?.uid) {
      setLoadError('Destinataire manquant.');
      setLoadingUser(false);
      return;
    }
    if (targetUserId === user.uid) {
      setLoadError('Tu ne peux pas t’envoyer une proposition à toi-même.');
      setLoadingUser(false);
      return;
    }

    setLoadingUser(true);
    setLoadError(null);
    try {
      const [memberData, currentGym] = await Promise.all([
        fetchProfile(targetUserId),
        profile?.gymId ? fetchGymById(profile.gymId) : Promise.resolve(null),
      ]);

      if (!memberData) {
        setLoadError('Membre destinataire introuvable.');
        return;
      }
      if (!profile?.gymId || memberData.gymId !== profile.gymId) {
        setLoadError('Ce membre n’appartient pas à ta salle.');
        return;
      }

      setTargetUser(memberData);
      setGym(currentGym);
      if (memberData.sports?.length) {
        setSelectedSport(memberData.sports[0]);
      }
    } catch (err: any) {
      setLoadError(
        formatFirestoreError(err, 'Impossible de lire le profil du destinataire.')
      );
    } finally {
      setLoadingUser(false);
    }
  }, [profile?.gymId, targetUserId, user?.uid]);

  useEffect(() => {
    loadTarget();
  }, [loadTarget]);

  const computeDates = (): { startsAt: Date; endsAt: Date } | null => {
    const parsedDate = parseYMD(dateText);
    const startMins = parseTimeToMinutes(startTimeText);
    const endMins = parseTimeToMinutes(endTimeText);
    if (!parsedDate || startMins === null || endMins === null) return null;

    const startsAt = new Date(
      parsedDate.year,
      parsedDate.month - 1,
      parsedDate.day,
      Math.floor(startMins / 60),
      startMins % 60,
      0,
      0
    );
    const endsAt = new Date(
      parsedDate.year,
      parsedDate.month - 1,
      parsedDate.day,
      Math.floor(endMins / 60),
      endMins % 60,
      0,
      0
    );

    return { startsAt, endsAt };
  };

  const nudgeTime = (which: 'start' | 'end', deltaMinutes: number) => {
    resetPendingId();
    if (which === 'start') {
      const cur = parseTimeToMinutes(startTimeText) ?? 1080;
      const next = Math.max(0, Math.min(1425, cur + deltaMinutes));
      setStartTimeText(minutesToHHMM(next));
    } else {
      const cur = parseTimeToMinutes(endTimeText) ?? 1140;
      const next = Math.max(15, Math.min(1440, cur + deltaMinutes));
      setEndTimeText(minutesToHHMM(next));
    }
  };

  const handleSendRequest = async () => {
    if (submittingRef.current) return;
    setErrorMessage(null);
    setInfoMessage(null);

    if (!user?.uid || !profile?.gymId || !targetUserId) {
      setErrorMessage('Session ou destinataire invalide.');
      return;
    }
    if (!selectedSport || !ALLOWED_SPORTS.includes(selectedSport)) {
      setErrorMessage('Choisis un sport autorisé.');
      return;
    }

    const dates = computeDates();
    if (!dates) {
      setErrorMessage('Vérifie le format de la date (AAAA-MM-JJ) et des heures (HH:MM).');
      return;
    }
    if (dates.startsAt.getTime() <= Date.now()) {
      setErrorMessage('Le créneau doit être dans le futur.');
      return;
    }
    if (dates.endsAt.getTime() <= dates.startsAt.getTime()) {
      setErrorMessage('L’heure de fin doit être après l’heure de début.');
      return;
    }

    const cleanMessage = message.trim();
    if (cleanMessage.length > 500) {
      setErrorMessage('Le message ne doit pas dépasser 500 caractères.');
      return;
    }

    if (!pendingRequestIdRef.current) {
      pendingRequestIdRef.current = generateRequestId();
    }

    submittingRef.current = true;
    setSubmitting(true);
    try {
      const result = await createTrainingRequest({
        requestId: pendingRequestIdRef.current,
        senderId: user.uid,
        receiverId: targetUserId,
        sport: selectedSport,
        startsAt: dates.startsAt,
        endsAt: dates.endsAt,
        message: cleanMessage,
      });

      pendingRequestIdRef.current = null;
      if (result.alreadyExisted) {
        setInfoMessage('Cette demande existe déjà. Redirection vers Envoyées…');
      }
      router.replace({
        pathname: '/(tabs)/requests',
        params: { tab: 'sent' },
      } as any);
    } catch (err: any) {
      setErrorMessage(
        formatFirestoreError(
          err,
          'Envoi impossible. Tu peux réessayer sans risque de doublon.'
        )
      );
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)' as any);
    }
  };

  if (loadingUser) {
    return (
      <View style={styles.loaderCenter}>
        <ActivityIndicator size="small" color={Palette.accent} />
      </View>
    );
  }

  if (loadError || !targetUser) {
    return (
      <View style={styles.container}>
        <Header title="Proposer une séance" showBack onBack={handleBack} />
        <View style={styles.statePad}>
          <EmptyState
            title="Proposition impossible"
            message={loadError || 'Destinataire inaccessible.'}
            actionTitle="Retour à Découvrir"
            onActionPress={() => router.replace('/(tabs)' as any)}
          />
        </View>
      </View>
    );
  }

  const sportChoices = Array.from(
    new Set([...(targetUser.sports || []), ...ALLOWED_SPORTS])
  ).filter((s) => ALLOWED_SPORTS.includes(s));

  const previewDates = computeDates();

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <Header
        title="Proposer une séance"
        subtitle={`Avec ${targetUser.displayName}`}
        showBack
        onBack={handleBack}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {errorMessage && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        )}

        {infoMessage && (
          <View style={styles.infoBox}>
            <Text style={styles.infoText}>{infoMessage}</Text>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>ACTIVITÉ</Text>
            <View style={styles.wrapContainer}>
              {sportChoices.map((sport) => {
                const selected = selectedSport === sport;
                return (
                  <TouchableOpacity
                    key={sport}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => {
                      resetPendingId();
                      setSelectedSport(sport);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {sport}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>DATE (AAAA-MM-JJ)</Text>
            <View style={styles.quickDaysRow}>
              {[
                { offset: 1, label: 'Demain' },
                { offset: 2, label: '+2 j' },
                { offset: 3, label: '+3 j' },
                { offset: 7, label: '+7 j' },
              ].map((opt) => {
                const targetYmd = getDatePlusDays(opt.offset);
                const selected = dateText === targetYmd;
                return (
                  <TouchableOpacity
                    key={opt.offset}
                    style={[styles.dayChip, selected && styles.dayChipSelected]}
                    onPress={() => {
                      resetPendingId();
                      setDateText(targetYmd);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[styles.dayChipText, selected && styles.dayChipTextSelected]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TextInput
              style={styles.input}
              value={dateText}
              onChangeText={(v) => {
                resetPendingId();
                setDateText(v);
              }}
              placeholder="2026-12-15"
              placeholderTextColor={Palette.inkMuted}
              maxLength={10}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>HORAIRES (HH:MM)</Text>
            <View style={styles.timeRow}>
              <View style={styles.timeCol}>
                <Text style={styles.timeLabel}>Début</Text>
                <View style={styles.stepperRow}>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => nudgeTime('start', -15)}
                  >
                    <Text style={styles.stepBtnText}>−15m</Text>
                  </TouchableOpacity>
                  <TextInput
                    style={styles.timeInput}
                    value={startTimeText}
                    onChangeText={(v) => {
                      resetPendingId();
                      setStartTimeText(v);
                    }}
                    placeholder="18:00"
                    placeholderTextColor={Palette.inkMuted}
                    maxLength={5}
                  />
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => nudgeTime('start', 15)}
                  >
                    <Text style={styles.stepBtnText}>+15m</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.timeCol}>
                <Text style={styles.timeLabel}>Fin</Text>
                <View style={styles.stepperRow}>
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => nudgeTime('end', -15)}
                  >
                    <Text style={styles.stepBtnText}>−15m</Text>
                  </TouchableOpacity>
                  <TextInput
                    style={styles.timeInput}
                    value={endTimeText}
                    onChangeText={(v) => {
                      resetPendingId();
                      setEndTimeText(v);
                    }}
                    placeholder="19:00"
                    placeholderTextColor={Palette.inkMuted}
                    maxLength={5}
                  />
                  <TouchableOpacity
                    style={styles.stepBtn}
                    onPress={() => nudgeTime('end', 15)}
                  >
                    <Text style={styles.stepBtnText}>+15m</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </View>

          <View style={styles.previewBox}>
            <Text style={styles.previewTitle}>RÉCAPITULATIF</Text>
            <Text style={styles.previewText}>
              {previewDates
                ? formatSlotFull(previewDates.startsAt, previewDates.endsAt)
                : 'Date ou horaire invalide'}
            </Text>
            <Text style={styles.previewSubtext}>
              {gym?.name || profile?.gymId} · {PARIS_TIME_ZONE}
            </Text>
          </View>

          <View style={styles.fieldLast}>
            <Text style={styles.label}>
              MESSAGE ({message.trim().length}/500 — FACULTATIF)
            </Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={message}
              onChangeText={(v) => {
                resetPendingId();
                setMessage(v);
              }}
              placeholder="Ex. Séance haut du corps demain à 18h30 ?"
              placeholderTextColor={Palette.inkMuted}
              multiline
              numberOfLines={3}
              maxLength={500}
            />
          </View>
        </View>

        <PrimaryButton
          title="Envoyer la demande"
          variant="accent"
          onPress={handleSendRequest}
          loading={submitting}
          disabled={submitting}
          style={styles.submitBtn}
        />
      </ScrollView>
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
  },
  statePad: {
    paddingHorizontal: 16,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 18,
  },
  errorBox: {
    backgroundColor: Palette.crimsonSoft,
    borderWidth: 1,
    borderColor: Palette.crimsonBorder,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    color: Palette.crimson,
    fontSize: 13,
    fontWeight: '600',
  },
  infoBox: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 14,
  },
  infoText: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '600',
  },
  field: {
    marginBottom: 18,
  },
  fieldLast: {
    marginBottom: 0,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.inkMuted,
    marginBottom: 7,
    letterSpacing: 0.6,
  },
  wrapContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  chip: {
    backgroundColor: Palette.bg,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  chipSelected: {
    backgroundColor: Palette.ink,
    borderColor: Palette.ink,
  },
  chipText: {
    color: Palette.inkSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextSelected: {
    color: Palette.white,
    fontWeight: '700',
  },
  quickDaysRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 8,
  },
  dayChip: {
    flex: 1,
    backgroundColor: Palette.bg,
    paddingVertical: 9,
    borderRadius: Radius.sm,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Palette.border,
  },
  dayChipSelected: {
    backgroundColor: Palette.forestSoft,
    borderColor: Palette.forest,
  },
  dayChipText: {
    color: Palette.inkSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  dayChipTextSelected: {
    color: Palette.forest,
    fontWeight: '700',
  },
  timeRow: {
    gap: 8,
  },
  timeCol: {
    backgroundColor: Palette.bg,
    padding: 10,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  timeLabel: {
    color: Palette.ink,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 6,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.borderStrong,
    borderRadius: Radius.sm,
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  stepBtnText: {
    color: Palette.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  timeInput: {
    flex: 1,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.sm,
    paddingVertical: 7,
    textAlign: 'center',
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  previewBox: {
    backgroundColor: Palette.bg,
    borderRadius: Radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: Palette.border,
    marginBottom: 18,
  },
  previewTitle: {
    color: Palette.inkMuted,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  previewText: {
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '800',
    marginTop: 4,
  },
  previewSubtext: {
    color: Palette.inkMuted,
    fontSize: 12,
    marginTop: 2,
  },
  input: {
    backgroundColor: Palette.bg,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: Palette.ink,
    fontSize: 14,
  },
  textArea: {
    height: 82,
    textAlignVertical: 'top',
  },
  submitBtn: {
    marginTop: 14,
  },
});
