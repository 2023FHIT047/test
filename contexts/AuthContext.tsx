
import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { supabase } from '../integrations/supabase/client';
import { Profile, UserRole } from '../types';
import { useQueryClient } from '@tanstack/react-query';

export const DEV_ID_MAP = {
  admin: '00000000-0000-0000-0000-000000000001',
  volunteer: '00000000-0000-0000-0000-000000000002',
  coordinator: '00000000-0000-0000-0000-000000000003',
  resource_manager: '00000000-0000-0000-0000-000000000004',
  community: '00000000-0000-0000-0000-000000000005',
};

interface AuthContextType {
  user: any | null;
  profile: Profile | null;
  loading: boolean;
  signOut: () => Promise<void>;
  role: UserRole | null;
  updateProfile: (updates: Partial<Profile>) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const queryClient = useQueryClient();
  const initialized = useRef(false);

  const fetchProfile = async (uId: string, metadata: any) => {
    try {
      const { data, error } = await (supabase.from('profiles') as any)
        .select('*')
        .eq('id', uId)
        .single();
      
      if (!error && data) {
        setProfile(data);
      } else {
        setProfile({
          id: uId,
          email: metadata?.email || '',
          role: (metadata?.role as UserRole) || 'community',
          city: metadata?.city || 'Unspecified',
          full_name: metadata?.full_name || 'Responder',
          phone_number: metadata?.phone_number || '',
          is_approved: metadata?.role === 'community',
          is_online: false
        });
      }
    } catch (e) {
      console.error("Profile fetch error:", e);
    }
  };

  const initAuth = async () => {
    if (initialized.current) return;
    initialized.current = true;

    // Safety Timeout: Don't block the app for more than 5 seconds
    const timeout = setTimeout(() => {
      if (loading) {
        console.warn("Auth initialization timed out, falling back to guest.");
        setLoading(false);
      }
    }, 5000);

    try {
      const { data: { user: supabaseUser } } = await supabase.auth.getUser();
      
      if (supabaseUser) {
        setUser(supabaseUser);
        await fetchProfile(supabaseUser.id, supabaseUser.user_metadata);
      }
    } catch (err) {
      console.error("Auth initialization failed:", err);
    } finally {
      clearTimeout(timeout);
      setLoading(false);
    }
  };

  useEffect(() => {
    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      const u = session?.user;
      
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        setUser(u);
        if (u) {
          await fetchProfile(u.id, u.user_metadata);
        }
      } else if (event === 'SIGNED_OUT') {
        setUser(null);
        setProfile(null);
        queryClient.clear();
      }
      
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [queryClient]);

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!profile) return;
    setProfile({ ...profile, ...updates });
  };

  const signOut = async () => {
    try {
      setUser(null);
      setProfile(null);
      queryClient.clear();
      await supabase.auth.signOut();
      
      // Clear persistent storage
      const storageKey = Object.keys(localStorage).find(key => key.includes('supabase.auth.token'));
      if (storageKey) localStorage.removeItem(storageKey);
      
    } catch (err) {
      console.error("Sign out error:", err);
    } finally {
      setUser(null);
      setProfile(null);
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, profile, loading, signOut, role: profile?.role || null, updateProfile }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
