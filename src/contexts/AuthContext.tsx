import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { UserProfile } from '@/types';
import { formatFirestoreError } from '@/utils/helpers';
import {
  auth,
  firebaseInitError,
  isFirebaseConfigValid,
} from '@/services/firebase';
import {
  loginUser,
  logoutUser,
  registerUser,
} from '@/services/authService';
import {
  createDraftProfile,
  fetchProfile,
  ProfileEditableInput,
  saveProfile,
  selectUserGym,
} from '@/services/profileService';

export type ProfileStatus = 'idle' | 'loading' | 'loaded' | 'missing' | 'error';

export interface RegisterResult {
  uid: string;
  draftCreated: boolean;
  draftError?: string;
}

interface AuthContextType {
  firebaseConfigValid: boolean;
  firebaseConfigError: string | null;
  user: User | null;
  profile: UserProfile | null;
  initializing: boolean;
  profileLoading: boolean;
  profileStatus: ProfileStatus;
  profileError: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName?: string) => Promise<RegisterResult>;
  resumeDraftProfileCreation: (displayName?: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  retryLoadProfile: () => Promise<void>;
  updateProfileData: (data: ProfileEditableInput) => Promise<UserProfile>;
  selectGym: (gymId: string) => Promise<UserProfile>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [profileStatus, setProfileStatus] = useState<ProfileStatus>('idle');
  const [profileError, setProfileError] = useState<string | null>(null);

  const activeUidRef = useRef<string | null>(null);
  const requestSeqRef = useRef<number>(0);

  const loadUserProfile = useCallback(async (uid: string) => {
    const seq = ++requestSeqRef.current;
    activeUidRef.current = uid;
    setProfileStatus('loading');
    setProfileError(null);

    try {
      const userProfile = await fetchProfile(uid);
      if (requestSeqRef.current !== seq || activeUidRef.current !== uid) {
        return;
      }
      if (userProfile) {
        setProfile(userProfile);
        setProfileStatus('loaded');
      } else {
        setProfile(null);
        setProfileStatus('missing');
      }
    } catch (err: any) {
      if (requestSeqRef.current !== seq || activeUidRef.current !== uid) {
        return;
      }
      setProfile(null);
      setProfileStatus('error');
      setProfileError(
        formatFirestoreError(err, 'Impossible de lire votre profil Firestore.')
      );
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigValid || !auth) {
      setInitializing(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (account) => {
      requestSeqRef.current += 1;
      setProfile(null);
      setProfileError(null);

      if (account) {
        activeUidRef.current = account.uid;
        setUser(account);
        await loadUserProfile(account.uid);
      } else {
        activeUidRef.current = null;
        setUser(null);
        setProfileStatus('idle');
      }
      setInitializing(false);
    });

    return () => {
      unsubscribe();
    };
  }, [loadUserProfile]);

  const login = useCallback(async (email: string, password: string) => {
    setProfileError(null);
    await loginUser(email, password);
  }, []);

  const register = useCallback(
    async (
      email: string,
      password: string,
      displayName?: string
    ): Promise<RegisterResult> => {
      setProfileError(null);
      const uid = await registerUser(email, password);

      try {
        const draft = await createDraftProfile(uid, displayName || '');
        activeUidRef.current = uid;
        setProfile(draft);
        setProfileStatus('loaded');
        setProfileError(null);
        return { uid, draftCreated: true };
      } catch (err: any) {
        const message = formatFirestoreError(
          err,
          'Le compte Auth a été créé, mais l’initialisation du profil Firestore a échoué.'
        );
        setProfile(null);
        setProfileStatus('missing');
        setProfileError(message);
        return { uid, draftCreated: false, draftError: message };
      }
    },
    []
  );

  const resumeDraftProfileCreation = useCallback(
    async (displayName?: string): Promise<UserProfile> => {
      const uid = user?.uid || auth?.currentUser?.uid;
      if (!uid) {
        throw new Error('Aucun compte connecté pour reprendre la création du profil.');
      }
      setProfileError(null);
      const draft = await createDraftProfile(uid, displayName || '');
      if (activeUidRef.current === uid || activeUidRef.current === null) {
        activeUidRef.current = uid;
        setProfile(draft);
        setProfileStatus('loaded');
      }
      return draft;
    },
    [user?.uid]
  );

  const logout = useCallback(async () => {
    await logoutUser();
    requestSeqRef.current += 1;
    activeUidRef.current = null;
    setUser(null);
    setProfile(null);
    setProfileError(null);
    setProfileStatus('idle');
  }, []);

  const refreshProfile = useCallback(async () => {
    const uid = activeUidRef.current || user?.uid;
    if (uid) {
      await loadUserProfile(uid);
    }
  }, [loadUserProfile, user?.uid]);

  const retryLoadProfile = useCallback(async () => {
    const uid = activeUidRef.current || user?.uid;
    if (uid) {
      await loadUserProfile(uid);
    }
  }, [loadUserProfile, user?.uid]);

  const updateProfileData = useCallback(
    async (data: ProfileEditableInput): Promise<UserProfile> => {
      const uid = user?.uid;
      if (!uid) {
        throw new Error('Utilisateur non connecté.');
      }
      const updated = await saveProfile(uid, data);
      if (activeUidRef.current === uid) {
        setProfile(updated);
        setProfileStatus('loaded');
        setProfileError(null);
      }
      return updated;
    },
    [user?.uid]
  );

  const selectGym = useCallback(
    async (gymId: string): Promise<UserProfile> => {
      const uid = user?.uid;
      if (!uid) {
        throw new Error('Utilisateur non connecté.');
      }
      const updated = await selectUserGym(uid, gymId);
      if (activeUidRef.current === uid) {
        setProfile(updated);
        setProfileStatus('loaded');
        setProfileError(null);
      }
      return updated;
    },
    [user?.uid]
  );

  const profileLoading = profileStatus === 'loading';

  return (
    <AuthContext.Provider
      value={{
        firebaseConfigValid: isFirebaseConfigValid,
        firebaseConfigError: firebaseInitError,
        user,
        profile,
        initializing,
        profileLoading,
        profileStatus,
        profileError,
        login,
        register,
        resumeDraftProfileCreation,
        logout,
        refreshProfile,
        retryLoadProfile,
        updateProfileData,
        selectGym,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
