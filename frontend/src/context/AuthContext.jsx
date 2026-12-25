import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { api } from "../services/api";
import { isSupabaseConfigured, supabase } from "../services/supabase";

const AuthContext = createContext(null);

function deriveProfileFromUser(sbUser) {
  if (!sbUser) return null;
  const meta = sbUser.user_metadata || {};
  const email = sbUser.email || "";
  const fullName =
    meta.full_name?.trim() ||
    meta.name?.trim() ||
    (email.includes("@") ? email.split("@")[0].replace(/[._]/g, " ") : "User");
  return {
    id: sbUser.id,
    email,
    full_name: fullName,
    avatar_url: meta.avatar_url || null,
    tier: "free",
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const syncBackendProfile = useCallback(async (accessToken, fallbackUser) => {
    if (!accessToken) {
      setProfile(null);
      return;
    }
    try {
      const data = await api.getMe(accessToken);
      if (data?.user) {
        setProfile(data.user);
        return;
      }
    } catch {
      // Fallback gracefully to Supabase session metadata
    }
    setProfile(deriveProfileFromUser(fallbackUser));
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const currentSession = data?.session || null;
      setSession(currentSession);
      if (currentSession?.access_token) {
        setProfile(deriveProfileFromUser(currentSession.user));
        await syncBackendProfile(currentSession.access_token, currentSession.user);
      } else {
        setProfile(null);
      }
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession?.access_token) {
        setProfile(deriveProfileFromUser(nextSession.user));
        syncBackendProfile(nextSession.access_token, nextSession.user);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, [syncBackendProfile]);

  const signIn = useCallback(async ({ email, password }) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env."
      );
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(error.message);
    return data;
  }, []);

  const signUp = useCallback(async ({ fullName, email, password }) => {
    if (!isSupabaseConfigured || !supabase) {
      throw new Error(
        "Supabase is not configured yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env."
      );
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
      },
    });
    if (error) throw new Error(error.message);
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(error.message);
    setSession(null);
    setProfile(null);
  }, []);

  const updateUserProfile = useCallback(
    async ({ fullName, avatarUrl }) => {
      const token = session?.access_token;
      if (!token) throw new Error("Not authenticated.");
      const res = await api.updateProfile(token, {
        full_name: fullName,
        avatar_url: avatarUrl,
      });
      if (supabase) {
        await supabase.auth.updateUser({
          data: { full_name: fullName, avatar_url: avatarUrl || null },
        });
      }
      setProfile((prev) => ({
        ...(prev || {}),
        ...(res?.profile || {}),
        full_name: fullName,
        avatar_url: avatarUrl || null,
      }));
      return res?.profile;
    },
    [session]
  );

  const value = {
    session,
    user: session?.user || null,
    accessToken: session?.access_token || null,
    profile,
    isAuthenticated: Boolean(session?.access_token),
    isSupabaseConfigured,
    loading,
    signIn,
    signUp,
    signOut,
    updateUserProfile,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
