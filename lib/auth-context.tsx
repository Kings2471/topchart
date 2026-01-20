"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import {
  register as serverRegister,
  type User as ServerUser,
} from "@/lib/actions/auth";
import { isAdmin as checkIsAdmin } from "@/lib/roles";

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  walletBalance: number;
  role?: string;
  createdAt: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  /** True when user.role === 'ADMIN' */
  isAdmin: boolean;
  /** True when user.role === 'USER' or unset */
  isUser: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; error?: string; user?: User }>;
  register: (data: RegisterData) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  updateBalance: (newBalance: number) => void;
  refreshUser: () => Promise<void>;
}

interface RegisterData {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function mapServerUser(serverUser: ServerUser): User {
  return {
    id: serverUser.id,
    email: serverUser.email,
    firstName: serverUser.first_name,
    lastName: serverUser.last_name,
    phone: serverUser.phone,
    walletBalance: Number(serverUser.wallet_balance),
    role: (serverUser as any).role,
    createdAt: serverUser.created_at,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();
  const logoutInFlightRef = useRef(false);

  const refreshUser = useCallback(async () => {
    try {
      // Use API route instead of server action for more reliable cookie reading
      const response = await fetch('/api/auth/me', {
        credentials: 'include',
        cache: 'no-store'
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.user) {
          setUser(mapServerUser(result.user));
        } else {
          setUser(null);
        }
      } else {
        // 401 is expected when not logged in, don't log as error
        if (response.status !== 401) {
          console.error("Failed to refresh user:", response.status, response.statusText);
        }
        setUser(null);
      }
    } catch (error) {
      // Don't set user to null on network errors - this prevents logout on refresh
      if (error instanceof Error && 
          (error.name === 'TypeError' || 
           error.name === 'NetworkError' || 
           error.message?.includes('fetch') ||
           error.message?.includes('network'))) {
        // Network errors - don't log out, just log warning
        console.warn("Network error during user refresh:", error);
        return; // Don't set user to null
      }
      
      // Only log out on actual errors, not network issues
      console.error("Failed to refresh user:", error);
      setUser(null);
    }
  }, []);

  useEffect(() => {
    // Only refresh user on mount, not on every render
    let mounted = true;
    
    refreshUser().then(() => {
      if (mounted) {
        setIsLoading(false);
      }
    }).catch(() => {
      if (mounted) {
        setIsLoading(false);
      }
    });
    
    return () => {
      mounted = false;
    };
  }, [refreshUser]);

  const login = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      // Normalize email to lowercase for case-insensitive authentication
      const normalizedEmail = email.toLowerCase();
      
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ email: normalizedEmail, password }),
      });

      const result = await response.json();

      if (result.success && result.user) {
        const u = mapServerUser(result.user);
        setUser(u);
        return { success: true, user: u };
      }

      return { success: false, error: result.error || "Login failed" };
    } catch (error) {
      console.error("Login error:", error);
      return { success: false, error: "An unexpected error occurred" };
    }
  };

  const register = async (
    data: RegisterData
  ): Promise<{ success: boolean; error?: string }> => {
    try {
      // Normalize email to lowercase for case-insensitive authentication
      const normalizedData = {
        ...data,
        email: data.email.toLowerCase()
      };
      
      const result = await serverRegister({
        email: normalizedData.email,
        password: normalizedData.password,
        firstName: normalizedData.firstName,
        lastName: normalizedData.lastName,
        phone: normalizedData.phone,
      });

      if (result.success && result.user) {
        setUser(mapServerUser(result.user));
        return { success: true };
      }

      return { success: false, error: result.error || "Registration failed" };
    } catch (error) {
      console.error("Registration error:", error);
      return { success: false, error: "An unexpected error occurred" };
    }
  };

  const logout = async () => {
    try {
      // Use API route so we can logout without server redirects
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
        cache: "no-store",
        keepalive: true,
      });
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setUser(null);
    }
  };

  // Auto logout disabled to prevent logout on refresh
  // useEffect(() => {
  //   if (!user) return;
  //   return; // Early return to prevent auto-logout
  // }, [user]);

  const updateBalance = (newBalance: number) => {
    if (!user) return;
    setUser({ ...user, walletBalance: newBalance });
  };

  const isAdmin = checkIsAdmin(user?.role);
  const isUser = !isAdmin && !!user;

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAdmin,
        isUser,
        login,
        register,
        logout,
        updateBalance,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
