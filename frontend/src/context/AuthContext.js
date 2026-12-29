import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { clearToken, getToken } from "../api/client";
import {
  fetchMe,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
} from "../api/auth";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      if (!getToken()) {
        setLoading(false);
        return;
      }

      try {
        const currentUser = await fetchMe();
        if (!cancelled) setUser(currentUser);
      } catch (error) {
        if (error.status === 401) clearToken();
        if (!cancelled) setUser(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login: async (credentials) => {
        const result = await loginRequest(credentials);
        setUser(result.user);
        return result.user;
      },
      register: async (form) => {
        const result = await registerRequest(form);
        setUser(result.user);
        return result.user;
      },
      logout: async () => {
        try {
          await logoutRequest();
        } catch {
          // logoutRequest already cleared the local token in its finally block
        } finally {
          setUser(null);
        }
      },
    }),
    [user, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}