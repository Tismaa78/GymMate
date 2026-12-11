import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Slot, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { PrimaryButton } from '@/components/PrimaryButton';
import { Palette, Radius } from '@/constants/designTokens';
import { isProfileComplete } from '@/utils/helpers';

function RootNavigation() {
  const {
    firebaseConfigValid,
    firebaseConfigError,
    user,
    profile,
    initializing,
    profileLoading,
    profileStatus,
    profileError,
    retryLoadProfile,
    logout,
  } = useAuth();

  // Typage explicite en tableau de chaînes pour éliminer les 4 erreurs TS2493 sur segments[1]
  const rawSegments = useSegments();
  const segmentList: readonly string[] = rawSegments;
  const rootSegment = segmentList[0] ?? '';
  const secondSegment = segmentList[1] ?? '';

  const router = useRouter();

  useEffect(() => {
    if (!firebaseConfigValid || initializing || profileLoading) return;
    if (user && profileStatus === 'error') return;

    const inAuthGroup = rootSegment === '(auth)';
    const isUnknownRoute = rootSegment === '+not-found';
    const isWelcomeRoute = rootSegment === '' || rootSegment === 'index';
    const isPrivateRoute =
      rootSegment === '(tabs)' ||
      rootSegment === 'member' ||
      rootSegment === 'request' ||
      rootSegment === 'chat' ||
      rootSegment === 'explore';

    if (isUnknownRoute) return;

    if (!user) {
      const isProtectedAuthStep =
        inAuthGroup &&
        (secondSegment === 'complete-profile' || secondSegment === 'select-gym');

      if (isPrivateRoute || isProtectedAuthStep) {
        router.replace('/(auth)/login' as any);
      }
      return;
    }

    const complete = isProfileComplete(profile);

    if (profileStatus === 'missing' || !complete) {
      if (!(inAuthGroup && secondSegment === 'complete-profile')) {
        router.replace('/(auth)/complete-profile' as any);
      }
      return;
    }

    if (!profile?.gymId) {
      const allowedOnboardingStep =
        inAuthGroup &&
        (secondSegment === 'select-gym' || secondSegment === 'complete-profile');
      if (!allowedOnboardingStep) {
        router.replace('/(auth)/select-gym' as any);
      }
      return;
    }

    const shouldEnterApp =
      isWelcomeRoute ||
      (inAuthGroup &&
        (secondSegment === 'login' ||
          secondSegment === 'register' ||
          secondSegment === 'select-gym'));

    if (shouldEnterApp) {
      router.replace('/(tabs)' as any);
    }
  }, [
    firebaseConfigValid,
    user,
    profile,
    initializing,
    profileLoading,
    profileStatus,
    rootSegment,
    secondSegment,
    router,
  ]);

  if (!firebaseConfigValid) {
    return (
      <SafeAreaView style={styles.stateContainer}>
        <View style={styles.stateCard}>
          <Text style={styles.logoText}>GymMate</Text>
          <Text style={styles.stateTitle}>Configuration Firebase incomplète</Text>
          <Text style={styles.stateMessage}>
            {firebaseConfigError ||
              'Renseignez les quatre variables EXPO_PUBLIC_FIREBASE_* dans .env.local puis relancez Expo.'}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  if (initializing || profileLoading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <View style={styles.brandMark}>
          <Text style={styles.brandMarkText}>GM</Text>
        </View>
        <Text style={styles.logoText}>GymMate</Text>
        <ActivityIndicator size="small" color={Palette.accent} style={{ marginTop: 20 }} />
        <Text style={styles.loadingHint}>
          {initializing
            ? 'Vérification de la session…'
            : 'Chargement du profil…'}
        </Text>
      </SafeAreaView>
    );
  }

  if (user && profileStatus === 'error') {
    return (
      <SafeAreaView style={styles.stateContainer}>
        <View style={styles.stateCard}>
          <Text style={styles.logoText}>GymMate</Text>
          <Text style={styles.stateTitle}>Erreur de lecture du profil</Text>
          <Text style={styles.stateMessage}>
            {profileError || 'Impossible de charger votre profil depuis Cloud Firestore.'}
          </Text>
          <PrimaryButton
            title="Réessayer"
            onPress={retryLoadProfile}
            style={styles.stateBtn}
          />
          <PrimaryButton
            title="Se déconnecter"
            variant="outline"
            onPress={() => logout()}
            style={styles.stateBtn}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.appWrapper} edges={['top', 'left', 'right']}>
      <Slot />
    </SafeAreaView>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <RootNavigation />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  appWrapper: {
    flex: 1,
    backgroundColor: Palette.bg,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: Palette.bg,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  brandMark: {
    width: 44,
    height: 44,
    borderRadius: Radius.md,
    backgroundColor: Palette.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  brandMarkText: {
    color: Palette.white,
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  loadingHint: {
    color: Palette.inkMuted,
    fontSize: 13,
    marginTop: 10,
  },
  stateContainer: {
    flex: 1,
    backgroundColor: Palette.bg,
    justifyContent: 'center',
    padding: 24,
  },
  stateCard: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Palette.border,
    padding: 24,
    gap: 10,
  },
  logoText: {
    fontSize: 26,
    fontWeight: '900',
    color: Palette.ink,
    letterSpacing: -0.8,
    textAlign: 'center',
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: Palette.ink,
    textAlign: 'center',
    marginTop: 4,
  },
  stateMessage: {
    fontSize: 14,
    color: Palette.inkSecondary,
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 8,
  },
  stateBtn: {
    marginTop: 4,
  },
});
