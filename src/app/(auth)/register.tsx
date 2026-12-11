import React, { useRef, useState } from 'react';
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
import { isValidEmail } from '@/utils/helpers';
import { Palette, Radius } from '@/constants/designTokens';

export default function RegisterScreen() {
  const router = useRouter();
  const { register, resumeDraftProfileCreation } = useAuth();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [pendingResumeName, setPendingResumeName] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleRegister = async () => {
    if (submittingRef.current) return;
    setErrorMessage(null);

    const cleanName = displayName.trim();
    const cleanEmail = email.trim();

    if (cleanName.length < 2 || cleanName.length > 40) {
      setErrorMessage('Le nom affiché doit comporter entre 2 et 40 caractères.');
      return;
    }
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      setErrorMessage('Saisis une adresse e-mail valide.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Le mot de passe doit comporter au moins 6 caractères.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Les mots de passe ne correspondent pas.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      const result = await register(cleanEmail, password, cleanName);
      if (!result.draftCreated) {
        setPendingResumeName(cleanName);
        setErrorMessage(
          result.draftError ||
            'Compte créé, mais l’initialisation du profil Firestore a échoué.'
        );
      } else {
        setPendingResumeName(null);
      }
    } catch (err: any) {
      setErrorMessage(err?.message || 'Erreur lors de la création du compte.');
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const handleResumeProfile = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);
    setErrorMessage(null);
    try {
      await resumeDraftProfileCreation(pendingResumeName || displayName.trim());
      setPendingResumeName(null);
      router.replace('/(auth)/complete-profile' as any);
    } catch (err: any) {
      setErrorMessage(
        err?.message || 'Impossible de créer le profil Firestore. Réessaie.'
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
        <TouchableOpacity
          style={styles.backLink}
          onPress={() => router.replace('/' as any)}
        >
          <Text style={styles.backLinkText}>← Accueil</Text>
        </TouchableOpacity>

        <View style={styles.header}>
          <Text style={styles.kicker}>NOUVEAU COMPTE</Text>
          <Text style={styles.title}>Inscription</Text>
          <Text style={styles.subtitle}>
            Crée ton accès puis complète ton profil sportif.
          </Text>
        </View>

        <View style={styles.card}>
          {errorMessage && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          {pendingResumeName !== null ? (
            <View style={styles.resumeBox}>
              <Text style={styles.resumeText}>
                Ton compte d’authentification existe déjà. Reprends directement la création
                de ton profil sportif.
              </Text>
              <PrimaryButton
                title="Reprendre la création du profil"
                variant="accent"
                onPress={handleResumeProfile}
                loading={loading}
                disabled={loading}
                style={styles.submitBtn}
              />
            </View>
          ) : (
            <>
              <View style={styles.field}>
                <Text style={styles.label}>NOM AFFICHÉ (2 À 40 CAR.)</Text>
                <TextInput
                  style={styles.input}
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="Lina"
                  placeholderTextColor={Palette.inkMuted}
                  maxLength={40}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>ADRESSE E-MAIL</Text>
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="prenom@exemple.fr"
                  placeholderTextColor={Palette.inkMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>MOT DE PASSE (6 CAR. MIN.)</Text>
                <TextInput
                  style={styles.input}
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={Palette.inkMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>CONFIRMATION</Text>
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="••••••••"
                  placeholderTextColor={Palette.inkMuted}
                  secureTextEntry
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>

              <PrimaryButton
                title="Créer mon compte"
                variant="accent"
                onPress={handleRegister}
                loading={loading}
                disabled={loading}
                style={styles.submitBtn}
              />
            </>
          )}
        </View>

        <TouchableOpacity
          style={styles.linkBtn}
          onPress={() => router.push('/(auth)/login' as any)}
          disabled={loading}
        >
          <Text style={styles.linkText}>
            Déjà un compte ? <Text style={styles.linkBold}>Se connecter</Text>
          </Text>
        </TouchableOpacity>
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
    padding: 24,
    flexGrow: 1,
    justifyContent: 'center',
  },
  backLink: {
    alignSelf: 'flex-start',
    marginBottom: 20,
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.sm,
  },
  backLinkText: {
    color: Palette.ink,
    fontSize: 12,
    fontWeight: '700',
  },
  header: {
    marginBottom: 20,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.4,
    color: Palette.accent,
    marginBottom: 6,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: Palette.ink,
    letterSpacing: -0.8,
  },
  subtitle: {
    fontSize: 14,
    color: Palette.inkMuted,
    marginTop: 4,
  },
  card: {
    backgroundColor: Palette.surface,
    borderRadius: Radius.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  errorBox: {
    backgroundColor: Palette.crimsonSoft,
    borderWidth: 1,
    borderColor: Palette.crimsonBorder,
    borderRadius: Radius.md,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: Palette.crimson,
    fontSize: 13,
    fontWeight: '600',
  },
  resumeBox: {
    backgroundColor: Palette.accentSoft,
    borderWidth: 1,
    borderColor: Palette.accentBorder,
    borderRadius: Radius.md,
    padding: 14,
  },
  resumeText: {
    color: Palette.ink,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  field: {
    marginBottom: 15,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: Palette.inkMuted,
    marginBottom: 6,
    letterSpacing: 0.6,
  },
  input: {
    backgroundColor: Palette.bg,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Palette.ink,
    fontSize: 15,
  },
  submitBtn: {
    marginTop: 6,
  },
  linkBtn: {
    marginTop: 18,
    alignItems: 'center',
  },
  linkText: {
    color: Palette.inkMuted,
    fontSize: 14,
  },
  linkBold: {
    color: Palette.ink,
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
});
