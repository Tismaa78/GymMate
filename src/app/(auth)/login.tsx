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

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const handleLogin = async () => {
    if (submittingRef.current) return;
    setErrorMessage(null);

    const cleanEmail = email.trim();
    if (!cleanEmail || !isValidEmail(cleanEmail)) {
      setErrorMessage('Saisis une adresse e-mail valide.');
      return;
    }
    if (!password) {
      setErrorMessage('Saisis ton mot de passe.');
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    try {
      await login(cleanEmail, password);
    } catch (err: any) {
      setErrorMessage(
        err?.message ||
          'Identifiants invalides. Vérifie ton adresse e-mail et ton mot de passe.'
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
          <Text style={styles.kicker}>GYMMATE</Text>
          <Text style={styles.title}>Connexion</Text>
          <Text style={styles.subtitle}>
            Retrouve tes séances et les membres de ta salle.
          </Text>
        </View>

        <View style={styles.card}>
          {errorMessage && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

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
              textContentType="emailAddress"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>MOT DE PASSE</Text>
            <TextInput
              style={styles.input}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor={Palette.inkMuted}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="password"
            />
          </View>

          <PrimaryButton
            title="Se connecter"
            variant="accent"
            onPress={handleLogin}
            loading={loading}
            disabled={loading}
            style={styles.submitBtn}
          />
        </View>

        <TouchableOpacity
          style={styles.linkBtn}
          onPress={() => router.push('/(auth)/register' as any)}
          disabled={loading}
          activeOpacity={0.75}
        >
          <Text style={styles.linkText}>
            Pas encore de compte ? <Text style={styles.linkBold}>Créer un compte</Text>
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
    letterSpacing: 1.6,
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
  field: {
    marginBottom: 16,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: Palette.inkMuted,
    marginBottom: 6,
  },
  input: {
    backgroundColor: Palette.bg,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: Palette.ink,
    fontSize: 15,
  },
  submitBtn: {
    marginTop: 6,
  },
  linkBtn: {
    marginTop: 20,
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
