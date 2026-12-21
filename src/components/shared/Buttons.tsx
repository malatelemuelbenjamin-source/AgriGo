import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  fullWidth?: boolean;
}

export const PrimaryButton: React.FC<ButtonProps> = ({
  children,
  className = '',
  fullWidth = false,
  ...props
}) => (
  <button
    type={props.type ?? 'button'}
    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white transition-all duration-150 hover:bg-[#0F3F22] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 ${
      fullWidth ? 'w-full' : ''
    } ${className}`}
    {...props}
  >
    {children}
  </button>
);

export const SecondaryButton: React.FC<ButtonProps> = ({
  children,
  className = '',
  fullWidth = false,
  ...props
}) => (
  <button
    type={props.type ?? 'button'}
    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#C9D2C4] bg-white px-5 py-2.5 text-sm font-medium text-[#142119] transition-all duration-150 hover:border-[#14532D]/40 hover:bg-[#F3F4EE] active:scale-[0.985] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 ${
      fullWidth ? 'w-full' : ''
    } ${className}`}
    {...props}
  >
    {children}
  </button>
);

export const SubtleButton: React.FC<ButtonProps> = ({
  children,
  className = '',
  fullWidth = false,
  ...props
}) => (
  <button
    type={props.type ?? 'button'}
    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-[#14532D] transition-colors duration-150 hover:bg-[#ECFDF3] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 ${
      fullWidth ? 'w-full' : ''
    } ${className}`}
    {...props}
  >
    {children}
  </button>
);

export const DangerButton: React.FC<ButtonProps> = ({
  children,
  className = '',
  fullWidth = false,
  ...props
}) => (
  <button
    type={props.type ?? 'button'}
    className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg border border-[#9B2C2C]/30 bg-white px-4 py-2 text-sm font-medium text-[#9B2C2C] transition-colors duration-150 hover:bg-[#FFF5F5] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 ${
      fullWidth ? 'w-full' : ''
    } ${className}`}
    {...props}
  >
    {children}
  </button>
);
