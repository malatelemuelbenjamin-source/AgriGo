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
    <rect width="40" height="40" rx="10" fill="#1B4D3E" />
    <path
      d="M20 30V18M20 18C20 12 24.5 9 30 9C30 15 26.8 18 20 18ZM20 21.5C20 16.5 16.2 13 10 13C10 18.8 13.6 21.5 20 21.5Z"
      stroke="#FAFBF9"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M11.5 30.5C14.5 28.4 17.2 27.6 20 27.6C22.8 27.6 25.5 28.4 28.5 30.5"
      stroke="#D9A05B"
      strokeWidth="2.1"
      strokeLinecap="round"
    />
  </svg>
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
        className={`${aspectClass} ${className} flex flex-col items-center justify-center bg-[#ECFDF3]/70 text-[#14532D]`}
        role="img"
        aria-label={alt}
      >
        <Sprout className="h-7 w-7 stroke-[1.5] opacity-65" />
        <span className="mt-2 px-3 text-center text-[11px] font-medium text-[#4E5D53]">
          {allowCategoryFallback ? alt : 'No product photo uploaded'}
        </span>
      </div>
    );
  }

  return (
    <div className={`${aspectClass} ${className} overflow-hidden bg-[#F2F5F2]`}>
      <img
        src={resolvedSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300"
      />
    </div>
  );
};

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
        <CheckCircle2 className="h-3.5 w-3.5" />
        Verified farmer
      </span>
    );
  }
  if (normalized === 'under_review') {
    return <span className="text-xs font-medium text-[#713F12]">Under admin review</span>;
  }
  if (normalized === 'pending_review') {
    return <span className="text-xs font-medium text-[#854D0E]">Pending review</span>;
  }
  if (normalized === 'info_required') {
    return <span className="text-xs font-medium text-[#9A3412]">Additional info required</span>;
  }
  if (normalized === 'rejected') {
    return <span className="text-xs font-medium text-[#9B2C2C]">Needs revision</span>;
  }
  return <span className="text-xs text-[#4E5D53]">Not verified yet</span>;
};

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-[#E0E6E1] bg-white px-6 py-12 text-center">
    <Sprout className="h-8 w-8 stroke-[1.5] text-[#526056]" />
    <h3 className="mt-3 text-lg font-semibold text-[#142119]">{title}</h3>
    <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#526056]">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-5 rounded-lg bg-[#1B4D3E] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#13382D] whitespace-nowrap"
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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#142119]/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="agrigo-modal-title"
      onClick={onClose}
    >
      <div
        className={`max-h-[92vh] w-full ${maxWidthClass} overflow-y-auto rounded-t-2xl bg-white p-6 shadow-xl sm:rounded-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between border-b border-[#E0E6E1] pb-4">
          <h2 id="agrigo-modal-title" className="text-xl font-semibold text-[#142119]">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-2 text-[#526056] transition-colors hover:bg-[#F2F5F2] hover:text-[#142119]"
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
        className={`inline-flex items-center gap-2 rounded-lg border border-[#E0E6E1] bg-white font-medium text-[#142119] transition-colors hover:bg-[#F2F5F2] whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
        }`}
      >
        <Download className="h-4 w-4 text-[#1B4D3E]" />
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
          className="inline-flex items-center gap-2 rounded-lg border border-[#E0E6E1] bg-white px-3 py-1.5 text-xs font-medium text-[#142119] hover:bg-[#F2F5F2] whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5 text-[#1B4D3E]" />
          Install on iOS
        </button>
        <Modal open={showIOSGuide} title="Install AgriGo on iPhone or iPad" onClose={() => setShowIOSGuide(false)} maxWidthClass="max-w-sm">
          <p className="text-sm leading-relaxed text-[#526056]">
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
    <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-lg bg-[#B86B11] px-4 py-2 text-xs font-medium text-white shadow-lg md:bottom-4">
      <WifiOff className="h-4 w-4" />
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
        <div className="flex min-h-screen items-center justify-center bg-[#FAFBF9] p-6">
          <div className="max-w-md rounded-xl border border-[#E0E6E1] bg-white p-8 text-center">
            <Sprout className="mx-auto h-10 w-10 text-[#1B4D3E]" />
            <h1 className="mt-4 text-2xl font-semibold text-[#142119]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#526056]">{friendly}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 rounded-lg bg-[#1B4D3E] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#13382D]"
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
