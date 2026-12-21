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
    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white shadow-[0_8px_20px_-10px_rgba(21,128,61,0.55)] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:bg-[#14532D] hover:shadow-[0_12px_24px_-10px_rgba(20,83,45,0.6)] active:translate-y-0 active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 [&_svg]:transition-transform [&_svg]:duration-200 hover:[&_svg]:translate-x-0.5 ${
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
    className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl border border-[#CBD7CE] bg-white px-5 py-2.5 text-sm font-semibold text-[#111E15] transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-[#15803D]/45 hover:bg-[#F0F6F1] hover:shadow-[0_8px_18px_-14px_rgba(17,30,21,0.24)] active:translate-y-0 active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 [&_svg]:transition-transform [&_svg]:duration-200 hover:[&_svg]:translate-x-0.5 ${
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
    className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-[#15803D] transition-all duration-150 hover:bg-[#ECFDF5] active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 [&_svg]:transition-transform [&_svg]:duration-200 hover:[&_svg]:translate-x-0.5 ${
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
    className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl border border-[#B91C1C]/30 bg-white px-4 py-2 text-sm font-semibold text-[#B91C1C] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#FEF2F2] active:translate-y-0 active:scale-[0.985] disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0 ${
      fullWidth ? 'w-full' : ''
    } ${className}`}
    {...props}
  >
    {children}
  </button>
);
