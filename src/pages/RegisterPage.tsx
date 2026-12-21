import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ROLE_META } from '../lib/constants';
import type { UserRole } from '../lib/types';
import { PrimaryButton, SecondaryButton } from '../components/shared/Buttons';
import { AgriGoLogo } from '../components/ui/Primitives';

export const RegisterPage: React.FC<{
  onNavigate: (path: string) => void;
}> = ({ onNavigate }) => {
  const { signInWithGoogle, firebaseUser, authError } = useAuth();
  const [selectedRole, setSelectedRole] = useState<UserRole>('farmer');
  const [submitting, setSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleRegister = async () => {
    setSubmitting(true);
    setLocalError(null);
    try {
      await signInWithGoogle();
      onNavigate('/dashboard');
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Unable to start registration.');
    } finally {
      setSubmitting(false);
    }
  };

  if (firebaseUser) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center sm:px-6">
        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-8">
          <h1 className="text-2xl font-semibold text-[#14532D]">Account connected</h1>
          <p className="mt-2 text-sm text-[#4E5D53]">
            Complete your profile inside the dashboard to start using AgriGo.
          </p>
          <div className="mt-6">
            <PrimaryButton fullWidth onClick={() => onNavigate('/dashboard')}>
              Open Dashboard
            </PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-5 py-14 sm:px-6">
      <div className="rounded-2xl border border-[#E0E5DC] bg-white p-6 sm:p-8">
        <div className="flex items-center gap-2 font-display text-xl font-semibold text-[#14532D]">
          <AgriGoLogo className="h-7 w-7" />
          AgriGo
        </div>
        <h1 className="mt-5 text-2xl font-semibold text-[#142119] sm:text-3xl">
          Join the AgriGo ecosystem
        </h1>
        <p className="mt-2 text-sm text-[#4E5D53]">
          Select your role below, then continue with Google to verify your identity and set up your
          municipality and barangay. Administrator access cannot be self-assigned.
        </p>

        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {(Object.keys(ROLE_META) as UserRole[]).map((role) => {
            const active = selectedRole === role;
            return (
              <button
                key={role}
                type="button"
                onClick={() => setSelectedRole(role)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-[#14532D] bg-[#ECFDF3]'
                    : 'border-[#E0E5DC] bg-[#FAFAF5] hover:bg-white'
                }`}
              >
                <p className="text-sm font-semibold text-[#142119]">{ROLE_META[role].label}</p>
                <p className="mt-1 text-xs leading-relaxed text-[#4E5D53]">
                  {ROLE_META[role].description}
                </p>
              </button>
            );
          })}
        </div>

        {(localError || authError) && (
          <p className="mt-4 rounded-lg border border-[#9B2C2C]/25 bg-[#FFF5F5] px-3 py-2 text-xs text-[#9B2C2C]">
            {localError || authError}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-3 sm:flex-row">
          <PrimaryButton disabled={submitting} onClick={handleRegister} className="sm:flex-1">
            {submitting ? 'Connecting...' : `Register as ${ROLE_META[selectedRole].label}`}
          </PrimaryButton>
          <SecondaryButton onClick={() => onNavigate('/login')}>
            Already have an account
          </SecondaryButton>
        </div>

        <p className="mt-5 text-xs text-[#4E5D53]">
          Basic registration for farmers is free. Account verification is reviewed separately by an
          authorized administrator.
        </p>
      </div>
    </div>
  );
};
