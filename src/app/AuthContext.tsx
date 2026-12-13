"use client";
import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  ReactNode,
} from "react";
import { apiService } from "./ApiService";

/** Utilisateur connecté, tel que renvoyé par /api/me/. */
export interface User {
  id: number;
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  is_superuser?: boolean;
  profile?: { phone?: string | null; location?: string | null; avatar?: string | null; role?: { name: string } | null } | null;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  error: string | null;
  login: (username: string, password: string) => Promise<{ success: boolean; data?: User; error?: string }>;
  logout: () => void;
  refreshToken: () => Promise<string>;
  checkAuthStatus: () => Promise<void>;
  /** Remplace l'utilisateur affiché après une modification du profil (menu Configuration). */
  setCurrentUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const storeUser = (userData: User) => {
    localStorage.setItem("user_data", JSON.stringify(userData));
    setUser(userData);
  };

  // Session : l'utilisateur connecté vient de /me/. Seul un refus d'authentification (401) déconnecte ;
  // une panne réseau garde la session et le dernier profil connu.
  const checkAuthStatus = async () => {
    try {
      if (!localStorage.getItem("access")) return;
      const response = await apiService.get("/me/");
      if (response.ok) {
        storeUser(await response.json());
      } else if (response.status === 401) {
        localStorage.removeItem("access");
        localStorage.removeItem("refresh");
        localStorage.removeItem("user_data");
        setUser(null);
      }
    } catch (err) {
      console.warn("Vérification de session impossible :", err);
      const cached = localStorage.getItem("user_data");
      if (cached) setUser(JSON.parse(cached));
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (
    username: string,
    password: string
  ): Promise<{ success: boolean; data?: User; error?: string }> => {
    try {
      setIsLoading(true);
      setError(null);

      const response = await apiService.post("/token/", { username, password });

      if (!response.ok) {
        throw new Error("Identifiants invalides");
      }

      const data = await response.json();
      localStorage.setItem("access", data.access);
      if (data.refresh) {
        localStorage.setItem("refresh", data.refresh);
      }

      const userResponse = await apiService.get("/me/");
      if (!userResponse.ok) {
        throw new Error("Impossible de charger votre profil");
      }

      const userData: User = await userResponse.json();
      storeUser(userData);

      return { success: true, data: userData };
    } catch (err: any) {
      console.error("Login failed:", err);
      setError(err.message || "Erreur de connexion");
      return { success: false, error: err.message };
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    // Trace la déconnexion (journal des connexions), sans attendre la réponse
    if (localStorage.getItem("access")) apiService.post("/auth/logout/", {}).catch(() => undefined);
    localStorage.clear();
    setUser(null);
    setError(null);
  };

  const refreshToken = async (): Promise<string> => {
    try {
      const refresh = localStorage.getItem("refresh");
      if (!refresh) throw new Error("No refresh token available");

      const response = await apiService.post("/token/refresh/", { refresh });

      if (!response.ok) throw new Error("Token refresh failed");

      const data = await response.json();
      localStorage.setItem("access", data.access);

      return data.access;
    } catch (err) {
      console.error("Token refresh failed:", err);
      logout();
      throw err;
    }
  };

  const value: AuthContextType = {
    user,
    isLoading,
    error,
    login,
    logout,
    refreshToken,
    checkAuthStatus,
    setCurrentUser: storeUser,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};




