import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';
import type { UserProfile, WalletAccount } from '../types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: UserProfile | null;
  wallet: WalletAccount | null;
  unreadCount: number;
  loading: boolean;
  refreshProfile: () => Promise<void>;
  refreshWallet: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [wallet, setWallet] = useState<WalletAccount | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadUserData = useCallback(async (uid: string) => {
    const [profileRes, walletRes, notifRes] = await Promise.all([
      supabase.from('users').select('*').eq('id', uid).maybeSingle(),
      supabase
        .from('wallet_accounts')
        .select('*')
        .eq('user_id', uid)
        .eq('currency_code', 'AC')
        .maybeSingle(),
      supabase
        .from('user_notifications')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', uid)
        .eq('is_read', false),
    ]);

    if (!profileRes.error && profileRes.data) {
      setProfile(profileRes.data as UserProfile);
    } else {
      setProfile(null);
    }

    if (!walletRes.error && walletRes.data) {
      setWallet(walletRes.data as WalletAccount);
    } else {
      setWallet(null);
    }

    if (!notifRes.error && typeof notifRes.count === 'number') {
      setUnreadCount(notifRes.count);
    } else {
      setUnreadCount(0);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return;
    const { data, error } = await supabase.from('users').select('*').eq('id', user.id).maybeSingle();
    if (!error && data) {
      setProfile(data as UserProfile);
    }
  }, [user?.id]);

  const refreshWallet = useCallback(async () => {
    if (!user?.id) return;
    const { data, error } = await supabase
      .from('wallet_accounts')
      .select('*')
      .eq('user_id', user.id)
      .eq('currency_code', 'AC')
      .maybeSingle();
    if (!error && data) {
      setWallet(data as WalletAccount);
    }
  }, [user?.id]);

  const refreshUnreadCount = useCallback(async () => {
    if (!user?.id) return;
    const { count, error } = await supabase
      .from('user_notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('is_read', false);
    if (!error && typeof count === 'number') {
      setUnreadCount(count);
    }
  }, [user?.id]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
    setWallet(null);
    setUnreadCount(0);
  }, []);

  useEffect(() => {
    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      const nextSession = data.session ?? null;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user?.id) {
        await loadUserData(nextSession.user.id);
      }
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user?.id) {
        void loadUserData(nextSession.user.id);
      } else {
        setProfile(null);
        setWallet(null);
        setUnreadCount(0);
      }
      setLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadUserData]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        wallet,
        unreadCount,
        loading,
        refreshProfile,
        refreshWallet,
        refreshUnreadCount,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
