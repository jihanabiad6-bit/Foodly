import React from 'react';
import { Globe, Moon, Sun, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/context/AuthContext';
import { apiFetch } from '@/lib/api';
import { useTheme } from '@/context/ThemeContext';

export const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
    size?: 'sm' | 'md' | 'lg';
  }
> = ({ variant = 'primary', size = 'md', className = '', children, ...props }) => {
  const variants = {
    primary: 'bg-[#174D36] hover:bg-[#287A50] text-white shadow-sm',
    secondary: 'bg-[#E8F3EA] hover:bg-[#d5ead9] text-[#174D36] dark:bg-[#1E3B2B] dark:text-[#E8F3EA]',
    outline: 'border border-[#8DBF91]/60 hover:bg-[#E8F3EA]/60 text-[#174D36] dark:text-[#E8F3EA] dark:border-[#287A50]',
    ghost: 'hover:bg-[#E8F3EA]/60 text-[#202B24] dark:text-[#EEF4F0] dark:hover:bg-[#1E3B2B]',
    danger: 'bg-[#D95C5C] hover:bg-[#c14848] text-white',
  };
  const sizes = {
    sm: 'px-3 py-2 sm:py-1.5 text-xs rounded-lg min-h-[36px] sm:min-h-0',
    md: 'px-4 py-2.5 sm:py-2 text-sm rounded-xl min-h-[42px] sm:min-h-0',
    lg: 'px-5 sm:px-6 py-3 text-sm sm:text-base rounded-xl min-h-[46px]',
  };
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
};

export const Card: React.FC<{ children: React.ReactNode; className?: string; onClick?: () => void }> = ({
  children,
  className = '',
  onClick,
}) => (
  <div
    onClick={onClick}
    className={`bg-white dark:bg-[#16231C] border border-[#E8F3EA] dark:border-[#23382D] rounded-2xl shadow-sm ${
      onClick ? 'cursor-pointer hover:shadow-md transition-shadow' : ''
    } ${className}`}
  >
    {children}
  </div>
);

export const Badge: React.FC<{
  children: React.ReactNode;
  tone?: 'green' | 'mint' | 'warning' | 'danger' | 'neutral';
  className?: string;
}> = ({ children, tone = 'mint', className = '' }) => {
  const tones = {
    green: 'bg-[#174D36] text-white',
    mint: 'bg-[#E8F3EA] text-[#174D36] dark:bg-[#1E3B2B] dark:text-[#8DBF91]',
    warning: 'bg-[#E6A23C]/15 text-[#b57614] dark:text-[#E6A23C]',
    danger: 'bg-[#D95C5C]/15 text-[#b83b3b] dark:text-[#f08080]',
    neutral: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  };
  return (
    <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
};

export const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement> & { label?: string; error?: string }> = ({
  label,
  error,
  className = '',
  ...props
}) => (
  <div className="space-y-1.5 w-full">
    {label && <label className="block text-sm font-medium text-[#202B24] dark:text-[#DCE8E0]">{label}</label>}
    <input
      className={`w-full px-3.5 py-2.5 min-h-[44px] sm:min-h-0 rounded-xl border border-[#8DBF91]/50 dark:border-[#2B4638] bg-white dark:bg-[#0F1713] text-[#202B24] dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#287A50] transition ${className}`}
      {...props}
    />
    {error && <p className="text-xs text-[#D95C5C]">{error}</p>}
  </div>
);

export const Modal: React.FC<{ open: boolean; onClose: () => void; title: string; children: React.ReactNode }> = ({
  open,
  onClose,
  title,
  children,
}) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs p-0 sm:p-4">
      <div className="bg-white dark:bg-[#16231C] rounded-t-2xl sm:rounded-2xl max-w-lg w-full max-h-[92dvh] overflow-y-auto shadow-xl border border-[#E8F3EA] dark:border-[#23382D] p-4 sm:p-6">
        <div className="flex items-center justify-between gap-2 mb-4">
          <h3 className="text-base sm:text-lg font-bold text-[#174D36] dark:text-white line-clamp-2">{title}</h3>
          <button onClick={onClose} className="p-2 rounded-lg hover:bg-[#E8F3EA] dark:hover:bg-[#1E3B2B] cursor-pointer shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const LanguageSelector: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { i18n } = useTranslation();
  const { user, refreshUser } = useAuth();
  const current = (i18n.language || 'fr').slice(0, 2);

  const changeLang = (lang: string) => {
    i18n.changeLanguage(lang);
    localStorage.setItem('foodly_lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (user) void apiFetch('/auth/profile', {method:'PATCH',body:JSON.stringify({preferences:{language:lang}})})
      .then(() => refreshUser()).catch(() => {});
  };

  return (
    <div className="inline-flex items-center gap-1 bg-[#E8F3EA]/70 dark:bg-[#1E3B2B] p-1 rounded-xl">
      {!compact && <Globe className="w-4 h-4 text-[#174D36] dark:text-[#8DBF91] ms-1.5" />}
      {(['fr', 'en', 'ar'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          onClick={() => changeLang(lang)}
          className={`px-2 py-1 rounded-lg text-xs font-bold uppercase transition cursor-pointer ${
            current === lang
              ? 'bg-[#174D36] text-white shadow-xs'
              : 'text-[#174D36] dark:text-[#DCE8E0] hover:bg-white/60 dark:hover:bg-[#16231C]'
          }`}
        >
          {lang}
        </button>
      ))}
    </div>
  );
};

export const ThemeToggle: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      className="p-2 rounded-xl bg-[#E8F3EA]/70 dark:bg-[#1E3B2B] text-[#174D36] dark:text-[#8DBF91] hover:opacity-85 transition cursor-pointer"
      aria-label="Toggle theme"
    >
      {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
    </button>
  );
};

export const EmptyState: React.FC<{ icon: React.ReactNode; title: string; description: string; action?: React.ReactNode }> = ({
  icon,
  title,
  description,
  action,
}) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-4 border-2 border-dashed border-[#8DBF91]/40 rounded-2xl bg-[#E8F3EA]/20 dark:bg-[#16231C]/50">
    <div className="w-12 h-12 rounded-2xl bg-[#E8F3EA] dark:bg-[#1E3B2B] flex items-center justify-center text-[#174D36] dark:text-[#8DBF91] mb-3">
      {icon}
    </div>
    <h4 className="font-bold text-base text-[#202B24] dark:text-white">{title}</h4>
    <p className="text-sm text-[#78847C] max-w-sm mt-1 mb-4">{description}</p>
    {action}
  </div>
);
