import { useState } from "react";

// Rebuild a minimal auth context just for testing
import { createContext, useContext, useCallback } from "react";
import type { ReactNode } from "react";

interface AuthUser {
  token: string;
  role: string;
}

interface AuthContextType {
  user: AuthUser | null;
  login: (username: string, pin: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);

  const login = useCallback(async (username: string, pin: string) => {
    if (username === "admin" && pin === "1234") {
      setUser({ token: "mock_token", role: "admin" });
    } else if (username === "cashier" && pin === "2345") {
      setUser({ token: "mock_token", role: "cashier" });
    } else {
      throw new Error("Invalid credentials");
    }
  }, []);

  const logout = useCallback(() => {
    setUser(null);
  }, []);

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}
