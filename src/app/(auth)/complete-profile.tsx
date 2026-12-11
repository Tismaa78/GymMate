import React, { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { PrimaryButton } from '@/components/PrimaryButton';
import { AvailabilitySlot, LevelType } from '@/types';
import { Palette, Radius } from '@/constants/designTokens';
import {
  formatFirestoreError,
  getDayLabel,
  isValidSlot,
  minutesToHHMM,
  parseTimeToMinutes,
} from '@/utils/helpers';

const AVAILABLE_SPORTS = [
  'Musculation',
  'Fitness',
  'Remise en forme',
  'Crossfit',
  'Cardio',
  'Course',
  'Yoga',
];

interface EditableSlot {
  day: number;
  startText: string;
  endText: string;
}

function toEditableSlots(slots?: AvailabilitySlot[]): EditableSlot[] {
  if (slots && slots.length > 0) {
    return slots
      .slice()
      .sort((a, b) => a.day - b.day)
      .map((s) => ({
        day: s.day,
        startText: minutesToHHMM(s.startMinutes),
        endText: minutesToHHMM(s.endMinutes),
      }));
  }
  return [
    { day: 1, startText: '18:00', endText: '20:00' },
    { day: 3, startText: '18:00', endText: '20:00' },
  ];
}

export default function CompleteProfileScreen() {
  const router = useRouter();
  const { profile, updateProfileData } = useAuth();
  const isEditingExisting = Boolean(profile?.gymId);

  const [displayName, setDisplayName] = useState(profile?.displayName || '');
  const [city, setCity] = useState(profile?.city || '');
  const [level, setLevel] = useState<LevelType>(profile?.level || 'beginner');
  const [goal, setGoal] = useState(profile?.goal || '');
  const [sports, setSports] = useState<string[]>(
    profile?.sports?.length ? profile.sports : ['Musculation']
  );
  const [bio, setBio] = useState(profile?.bio || '');
  const [editableSlots, setEditableSlots] = useState<EditableSlot[]>(() =>
    toEditableSlots(profile?.availability)
  );

  const [loading, setLoading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!profile) return;
    setDisplayName(profile.displayName || '');
    setCity(profile.city || '');
    setLevel(profile.level || 'beginner');
    setGoal(profile.goal || '');
    setSports(profile.sports?.length ? profile.sports : ['Musculation']);
    setBio(profile.bio || '');
    setEditableSlots(toEditableSlots(profile.availability));
  }, [profile?.uid, profile?.updatedAt]);

  const toggleSport = (sportName: string) => {
    setFieldErrors((prev) => ({ ...prev, sports: '' }));
    if (sports.includes(sportName)) {
      setSports(sports.filter((s) => s !== sportName));
    } else {
      setSports([...sports, sportName]);
    }
  };

  const toggleDayAvailability = (dayNum: number) => {
    setFieldErrors((prev) => ({ ...prev, availability: '' }));
    const exists = editableSlots.some((s) => s.day === dayNum);
    if (exists) {
      setEditableSlots(editableSlots.filter((s) => s.day !== dayNum));
    } else {
      setEditableSlots(
        [...editableSlots, { day: dayNum, startText: '18:00', endText: '20:00' }].sort(
          (a, b) => a.day - b.day
        )
      );
    }
  };

  const updateSlotField = (
    dayNum: number,
    field: 'startText' | 'endText',
    value: string
  ) => {
    setFieldErrors((prev) => ({ ...prev, availability: '' }));
    setEditableSlots((prev) =>
      prev.map((slot) => (slot.day === dayNum ? { ...slot, [field]: value } : slot))
    );
  };

  const nudgeSlotMinutes = (
    dayNum: number,
    field: 'startText' | 'endText',
    deltaMinutes: number
  ) => {
    setFieldErrors((prev) => ({ ...prev, availability: '' }));
    setEditableSlots((prev) =>
      prev.map((slot) => {
        if (slot.day !== dayNum) return slot;
        const current =
          parseTimeToMinutes(slot[field]) ?? (field === 'startText' ? 1080 : 1200);
        const next = Math.max(0, Math.min(1440, current + deltaMinutes));
        return { ...slot, [field]: minutesToHHMM(next) };
      })
    );
  };

  const handleSaveProfile = async () => {
    if (submittingRef.current) return;
    setGlobalError(null);

    const nextErrors: Record<string, string> = {};
    const cleanName = displayName.trim();
    const cleanCity = city.trim();
    const cleanGoal = goal.trim();
    const cleanBio = bio.trim();

    if (cleanName.length < 2 || cleanName.length > 40) {
      nextErrors.displayName = 'Entre 2 et 40 caractères requis.';
    }
    if (cleanCity.length < 2 || cleanCity.length > 60) {
      nextErrors.city = 'Entre 2 et 60 caractères requis.';
    }
    if (!cleanGoal || cleanGoal.length > 120) {
      nextErrors.goal = 'Précise ton objectif (1 à 120 caractères).';
    }
    if (sports.length === 0) {
      nextErrors.sports = 'Choisis au moins une activité.';
    }
    if (cleanBio.length > 280) {
      nextErrors.bio = '280 caractères maximum.';
    }

    const parsedAvailability: AvailabilitySlot[] = [];
    if (editableSlots.length === 0) {
      nextErrors.availability = 'Ajoute au moins un créneau de disponibilité.';
    } else {
      for (const slot of editableSlots) {
        const startMinutes = parseTimeToMinutes(slot.startText);
        const endMinutes = parseTimeToMinutes(slot.endText);
        if (startMinutes === null || endMinutes === null) {
          nextErrors.availability = `Horaire invalide pour ${getDayLabel(
            slot.day
          )} (format HH:MM).`;
          break;
        }
        const candidate: AvailabilitySlot = {
          day: slot.day,
          startMinutes,
          endMinutes,
        };
        if (!isValidSlot(candidate)) {
          nextErrors.availability = `Pour ${getDayLabel(
            slot.day
          )}, l’heure de fin doit être après l’heure de début.`;
          break;
        }
        parsedAvailability.push(candidate);
      }
    }

    setFieldErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setGlobalError('Corrige les champs indiqués ci-dessous.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      await updateProfileData({
        displayName: cleanName,
        city: cleanCity,
        level,
        goal: cleanGoal,
        sports,
        availability: parsedAvailability,
        bio: cleanBio,
      });

      if (isEditingExisting) {
        router.replace('/(tabs)/profile' as any);
      } else {
        router.replace('/(auth)/select-gym' as any);
      }
    } catch (err: any) {
      setGlobalError(
        formatFirestoreError(err, 'Impossible d’enregistrer le profil.')
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={styles.container}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          {isEditingExisting && (
            <TouchableOpacity
              style={styles.backBtn}
              onPress={() => router.replace('/(tabs)/profile' as any)}
            >
              <Text style={styles.backBtnText}>← Retour au profil</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.stepTitle}>
            {isEditingExisting ? 'MODIFIER LE PROFIL' : 'ÉTAPE 1 SUR 2'}
          </Text>
          <Text style={styles.mainTitle}>Profil sportif</Text>
          <Text style={styles.subtitle}>
            Ces informations sont visibles par les membres de ta salle.
          </Text>
        </View>

        {globalError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{globalError}</Text>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.field}>
            <Text style={styles.label}>NOM AFFICHÉ</Text>
            <TextInput
              style={[styles.input, fieldErrors.displayName && styles.inputError]}
              value={displayName}
              onChangeText={(v) => {
                setDisplayName(v);
                setFieldErrors((p) => ({ ...p, displayName: '' }));
              }}
              placeholder="Lina"
              placeholderTextColor={Palette.inkMuted}
              maxLength={40}
            />
            {fieldErrors.displayName ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.displayName}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>VILLE</Text>
            <TextInput
              style={[styles.input, fieldErrors.city && styles.inputError]}
              value={city}
              onChangeText={(v) => {
                setCity(v);
                setFieldErrors((p) => ({ ...p, city: '' }));
              }}
              placeholder="Guyancourt"
              placeholderTextColor={Palette.inkMuted}
              maxLength={60}
            />
            {fieldErrors.city ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.city}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>NIVEAU</Text>
            <View style={styles.rowBtn}>
              {[
                { id: 'beginner', label: 'Débutant' },
                { id: 'intermediate', label: 'Intermédiaire' },
                { id: 'advanced', label: 'Avancé' },
              ].map((opt) => {
                const selected = level === opt.id;
                return (
                  <TouchableOpacity
                    key={opt.id}
                    style={[styles.chip, selected && styles.chipSelected]}
                    onPress={() => setLevel(opt.id as LevelType)}
                  >
                    <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>OBJECTIF PRINCIPAL</Text>
            <TextInput
              style={[styles.input, fieldErrors.goal && styles.inputError]}
              value={goal}
              onChangeText={(v) => {
                setGoal(v);
                setFieldErrors((p) => ({ ...p, goal: '' }));
              }}
              placeholder="Remise en forme, régularité, prise de force…"
              placeholderTextColor={Palette.inkMuted}
              maxLength={120}
            />
            {fieldErrors.goal ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.goal}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>ACTIVITÉS</Text>
            <View style={styles.wrapContainer}>
              {AVAILABLE_SPORTS.map((sport) => {
                const selected = sports.includes(sport);
                return (
                  <TouchableOpacity
                    key={sport}
                    style={[styles.sportTag, selected && styles.sportTagSelected]}
                    onPress={() => toggleSport(sport)}
                  >
                    <Text
                      style={[
                        styles.sportTagText,
                        selected && styles.sportTagTextSelected,
                      ]}
                    >
                      {sport}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {fieldErrors.sports ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.sports}</Text>
            ) : null}
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>DISPONIBILITÉS (JOURS ET HORAIRES)</Text>
            <View style={styles.wrapContainer}>
              {[1, 2, 3, 4, 5, 6, 7].map((dayNum) => {
                const isSelected = editableSlots.some((a) => a.day === dayNum);
                return (
                  <TouchableOpacity
                    key={dayNum}
                    style={[styles.dayChip, isSelected && styles.dayChipSelected]}
                    onPress={() => toggleDayAvailability(dayNum)}
                  >
                    <Text
                      style={[
                        styles.dayChipText,
                        isSelected && styles.dayChipTextSelected,
                      ]}
                    >
                      {getDayLabel(dayNum)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {editableSlots.length > 0 && (
              <View style={styles.slotsEditorList}>
                {editableSlots.map((slot) => (
                  <View key={slot.day} style={styles.slotEditorRow}>
                    <Text style={styles.slotEditorDay}>{getDayLabel(slot.day)}</Text>
                    <View style={styles.slotInputsGroup}>
                      <View style={styles.timeStepper}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => nudgeSlotMinutes(slot.day, 'startText', -30)}
                        >
                          <Text style={styles.stepBtnText}>−</Text>
                        </TouchableOpacity>
                        <TextInput
                          style={styles.timeInput}
                          value={slot.startText}
                          onChangeText={(v) => updateSlotField(slot.day, 'startText', v)}
                          placeholder="18:00"
                          placeholderTextColor={Palette.inkMuted}
                          maxLength={5}
                        />
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => nudgeSlotMinutes(slot.day, 'startText', 30)}
                        >
                          <Text style={styles.stepBtnText}>+</Text>
                        </TouchableOpacity>
                      </View>

                      <Text style={styles.timeArrow}>–</Text>

                      <View style={styles.timeStepper}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => nudgeSlotMinutes(slot.day, 'endText', -30)}
                        >
                          <Text style={styles.stepBtnText}>−</Text>
                        </TouchableOpacity>
                        <TextInput
                          style={styles.timeInput}
                          value={slot.endText}
                          onChangeText={(v) => updateSlotField(slot.day, 'endText', v)}
                          placeholder="20:00"
                          placeholderTextColor={Palette.inkMuted}
                          maxLength={5}
                        />
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => nudgeSlotMinutes(slot.day, 'endText', 30)}
                        >
                          <Text style={styles.stepBtnText}>+</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            )}
            {fieldErrors.availability ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.availability}</Text>
            ) : null}
          </View>

          <View style={styles.fieldLast}>
            <Text style={styles.label}>
              PRÉSENTATION ({bio.trim().length}/280 — FACULTATIF)
            </Text>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                fieldErrors.bio && styles.inputError,
              ]}
              value={bio}
              onChangeText={(v) => {
                setBio(v);
                setFieldErrors((p) => ({ ...p, bio: '' }));
              }}
              placeholder="Tes habitudes d’entraînement ou ton rythme habituel…"
              placeholderTextColor={Palette.inkMuted}
              multiline
              numberOfLines={3}
              maxLength={280}
            />
            {fieldErrors.bio ? (
              <Text style={styles.fieldErrorText}>{fieldErrors.bio}</Text>
            ) : null}
          </View>
        </View>

        <PrimaryButton
          title={
            isEditingExisting
              ? 'Enregistrer le profil'
              : 'Continuer vers le choix de salle →'
          }
          variant="accent"
          onPress={handleSaveProfile}
          loading={loading}
          disabled={loading}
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
  scrollContent: {
    padding: 20,
    paddingBottom: 48,
  },
  header: {
    marginBottom: 18,
  },
  backBtn: {
    alignSelf: 'flex-start',
    marginBottom: 12,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.sm,
  },
  backBtnText: {
    color: Palette.ink,
    fontSize: 12,
    fontWeight: '700',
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
  card: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 18,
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
  inputError: {
    borderColor: Palette.crimson,
  },
  fieldErrorText: {
    color: Palette.crimson,
    fontSize: 12,
    marginTop: 5,
    fontWeight: '600',
  },
  textArea: {
    height: 82,
    textAlignVertical: 'top',
  },
  rowBtn: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flex: 1,
    backgroundColor: Palette.bg,
    paddingVertical: 10,
    borderRadius: Radius.md,
    alignItems: 'center',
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
  wrapContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  sportTag: {
    backgroundColor: Palette.bg,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  sportTagSelected: {
    backgroundColor: Palette.accentSoft,
    borderColor: Palette.accent,
  },
  sportTagText: {
    color: Palette.inkSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  sportTagTextSelected: {
    color: Palette.accentDark,
    fontWeight: '700',
  },
  dayChip: {
    backgroundColor: Palette.bg,
    paddingVertical: 7,
    paddingHorizontal: 11,
    borderRadius: Radius.sm,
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
  slotsEditorList: {
    marginTop: 12,
    gap: 8,
  },
  slotEditorRow: {
    backgroundColor: Palette.bg,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    padding: 10,
    gap: 8,
  },
  slotEditorDay: {
    color: Palette.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  slotInputsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  timeStepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Palette.surface,
    borderRadius: Radius.sm,
    borderWidth: 1,
    borderColor: Palette.border,
    paddingHorizontal: 4,
  },
  stepBtn: {
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  stepBtnText: {
    color: Palette.ink,
    fontSize: 15,
    fontWeight: '800',
  },
  timeInput: {
    flex: 1,
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    paddingVertical: 6,
  },
  timeArrow: {
    color: Palette.inkMuted,
    fontWeight: '700',
  },
  submitBtn: {
    marginTop: 16,
  },
});
