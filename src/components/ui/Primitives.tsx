import React, { useEffect, useState } from 'react';
import { CheckCircle2, Download, Sprout, WifiOff, X } from 'lucide-react';
import { useMediaUrl } from '../../lib/media';
import { CATEGORY_IMAGES } from '../../lib/constants';
import type { ProductCategory, VerificationStatus } from '../../lib/types';

export const AgriGoLogo: React.FC<{ className?: string }> = ({ className = 'h-7 w-7' }) => (
  <svg
    viewBox="0 0 40 40"
    fill="none"
    aria-hidden="true"
    className={className}
  >
    <rect width="40" height="40" rx="11" fill="#15803D" />
    <path
      d="M20 30V17.5M20 17.5C20 11.8 24.4 9 29.8 9C29.8 14.8 26.6 17.5 20 17.5ZM20 21C20 16.2 16.2 12.8 10.2 12.8C10.2 18.4 13.7 21 20 21Z"
      stroke="#FFFFFF"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M11.5 30.5C14.5 28.4 17.2 27.6 20 27.6C22.8 27.6 25.5 28.4 28.5 30.5"
      stroke="#FCD34D"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
  </svg>
);

export const SectionHeader: React.FC<{
  kicker?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}> = ({ kicker, title, description, action }) => (
  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
    <div className="max-w-2xl">
      {kicker && <p className="text-xs font-semibold tracking-wide text-[#15803D]">{kicker}</p>}
      <h2 className={`${kicker ? 'mt-1.5' : ''} text-2xl font-bold tracking-tight text-[#111E15] sm:text-3xl`}>
        {title}
      </h2>
      {description && <p className="mt-2 text-sm leading-relaxed text-[#4B5D51]">{description}</p>}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const ResilientImage: React.FC<{
  src?: string | null;
  mediaId?: string | null;
  category?: ProductCategory;
  allowCategoryFallback?: boolean;
  alt: string;
  className?: string;
  aspectClass?: string;
}> = ({
  src,
  mediaId,
  category,
  allowCategoryFallback = true,
  alt,
  className = '',
  aspectClass = 'aspect-[4/3]',
}) => {
  const uploadedUrl = useMediaUrl(mediaId);
  const [failed, setFailed] = useState(false);

  const resolvedSrc =
    uploadedUrl || src || (allowCategoryFallback && category ? CATEGORY_IMAGES[category] : null);

  useEffect(() => {
    setFailed(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || failed) {
    return (
      <div
        className={`${aspectClass} ${className} flex flex-col items-center justify-center bg-gradient-to-br from-[#F0F6F1] via-[#F7FAF7] to-[#ECFDF5] text-[#15803D]`}
        role="img"
        aria-label={alt}
      >
        <Sprout className="h-7 w-7 stroke-[1.4] opacity-55" />
        <span className="mt-2 px-4 text-center text-[11px] font-medium text-[#4B5D51]">
          {allowCategoryFallback ? alt : 'No photo uploaded yet'}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} ${className} overflow-hidden bg-[#F0F6F1]`}>
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 ease-out"
      />
    </div>
  );
};

export const SkeletonCard: React.FC<{ aspectClass?: string }> = ({ aspectClass = 'aspect-[4/3]' }) => (
  <div className="overflow-hidden rounded-xl border border-[#E0E5DC] bg-white">
    <div className={`agrigo-skeleton w-full ${aspectClass}`} />
    <div className="space-y-2.5 p-4">
      <div className="agrigo-skeleton h-3 w-20 rounded" />
      <div className="agrigo-skeleton h-4 w-3/4 rounded" />
      <div className="agrigo-skeleton h-3 w-1/2 rounded" />
      <div className="border-t border-[#E0E5DC] pt-3">
        <div className="agrigo-skeleton h-5 w-24 rounded" />
      </div>
    </div>
  </div>
);

export const SkeletonRow: React.FC = () => (
  <div className="flex items-center justify-between gap-4 border-b border-[#E0E5DC] py-3.5">
    <div className="flex-1 space-y-2">
      <div className="agrigo-skeleton h-3.5 w-48 rounded" />
      <div className="agrigo-skeleton h-3 w-32 rounded" />
    </div>
    <div className="agrigo-skeleton h-4 w-20 rounded" />
  </div>
);

export const VerificationText: React.FC<{ status: VerificationStatus }> = ({ status }) => {
  const normalized =
    status === 'unverified'
      ? 'not_applied'
      : status === 'pending'
      ? 'pending_review'
      : status;

  if (normalized === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#14532D]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#15803D]" />
        Verified farmer
      </span>
    );
  }
  if (normalized === 'under_review') {
    return <span className="text-xs font-medium text-[#713F12]">Under admin review</span>;
  }
  if (normalized === 'pending_review') {
    return <span className="text-xs font-medium text-[#A16207]">Pending review</span>;
  }
  if (normalized === 'info_required') {
    return <span className="text-xs font-medium text-[#9A3412]">Additional info required</span>;
  }
  if (normalized === 'rejected') {
    return <span className="text-xs font-medium text-[#9B2C2C]">Needs revision</span>;
  }
  return <span className="text-xs text-[#68756C]">Unverified profile</span>;
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E2EAE4] bg-white px-6 py-12 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ECFDF5] text-[#15803D]">
      <Sprout className="h-6 w-6 stroke-[1.5]" />
    </div>
    <h3 className="mt-4 text-lg font-bold text-[#111E15]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#4B5D51]">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-6 inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#15803D] px-5 py-2.5 text-sm font-semibold text-white transition-all duration-150 hover:bg-[#14532D] active:scale-[0.985] whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, title, onClose, children, maxWidthClass = 'max-w-xl' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="agrigo-backdrop fixed inset-0 z-50 flex items-end justify-center bg-[#142119]/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="agrigo-modal-title"
      onClick={onClose}
    >
      <div
        className={`agrigo-modal max-h-[92vh] w-full ${maxWidthClass} overflow-y-auto rounded-t-2xl border border-[#E2EAE4] bg-white p-6 shadow-2xl sm:rounded-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-[#E2EAE4] pb-4">
          <h2 id="agrigo-modal-title" className="text-xl font-bold text-[#111E15]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-[#4B5D51] transition-colors hover:bg-[#F0F6F1] hover:text-[#111E15]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(standalone);
    const ua = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(ua));

    const handleBefore = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', handleBefore);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBefore);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  if (isInstalled) return null;

  if (deferredPrompt) {
    return (
      <button
        type="button"
        onClick={async () => {
          await deferredPrompt.prompt();
          const { outcome } = await deferredPrompt.userChoice;
          if (outcome === 'accepted') setIsInstalled(true);
          setDeferredPrompt(null);
        }}
        className={`inline-flex items-center gap-2 rounded-lg border border-[#E0E5DC] bg-white font-medium text-[#142119] transition-colors hover:bg-[#F3F4EE] whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs' : 'min-h-[42px] px-4 py-2 text-sm'
        }`}
      >
        <Download className="h-4 w-4 text-[#14532D]" />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center gap-2 rounded-lg border border-[#E0E5DC] bg-white px-3 py-1.5 text-xs font-medium text-[#142119] hover:bg-[#F3F4EE] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[#14532D]" />
          Install on iOS
        </button>
        <Modal open={showIOSGuide} title="Install AgriGo on iPhone or iPad" onClose={() => setShowIOSGuide(false)} maxWidthClass="max-w-sm">
          <p className="text-sm leading-relaxed text-[#4E5D53]">
            1. Tap the <strong className="text-[#142119]">Share</strong> icon in Safari.<br />
            2. Scroll down and select <strong className="text-[#142119]">Add to Home Screen</strong>.<br />
            3. Launch AgriGo anytime right from your home screen.
          </p>
        </Modal>
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const [online, setOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (online) return null;

  return (
    <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#A16207] px-4 py-2 text-xs font-medium text-white shadow-lg md:bottom-4">
      <WifiOff className="h-4 w-4 shrink-0" />
      Offline mode — showing cached views until connection returns.
    </div>
  );
};

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      let friendly = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) friendly = `Database request error (${parsed.operationType}): ${parsed.error}`;
      } catch {
        // use raw message
      }
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAFAF5] p-6">
          <div className="max-w-md rounded-2xl border border-[#E0E5DC] bg-white p-8 text-center">
            <Sprout className="mx-auto h-10 w-10 text-[#14532D]" />
            <h1 className="mt-4 text-2xl font-semibold text-[#142119]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#4E5D53]">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22]"
            >
              Reload AgriGo
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
