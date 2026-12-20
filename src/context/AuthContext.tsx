import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch, getToken, setToken } from '@/lib/api';
import i18n from '@/i18n';

export interface UserPreferences {
  language: 'fr' | 'en' | 'ar';
  theme: 'light' | 'dark';
  householdSize: number;
  preferredMealTypes: string[];
  cookingSkill: string;
  maxCookingTimeMin: number;
  preferredCuisines: string[];
  dietaryPreference: string;
  allergies: string[];
  excludedFoods: string[];
  monthlyBudgetMad: number;
  weeklyBudgetMad: number;
  spendingFrequency: string;
  preferredSupermarkets: string[];
  preferredCategories: string[];
  shoppingFrequency: string;
}

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  situation: string;
  universityOrSchool?: string | null;
  fieldOfStudy?: string | null;
  academicLevel?: string | null;
  studyYear?: string | null;
  company?: string | null;
  professionalSector?: string | null;
  professionalActivity?: string | null;
  city?: string | null;
  phone?: string | null;
  avatarId: string;
  avatarUrl?: string | null;
  role: 'USER' | 'ADMIN';
  emailVerified: boolean;
  onboardingCompleted: boolean;
  subscriptionPlan: 'free' | 'premium';
  hasSecurityQuestion?: boolean;
  securityQuestion?: string | null;
  preferences: UserPreferences | null;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  setSession: (token: string, user: AuthUser) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  refreshUser: async () => {},
  setSession: () => {},
  logout: () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = getToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ user: AuthUser }>('/auth/me');
      setUser(res.user);
      const lang = res.user.preferences?.language;
      if (lang && ['fr','en','ar'].includes(lang)) {
        await i18n.changeLanguage(lang);
        localStorage.setItem('foodly_lang',lang);
        document.documentElement.lang=lang;
        document.documentElement.dir=lang==='ar'?'rtl':'ltr';
      }
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const setSession = (token: string, u: AuthUser) => {
    setToken(token);
    setUser(u);
  };

  const logout = () => {
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, refreshUser, setSession, logout }}>{children}</AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
