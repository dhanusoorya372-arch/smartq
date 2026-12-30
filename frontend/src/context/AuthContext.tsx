import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';
import { getSocket } from '../lib/socket';
import type { User, Doctor } from '../types';

interface AuthContextValue {
  user: User | null;
  doctor: Doctor | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<{ user: User; doctor: Doctor | null }>;
  register: (payload: { fullName: string; email: string; phone: string; password: string }) => Promise<User>;
  logout: () => void;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('smartq_user');
    return raw ? JSON.parse(raw) : null;
  });
  const [doctor, setDoctor] = useState<Doctor | null>(() => {
    const raw = localStorage.getItem('smartq_doctor');
    return raw ? JSON.parse(raw) : null;
  });
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('smartq_token'));
  const [loading, setLoading] = useState<boolean>(!!localStorage.getItem('smartq_token'));

  const persist = (newToken: string | null, newUser: User | null, newDoctor: Doctor | null) => {
    setToken(newToken);
    setUser(newUser);
    setDoctor(newDoctor);
    if (newToken) localStorage.setItem('smartq_token', newToken);
    else localStorage.removeItem('smartq_token');
    if (newUser) localStorage.setItem('smartq_user', JSON.stringify(newUser));
    else localStorage.removeItem('smartq_user');
    if (newDoctor) localStorage.setItem('smartq_doctor', JSON.stringify(newDoctor));
    else localStorage.removeItem('smartq_doctor');
  };

  const refreshMe = useCallback(async () => {
    const savedToken = localStorage.getItem('smartq_token');
    if (!savedToken) {
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      const u = res.data.data.user as User;
      const d = (res.data.data.doctor as Doctor) || null;
      persist(savedToken, u, d);
    } catch {
      persist(null, null, null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    if (!user) return;
    const socket = getSocket();
    socket.emit('join:user', { userId: user._id });
    const handleReconnect = () => {
      socket.emit('join:user', { userId: user._id });
    };
    socket.on('connect', handleReconnect);
    return () => {
      socket.off('connect', handleReconnect);
    };
  }, [user]);

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    const { token: newToken, user: newUser, doctor: newDoctor } = res.data.data;
    persist(newToken, newUser, newDoctor || null);
    return { user: newUser, doctor: newDoctor || null };
  };

  const register = async (payload: { fullName: string; email: string; phone: string; password: string }) => {
    const res = await api.post('/auth/register', payload);
    const { token: newToken, user: newUser } = res.data.data;
    persist(newToken, newUser, null);
    return newUser;
  };

  const logout = () => {
    persist(null, null, null);
  };

  return (
    <AuthContext.Provider value={{ user, doctor, token, loading, login, register, logout, refreshMe }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
