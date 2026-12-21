import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { PrimaryButton, SecondaryButton } from '../components/shared/Buttons';
import { AgriGoLogo } from '../components/ui/Primitives';

export const LoginPage: React.FC<{
  onNavigate: (path: string) => void;
}> = ({ onNavigate }) => {
  const { signInWithGoogle, firebaseUser, authError } = useAuth();
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setSubmitting(true);
    setLocalError(null);
    try {
      await signInWithGoogle();
      onNavigate('/dashboard');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  if (firebaseUser) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center sm:px-6">
        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-8">
          <h1 className="text-2xl font-semibold text-[#14532D]">You are already signed in</h1>
          <p className="mt-2 text-sm text-[#4E5D53]">
            Signed in as {firebaseUser.email || firebaseUser.displayName}.
          </p>
          <div className="mt-6">
            <PrimaryButton fullWidth onClick={() => onNavigate('/dashboard')}>
              Continue to Dashboard
            </PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-5 py-16 sm:px-6">
      <div className="rounded-2xl border border-[#E0E5DC] bg-white p-8">
        <div className="flex items-center gap-2 font-display text-xl font-semibold text-[#14532D]">
          <AgriGoLogo className="h-7 w-7" />
          AgriGo
        </div>
        <h1 className="mt-5 text-2xl font-semibold text-[#142119]">Sign in to your account</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#4E5D53]">
          Access your protected dashboard, farm profile, orders, and community tools using your
          verified Google account.
        </p>

        <div className="mt-6 space-y-3">
          <PrimaryButton fullWidth disabled={submitting} onClick={handleGoogleLogin}>
            {submitting ? 'Connecting...' : 'Continue with Google'}
          </PrimaryButton>
          <SecondaryButton fullWidth onClick={() => onNavigate('/register')}>
            Create a New Account
          </SecondaryButton>
        </div>

        {(localError || authError) && (
          <p className="mt-4 rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-3 py-2 text-xs text-[#9B2C2C]">
            {localError || authError}
          </p>
        )}

        <p className="mt-6 border-t border-[#E0E5DC] pt-4 text-xs leading-relaxed text-[#4E5D53]">
          Authentication is powered by Firebase Auth (Google Sign-In with persistent sessions).
          Email/password recovery can be enabled separately in the Firebase Console if requested.
        </p>
      </div>
    </div>
  );
};
