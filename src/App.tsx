import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { AppShell } from '@/components/AppShell';
import { LandingPage } from '@/pages/LandingPage';
import { ForgotPasswordPage, LoginPage, RegisterPage } from '@/pages/AuthPages';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { DashboardPage } from '@/pages/app/DashboardPage';
import { RecipesPage } from '@/pages/app/RecipesPage';
import { PlannerPage } from '@/pages/app/PlannerPage';
import { InventoryPage } from '@/pages/app/InventoryPage';
import { ShoppingListPage } from '@/pages/app/ShoppingListPage';
import { BudgetPage } from '@/pages/app/BudgetPage';
import { MarketPage } from '@/pages/app/MarketPage';
import { AssistantPage } from '@/pages/app/AssistantPage';
import { AdminPage, NotificationsPage, ProfilePage, StatsPage } from '@/pages/app/StatsNotificationsProfileAdmin';
import { AdminWorkspace } from '@/pages/admin/AdminWorkspace';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F7F9F5] dark:bg-[#0F1713] text-[#174D36] font-bold">
        Chargement de Foodly...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'ADMIN') return <Navigate to="/admin" replace />;
  return <>{children}</>;
};
function AdminSection() {
  const {section}=useParams();
  return <AdminWorkspace section={section}/>;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/admin" element={<AdminWorkspace/>}/>
            <Route path="/admin/:section" element={<AdminSection/>}/>
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/app"
              element={
                <ProtectedRoute>
                  <AppShell />
                </ProtectedRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="recipes" element={<RecipesPage />} />
              <Route path="planner" element={<PlannerPage />} />
              <Route path="inventory" element={<InventoryPage />} />
              <Route path="shopping" element={<ShoppingListPage />} />
              <Route path="budget" element={<BudgetPage />} />
              <Route path="market" element={<MarketPage />} />
              <Route path="assistant" element={<AssistantPage />} />
              <Route path="stats" element={<StatsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="admin" element={<Navigate to="/admin" replace />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
