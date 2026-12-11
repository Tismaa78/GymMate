import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useAuth } from '@/contexts/AuthContext';
import { Palette, Radius } from '@/constants/designTokens';

export default function WelcomeScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const handleStart = () => {
    if (user) {
      router.push('/(tabs)' as any);
    } else {
      router.push('/(auth)/login' as any);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topSection}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <Text style={styles.brandMarkText}>GM</Text>
          </View>
          <Text style={styles.brandName}>GYMMATE</Text>
        </View>

        <Text style={styles.headline}>
          Trouve quelqu’un pour t’entraîner dans ta salle.
        </Text>
        <Text style={styles.lead}>
          Pas de fil social inutile. Juste les membres de ta salle, un créneau précis et une
          discussion une fois la séance acceptée.
        </Text>

        <View style={styles.stepsCard}>
          <View style={styles.stepRow}>
            <Text style={styles.stepNum}>01</Text>
            <Text style={styles.stepText}>
              Renseigne ton niveau, tes sports et ta salle habituelle.
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.stepRow}>
            <Text style={styles.stepNum}>02</Text>
            <Text style={styles.stepText}>
              Propose un créneau aux sportifs inscrits dans la même salle.
            </Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.stepRow}>
            <Text style={styles.stepNum}>03</Text>
            <Text style={styles.stepText}>
              Dès l’acceptation, la séance est planifiée et le chat s’ouvre.
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.actions}>
        <PrimaryButton
          title={user ? 'Accéder à mon espace' : 'Se connecter'}
          variant="accent"
          onPress={handleStart}
        />

        {!user && (
          <PrimaryButton
            title="Créer un compte"
            variant="outline"
            onPress={() => router.push('/(auth)/register' as any)}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    backgroundColor: Palette.bg,
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 40,
    paddingBottom: 32,
  },
  topSection: {
    gap: 16,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: Radius.sm + 2,
    backgroundColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandMarkText: {
    color: Palette.white,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  brandName: {
    color: Palette.ink,
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.8,
  },
  headline: {
    fontSize: 34,
    lineHeight: 38,
    fontWeight: '900',
    color: Palette.ink,
    letterSpacing: -1,
  },
  lead: {
    fontSize: 15,
    lineHeight: 22,
    color: Palette.inkSecondary,
  },
  stepsCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 18,
    marginTop: 8,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingVertical: 6,
  },
  stepNum: {
    fontSize: 12,
    fontWeight: '800',
    color: Palette.accent,
    letterSpacing: 0.6,
    marginTop: 2,
  },
  stepText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
    color: Palette.ink,
    fontWeight: '500',
  },
  divider: {
    height: 1,
    backgroundColor: Palette.surfaceMuted,
    marginVertical: 6,
  },
  actions: {
    gap: 10,
    marginTop: 28,
  },
});
