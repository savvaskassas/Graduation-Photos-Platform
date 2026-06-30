import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User } from '../types';
import { authApi } from '../api/auth';
import { setToken, setUser, getToken, getUser, clearAuth } from '../utils/storage';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string, role: 'photographer' | 'customer') => Promise<void>;
  logout: () => void;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Mock users for development (no backend required)
const MOCK_USERS: User[] = [
  {
    id: 'photographer-1',
    email: 'photographer@test.com',
    fullName: 'John Photographer',
    role: 'photographer',
    profileImageUrl: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'customer-1',
    email: 'customer@test.com',
    fullName: 'Maria Customer',
    role: 'customer',
    profileImageUrl: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const MOCK_MODE = import.meta.env.VITE_MOCK_AUTH === 'true';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUserState] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check if user is logged in on mount
    const initAuth = async () => {
      if (MOCK_MODE) {
        // In mock mode, check localStorage for mock user
        const storedUser = getUser();
        if (storedUser) {
          setUserState(storedUser);
        }
        setLoading(false);
        return;
      }

      const token = getToken();
      const storedUser = getUser();

      if (token && storedUser) {
        try {
          // Verify token is still valid
          const currentUser = await authApi.getCurrentUser();
          setUserState(currentUser);
          setUser(currentUser);
        } catch (error) {
          // Token is invalid, clear auth
          clearAuth();
        }
      }
      setLoading(false);
    };

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    if (MOCK_MODE) {
      // Mock login - find user by email
      const mockUser = MOCK_USERS.find(u => u.email === email);
      if (!mockUser) {
        throw new Error('Invalid credentials. Try: photographer@test.com or customer@test.com');
      }
      setToken('mock-token-' + mockUser.id);
      setUser(mockUser);
      setUserState(mockUser);
      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate API delay
      return;
    }

    const response = await authApi.login({ email, password });
    setToken(response.token);
    setUser(response.user);
    setUserState(response.user);
  };

  const register = async (fullName: string, email: string, password: string, role: 'photographer' | 'customer') => {
    if (MOCK_MODE) {
      // Mock register - create a new mock user
      const newUser: User = {
        id: 'user-' + Date.now(),
        email,
        fullName,
        role,
        profileImageUrl: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      setToken('mock-token-' + newUser.id);
      setUser(newUser);
      setUserState(newUser);
      await new Promise(resolve => setTimeout(resolve, 500)); // Simulate API delay
      return;
    }

    const response = await authApi.register({ fullName, email, password, role });
    setToken(response.token);
    setUser(response.user);
    setUserState(response.user);
  };

  const logout = () => {
    clearAuth();
    setUserState(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        isAuthenticated: !!user,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
