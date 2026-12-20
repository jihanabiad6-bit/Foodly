import React from 'react';

const AVATAR_PALETTES: Record<string, { bg: string; accent: string; hair: string; skin: string }> = {
  'avatar-1': { bg: '#E8F3EA', accent: '#174D36', hair: '#2C1E16', skin: '#F4C7A1' },
  'avatar-2': { bg: '#DCF0E3', accent: '#287A50', hair: '#1E293B', skin: '#E0AC82' },
  'avatar-3': { bg: '#E6F4EA', accent: '#1B5E20', hair: '#5C3A21', skin: '#F7D5B9' },
  'avatar-4': { bg: '#D7EBE0', accent: '#174D36', hair: '#111827', skin: '#C68B59' },
  'avatar-5': { bg: '#EDF7EE', accent: '#287A50', hair: '#7C2D12', skin: '#F4C7A1' },
  'avatar-6': { bg: '#E0EFE5', accent: '#174D36', hair: '#312E81', skin: '#E8B892' },
  'avatar-7': { bg: '#E8F3EA', accent: '#3B7A57', hair: '#1F2937', skin: '#D49A6A' },
  'avatar-8': { bg: '#DDF2E5', accent: '#174D36', hair: '#451A03', skin: '#F5CBA7' },
  'avatar-9': { bg: '#E9F5EC', accent: '#287A50', hair: '#0F172A', skin: '#BD8352' },
  'avatar-10': { bg: '#E2F1E7', accent: '#174D36', hair: '#78350F', skin: '#F4C7A1' },
  'avatar-11': { bg: '#EAF4EC', accent: '#287A50', hair: '#334155', skin: '#E0AC82' },
  'avatar-12': { bg: '#DCEEE2', accent: '#174D36', hair: '#1C1917', skin: '#F7D5B9' },
};

export const AVATAR_IDS = Object.keys(AVATAR_PALETTES);

interface UserAvatarProps {
  avatarId?: string;
  avatarUrl?: string | null;
  name?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  avatarId = 'avatar-1',
  avatarUrl,
  name = 'User',
  size = 'md',
  className = '',
}) => {
  const sizes = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-14 h-14',
    xl: 'w-20 h-20',
  };

  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className={`${sizes[size]} rounded-full object-cover border-2 border-[#8DBF91]/60 shadow-sm ${className}`}
      />
    );
  }

  const p = AVATAR_PALETTES[avatarId] || AVATAR_PALETTES['avatar-1'];
  const idx = Number(avatarId.replace('avatar-', '')) || 1;

  return (
    <div
      className={`${sizes[size]} rounded-full overflow-hidden border-2 border-[#8DBF91]/60 shadow-sm shrink-0 ${className}`}
      title={name}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
        <rect width="64" height="64" fill={p.bg} />
        {/* Shoulders */}
        <path d="M12 64C12 50 21 43 32 43C43 43 52 50 52 64Z" fill={p.accent} />
        {/* Neck */}
        <rect x="27" y="36" width="10" height="9" rx="4" fill={p.skin} />
        {/* Hair back */}
        {idx % 2 === 0 && <circle cx="32" cy="25" r="15" fill={p.hair} />}
        {/* Head */}
        <circle cx="32" cy="26" r="12" fill={p.skin} />
        {/* Hair top */}
        <path d="M20 24C20 15 26 12 32 12C39 12 44 16 44 24C40 19 24 19 20 24Z" fill={p.hair} />
        {/* Eyes */}
        <circle cx="27.5" cy="26" r="1.4" fill="#202B24" />
        <circle cx="36.5" cy="26" r="1.4" fill="#202B24" />
        {/* Smile */}
        <path d="M28 31C30 33 34 33 36 31" stroke="#202B24" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </svg>
    </div>
  );
};
