import React from 'react';
import { AlertCircle, Sprout } from 'lucide-react';
import { PrimaryButton } from './Buttons';

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div
    className="flex flex-col items-center justify-center rounded-xl border border-[#E0E5DC] bg-white px-6 py-14 text-center"
    role="status"
    aria-live="polite"
  >
    <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#E0E5DC] border-t-[#14532D]" />
    <p className="mt-3 text-sm text-[#4E5D53]">{label}</p>
  </div>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-[#E0E5DC] bg-white px-6 py-12 text-center">
    <Sprout className="h-8 w-8 stroke-[1.5] text-[#795548]" />
    <h3 className="mt-3 text-lg font-semibold text-[#142119]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#4E5D53]">{description}</p>
    {actionLabel && onAction && (
      <div className="mt-5">
        <PrimaryButton onClick={onAction}>{actionLabel}</PrimaryButton>
      </div>
    )}
  </div>
);

export const ErrorState: React.FC<{
  title?: string;
  message: string;
  onRetry?: () => void;
}> = ({ title = 'Unable to load content', message, onRetry }) => (
  <div
    className="flex flex-col items-center justify-center rounded-xl border border-[#9B2C2C]/25 bg-[#FFF5F5] px-6 py-10 text-center"
    role="alert"
  >
    <AlertCircle className="h-7 w-7 text-[#9B2C2C]" />
    <h3 className="mt-2 text-base font-semibold text-[#742A2A]">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-[#9B2C2C]">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-lg border border-[#9B2C2C]/30 bg-white px-4 py-2 text-xs font-medium text-[#9B2C2C] hover:bg-[#FEEBC8]/20"
      >
        Try again
      </button>
    )}
  </div>
);
