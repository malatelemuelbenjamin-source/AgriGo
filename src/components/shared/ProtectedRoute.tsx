import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { LoadingState } from './States';
import { PrimaryButton } from './Buttons';

export const ProtectedRoute: React.FC<{
  children: React.ReactNode;
  onRedirectLogin: () => void;
}> = ({ children, onRedirectLogin }) => {
  const { authReady, firebaseUser } = useAuth();

  if (!authReady) {
    return (
      <div className="mx-auto max-w-[1200px] px-5 py-16 sm:px-6">
        <LoadingState label="Checking session..." />
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center sm:px-6">
        <div className="rounded-2xl border border-[#E0E5DC] bg-white p-8">
          <h1 className="text-2xl font-semibold text-[#14532D]">Sign in required</h1>
          <p className="mt-2 text-sm leading-relaxed text-[#4E5D53]">
            This area is protected. Please sign in with your AgriGo account to continue.
          </p>
          <div className="mt-6">
            <PrimaryButton fullWidth onClick={onRedirectLogin}>
              Go to Login
            </PrimaryButton>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};
