import { createContext, useContext, useState, useCallback } from "react";
import apiClient from "../api/client";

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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => {
    const token = sessionStorage.getItem("token");
    const role = sessionStorage.getItem("role");
    return token && role ? { token, role } : null;
  });

  const login = useCallback(async (username: string, pin: string) => {
    const res = await apiClient.post("/auth/login", { username, pin });
    const data = res.data as { token: string; role: string };
    sessionStorage.setItem("token", data.token);
    sessionStorage.setItem("role", data.role);
    setUser({ token: data.token, role: data.role });
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("role");
    setUser(null);
    window.location.href = "/login";
  }, []);

  return (
    <AuthContext.Provider value={{ user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
