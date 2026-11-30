import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { getProfile, type Profile } from '@/lib/auth';
import { friendlyError } from '@/lib/errors';
import { openedFromPasswordReset, supabase } from '@/lib/supabase';

// loading     : still checking the saved session or loading the profile
// signedOut   : no session, show the login screens
// recovering  : opened from a password reset email, show "set new password"
// noProfile   : logged in, but staff have not set up a profile for this login
// signedIn    : logged in with a profile, route by role
type AuthStatus = 'loading' | 'signedOut' | 'recovering' | 'noProfile' | 'signedIn';

type AuthState = {
  status: AuthStatus;
  session: Session | null;
  profile: Profile | null;
  profileError: string | null;
  finishRecovery: () => void;
  reloadProfile: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined = not known yet
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null | undefined>(undefined);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [recovering, setRecovering] = useState(openedFromPasswordReset);
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    // Fires once with the saved session, then on every login, logout and token refresh.
    // A failed token refresh (expired session) arrives as a logout.
    const { data } = supabase.auth.onAuthStateChange((event, newSession) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true);
      setSession(newSession);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  // On a phone, the reset email link opens the app with the login tokens after "#".
  // (On the web, Supabase reads them from the address bar by itself.)
  const openedUrl = Linking.useURL();
  useEffect(() => {
    if (Platform.OS === 'web' || !openedUrl?.includes('type=recovery')) return;
    const params = new URLSearchParams(openedUrl.split('#')[1] ?? '');
    const accessToken = params.get('access_token');
    const refreshToken = params.get('refresh_token');
    if (!accessToken || !refreshToken) return;
    setRecovering(true);
    void supabase.auth.setSession({ access_token: accessToken, refresh_token: refreshToken });
  }, [openedUrl]);

  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) {
      setProfile(null);
      return;
    }
    let active = true;
    setProfile(undefined);
    setProfileError(null);
    getProfile(userId)
      .then((result) => {
        if (active) setProfile(result);
      })
      .catch((error: unknown) => {
        if (!active) return;
        setProfile(null);
        setProfileError(friendlyError(error));
      });
    return () => {
      active = false;
    };
  }, [userId, reloadCount]);

  const finishRecovery = useCallback(() => setRecovering(false), []);
  const reloadProfile = useCallback(() => setReloadCount((n) => n + 1), []);

  const value = useMemo<AuthState>(() => {
    let status: AuthStatus;
    if (session === undefined) status = 'loading';
    else if (recovering) status = 'recovering';
    else if (session === null) status = 'signedOut';
    else if (profile === undefined) status = 'loading';
    else if (profile === null) status = 'noProfile';
    else status = 'signedIn';

    return {
      status,
      session: session ?? null,
      profile: profile ?? null,
      profileError,
      finishRecovery,
      reloadProfile,
    };
  }, [recovering, session, profile, profileError, finishRecovery, reloadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}

// For screens that only render for logged-in users with a profile.
export function useProfile(): Profile {
  const { profile } = useAuth();
  if (!profile) throw new Error('useProfile used on a screen without a logged-in profile');
  return profile;
}
