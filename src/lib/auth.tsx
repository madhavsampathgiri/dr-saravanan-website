import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";
import type { Profile } from "./types";
import { clearCache } from "../app/components/portal/ui";

interface AuthState {
  /** False until the saved login (if any) has been checked. */
  ready: boolean;
  session: Session | null;
  profile: Profile | null;
  /** True right after the visitor opened a password-reset link. */
  recovering: boolean;
  endRecovery: () => void;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const PROFILE_KEY = "portal-profile";
function readSaved(userId: string): Profile | null {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? "null") as Profile | null;
    return p && p.id === userId ? p : null;
  } catch { return null; }
}

const AuthContext = createContext<AuthState>({
  ready: true, session: null, profile: null, recovering: false, endRecovery: () => {},
  refreshProfile: async () => {}, signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(!supabase);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [recovering, setRecovering] = useState(false);

  const loadProfile = useCallback(async (s: Session | null) => {
    if (!supabase || !s) { setProfile(null); return; }
    const { data, error } = await supabase.from("profiles").select("*").eq("id", s.user.id).maybeSingle();
    if (error && readSaved(s.user.id)) return; // keep the saved copy if the network hiccups
    setProfile((data as Profile) ?? null);
    if (data) localStorage.setItem(PROFILE_KEY, JSON.stringify(data)); else localStorage.removeItem(PROFILE_KEY);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!alive) return;
      setSession(data.session);
      // Show the page at once with the profile saved last visit, then refresh it.
      const saved = data.session && readSaved(data.session.user.id);
      if (saved) { setProfile(saved); setReady(true); loadProfile(data.session); return; }
      await loadProfile(data.session);
      if (alive) setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      setSession(s);
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (event === "SIGNED_OUT") { setRecovering(false); clearCache(); localStorage.removeItem(PROFILE_KEY); }
      // Defer: Supabase asks that no other Supabase call runs inside this callback.
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") setTimeout(() => loadProfile(s), 0);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [loadProfile]);

  const value: AuthState = {
    ready, session, profile, recovering,
    endRecovery: () => setRecovering(false),
    refreshProfile: () => loadProfile(session),
    signOut: async () => { clearCache(); localStorage.removeItem(PROFILE_KEY); await supabase?.auth.signOut(); setProfile(null); setRecovering(false); },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
