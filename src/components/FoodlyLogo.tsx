import React from 'react';

interface FoodlyLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export const FoodlyLogo: React.FC<FoodlyLogoProps> = ({
  variant = 'light',
  size = 'md',
  showTagline = false,
  className = '',
}) => {
  const heights = { sm: 'h-8', md: 'h-10', lg: 'h-14' };

  return (
    <div className={`inline-flex flex-col items-start select-none ${className}`} dir="ltr">
      <div
        className={`inline-flex items-center rounded-xl overflow-hidden ${
          variant === 'dark' ? 'bg-white px-2 py-0.5 shadow-xs' : 'mix-blend-multiply dark:mix-blend-normal dark:bg-white dark:px-2 dark:py-0.5'
        }`}
      >
        <img
          src="/foodly-logo.jpg"
          alt="Foodly"
          className={`${heights[size]} w-auto object-contain`}
        />
      </div>
      {showTagline && (
        <span className={`text-[11px] font-semibold tracking-wide mt-0.5 ${variant === 'dark' ? 'text-[#8DBF91]' : 'text-[#287A50]'}`}>
          by NovaLife
        </span>
      )}
    </div>
  );
};
