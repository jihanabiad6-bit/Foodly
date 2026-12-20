import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  BarChart3,
  Bell,
  Bot,
  CalendarDays,
  ChefHat,
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PiggyBank,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  User,
  X,
} from 'lucide-react';
import { FoodlyLogo } from '@/components/FoodlyLogo';
import { UserAvatar } from '@/components/Avatar';
import { LanguageSelector, ThemeToggle } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { apiFetch } from '@/lib/api';

export const AppShell: React.FC = () => {
  const { t } = useTranslation();
  const { user, logout } = useAuth();
  const { theme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tabletExpanded, setTabletExpanded] = useState(false);

  useEffect(() => {
    setMobileMenuOpen(false);
    apiFetch<{ notifications: Array<{ is_read: number }> }>('/notifications')
      .then((res) => setUnreadCount(res.notifications.filter((n) => !n.is_read).length))
      .catch(() => {});
  }, [location.pathname]);

  const navItems = [
    { to: '/app', icon: LayoutDashboard, label: t('nav.dashboard') },
    { to: '/app/recipes', icon: ChefHat, label: t('nav.recipes') },
    { to: '/app/planner', icon: CalendarDays, label: t('nav.planner') },
    { to: '/app/inventory', icon: Package, label: t('nav.inventory') },
    { to: '/app/shopping', icon: ShoppingCart, label: t('nav.shopping') },
    { to: '/app/budget', icon: PiggyBank, label: t('nav.budget') },
    { to: '/app/market', icon: Store, label: t('nav.market') },
    { to: '/app/assistant', icon: Bot, label: t('nav.assistant') },
    { to: '/app/stats', icon: BarChart3, label: t('nav.stats') },
    { to: '/app/notifications', icon: Bell, label: t('nav.notifications'), badge: unreadCount },
    { to: '/app/profile', icon: Settings, label: t('nav.profile') },
  ];

  if (user?.role === 'ADMIN') {
    navItems.push({ to: '/app/admin', icon: ShieldCheck, label: t('nav.admin') });
  }

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#F7F9F5] dark:bg-[#0F1713] flex">
      {/* Tablet (md..lg) & Desktop (lg+) Sidebar */}
      <aside
        className={`hidden md:flex flex-col shrink-0 bg-white dark:bg-[#131F19] border-e border-[#E8F3EA] dark:border-[#23382D] p-3 lg:p-4 sticky top-0 h-screen transition-all duration-200 ${
          tabletExpanded ? 'md:w-64' : 'md:w-20 lg:w-64'
        }`}
      >
        <div className="flex items-center justify-between px-1 mb-6">
          <Link to="/app" className={`${tabletExpanded ? 'block' : 'md:hidden lg:block'}`}>
            <FoodlyLogo variant={theme === 'dark' ? 'dark' : 'light'} size="sm" showTagline />
          </Link>
          <Link
            to="/app"
            className={`${tabletExpanded ? 'hidden' : 'hidden md:flex lg:hidden'} w-10 h-10 rounded-xl bg-[#174D36] text-white items-center justify-center font-extrabold mx-auto`}
            title="Foodly"
          >
            F
          </Link>
          <button
            type="button"
            onClick={() => setTabletExpanded(!tabletExpanded)}
            className="hidden md:flex lg:hidden p-1.5 rounded-lg hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] cursor-pointer"
            aria-label="Toggle sidebar"
          >
            {tabletExpanded ? <ChevronLeft className="w-4 h-4 rtl:rotate-180" /> : <ChevronRight className="w-4 h-4 rtl:rotate-180" />}
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const active = location.pathname === item.to;
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                title={item.label}
                className={`flex items-center ${
                  tabletExpanded ? 'justify-between px-3' : 'md:justify-center lg:justify-between md:px-2 lg:px-3'
                } py-2.5 rounded-xl text-sm font-semibold transition relative ${
                  active
                    ? 'bg-[#174D36] text-white shadow-xs'
                    : 'text-[#202B24]/80 dark:text-[#DCE8E0] hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B]'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className={`truncate ${tabletExpanded ? 'inline' : 'md:hidden lg:inline'}`}>{item.label}</span>
                </span>
                {item.badge ? (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#D95C5C] text-white ${
                      tabletExpanded ? '' : 'md:absolute md:top-1 md:end-1 lg:static'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-[#E8F3EA] dark:border-[#23382D] space-y-3">
          <div className={`flex items-center gap-2.5 px-1 ${tabletExpanded ? '' : 'md:justify-center lg:justify-start'}`}>
            <UserAvatar
              avatarId={user?.avatarId}
              avatarUrl={user?.avatarUrl}
              name={`${user?.firstName} ${user?.lastName}`}
              size="sm"
            />
            <div className={`min-w-0 flex-1 ${tabletExpanded ? 'block' : 'md:hidden lg:block'}`}>
              <p className="text-xs font-bold truncate">{user?.firstName} {user?.lastName}</p>
              <p className="text-[11px] text-[#78847C] truncate capitalize">{user?.situation}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            title={t('nav.logout')}
            className={`w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-[#D95C5C] hover:bg-[#D95C5C]/10 cursor-pointer ${
              tabletExpanded ? '' : 'md:justify-center lg:justify-start'
            }`}
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className={tabletExpanded ? 'inline' : 'md:hidden lg:inline'}>{t('nav.logout')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer (<768px) */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] bg-white dark:bg-[#131F19] h-full flex flex-col p-4 shadow-2xl border-e border-[#E8F3EA] dark:border-[#23382D]">
            <div className="flex items-center justify-between mb-5">
              <FoodlyLogo variant={theme === 'dark' ? 'dark' : 'light'} size="sm" showTagline />
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-xl hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B] cursor-pointer"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const active = location.pathname === item.to;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center justify-between px-3 py-3 rounded-xl text-sm font-semibold transition ${
                      active
                        ? 'bg-[#174D36] text-white'
                        : 'text-[#202B24] dark:text-[#DCE8E0] hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.badge ? (
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#D95C5C] text-white">
                        {item.badge}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </nav>
            <div className="pt-4 border-t border-[#E8F3EA] dark:border-[#23382D] mt-2">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-[#D95C5C] hover:bg-[#D95C5C]/10 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> {t('nav.logout')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 h-16 bg-white/90 dark:bg-[#131F19]/90 backdrop-blur-md border-b border-[#E8F3EA] dark:border-[#23382D] px-3 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="p-2 rounded-xl bg-[#E8F3EA]/70 dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <FoodlyLogo variant={theme === 'dark' ? 'dark' : 'light'} size="sm" />
          </div>
          <div className="hidden md:block text-sm font-semibold text-[#78847C] truncate">
            {t('common.slogan')}
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <LanguageSelector compact />
            <ThemeToggle />
            <Link to="/app/notifications" className="relative p-2 rounded-xl bg-[#E8F3EA]/70 dark:bg-[#1E3B2B]">
              <Bell className="w-4 h-4 text-[#174D36] dark:text-[#8DBF91]" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -end-1 w-4 h-4 rounded-full bg-[#D95C5C] text-white text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link to="/app/profile" className="hidden sm:inline-block">
              <UserAvatar avatarId={user?.avatarId} avatarUrl={user?.avatarUrl} size="sm" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-3 sm:p-5 lg:p-6 max-w-7xl w-full mx-auto min-w-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Nav (<768px): Accueil, Recettes, Planning, Courses, Profil */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#131F19]/95 backdrop-blur-md border-t border-[#E8F3EA] dark:border-[#23382D] grid grid-cols-5 py-1.5 px-1">
        {[
          { to: '/app', icon: LayoutDashboard, label: t('nav.home') },
          { to: '/app/recipes', icon: ChefHat, label: t('nav.recipes') },
          { to: '/app/planner', icon: CalendarDays, label: t('nav.planner') },
          { to: '/app/shopping', icon: ShoppingCart, label: t('nav.shopping') },
          { to: '/app/profile', icon: User, label: t('nav.profile') },
        ].map((m) => {
          const Icon = m.icon;
          const active = location.pathname === m.to;
          return (
            <Link
              key={m.to}
              to={m.to}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 rounded-lg text-[10px] font-semibold min-h-[44px] ${
                active ? 'text-[#174D36] dark:text-[#8DBF91]' : 'text-[#78847C]'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="truncate max-w-[64px]">{m.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
};
