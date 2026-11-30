import * as Linking from 'expo-linking';

import { supabase } from '@/lib/supabase';
import type { Role, Store, UserProfile } from '@/types/database';

export type Profile = UserProfile & {
  store: Pick<Store, 'store_name' | 'unit_location'> | null;
};

export async function signIn(email: string, password: string): Promise<void> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
}

export async function sendPasswordReset(email: string): Promise<void> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: Linking.createURL('/reset-password'),
  });
  if (error) throw error;
}

export async function updatePassword(password: string): Promise<void> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

// Returns null when the login has no profile row (account not set up by staff).
export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('users')
    .select('*, store:stores(store_name, unit_location)')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export const homeForRole: Record<
  Role,
  '/tenant/home' | '/technician/jobs' | '/admin/tickets' | '/management/dashboard'
> = {
  tenant: '/tenant/home',
  technician: '/technician/jobs',
  admin: '/admin/tickets',
  management: '/management/dashboard',
};

export const roleLabel: Record<Role, string> = {
  tenant: 'Tenant',
  technician: 'Technician',
  admin: 'Admin',
  management: 'Management',
};
