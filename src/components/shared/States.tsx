import React from 'react';
import { AlertCircle, Sprout } from 'lucide-react';
import { PrimaryButton } from './Buttons';
import { SkeletonCard } from '../ui/Primitives';

export const LoadingState: React.FC<{ label?: string; cards?: number }> = ({
  label = 'Loading...',
  cards = 0,
}) => {
  if (cards > 0) {
    return (
      <div role="status" aria-live="polite" aria-label={label}>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: cards }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
        <span className="sr-only">{label}</span>
      </div>
    );
  }
  return (
    <div
      className="flex flex-col items-center justify-center rounded-xl border border-[#E0E5DC] bg-white px-6 py-14 text-center"
      role="status"
      aria-live="polite"
    >
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#E0E5DC] border-t-[#14532D]" />
      <p className="mt-3 text-sm text-[#4E5D53]">{label}</p>
    </div>
  );
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-[#E0E5DC] bg-white px-6 py-12 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#F3F4EE] text-[#795548]">
      <Sprout className="h-6 w-6 stroke-[1.5]" />
    </div>
    <h3 className="mt-4 text-lg font-semibold text-[#142119]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#4E5D53]">{description}</p>
    {actionLabel && onAction && (
      <div className="mt-6">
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
    <h3 className="mt-2.5 text-base font-semibold text-[#742A2A]">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-[#9B2C2C]">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 rounded-lg border border-[#9B2C2C]/30 bg-white px-4 py-2 text-xs font-medium text-[#9B2C2C] transition-colors hover:bg-[#FFF5F5]"
      >
        Try again
      </button>
    )}
  </div>
);
