import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Palette, Radius } from '@/constants/designTokens';

export default function NotFoundScreen() {
  const router = useRouter();
  const { user, profile } = useAuth();

  const handleGoBack = () => {
    if (user && profile?.gymId) {
      router.replace('/(tabs)' as any);
    } else if (user) {
      router.replace('/(auth)/complete-profile' as any);
    } else {
      router.replace('/' as any);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <Text style={styles.code}>404</Text>
        <Text style={styles.title}>Page introuvable</Text>
        <Text style={styles.message}>
          Cette adresse ne correspond à aucun écran accessible dans GymMate.
        </Text>
        <PrimaryButton
          title={user ? 'Revenir à l’application' : 'Retour à l’accueil'}
          onPress={handleGoBack}
          style={styles.btn}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.bg,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 24,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  code: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: Palette.accent,
    marginBottom: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: Palette.ink,
    letterSpacing: -0.4,
  },
  message: {
    fontSize: 14,
    color: Palette.inkSecondary,
    marginTop: 8,
    lineHeight: 20,
  },
  btn: {
    marginTop: 20,
  },
});
