import { createContext, useContext, useEffect, useState } from "react";
import api, { supabase } from "../api/axios";
import { clearResourceCache, prefetchPortal } from "../components/Placement";

const PROFILE_CACHE_KEY = "placeiq_cached_profile";
const AuthContext = createContext(undefined);

function readCachedProfile(userId) {
  try {
    const raw = sessionStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.userId === userId ? parsed.profile : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null),
    [session, setSession] = useState(null),
    [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(null);
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    const apply = (next) => {
      if (active) {
        setSession(next);
        setUser(next?.user ?? null);
        if (next?.user?.id) {
          const cached = readCachedProfile(next.user.id);
          if (cached) setProfile(cached);
        } else {
          setProfile(null);
        }
        setLoading(false);
      }
    };
    supabase.auth.getSession().then(({ data, error }) => {
      if (error && active) setError(error.message);
      apply(data.session);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => apply(next));
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    let active = true;
    setError(null);
    if (!user) {
      setProfile(null);
      return;
    }
    const cached = readCachedProfile(user.id);
    if (cached) {
      setProfile(cached);
      prefetchPortal(cached.role);
    } else {
      setProfile(null);
    }
    api
      .get("/api/me")
      .then((r) => {
        try {
          sessionStorage.setItem(
            PROFILE_CACHE_KEY,
            JSON.stringify({ userId: user.id, profile: r.data }),
          );
        } catch {
          // ignore storage quota errors
        }
        if (active) {
          setProfile(r.data);
          prefetchPortal(r.data?.role);
        }
      })
      .catch((e) => {
        if (active && !cached)
          setError(
            e.response?.data?.detail ||
              "Cannot load account permissions. Please retry.",
          );
      });
    return () => {
      active = false;
    };
  }, [user?.id]);
  const signIn = async (email, password) => {
    if (!supabase)
      return { error: { message: "Configure Supabase to sign in." } };
    try {
      clearResourceCache();
      sessionStorage.removeItem(PROFILE_CACHE_KEY);
      return await supabase.auth.signInWithPassword({ email, password });
    } catch {
      return { error: { message: "Unable to reach sign-in. Check your connection and try again." } };
    }
  };
  const signOut = async () => {
    clearResourceCache();
    try {
      sessionStorage.removeItem(PROFILE_CACHE_KEY);
    } catch {
      // ignore
    }
    try {
      if (supabase) await supabase.auth.signOut({ scope: "local" });
    } catch {
      // ignore stale-token signOut errors
    }
    setUser(null);
    setSession(null);
    setProfile(null);
  };
  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        role: profile?.role,
        loading,
        error,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth requires AuthProvider");
  return value;
}
