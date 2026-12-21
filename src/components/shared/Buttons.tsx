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
    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-[#0F3F22] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap ${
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
    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-[#14532D]/25 bg-white px-5 py-2.5 text-sm font-medium text-[#14532D] transition-colors duration-150 hover:bg-[#ECFDF3] disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap ${
      fullWidth ? 'w-full' : ''
    } ${className}`}
    {...props}
  >
    {children}
  </button>
);
